import { Language } from '../types';

export interface Translations {
  // Navigation
  homeBtn: string;

  // Screen: Signup (#/signup)
  signupTitle: string;
  signupSubtitle: string;
  languageLabel: string;
  ownerNameLabel: string;
  ownerNamePlaceholder: string;
  shopNameLabel: string;
  shopNamePlaceholder: string;
  mobileOptionalLabel: string;
  mobilePlaceholder: string;
  upiOptionalLabel: string;
  upiPlaceholder: string;
  createShopBtn: string;
  addPhoneUpiBtn: string;
  savedOnlyDeviceNotice: string;
  signupValidationError: string;

  // Screen: Home Hub (#/home)
  voiceLedgerBtn: string;
  remindersHubBtn: string;
  shopProfileBtn: string;

  // Screen: Profile (#/profile)
  profileTitle: string;
  ownerDetailsTitle: string;
  priceListHeading: string;
  perUnitPrefix: string;
  perUnitWord: string;
  saveProfileBtn: string;
  profileSavedToast: string;
  savedLine: string;
  priceValidationError: string;
  resetDemoBtn: string;
  resetDemoConfirmText: string;
  resetDemoConfirmBtn: string;
  resetDemoDoneToast: string;

  // Screen: Ledger (#/ledger)
  dailyLedgerSubtitle: string;
  todayEyebrow: string;
  homeHeroLine1: string;
  homeHeroLine2: string;
  cashLabel: string;
  udhaarLabel: string;
  tapToSpeakSale: string;
  listeningNow: string;
  tapToStop: string;
  whoOwesMeCta: string;
  last3EntriesHeading: string;
  pendingStatus: string;
  receivedStatus: string;
  upiStatus: string;
  cashMode: string;
  udhaarMode: string;
  upiMode: string;
  justNow: string;
  whatsappVoiceBillShortcut: string;
  editSetupLabel: string;

  // Voice Capture Sheet / Modal
  voiceCaptureTitle: string;
  voiceCaptureSubtitle: string;
  typeOrSpeakPlaceholder: string;
  parseWithAiBtn: string;
  parsingWait: string;
  trySamplesLabel: string;
  micPermissionDenied: string;
  startRecording: string;
  stopAndParse: string;
  cancel: string;
  closeBtn: string;
  editBtn: string;
  sortFilterBtn: string;
  maxSecondsLabel: string;
  noKeyNotice: string;
  unclearSpeechHint: string;

  // Screen: Confirm (#/confirm)
  confirmTitle: string;
  heardPrefix: string;
  customerLabel: string;
  totalLabel: string;
  listenAgain: string;
  playingAudio: string;
  tapLineToEdit: string;
  saveYesBtn: string;
  speakAgainBtn: string;
  voiceConfirmBtn: string;
  voiceConfirmFallbackPrompt: string;
  addItemBtn: string;
  itemNameLabel: string;
  qtyLabel: string;
  priceLabel: string;
  saveItemBtn: string;
  deleteItemBtn: string;
  savedSaleToast: string;
  discardedSaleToast: string;

  // Screen: Reminders (#/reminders)
  back: string;
  whoOwesMeTitle: string;
  totalPendingLabel: string;
  peoplePendingSuffix: string;
  udhaarPercentPrefix: string;
  cashPercentPrefix: string;
  daysPendingSuffix: string;
  remindBtn: string;
  remindedBtn: string;
  gotPaidBtn: string;
  sendAllBtn: string;
  whatsappRemindToast: string;
  sortHighest: string;
  sortOldest: string;
  sortName: string;
  searchCustomersPlaceholder: string;
  settleTitle: string;
  recordPaymentBtn: string;
  fullAmountBtn: string;
  paymentRecordedToast: string;
  noPendingMessage: string;

