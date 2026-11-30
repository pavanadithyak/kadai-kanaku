import defaultPricesRaw from '../../prices.json';
import {
  interpretVoiceTurnLocally,
  parseWithRulesWithList,
  priceItemsWithList,
} from '../../shared/ledgerParser';
import {
  AppConfig,
  BillItem,
  CustomerVoiceNote,
  Language,
  PaymentMode,
  PriceListItem,
  ProfileResponse,
  ShopProfile,
  SummaryResponse,
  VoiceApiResponse,
} from '../types';

const SNAPSHOT_KEY = 'kadai_offline_snapshot_v1';
const QUEUE_KEY = 'kadai_offline_queue_v1';

const DEFAULT_PRICES = defaultPricesRaw as PriceListItem[];

export interface OfflineSnapshot {
  config: AppConfig;
  profile: ShopProfile | null;
  prices: PriceListItem[];
  summary: SummaryResponse;
}

export type OfflineMutation =
  | {
      type: 'save_entry';
      payload: {
        customer: string;
        items: BillItem[];
        payment: PaymentMode;
        transcript?: string;
      };
    }
  | {
      type: 'settle_customer';
      payload: {
        customerId: string;
        paidAmount: number;
        payment: PaymentMode;
        label: string;
      };
    }
  | {
      type: 'create_voice_note';
      payload: {
        localId: string;
        text: string;
        customerName?: string;
        lang: Language;
      };
    }
  | {
      type: 'update_voice_note';
      payload: {
        id: string;
        items: BillItem[];
      };
    }
  | {
      type: 'send_voice_note';
      payload: {
        id: string;
      };
    }
  | {
      type: 'update_settings';
      payload: {
        shopName?: string;
        language?: Language;
        setupCompleted?: boolean;
      };
    }
  | {
      type: 'create_profile';
      payload: {
        ownerName: string;
        shopName: string;
        mobileNumber?: string;
        upiId?: string;
        language: Language;
      };
    }
  | {
      type: 'update_profile';
      payload: {
        ownerName: string;
        shopName: string;
        mobileNumber?: string;
        upiId?: string;
        language: Language;
        prices?: Array<{ id: string; rate: number }>;
      };
    };

function createDefaultSnapshot(): OfflineSnapshot {
  return {
    config: {
      hasKey: false,
      model: 'gemini-4-hydrogen',
      hasUpi: false,
      upiId: '',
    },
    profile: null,
    prices: structuredClone(DEFAULT_PRICES),
    summary: {
      shopName: 'ஸ்ரீ முருகன் மளிகை',
      language: 'ta',
      setupCompleted: false,
      cashTotal: 0,
      upiTotal: 0,
      creditTotal: 0,
      todayTotal: 0,
      totalPendingUdhaar: 0,
      entries: [],
      balances: [],
      voiceNotes: [],
      priceList: structuredClone(DEFAULT_PRICES),
    },
  };
}

export function readOfflineSnapshot(): OfflineSnapshot {
  if (typeof localStorage === 'undefined') {
    return createDefaultSnapshot();
  }
  try {
    const raw = localStorage.getItem(SNAPSHOT_KEY);
    if (!raw) return createDefaultSnapshot();
    const parsed = JSON.parse(raw) as Partial<OfflineSnapshot>;
    const base = createDefaultSnapshot();
    return {
      config: parsed.config ?? base.config,
      profile: parsed.profile ?? null,
      prices:
        Array.isArray(parsed.prices) && parsed.prices.length > 0
          ? parsed.prices
          : base.prices,
      summary: parsed.summary ?? base.summary,
    };
  } catch {
    return createDefaultSnapshot();
  }
}

export function writeOfflineSnapshot(snapshot: OfflineSnapshot): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(snapshot));
  } catch {
    // ignore quota errors
  }
}

export function cacheConfigSnapshot(config: AppConfig): void {
  const snap = readOfflineSnapshot();
  snap.config = config;
  writeOfflineSnapshot(snap);
}

export function cacheProfileSnapshot(profileRes: ProfileResponse): void {
  const snap = readOfflineSnapshot();
  snap.profile = profileRes.profile;
  if (Array.isArray(profileRes.prices) && profileRes.prices.length > 0) {
    snap.prices = profileRes.prices;
  }
  if (profileRes.summary) {
    snap.summary = profileRes.summary;
  }
  writeOfflineSnapshot(snap);
}

export function cacheSummarySnapshot(summary: SummaryResponse): void {
  const snap = readOfflineSnapshot();
  snap.summary = summary;
  if (Array.isArray(summary.priceList) && summary.priceList.length > 0) {
    snap.prices = summary.priceList;
  }
  writeOfflineSnapshot(snap);
}

