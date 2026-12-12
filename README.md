# ঔষধ অর্ডার (Firebase + Vercel)

## ১. Firebase
1. console.firebase.google.com এ নতুন project খুলুন।
2. **Authentication > Sign-in method > Google** চালু করুন।
3. **Firestore Database** তৈরি করুন (production mode)।
4. **Project settings > Your apps > Web (</>)** থেকে config নিয়ে `public/firebase-config.js` এ বসান। `SELLER_EMAIL` এ আসাদ ভাইয়ের Google email দিন।
5. `firestore.rules` ফাইলে `ASAD_EMAIL_HERE` এর জায়গায় একই email দিয়ে Firestore > Rules এ paste করে Publish করুন।
6. **Project settings > Service accounts > Generate new private key** দিয়ে JSON নামান (Vercel এর জন্য)।

## ২. Email (Resend)
resend.com এ account খুলে API key নিন। শুরুতে `FROM_EMAIL=onboarding@resend.dev` চলবে, কিন্তু তখন শুধু আপনার নিজের Resend email এ যাবে। অন্যদের কাছে পাঠাতে নিজের domain verify করতে হবে।

## ৩. Vercel
1. এই folder GitHub এ push করুন, vercel.com এ Import করুন (অথবা `npx vercel`)।
2. Settings > Environment Variables এ `.env.example` এর সব key দিন (`FIREBASE_SERVICE_ACCOUNT` এ JSON পুরোটা এক লাইনে)।
3. Redeploy করুন। Firebase > Authentication > Settings > Authorized domains এ Vercel domain যোগ করুন।

## ৪. ব্যবহার
- আপনি Google দিয়ে লগইন করে অর্ডার দেবেন → আসাদ ভাইয়ের কাছে email যাবে।
- আসাদ ভাই (SELLER_EMAIL) লগইন করলে অর্ডার তালিকা দেখবেন, দেওয়া পরিমাণ ও দাম লিখে ডিসকাউন্ট দিয়ে কনফার্ম করবেন → আপনার কাছে রিসিট email যাবে এবং অ্যাপেও দেখাবে।
- WhatsApp (ঐচ্ছিক): Meta WhatsApp Cloud API লাগে। সাধারণ টেক্সট মেসেজ শুধু আগের ২৪ ঘণ্টায় কথা হয়ে থাকলে যায়, না হলে approved template লাগবে।