  // Screen: Customer Voice Note (#/note)
  voiceBillTitle: string;
  customerAudioEyebrow: string;
  playBtn: string;
  pauseBtn: string;
  totalBillLabel: string;
  sendBillWhatsAppBtn: string;
  newVoiceOrderBtn: string;
  uploadAudioBtn: string;
  whatsappBillSentToast: string;
  whatsappPreviewTitle: string;
  copyReceiptBtn: string;
  openWhatsAppBtn: string;
  confirmSendSaveBtn: string;
  copiedToast: string;
  newCustomerOrderPlaceholder: string;
  parseCustomerOrderBtn: string;
  upiLinkIncludedLabel: string;
  notInPriceListBadge: string;
}

export const translations: Record<Language, Translations> = {
  ta: {
    homeBtn: 'முகப்பு',

    signupTitle: 'வரவேற்கிறோம்',
    signupSubtitle: 'உங்கள் கடை கணக்கைத் தொடங்க விவரங்களைப் பதிவு செய்யுங்கள்.',
    languageLabel: 'மொழி',
    ownerNameLabel: 'உரிமையாளர் பெயர்',
    ownerNamePlaceholder: 'எ.கா: முருகன்',
    shopNameLabel: 'கடையின் பெயர்',
    shopNamePlaceholder: 'எ.கா: முருகன் ஸ்டோர்ஸ்',
    mobileOptionalLabel: 'மொபைல் எண் (விருப்பம்)',
    mobilePlaceholder: 'எ.கா: 9876543210',
    upiOptionalLabel: 'யுபிஐ முகவரி (விருப்பம்)',
    upiPlaceholder: 'எ.கா: murugan@oksbi',
    createShopBtn: 'என் கடையை உருவாக்கு',
    addPhoneUpiBtn: 'போன் மற்றும் யுபிஐ சேர்க்க (விருப்பம்)',
    savedOnlyDeviceNotice: 'இந்த சாதனத்தில் மட்டுமே சேமிக்கப்படும்.',
    signupValidationError: 'உரிமையாளர் பெயர் மற்றும் கடையின் பெயரை உள்ளிடவும்.',

    voiceLedgerBtn: 'குரல் கணக்கு',
    remindersHubBtn: 'நினைவூட்டல்கள்',
    shopProfileBtn: 'கடை விவரம்',

    profileTitle: 'கடை விவரம்',
    ownerDetailsTitle: 'உரிமையாளர் மற்றும் கடை விவரம்',
    priceListHeading: 'பொருட்களின் விலை பட்டியல்',
    perUnitPrefix: '₹ /',
    perUnitWord: 'ஒரு',
    saveProfileBtn: 'சேமி',
    profileSavedToast: 'கடை விவரமும் விலைகளும் சேமிக்கப்பட்டன!',
    savedLine: 'சேமிக்கப்பட்டது',
    priceValidationError: 'அனைத்து விலைகளும் 0 விட அதிகமான எண்ணாக இருக்க வேண்டும்.',
    resetDemoBtn: 'மாதிரி தரவை மீட்டமை',
    resetDemoConfirmText: 'மாதிரி பதிவுகள், 5 வாடிக்கையாளர்கள் மற்றும் இயல்புநிலை விலைகளை மீட்டமைக்கவா?',
    resetDemoConfirmBtn: 'ஆம், மீட்டமை',
    resetDemoDoneToast: 'மாதிரி தரவு மீட்டமைக்கப்பட்டது!',

    dailyLedgerSubtitle: 'தினசரி கணக்கு ஏடு',
    todayEyebrow: 'இன்று',
    homeHeroLine1: 'விற்பனையைச் சொல்லுங்கள்.',
    homeHeroLine2: 'நாங்கள் குறித்துக் கொள்வோம்.',
    cashLabel: 'ரொக்கம்',
    udhaarLabel: 'உதார்',
    tapToSpeakSale: 'தொட்டு விற்பனையைச் சொல்லுங்கள்',
    listeningNow: 'கேட்கிறது... பேசுங்கள்',
    tapToStop: 'நிறுத்தத் தொடவும்',
    whoOwesMeCta: 'யாருக்கு பாக்கி?',
    last3EntriesHeading: 'கடைசி 3 பதிவுகள்',
    pendingStatus: 'நிலுவை',
    receivedStatus: 'வரவு',
    upiStatus: 'யுபிஐ வரவு',
    cashMode: 'ரொக்கம்',
    udhaarMode: 'உதார்',
    upiMode: 'யுபிஐ',
    justNow: 'இப்போது',
    whatsappVoiceBillShortcut: 'வாட்ஸ்அப் குரல் பில்',
    editSetupLabel: 'கடை அமைப்பு',

    voiceCaptureTitle: 'விற்பனை அல்லது கேள்வி சொல்லுங்கள்',
    voiceCaptureSubtitle: 'மைக் மூலம் 15 வினாடிக்குள் பேசவும் அல்லது கீழே தட்டச்சு செய்யவும்',
    typeOrSpeakPlaceholder: 'எ.கா: முருகன் அண்ணன் ரெண்டு கிலோ அரிசி ஒரு எண்ணெய் கடன்',
    parseWithAiBtn: 'கணக்கில் எடு',
    parsingWait: 'கணக்கிடுகிறது...',
    trySamplesLabel: 'சோதனை வாக்கியங்கள்:',
    micPermissionDenied: 'மைக் அணுகல் இல்லை. கீழே தட்டச்சு செய்யலாம் அல்லது மாதிரியைத் தேர்ந்தெடுக்கலாம்.',
    startRecording: 'பேசத் தொடங்கு',
    stopAndParse: 'நிறுத்தி கணக்கிடு',
    cancel: 'ரத்து',
    closeBtn: 'மூடு',
    editBtn: 'மாற்று',
    sortFilterBtn: 'வரிசை',
    maxSecondsLabel: 'அதிகபட்சம் 15 வினாடி',
    noKeyNotice: 'சாவி அமைக்கப்படவில்லை — கீழே தட்டச்சு செய்யலாம்.',
    unclearSpeechHint: 'தெளிவாகக் கேட்கவில்லை, தயவுசெய்து மீண்டும் சொல்லுங்கள்.',

    confirmTitle: 'கணக்கு உறுதிப்படுத்தல்',
    heardPrefix: 'கேட்டது:',
    customerLabel: 'வாடிக்கையாளர்',
    totalLabel: 'மொத்தம்',
    listenAgain: 'மீண்டும் கேட்க',
    playingAudio: 'ஒலிக்கிறது...',
    tapLineToEdit: 'மாற்ற விரும்பும் வரியைத் தொடவும்',
    saveYesBtn: 'ஆம், சேமிக்கவும்',
    speakAgainBtn: 'மீண்டும் பேச',
    voiceConfirmBtn: 'மைக் தொட்டு "ஆம்" சொல்லவும்',
    voiceConfirmFallbackPrompt: 'சாதனத்தில் தமிழ் குரல் இல்லை — மைக் தொட்டு "ஆம்" சொல்லவும், அல்லது சேமிக்கவும்',
    addItemBtn: 'பொருள் சேர்க்க',
    itemNameLabel: 'பொருள் பெயர்',
    qtyLabel: 'அளவு',
    priceLabel: 'விலை (₹)',
    saveItemBtn: 'சேமி',
    deleteItemBtn: 'நீக்கு',
    savedSaleToast: 'கணக்கு வெற்றிகரமாக சேமிக்கப்பட்டது!',
    discardedSaleToast: 'பதிவு ரத்து செய்யப்பட்டது',

    back: 'பின்னால்',
    whoOwesMeTitle: 'யாருக்கு பாக்கி?',
    totalPendingLabel: 'மொத்த பாக்கி',
    peoplePendingSuffix: 'நபர்கள் நிலுவை',
    udhaarPercentPrefix: 'பாக்கி',
    cashPercentPrefix: 'வரவு',
    daysPendingSuffix: 'நாட்கள் பாக்கி',
    remindBtn: 'நினைவூட்டு',
    remindedBtn: 'அனுப்பியது',
    gotPaidBtn: 'பணம் வந்தது',
    sendAllBtn: 'அனைவருக்கும் நினைவூட்டு',
    whatsappRemindToast: 'வாட்ஸ்அப் நினைவூட்டல் தயாரானது!',
    sortHighest: 'அதிக பாக்கி',
    sortOldest: 'பழைய பாக்கி',
    sortName: 'பெயர் வரிசை',
    searchCustomersPlaceholder: 'வாடிக்கையாளர் பெயர் தேடு...',
    settleTitle: 'பாக்கி வரவு பதிவு',
    recordPaymentBtn: 'வரவு சேமிக்கவும்',
    fullAmountBtn: 'முழு பாக்கி',
    paymentRecordedToast: 'பாக்கி வரவு பதிவு செய்யப்பட்டது!',
    noPendingMessage: 'எந்த பாக்கியும் நிலுவையில் இல்லை!',

    voiceBillTitle: 'வாட்ஸ்அப் குரல் பில்',
    customerAudioEyebrow: 'வாடிக்கையாளர் ஆடியோ',
    playBtn: 'கேட்க',
    pauseBtn: 'நிறுத்து',
    totalBillLabel: 'மொத்த பில்',
    sendBillWhatsAppBtn: 'வாட்ஸ்அப்பில் பில் அனுப்ப',
    newVoiceOrderBtn: 'புதிய ஆர்டர்',
    uploadAudioBtn: 'ஆடியோ பதிவேற்று',
    whatsappBillSentToast: 'வாட்ஸ்அப் பில் தயாராகி கணக்கில் சேர்க்கப்பட்டது!',
    whatsappPreviewTitle: 'வாட்ஸ்அப் பில் முன்னோட்டம்',
    copyReceiptBtn: 'நகலெடு',
    openWhatsAppBtn: 'வாட்ஸ்அப்பில் திற',
    confirmSendSaveBtn: 'அனுப்பி சேமிக்கவும்',
    copiedToast: 'பில் விவரம் நகலெடுக்கப்பட்டது!',
    newCustomerOrderPlaceholder: 'வாடிக்கையாளர் குரல் செய்தியைப் பேசவும் அல்லது தட்டச்சு செய்யவும்...',
    parseCustomerOrderBtn: 'பில் உருவாக்கு',
    upiLinkIncludedLabel: 'யுபிஐ பணம் செலுத்தும் இணைப்பு சேர்க்கப்பட்டுள்ளது',
    notInPriceListBadge: 'விலைப் பட்டியலில் இல்லை',
  },
  hi: {
    homeBtn: 'होम',

    signupTitle: 'स्वागत है',
    signupSubtitle: 'अपना दुकान खाता शुरू करने के लिए विवरण भरें।',
    languageLabel: 'भाषा',
    ownerNameLabel: 'मालिक का नाम',
    ownerNamePlaceholder: 'उदा: मुरुगन',
    shopNameLabel: 'दुकान का नाम',
    shopNamePlaceholder: 'उदा: मुरुगन स्टोर्स',
    mobileOptionalLabel: 'मोबाइल नंबर (वैकल्पिक)',
    mobilePlaceholder: 'उदा: 9876543210',
    upiOptionalLabel: 'यूपीआई आईडी (वैकल्पिक)',
    upiPlaceholder: 'उदा: murugan@oksbi',
    createShopBtn: 'मेरी दुकान बनाएं',
    addPhoneUpiBtn: 'फ़ोन और यूपीआई जोड़ें (वैकल्पिक)',
    savedOnlyDeviceNotice: 'केवल इस डिवाइस पर सेव किया जाएगा।',
    signupValidationError: 'मालिक का नाम और दुकान का नाम दर्ज करें।',

    voiceLedgerBtn: 'वॉइस खाता',
    remindersHubBtn: 'याद दिलाएं',
    shopProfileBtn: 'दुकान प्रोफ़ाइल',

    profileTitle: 'दुकान प्रोफ़ाइल',
    ownerDetailsTitle: 'मालिक और दुकान का विवरण',
    priceListHeading: 'सामान की मूल्य सूची',
    perUnitPrefix: '₹ /',
    perUnitWord: 'प्रति',
    saveProfileBtn: 'सेव करें',
    profileSavedToast: 'दुकान विवरण और भाव सेव हो गए!',
    savedLine: 'सेव हो गया',
    priceValidationError: 'सभी कीमतें 0 से अधिक संख्या होनी चाहिए।',
    resetDemoBtn: 'डेमो डेटा रीसेट करें',
    resetDemoConfirmText: 'क्या डेमो प्रविष्टियाँ, 5 ग्राहक और मूल कीमतें वापस लाएँ?',
    resetDemoConfirmBtn: 'हाँ, रीसेट करें',
    resetDemoDoneToast: 'डेमो डेटा रीसेट हो गया!',

    dailyLedgerSubtitle: 'दैनिक खाता बही',
    todayEyebrow: 'आज',
    homeHeroLine1: 'बिक्री बोलिए।',
    homeHeroLine2: 'हम हिसाब लिख लेंगे।',
    cashLabel: 'नकद',
    udhaarLabel: 'उधार',
    tapToSpeakSale: 'टच करें और बिक्री बोलें',
    listeningNow: 'सुन रहा है... बोलिए',
    tapToStop: 'रोकने के लिए टच करें',
    whoOwesMeCta: 'किसका उधार बाकी है?',
    last3EntriesHeading: 'पिछली 3 प्रविष्टियाँ',
    pendingStatus: 'बाकी',
    receivedStatus: 'जमा',
    upiStatus: 'यूपीआई जमा',
    cashMode: 'नकद',
    udhaarMode: 'उधार',
    upiMode: 'यूपीआई',
    justNow: 'अभी',
    whatsappVoiceBillShortcut: 'व्हाट्सएप वॉइस बिल',
    editSetupLabel: 'दुकान सेटिंग',

    voiceCaptureTitle: 'बिक्री बोलें या सवाल पूछें',
    voiceCaptureSubtitle: 'माइक से 15 सेकंड बोलें या नीचे टाइप करें',
    typeOrSpeakPlaceholder: 'उदा: मुरुगन भैया दो किलो चावल एक तेल उधार',
    parseWithAiBtn: 'बिल बनाएं',
    parsingWait: 'हिसाब बन रहा है...',
    trySamplesLabel: 'परीक्षण वाक्य:',
    micPermissionDenied: 'माइक उपलब्ध नहीं है। नीचे लिखें या उदाहरण चुनें।',
    startRecording: 'बोलना शुरू करें',
    stopAndParse: 'रोकें और हिसाब बनाएं',
    cancel: 'रद्द करें',
    closeBtn: 'बंद करें',
    editBtn: 'बदलें',
    sortFilterBtn: 'क्रम',
    maxSecondsLabel: 'अधिकतम 15 सेकंड',
    noKeyNotice: 'कुंजी सेट नहीं है — नीचे टाइप करके दर्ज करें।',
    unclearSpeechHint: 'साफ सुनाई नहीं दिया, कृपया दोबारा बोलें।',

    confirmTitle: 'बिल की पुष्टि करें',
    heardPrefix: 'सुना गया:',
    customerLabel: 'ग्राहक',
    totalLabel: 'कुल राशि',
    listenAgain: 'दोबारा सुनें',
    playingAudio: 'बोल रहा है...',
    tapLineToEdit: 'बदलने के लिए किसी भी लाइन को टच करें',
    saveYesBtn: 'हाँ, सेव करें',
    speakAgainBtn: 'दोबारा बोलें',
    voiceConfirmBtn: 'माइक दबाकर "हाँ" बोलें',
    voiceConfirmFallbackPrompt: 'डिवाइस पर हिंदी आवाज़ नहीं है — माइक दबाकर "हाँ" बोलें या सेव दबाएं',
    addItemBtn: 'सामान जोड़ें',
    itemNameLabel: 'सामान का नाम',
    qtyLabel: 'मात्रा',
    priceLabel: 'कीमत (₹)',
    saveItemBtn: 'सेव',
    deleteItemBtn: 'हटाएं',
    savedSaleToast: 'बिक्री सफलतापूर्वक सेव हो गई!',
    discardedSaleToast: 'बिल रद्द किया गया',

    back: 'पीछे',
    whoOwesMeTitle: 'किसका उधार बाकी है?',
    totalPendingLabel: 'कुल बाकी उधार',
    peoplePendingSuffix: 'ग्राहक बाकी',
    udhaarPercentPrefix: 'बाकी',
    cashPercentPrefix: 'नकद',
    daysPendingSuffix: 'दिन से बाकी',
    remindBtn: 'याद दिलाएं',
    remindedBtn: 'भेजा गया',
    gotPaidBtn: 'पैसे मिले',
    sendAllBtn: 'सभी को याद दिलाएं',
    whatsappRemindToast: 'व्हाट्सएप रिमाइंडर तैयार है!',
    sortHighest: 'सबसे ज्यादा बाकी',
    sortOldest: 'सबसे पुराना बाकी',
    sortName: 'नाम के अनुसार',
    searchCustomersPlaceholder: 'ग्राहक का नाम खोजें...',
    settleTitle: 'उधार वसूली दर्ज करें',
    recordPaymentBtn: 'जमा सेव करें',
    fullAmountBtn: 'पूरा बाकी',
    paymentRecordedToast: 'भुगतान खाते में दर्ज हो गया!',
    noPendingMessage: 'किसी ग्राहक का उधार बाकी नहीं है!',

    voiceBillTitle: 'व्हाट्सएप वॉइस बिल',
    customerAudioEyebrow: 'ग्राहक ऑडियो',
    playBtn: 'सुनें',
    pauseBtn: 'रोकें',
    totalBillLabel: 'कुल बिल',
    sendBillWhatsAppBtn: 'व्हाट्सएप पर बिल भेजें',
    newVoiceOrderBtn: 'नया ऑर्डर',
    uploadAudioBtn: 'ऑडियो अपलोड करें',
    whatsappBillSentToast: 'व्हाट्सएप बिल तैयार और सेव किया गया!',
    whatsappPreviewTitle: 'व्हाट्सएप बिल प्रीव्यू',
    copyReceiptBtn: 'कॉपी करें',
    openWhatsAppBtn: 'व्हाट्सएप खोलें',
    confirmSendSaveBtn: 'भेजें और सेव करें',
    copiedToast: 'बिल विवरण कॉपी हो गया!',
    newCustomerOrderPlaceholder: 'ग्राहक का वॉइस ऑर्डर बोलें या लिखें...',
    parseCustomerOrderBtn: 'बिल तैयार करें',
    upiLinkIncludedLabel: 'यूपीआई पेमेंट लिंक शामिल है',
    notInPriceListBadge: 'मूल्य सूची में नहीं है',
  },
  en: {
    homeBtn: 'Home',

    signupTitle: 'Welcome',
    signupSubtitle: 'Enter your details once to start your shop ledger.',
    languageLabel: 'Language',
    ownerNameLabel: 'Owner name',
    ownerNamePlaceholder: 'e.g. Murugan',
    shopNameLabel: 'Shop name',
    shopNamePlaceholder: 'e.g. Murugan Stores',
    mobileOptionalLabel: 'Mobile number (optional)',
    mobilePlaceholder: 'e.g. 9876543210',
    upiOptionalLabel: 'UPI ID (optional)',
    upiPlaceholder: 'e.g. murugan@oksbi',
    createShopBtn: 'Create my shop',
    addPhoneUpiBtn: 'Add phone and UPI (optional)',
    savedOnlyDeviceNotice: 'Saved only on this device.',
    signupValidationError: 'Please enter both owner name and shop name.',

    voiceLedgerBtn: 'Voice ledger',
    remindersHubBtn: 'Reminders',
    shopProfileBtn: 'Shop profile',

    profileTitle: 'Shop profile',
    ownerDetailsTitle: 'Owner & shop details',
    priceListHeading: 'Shop price list',
    perUnitPrefix: '₹ /',
    perUnitWord: 'per',
    saveProfileBtn: 'Save',
    profileSavedToast: 'Shop profile and prices saved!',
    savedLine: 'Saved',
    priceValidationError: 'All prices must be numbers greater than 0.',
    resetDemoBtn: 'Reset demo data',
    resetDemoConfirmText: 'Restore sample entries, 5 customers, and default prices?',
    resetDemoConfirmBtn: 'Yes, reset',
    resetDemoDoneToast: 'Demo data restored!',

    dailyLedgerSubtitle: 'Daily Shop Ledger',
    todayEyebrow: 'TODAY',
    homeHeroLine1: 'Speak your sale.',
    homeHeroLine2: 'We will write it down.',
    cashLabel: 'Cash',
    udhaarLabel: 'Udhaar',
    tapToSpeakSale: 'Tap and say the sale',
    listeningNow: 'Listening... tap to stop',
    tapToStop: 'Tap to stop',
    whoOwesMeCta: 'Who owes me?',
    last3EntriesHeading: 'LAST 3 ENTRIES',
    pendingStatus: 'Pending',
    receivedStatus: 'Paid',
    upiStatus: 'UPI paid',
    cashMode: 'Cash',
    udhaarMode: 'Udhaar',
    upiMode: 'UPI',
    justNow: 'Just now',
    whatsappVoiceBillShortcut: 'Customer voice note',
    editSetupLabel: 'Shop Setup',

    voiceCaptureTitle: 'Speak Sale or Ask Ledger',
    voiceCaptureSubtitle: 'Tap mic (up to 15 s) or type below',
    typeOrSpeakPlaceholder: 'e.g. Murugan, 2 kilo rice, 1 oil packet, credit',
    parseWithAiBtn: 'Understand Entry',
    parsingWait: 'Understanding...',
    trySamplesLabel: 'Sample entries:',
    micPermissionDenied: 'Microphone unavailable. Type below or pick a test phrase.',
    startRecording: 'Start Speaking',
    stopAndParse: 'Stop & Understand',
    cancel: 'Cancel',
    closeBtn: 'Close',
    editBtn: 'Edit',
    sortFilterBtn: 'Sort',
    maxSecondsLabel: 'Up to 15s',
    noKeyNotice: 'API key not set — typed entry still works.',
    unclearSpeechHint: 'I could not hear clearly, please say it again',

    confirmTitle: 'Confirm Entry',
    heardPrefix: 'I heard:',
    customerLabel: 'CUSTOMER',
    totalLabel: 'TOTAL',
    listenAgain: 'Listen again',
    playingAudio: 'Playing...',
    tapLineToEdit: 'Tap any line to fix',
    saveYesBtn: 'Yes, save',
    speakAgainBtn: 'Say again',
    voiceConfirmBtn: 'Tap mic and say yes',
    voiceConfirmFallbackPrompt: 'Tap the mic and say yes, or tap Save',
    addItemBtn: 'Add Item',
    itemNameLabel: 'Item Name',
    qtyLabel: 'Qty / Unit',
    priceLabel: 'Amount (₹)',
    saveItemBtn: 'Save',
    deleteItemBtn: 'Remove',
    savedSaleToast: 'Entry saved to ledger!',
    discardedSaleToast: 'Entry discarded',

    back: 'Back',
    whoOwesMeTitle: 'Who owes me?',
    totalPendingLabel: 'TOTAL PENDING',
    peoplePendingSuffix: 'customers pending',
    udhaarPercentPrefix: 'Pending',
    cashPercentPrefix: 'Collected',
    daysPendingSuffix: 'days overdue',
    remindBtn: 'Remind',
    remindedBtn: 'Sent',
    gotPaidBtn: 'Got paid',
    sendAllBtn: 'Remind everyone',
    whatsappRemindToast: 'WhatsApp reminder prepared!',
    sortHighest: 'Highest Due',
    sortOldest: 'Oldest Due',
    sortName: 'By Name',
    searchCustomersPlaceholder: 'Search customer name...',
    settleTitle: 'Got paid',
    recordPaymentBtn: 'Save payment',
    fullAmountBtn: 'Full balance',
    paymentRecordedToast: 'Payment recorded in ledger!',
    noPendingMessage: 'All customer balances are settled!',

    voiceBillTitle: 'Customer voice note',
    customerAudioEyebrow: 'CUSTOMER AUDIO',
    playBtn: 'Play',
    pauseBtn: 'Pause',
    totalBillLabel: 'Total Bill',
    sendBillWhatsAppBtn: 'Send bill on WhatsApp',
    newVoiceOrderBtn: 'New note',
    uploadAudioBtn: 'Upload voice note',
    whatsappBillSentToast: 'WhatsApp bill prepared & saved!',
    whatsappPreviewTitle: 'WhatsApp Bill Preview',
    copyReceiptBtn: 'Copy Text',
    openWhatsAppBtn: 'Open WhatsApp',
    confirmSendSaveBtn: 'Mark Sent & Save',
    copiedToast: 'Bill copied to clipboard!',
    newCustomerOrderPlaceholder: 'Paste or type a customer WhatsApp voice note...',
    parseCustomerOrderBtn: 'Build Draft Bill',
    upiLinkIncludedLabel: 'Includes merchant UPI payment link',
    notInPriceListBadge: 'Not in price list',
  },
};