export function readOfflineQueue(): OfflineMutation[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as OfflineMutation[]) : [];
  } catch {
    return [];
  }
}

export function writeOfflineQueue(queue: OfflineMutation[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
  } catch {
    // ignore quota errors
  }
}

export function enqueueOfflineMutation(mutation: OfflineMutation): void {
  const queue = readOfflineQueue();
  queue.push(mutation);
  writeOfflineQueue(queue);
}

export function getOfflineProfileResponse(): ProfileResponse {
  const snap = readOfflineSnapshot();
  return {
    exists: Boolean(snap.profile),
    profile: snap.profile,
    prices: snap.prices,
    summary: snap.summary,
  };
}

export function runOfflineVoiceTurn(params: {
  text: string;
  lang: Language;
  pending?: boolean;
}): VoiceApiResponse {
  const snap = readOfflineSnapshot();
  const balances = snap.summary.balances
    .filter((b) => b.amount > 0)
    .sort((a, b) => b.amount - a.amount)
    .map((b) => ({
      customer: b.displayName[params.lang] || b.customer,
      amount: b.amount,
    }));

  return interpretVoiceTurnLocally({
    text: params.text,
    lang: params.lang,
    hasPending: Boolean(params.pending),
    priceList: snap.prices.length > 0 ? snap.prices : DEFAULT_PRICES,
    balances,
    cashTotal: snap.summary.cashTotal,
    upiTotal: snap.summary.upiTotal,
    creditTotal: snap.summary.creditTotal,
  });
}

export function saveEntryOffline(payload: {
  customer: string;
  items: BillItem[];
  payment: PaymentMode;
  transcript?: string;
}): { summary: SummaryResponse } {
  const snap = readOfflineSnapshot();
  const total = payload.items.reduce((sum, it) => sum + Math.round(Number(it.amount) || 0), 0);
  const customerName = (payload.customer || 'Walk-in Customer').trim();
  const validPayment: PaymentMode =
    payload.payment === 'credit' || payload.payment === 'upi' ? payload.payment : 'cash';

  const newEntry = {
    id: `entry-local-${Date.now()}`,
    timestamp: new Date().toISOString(),
    customer: customerName,
    items: payload.items,
    total,
    payment: validPayment,
    transcript: payload.transcript,
  };

  snap.summary.entries = [newEntry, ...snap.summary.entries];

  if (validPayment === 'credit' && total > 0) {
    snap.summary.creditTotal += total;
    const lowerCust = customerName.toLowerCase();
    const normalizeName = (s: string) => s.split('(')[0].trim().toLowerCase();
    const existing = snap.summary.balances.find(
      (b) =>
        normalizeName(b.customer) === lowerCust ||
        Object.values(b.displayName).some((d) => normalizeName(d) === lowerCust)
    );
    if (existing) {
      existing.amount += total;
    } else {
      snap.summary.balances = [
        {
          id: `cust-local-${Date.now()}`,
          customer: customerName,
          displayName: { ta: customerName, hi: customerName, en: customerName },
          amount: total,
          daysPending: 0,
        },
        ...snap.summary.balances,
      ];
    }
  } else if (validPayment === 'upi') {
    snap.summary.cashTotal += total;
    snap.summary.upiTotal += total;
  } else {
    snap.summary.cashTotal += total;
  }

  snap.summary.todayTotal = snap.summary.cashTotal + snap.summary.creditTotal;
  snap.summary.totalPendingUdhaar = snap.summary.balances.reduce(
    (sum, b) => sum + Math.max(0, b.amount),
    0
  );

  writeOfflineSnapshot(snap);
  enqueueOfflineMutation({ type: 'save_entry', payload });
  return { summary: snap.summary };
}

