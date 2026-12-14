const admin = require("firebase-admin");
if (!admin.apps.length)
  admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });

const money = n => "৳" + Number(n).toFixed(2);

const sendMail = (to, subject, text) =>
  fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: "Bearer " + process.env.RESEND_API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.FROM_EMAIL, to, subject, text })
  });

const sendWhatsApp = (to, text) =>
  process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_ID && to
    ? fetch(`https://graph.facebook.com/v20.0/${process.env.WHATSAPP_PHONE_ID}/messages`, {
        method: "POST",
        headers: { Authorization: "Bearer " + process.env.WHATSAPP_TOKEN, "Content-Type": "application/json" },
        body: JSON.stringify({ messaging_product: "whatsapp", to, type: "text", text: { body: text } })
      })
    : null;

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).end();
  try {
    const token = (req.headers.authorization || "").replace("Bearer ", "");
    const user = await admin.auth().verifyIdToken(token);
    const { orderId, event } = req.body || {};
    const snap = await admin.firestore().doc("orders/" + orderId).get();
    if (!snap.exists) return res.status(404).json({ error: "order not found" });
    const o = snap.data();
    const isSeller = user.email === process.env.SELLER_EMAIL;

    if (event === "new" && o.buyerUid === user.uid && o.status === "pending") {
      const body = `নতুন অর্ডার — ${o.buyerName || o.buyerEmail}\n\n` +
        o.items.map((i, k) => `${k + 1}. ${i.name} — ${i.qty} পিস`).join("\n") +
        `\n\nঅ্যাপে গিয়ে কনফার্ম করুন।`;
      if (process.env.SELLER_NOTIFY_EMAIL) await sendMail(process.env.SELLER_NOTIFY_EMAIL, "নতুন ঔষধ অর্ডার", body);
      await sendWhatsApp(process.env.SELLER_WHATSAPP, body);
      return res.json({ ok: true });
    }
    if (event === "confirmed" && isSeller && o.status === "confirmed") {
      const body = "🧾 আপনার ঔষধের রিসিট\n\n" +
        o.lines.map((l, k) => `${k + 1}. ${l.name}` + (l.qty ? ` — ${l.qty} পিস × ${money(l.price)} = ${money(l.total)}` : " — দেওয়া হয়নি")).join("\n") +
        `\n\nসাবটোটাল: ${money(o.subtotal)}\nডিসকাউন্ট: −${money(o.discount)}\nসর্বমোট: ${money(o.total)}`;
      const to = o.buyerEmail.endsWith("@osud.app") ? process.env.BUYER_NOTIFY_EMAIL : o.buyerEmail;
      if (to) await sendMail(to, "ঔষধের রিসিট", body);
      return res.json({ ok: true });
    }
    res.status(403).json({ error: "not allowed" });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "failed" });
  }
};