export const DEFAULT_SHOP_NAMES: Record<Language, string> = {
  ta: 'ஸ்ரீ முருகன் மளிகை',
  hi: 'श्री मुरुगन किराना स्टोर',
  en: 'Sri Murugan Grocery',
};

export const SAMPLE_VOICE_PROMPTS: Record<Language, string[]> = {
  ta: [
    'முருகன் அண்ணன் ரெண்டு கிலோ அரிசி ஒரு எண்ணெய் கடன்',
    'யாருக்கு பாக்கி?',
    'இன்றைய மொத்தம் எவ்வளவு?',
  ],
  hi: [
    'मुरुगन भैया दो किलो चावल एक तेल उधार',
    'किसका उधार बाकी है?',
    'आज की कुल बिक्री कितनी है?',
  ],
  en: [
    'Murugan, 2 kilo rice, 1 oil packet, credit',
    'Who owes me?',
    "What is today's total?",
  ],
};

export const SAMPLE_CUSTOMER_VOICE_ORDERS: Record<
  Language,
  { customerName: string; transcript: string }[]
> = {
  ta: [
    {
      customerName: 'பிரியா அக்கா',
      transcript: 'அண்ணே, 2 கிலோ கோதுமை மாவு, அரை கிலோ பருப்பு, 1 டீ தூள், 1 சோப்பு அனுப்புங்க',
    },
    {
      customerName: 'லட்சுமி அம்மா',
      transcript: 'தம்பி 1 கிலோ அரிசி, 2 கிலோ சர்க்கரை, 2 பால் அனுப்புங்க',
    },
  ],
  hi: [
    {
      customerName: 'प्रिया दीदी',
      transcript: 'भैया 2 किलो आटा, आधा किलो दाल, 1 चाय पत्ती और 1 साबुन भेज दो',
    },
    {
      customerName: 'अनीता भाभी',
      transcript: '1 किलो चावल, 2 किलो चीनी और 1 किलो नमक लिख लेना',
    },
  ],
  en: [
    {
      customerName: 'Priya Akka',
      transcript: 'Anna please pack 2 kg atta, half kg dal, 1 tea packet, and 1 soap',
    },
    {
      customerName: 'Lakshmi Amma',
      transcript: 'Send 1 kg rice, 2 kg sugar, and 2 milk packets',
    },
  ],
};