export function settleCustomerOffline(
  customerId: string,
  paidAmount: number,
  payment: PaymentMode,
  label: string
): { summary: SummaryResponse } {
  const snap = readOfflineSnapshot();
  const target = snap.summary.balances.find((b) => b.id === customerId);
  if (!target) {
    throw new Error('Customer not found.');
  }
  const amt = Math.max(1, Math.min(target.amount, Math.round(Number(paidAmount) || 0)));
  target.amount = Math.max(0, target.amount - amt);
  if (target.amount === 0) {
    snap.summary.balances = snap.summary.balances.filter((b) => b.id !== customerId);
  }

  const validPayment: PaymentMode = payment === 'upi' ? 'upi' : 'cash';
  snap.summary.cashTotal += amt;
  if (validPayment === 'upi') {
    snap.summary.upiTotal += amt;
  }
  snap.summary.todayTotal = snap.summary.cashTotal + snap.summary.creditTotal;
  snap.summary.totalPendingUdhaar = snap.summary.balances.reduce(
    (sum, b) => sum + Math.max(0, b.amount),
    0
  );

  snap.summary.entries = [
    {
      id: `pay-local-${Date.now()}`,
      timestamp: new Date().toISOString(),
      customer: target.displayName[snap.summary.language] || target.customer,
      total: amt,
      payment: validPayment,
      items: [
        {
          id: `pi-local-${Date.now()}`,
          name: 'repayment',
          label,
          qty: 1,
          unit: 'payment',
          unitLabel: '',
          rate: amt,
          amount: amt,
        },
      ],
    },
    ...snap.summary.entries,
  ];

  writeOfflineSnapshot(snap);
  enqueueOfflineMutation({
    type: 'settle_customer',
    payload: { customerId, paidAmount: amt, payment: validPayment, label },
  });
  return { summary: snap.summary };
}

export function createVoiceNoteOffline(payload: {
  text: string;
  customerName?: string;
  lang: Language;
}): { voiceNote: CustomerVoiceNote } {
  const snap = readOfflineSnapshot();
  const priceList = snap.prices.length > 0 ? snap.prices : DEFAULT_PRICES;
  const parsed = parseWithRulesWithList(payload.text, priceList, payload.lang, false);
  const { pricedItems } = priceItemsWithList(parsed.rawItems, priceList, payload.lang, {
    includeUnknownFlagged: true,
  });

  const resolvedName =
    (typeof payload.customerName === 'string' && payload.customerName.trim()) ||
    parsed.customer ||
    (payload.lang === 'ta' ? 'வாடிக்கையாளர்' : payload.lang === 'hi' ? 'ग्राहक' : 'Customer');

  const localId = `vn-local-${Date.now()}`;
  const note: CustomerVoiceNote = {
    id: localId,
    customerName: resolvedName,
    transcript: parsed.transcript,
    items: pricedItems,
    createdAt: Date.now(),
    sentOnWhatsApp: false,
  };
  snap.summary.voiceNotes = [note, ...snap.summary.voiceNotes];
  writeOfflineSnapshot(snap);
  enqueueOfflineMutation({
    type: 'create_voice_note',
    payload: {
      localId,
      text: payload.text,
      customerName: resolvedName,
      lang: payload.lang,
    },
  });
  return { voiceNote: note };
}

export function updateVoiceNoteItemsOffline(id: string, items: BillItem[]): { voiceNote: CustomerVoiceNote } {
  const snap = readOfflineSnapshot();
  const note = snap.summary.voiceNotes.find((v) => v.id === id);
  if (!note) {
    throw new Error('Voice note not found.');
  }
  note.items = items;
  writeOfflineSnapshot(snap);
  enqueueOfflineMutation({ type: 'update_voice_note', payload: { id, items } });
  return { voiceNote: note };
}

export function markVoiceNoteSentOffline(id: string): { summary: SummaryResponse } {
  const snap = readOfflineSnapshot();
  const note = snap.summary.voiceNotes.find((v) => v.id === id);
  if (!note) {
    throw new Error('Voice note not found.');
  }
  note.sentOnWhatsApp = true;
  const total = note.items.reduce((s, it) => s + it.amount, 0);
  snap.summary.entries = [
    {
      id: `wa-local-${Date.now()}`,
      timestamp: new Date().toISOString(),
      customer: note.customerName,
      total,
      payment: 'cash',
      transcript: note.transcript,
      voiceNoteId: note.id,
      items: note.items,
    },
    ...snap.summary.entries,
  ];
  snap.summary.cashTotal += total;
  snap.summary.todayTotal = snap.summary.cashTotal + snap.summary.creditTotal;
  writeOfflineSnapshot(snap);
  enqueueOfflineMutation({ type: 'send_voice_note', payload: { id } });
  return { summary: snap.summary };
}

