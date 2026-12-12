import type { Language, PolicyType, StoreSettings } from '../types';
import { formatTimeOfDay } from '../utils/format';

export interface PolicyContent {
  title: string;
  notice: string;
  sections: { heading: string; body: string }[];
}

export function getPolicyContent(
  policyType: PolicyType,
  lang: Language,
  storeSettings: StoreSettings
): PolicyContent {
  const storeName = storeSettings.storeName;
  const storeAddress = storeSettings.storeAddress;
  const hoursText =
    storeSettings.openingHours?.trim() ||
    `${formatTimeOfDay(storeSettings.openHour ?? 7, 0, lang)} – ${formatTimeOfDay(
      storeSettings.closeHour ?? 21,
      0,
      lang
    )}`;

  const contactBits: string[] = [storeAddress];
  if (storeSettings.storePhone?.trim()) {
    contactBits.push(
      lang === 'bn'
        ? `ফোন: ${storeSettings.storePhone.trim()}`
        : `Phone: ${storeSettings.storePhone.trim()}`
    );
  }
  if (storeSettings.storeWhatsApp?.trim()) {
    contactBits.push(`WhatsApp: ${storeSettings.storeWhatsApp.trim()}`);
  }
  const contactSummary = contactBits.join(' · ');

  const registrationNotes: string[] = [];
  if (storeSettings.fssaiNumber?.trim()) {
    registrationNotes.push(`FSSAI: ${storeSettings.fssaiNumber.trim()}`);
  }
  if (storeSettings.gstNumber?.trim()) {
    registrationNotes.push(`GSTIN: ${storeSettings.gstNumber.trim()}`);
  }
  if (storeSettings.businessRegNo?.trim()) {
    registrationNotes.push(
      `${lang === 'bn' ? 'ব্যবসা নিবন্ধন' : 'Reg No'}: ${storeSettings.businessRegNo.trim()}`
    );
  }

  if (lang === 'bn') {
    switch (policyType) {
      case 'about':
        return {
          title: 'আমাদের সম্পর্কে',
          notice:
            '[মালিকের পর্যালোচনার জন্য] এই তথ্যগুলো দোকানের সেটিংস (settings/store) থেকে আপডেট করা যাবে।',
          sections: [
            {
              heading: storeName,
              body:
                storeSettings.aboutText?.trim() ||
                `${storeName} একটি স্থানীয় মুদিখানা ও নিত্যপ্রয়োজনীয় পণ্যের স্টোর। আমরা সাশ্রয়ী মূল্যে হোম ডেলিভারি ও দোকান থেকে সরাসরি পিকআপের সুবিধা প্রদান করি।`,
            },
            {
              heading: 'দোকানের ঠিকানা ও সময়সূচি',
              body: `${contactSummary}\nখোলার সময়: ${hoursText}${
                registrationNotes.length > 0 ? `\n${registrationNotes.join(' · ')}` : ''
              }`,
            },
          ],
        };
      case 'privacy':
        return {
          title: 'গোপনীয়তা নীতি (Privacy Policy)',
          notice:
            '[মালিকের পর্যালোচনার জন্য খসড়া] অ্যাপ প্রকাশের আগে আপনার ব্যবসার নিয়ম অনুযায়ী এই গোপনীয়তা নীতিটি যাচাই ও প্রয়োজনে সম্পাদনা করুন।',
          sections: [
            {
              heading: '১. আমরা কী তথ্য সংগ্রহ করি',
              body: `${storeName} অর্ডার প্রক্রিয়া ও ডেলিভারির জন্য আপনার নাম, ইমেল, ফোন নম্বর, ডেলিভারি ঠিকানা এবং অর্ডারের ইতিহাস সংরক্ষণ করে।`,
            },
            {
              heading: '২. তথ্যের ব্যবহার',
              body: 'আপনার তথ্য শুধুমাত্র অর্ডার প্যাকিং, ডেলিভারি/পিকআপ সমন্বয়, কাস্টমার সাপোর্ট এবং আপনার সেভ করা ঠিকানা দেখানোর কাজে ব্যবহৃত হয়।',
            },
            {
              heading: '৩. অ্যাকাউন্ট ও তথ্য মুছে ফেলা',
              body: 'আপনি যেকোনো সময় "প্রোফাইল > অ্যাকাউন্ট মুছুন" অপশন ব্যবহার করে আপনার অ্যাকাউন্ট ও ব্যক্তিগত তথ্য মুছে ফেলতে পারেন।',
            },
            {
              heading: '৪. যোগাযোগ',
              body: `গোপনীয়তা সংক্রান্ত প্রশ্নের জন্য যোগাযোগ করুন: ${contactSummary}`,
            },
          ],
        };
      case 'terms':
        return {
          title: 'শর্তাবলী (Terms & Conditions)',
          notice:
            '[মালিকের পর্যালোচনার জন্য খসড়া] প্রকাশের আগে আপনার দোকানের চূড়ান্ত শর্তাবলী এখানে যোগ বা পরিবর্তন করুন।',
          sections: [
            {
              heading: '১. অর্ডার ও প্রাপ্যতা',
              body: `সব পণ্যের স্টক ও মূল্য ${storeName}-এর লাইভ স্টোর তালিকার ওপর নির্ভরশীল। প্যাকিংয়ের সময় কোনো পণ্য স্টক শেষ থাকলে সেটি বিল থেকে বাদ দেওয়া হতে পারে।`,
            },
            {
              heading: '২. ডেলিভারি ও দোকান পিকআপ',
              body: 'হোম ডেলিভারি শুধুমাত্র নির্ধারিত এলাকা ও পিন কোডে প্রযোজ্য। দোকান পিকআপের ক্ষেত্রে কাউন্টারে আপনার ৪-সংখ্যার গোপন পিন দেখাতে হবে।',
            },
            {
              heading: '৩. অর্ডার বাতিল',
              body: 'অর্ডার "অপেক্ষমাণ (Pending)" অবস্থায় থাকলে আপনি "আমার অর্ডার" পেজ থেকে তা বাতিল করতে পারবেন।',
            },
            {
              heading: '৪. যোগাযোগ',
              body: `সহায়তার জন্য যোগাযোগ: ${contactSummary}`,
            },
          ],
        };
      case 'refund':
        return {
          title: 'রিফান্ড ও রিটার্ন নীতি',
          notice:
            '[মালিকের পর্যালোচনার জন্য খসড়া] আপনার দোকানের রিটার্ন ও রিফান্ড সময়সীমা অনুযায়ী এই বিবরণ পর্যালোচনা করুন।',
          sections: [
            {
              heading: '১. পণ্য যাচাই ও রিটার্ন',
              body: 'ডেলিভারি বা পিকআপের সময় ক্ষতিগ্রস্ত, ভুল বা মেয়াদোত্তীর্ণ পণ্য পাওয়া গেলে অনুগ্রহ করে ডেলিভারি পার্টনার বা দোকানের কাউন্টারে সাথে সাথে জানান।',
            },
            {
              heading: '২. স্টক-শেষ সমন্বয় ও রিফান্ড',
              body: 'অর্ডার প্যাকিংয়ের সময় কোনো পণ্য স্টক না থাকলে চূড়ান্ত বিল থেকে তার মূল্য বাদ দেওয়া হয়। অগ্রিম পেমেন্ট হয়ে থাকলে দোকানের নীতি অনুযায়ী তা ফেরত/সমন্বয় করা হবে।',
            },
            {
              heading: '৩. সাপোর্ট যোগাযোগ',
              body: `রিফান্ড বা অভিযোগের জন্য যোগাযোগ করুন: ${contactSummary}`,
            },
          ],
        };
    }
  }

  // English version
  switch (policyType) {
    case 'about':
      return {
        title: 'About Us',
        notice:
          '[OWNER TO REVIEW] Store info and contact details can be updated anytime from settings/store in Firestore.',
        sections: [
          {
            heading: storeName,
            body:
              storeSettings.aboutText?.trim() ||
              `${storeName} is a local grocery store offering everyday essentials with local Home Delivery and Store Pickup.`,
          },
          {
            heading: 'Store Address & Hours',
            body: `${contactSummary}\nHours: ${hoursText}${
              registrationNotes.length > 0 ? `\n${registrationNotes.join(' · ')}` : ''
            }`,
          },
        ],
      };
    case 'privacy':
      return {
        title: 'Privacy Policy',
        notice:
          '[OWNER TO REVIEW DRAFT] Please review and customize this Privacy Policy to reflect your exact business practices before publishing.',
        sections: [
          {
            heading: '1. Information We Collect',
            body: `${storeName} collects your name, email, phone number, delivery addresses, and order history solely to process and fulfill your orders.`,
          },
          {
            heading: '2. How We Use Information',
            body: 'Your details are used to pack items, coordinate Home Delivery or Store Pickup, manage saved addresses, and provide order support.',
          },
          {
            heading: '3. Account & Data Deletion',
            body: 'You can delete your account and remove or anonymize your personal data anytime from Profile > Delete my account.',
          },
          {
            heading: '4. Contact Us',
            body: `For privacy questions, contact us at: ${contactSummary}`,
          },
        ],
      };
    case 'terms':
      return {
        title: 'Terms & Conditions',
        notice:
          '[OWNER TO REVIEW DRAFT] Review and update these Terms & Conditions to match your store operations.',
        sections: [
          {
            heading: '1. Orders & Pricing',
            body: `Product prices, unlock deals, and stock levels reflect live listings from ${storeName}. Out-of-stock items discovered during packing are removed from your final bill.`,
          },
          {
            heading: '2. Delivery & Store Pickup',
            body: 'Home Delivery applies to supported local areas and PIN codes. Store Pickup orders require your 4-digit secret PIN at the counter.',
          },
          {
            heading: '3. Order Cancellations',
            body: 'Customers may cancel an order directly from "My Orders" only while its status is Pending.',
          },
          {
            heading: '4. Contact',
            body: `Store contact: ${contactSummary}`,
          },
        ],
      };
    case 'refund':
      return {
        title: 'Refund & Return Policy',
        notice:
          '[OWNER TO REVIEW DRAFT] Review and adjust return windows and refund timelines according to your store rules.',
        sections: [
          {
            heading: '1. Damaged or Incorrect Items',
            body: 'Please check items upon delivery or counter pickup and report any damaged, expired, or incorrect items immediately.',
          },
          {
            heading: '2. Out-of-Stock Adjustments & Refunds',
            body: 'If an item is unavailable during packing, it is deducted from the final payable total. Any prepaid excess amount is refunded/adjusted per store policy.',
          },
          {
            heading: '3. Support Contact',
            body: `For return or refund support, contact: ${contactSummary}`,
          },
        ],
      };
  }
}
