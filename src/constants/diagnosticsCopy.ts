import type { Language } from '../types';

export function getDiagnosticsCopy(lang: Language) {
  if (lang === 'bn') {
    return {
      backendConfigErrorTitle: 'ব্যাকএন্ড কনফিগারেশন অনুপস্থিত',
      backendConfigErrorDesc:
        'এই বিল্ডে Firebase এনভায়রনমেন্ট ভেরিয়েবল (VITE_FIREBASE_*) সেট করা নেই, তাই লাইভ পণ্য, ডিল এবং অর্ডার লোড করা যাচ্ছে না।',
      settingsMissingTitle: 'লাইভ স্টোর সেটিংস (settings/store) পাওয়া যায়নি',
      settingsMissingDesc:
        'ডাটাবেসে settings/store ডকুমেন্ট না থাকায় ডিফল্ট ডেলিভারি চার্জ ও সীমা দেখানো হচ্ছে। ডেলিভারি ফি বা ফ্রি ডেলিভারি সীমা সঠিক নাও হতে পারে।',
      settingsErrorTitle: 'দোকানের ডেলিভারি সেটিংস পড়া যায়নি',
      settingsErrorDesc:
        'সার্ভার থেকে দোকানের ডেলিভারি ফি ও সেটিংস লোড করতে সমস্যা হয়েছে। প্রয়োজনে পুনরায় চেষ্টা করুন।',
      dealsLoadErrorTitle: 'আনলক ডিল লোড করা যায়নি',
      dealsLoadErrorDesc:
        'পণ্য বা ডিলের তালিকা সার্ভার থেকে পড়া যায়নি। ইন্টারনেট ও ডাটাবেস অনুমতি পরীক্ষা করুন।',
      dealsEmptyNoticeTitle: 'এই মুহূর্তে কোনো সক্রিয় আনলক ডিল নেই',
      dealsEmptyNoticeDesc:
        'সার্ভারে এখনও কোনো আনলক ডিল সক্রিয় (deal.enabled = true) পাওয়া যায়নি।',
      dealsUnconfiguredZeroHint:
        'কিছু পণ্যের দাম ₹0 দেখা গেছে কিন্তু সেগুলোতে সঠিক আনলক ডিল সেটিংস নেই।',
      retryBtn: 'আবার চেষ্টা করুন',
      buildLabel: 'বিল্ড',
      diagnosticsTitle: 'স্টোর ও ডিল ডায়াগনস্টিকস',
      diagnosticsSubtitle: 'লাইভ পরিবেশ ও আনলক ডিলের অবস্থা যাচাই',
      closeBtn: 'বন্ধ করুন',
      copyReportBtn: 'রিপোর্ট কপি করুন',
      copiedReportBtn: 'কপি হয়েছে',
      clearErrorBtn: 'ক্লিয়ার',
      sectionBuildBackend: 'বিল্ড ও ব্যাকএন্ড',
      sectionCatalogSettings: 'ক্যাটালগ ও ডেলিভারি সেটিংস',
      sectionCartQualifying: 'কার্ট ও আনলক যোগ্যতা',
      sectionDealBreakdown: 'প্রতিটি ডিল আইটেমের অবস্থা',
      sectionLastOrderError: 'সর্বশেষ অর্ডার / ভ্যালিডেশন ত্রুটি',
      noOrderError: 'কোনো অর্ডার ত্রুটি রেকর্ড হয়নি',
      noDealCandidates: 'কোনো ডিল আইটেম বা ₹0 পণ্য পাওয়া যায়নি।',
      openDiagnosticsLabel: 'ডায়াগনস্টিকস খুলুন',
    };
  }

  return {
    backendConfigErrorTitle: 'Backend Configuration Missing',
    backendConfigErrorDesc:
      'Firebase environment variables (VITE_FIREBASE_*) are missing in this build, so live products, unlock deals, and checkout cannot connect.',
    settingsMissingTitle: 'Live Store Settings Missing (settings/store)',
    settingsMissingDesc:
      'The settings/store document was not found in Firestore, so fallback delivery fees and thresholds are active and may differ from your live store settings.',
    settingsErrorTitle: 'Could Not Read Store Delivery Settings',
    settingsErrorDesc:
      'Failed to load live delivery charges and store rules from Firestore. Please retry or check database permissions.',
    dealsLoadErrorTitle: 'Could Not Load Unlock Deals',
    dealsLoadErrorDesc:
      'Failed to read products or unlock deals from Firestore. Please check your connection and database access rules.',
    dealsEmptyNoticeTitle: 'No Active Unlock Deals Found',
    dealsEmptyNoticeDesc:
      'No products currently have an active unlock deal configured (deal.enabled = true, type = "unlock_item").',
    dealsUnconfiguredZeroHint:
      'Some products have price ₹0 without a valid unlock deal configuration.',
    retryBtn: 'Retry',
    buildLabel: 'Build',
    diagnosticsTitle: 'Store & Deals Diagnostics',
    diagnosticsSubtitle: 'Live build, backend config, settings, and deal eligibility state',
    closeBtn: 'Close',
    copyReportBtn: 'Copy Report',
    copiedReportBtn: 'Copied',
    clearErrorBtn: 'Clear',
    sectionBuildBackend: 'Build & Backend',
    sectionCatalogSettings: 'Catalog & Delivery Settings',
    sectionCartQualifying: 'Cart & Qualifying Total',
    sectionDealBreakdown: 'Deal Items Breakdown',
    sectionLastOrderError: 'Last Order / Validation Error',
    noOrderError: 'No order or validation error recorded',
    noDealCandidates: 'No unlock deal items or ₹0-priced items found in loaded products.',
    openDiagnosticsLabel: 'Open Diagnostics',
  };
}
