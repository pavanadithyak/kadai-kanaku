export type Language = 'ta' | 'hi' | 'en';

export type ScreenId =
  | 'signup'
  | 'home'
  | 'ledger'
  | 'reminders'
  | 'profile'
  | 'confirm'
  | 'voice-note';

export type PaymentMode = 'cash' | 'upi' | 'credit';

export type VoiceIntent = 'entry' | 'yes' | 'no' | 'owes' | 'total' | 'unclear';

export interface BillItem {
  id: string;
  name: string;
  label: string;
  qty: number;
  unit: string;
  unitLabel: string;
  rate: number;
  amount: number;
  notInPriceList?: boolean;
}

export interface PriceListItem {
  id: string;
  rate: number;
  defaultUnit: string;
  labels: Record<Language, string>;
  unitLabels: Record<Language, string>;
  aliases: string[];
}

export interface ShopProfile {
  ownerName: string;
  shopName: string;
  mobileNumber: string;
  upiId: string;
  language: Language;
  createdAt: string;
  updatedAt: string;
}

export interface ProfileResponse {
  exists: boolean;
  profile: ShopProfile | null;
  prices: PriceListItem[];
  summary?: SummaryResponse;
}

export interface LedgerEntry {
  id: string;
  timestamp: string;
  customer: string;
  items: BillItem[];
  total: number;
  payment: PaymentMode;
  transcript?: string;
  voiceNoteId?: string;
  relativeTimeLabel?: Record<Language, string>;
}

export interface CustomerBalance {
  id: string;
  customer: string;
  displayName: Record<Language, string>;
  amount: number;
  daysPending: number;
  lastRemindedAt?: number;
}

export interface CustomerVoiceNote {
  id: string;
  customerName: string;
  transcript: string;
  items: BillItem[];
  sentOnWhatsApp?: boolean;
  createdAt: number;
}

export interface DraftBill {
  transcript: string;
  customer: string;
  payment: PaymentMode;
  items: BillItem[];
  say: string;
  sourceScreen: 'ledger' | 'home';
  usedFallback?: boolean;
}

export interface AppConfig {
  hasKey: boolean;
  model: string;
  hasUpi: boolean;
  upiId: string;
}

export interface SummaryResponse {
  shopName: string;
  language: Language;
  setupCompleted?: boolean;
  cashTotal: number;
  upiTotal: number;
  creditTotal: number;
  todayTotal: number;
  totalPendingUdhaar: number;
  entries: LedgerEntry[];
  balances: CustomerBalance[];
  voiceNotes: CustomerVoiceNote[];
  priceList?: PriceListItem[];
}

export interface VoiceApiResponse {
  transcript: string;
  intent: VoiceIntent;
  entry: {
    customer: string;
    items: BillItem[];
    total: number;
    payment: PaymentMode;
  } | null;
  unknownItems?: string[];
  say: string;
  usedFallback?: boolean;
}