export function createProfileOffline(payload: {
  ownerName: string;
  shopName: string;
  mobileNumber?: string;
  upiId?: string;
  language: Language;
}): ProfileResponse {
  const cleanOwner = payload.ownerName.trim();
  const cleanShop = payload.shopName.trim();
  if (!cleanOwner || !cleanShop) {
    const message =
      payload.language === 'ta'
        ? 'உரிமையாளர் பெயர் மற்றும் கடையின் பெயரை உள்ளிடவும்.'
        : payload.language === 'hi'
          ? 'मालिक का नाम और दुकान का नाम दर्ज करें।'
          : 'Please enter both owner name and shop name.';
    throw new Error(message);
  }

  const snap = readOfflineSnapshot();
  const now = new Date().toISOString();
  const profile: ShopProfile = {
    ownerName: cleanOwner,
    shopName: cleanShop,
    mobileNumber: (payload.mobileNumber || '').trim(),
    upiId: (payload.upiId || '').trim(),
    language: payload.language,
    createdAt: now,
    updatedAt: now,
  };
  snap.profile = profile;
  snap.summary.shopName = cleanShop;
  snap.summary.language = payload.language;
  snap.summary.setupCompleted = true;
  if (profile.upiId) {
    snap.config = { ...snap.config, hasUpi: true, upiId: profile.upiId };
  }
  writeOfflineSnapshot(snap);
  enqueueOfflineMutation({ type: 'create_profile', payload });
  return {
    exists: true,
    profile,
    prices: snap.prices,
    summary: snap.summary,
  };
}

export function updateProfileOffline(payload: {
  ownerName: string;
  shopName: string;
  mobileNumber?: string;
  upiId?: string;
  language: Language;
  prices?: Array<{ id: string; rate: number }>;
}): ProfileResponse {
  const cleanOwner = payload.ownerName.trim();
  const cleanShop = payload.shopName.trim();
  if (!cleanOwner || !cleanShop) {
    const message =
      payload.language === 'ta'
        ? 'உரிமையாளர் பெயர் மற்றும் கடையின் பெயரை உள்ளிடவும்.'
        : payload.language === 'hi'
          ? 'मालिक का नाम और दुकान का नाम दर्ज करें।'
          : 'Please enter both owner name and shop name.';
    throw new Error(message);
  }

  const snap = readOfflineSnapshot();
  const now = new Date().toISOString();
  const profile: ShopProfile = {
    ownerName: cleanOwner,
    shopName: cleanShop,
    mobileNumber: (payload.mobileNumber || '').trim(),
    upiId: (payload.upiId || '').trim(),
    language: payload.language,
    createdAt: snap.profile?.createdAt || now,
    updatedAt: now,
  };
  if (Array.isArray(payload.prices)) {
    const rateMap = new Map(payload.prices.map((p) => [p.id, p.rate]));
    snap.prices = snap.prices.map((item) => {
      const nextRate = rateMap.get(item.id);
      if (typeof nextRate === 'number' && Number.isFinite(nextRate) && nextRate > 0) {
        return { ...item, rate: Math.round(nextRate) };
      }
      return item;
    });
  }
  snap.profile = profile;
  snap.summary.shopName = cleanShop;
  snap.summary.language = payload.language;
  snap.summary.priceList = snap.prices;
  snap.config = {
    ...snap.config,
    hasUpi: Boolean(profile.upiId),
    upiId: profile.upiId,
  };
  writeOfflineSnapshot(snap);
  enqueueOfflineMutation({ type: 'update_profile', payload });
  return {
    exists: true,
    profile,
    prices: snap.prices,
    summary: snap.summary,
  };
}

export function updateSettingsOffline(payload: {
  shopName?: string;
  language?: Language;
  setupCompleted?: boolean;
}): void {
  const snap = readOfflineSnapshot();
  if (payload.shopName) snap.summary.shopName = payload.shopName;
  if (payload.language) snap.summary.language = payload.language;
  if (typeof payload.setupCompleted === 'boolean') {
    snap.summary.setupCompleted = payload.setupCompleted;
  }
  if (snap.profile) {
    snap.profile = {
      ...snap.profile,
      shopName: snap.summary.shopName,
      language: snap.summary.language,
      updatedAt: new Date().toISOString(),
    };
  }
  writeOfflineSnapshot(snap);
  enqueueOfflineMutation({ type: 'update_settings', payload });
}

export function resetDemoOffline(): { summary: SummaryResponse; prices: PriceListItem[] } {
  const snap = readOfflineSnapshot();
  const base = createDefaultSnapshot();
  snap.prices = structuredClone(DEFAULT_PRICES);
  snap.summary = {
    ...base.summary,
    shopName: snap.profile?.shopName || base.summary.shopName,
    language: snap.profile?.language || base.summary.language,
    setupCompleted: Boolean(snap.profile),
    priceList: snap.prices,
  };
  writeOfflineSnapshot(snap);
  writeOfflineQueue([]);
  return { summary: snap.summary, prices: snap.prices };
}
