import fs from 'fs';
import path from 'path';
import { Language, PaymentMode, PricedBillItem } from './catalog';

export interface StoredLedgerEntry {
  id: string;
  timestamp: string;
  customer: string;
  items: PricedBillItem[];
  total: number;
  payment: PaymentMode;
  transcript?: string;
  voiceNoteId?: string;
  relativeTimeLabel?: Record<Language, string>;
}

export interface StoredCustomerBalance {
  id: string;
  customer: string;
  displayName: Record<Language, string>;
  amount: number;
  daysPending: number;
  lastRemindedAt?: number;
}

export interface StoredVoiceNote {
  id: string;
  customerName: string;
  transcript: string;
  items: PricedBillItem[];
  sentOnWhatsApp?: boolean;
  createdAt: number;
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

export interface ShopDatabase {
  shopName: string;
  language: Language;
  setupCompleted: boolean;
  baseOpeningCash: number;
  baseOpeningCredit: number;
  entries: StoredLedgerEntry[];
  balances: StoredCustomerBalance[];
  voiceNotes: StoredVoiceNote[];
}

function getDataPaths() {
  const dataDir = process.env.KADAI_DATA_DIR
    ? path.resolve(process.env.KADAI_DATA_DIR)
    : path.resolve(process.cwd(), 'data');
  const dbPath = path.resolve(dataDir, 'db.json');
  const shopPath = path.resolve(dataDir, 'shop.json');
  return { dataDir, dbPath, shopPath };
}

const SEED_DB: ShopDatabase = {
  shopName: 'ஸ்ரீ முருகன் மளிகை',
  language: 'ta',
  setupCompleted: false,
  baseOpeningCash: 12846,
  baseOpeningCredit: 3035,
  entries: [
    {
      id: 'entry-1',
      timestamp: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
      customer: 'கார்த்திக் அண்ணா',
      total: 490,
      payment: 'credit',
      transcript: 'கார்த்திக் அண்ணாக்கு 5 கிலோ அரிசி, 1 பாக்கெட் எண்ணெய், 2 கிலோ உப்பு கடன்',
      relativeTimeLabel: {
        ta: '10 நிமிடம் முன்',
        hi: '10 मिनट पहले',
        en: '10 mins ago',
      },
      items: [
        { id: 'i1', name: 'rice', label: 'அரிசி', qty: 5, unit: 'kg', unitLabel: 'கிலோ', rate: 60, amount: 300 },
        { id: 'i2', name: 'oil', label: 'எண்ணெய்', qty: 1, unit: 'packet', unitLabel: 'பாக்கெட்', rate: 150, amount: 150 },
        { id: 'i3', name: 'salt', label: 'உப்பு', qty: 2, unit: 'kg', unitLabel: 'கிலோ', rate: 20, amount: 40 },
      ],
    },
    {
      id: 'entry-2',
      timestamp: new Date(Date.now() - 32 * 60 * 1000).toISOString(),
      customer: 'ரமேஷ் சேத்',
      total: 800,
      payment: 'cash',
      transcript: 'ரமேஷ் சேத் 5 கிலோ பருப்பு, 1 பாக்கெட் எண்ணெய் ரொக்கம்',
      relativeTimeLabel: {
        ta: '32 நிமிடம் முன்',
        hi: '32 मिनट पहले',
        en: '32 mins ago',
      },
      items: [
        { id: 'i4', name: 'dal', label: 'பருப்பு', qty: 5, unit: 'kg', unitLabel: 'கிலோ', rate: 130, amount: 650 },
        { id: 'i5', name: 'oil', label: 'எண்ணெய்', qty: 1, unit: 'packet', unitLabel: 'பாக்கெட்', rate: 150, amount: 150 },
      ],
    },
    {
      id: 'entry-3',
      timestamp: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
      customer: 'பிரியா அக்கா',
      total: 325,
      payment: 'cash',
      transcript: 'அண்ணே, 2 கிலோ கோதுமை மாவு, அரை கிலோ பருப்பு, 1 டீ தூள், 1 சோப்பு',
      voiceNoteId: 'vn-priya',
      relativeTimeLabel: {
        ta: '1 மணி முன்',
        hi: '1 घंटा पहले',
        en: '1 hr ago',
      },
      items: [
        { id: 'i6', name: 'atta', label: 'கோதுமை மாவு', qty: 2, unit: 'kg', unitLabel: 'கிலோ', rate: 50, amount: 100 },
        { id: 'i7', name: 'dal', label: 'பருப்பு', qty: 0.5, unit: 'kg', unitLabel: 'கிலோ', rate: 130, amount: 65 },
        { id: 'i8', name: 'tea', label: 'டீ தூள்', qty: 1, unit: 'packet', unitLabel: 'பாக்கெட்', rate: 120, amount: 120 },
        { id: 'i9', name: 'soap', label: 'சோப்பு', qty: 1, unit: 'piece', unitLabel: 'எண்ணம்', rate: 40, amount: 40 },
      ],
    },
  ],
  balances: [
    {
      id: 'cust-1',
      customer: 'Suresh Kumar',
      displayName: {
        ta: 'சுரேஷ் குமார்',
        hi: 'सुरेश कुमार',
        en: 'Suresh Kumar',
      },
      amount: 1850,
      daysPending: 18,
    },
    {
      id: 'cust-2',
      customer: 'Bala Murugan',
      displayName: {
        ta: 'பால முருகன்',
        hi: 'बाला मुरुगन',
        en: 'Bala Murugan',
      },
      amount: 1420,
      daysPending: 12,
    },
    {
      id: 'cust-3',
      customer: 'Meena Amma',
      displayName: {
        ta: 'மீனா அம்மா',
        hi: 'मीना अम्मा',
        en: 'Meena Amma',
      },
      amount: 980,
      daysPending: 5,
    },
    {
      id: 'cust-4',
      customer: 'Rajesh',
      displayName: {
        ta: 'ராஜேஷ்',
        hi: 'राजेश',
        en: 'Rajesh',
      },
      amount: 750,
      daysPending: 2,
    },
    {
      id: 'cust-5',
      customer: 'Lakshmi',
      displayName: {
        ta: 'லட்சுமி',
        hi: 'लक्ष्मी',
        en: 'Lakshmi',
      },
      amount: 450,
      daysPending: 1,
    },
  ],
  voiceNotes: [
    {
      id: 'vn-priya',
      customerName: 'பிரியா அக்கா',
      transcript: 'அண்ணே, 2 கிலோ கோதுமை மாவு, அரை கிலோ பருப்பு, 1 டீ தூள், 1 சோப்பு அனுப்புங்க',
      createdAt: Date.now() - 60 * 60 * 1000,
      items: [
        { id: 'vn-1', name: 'atta', label: 'கோதுமை மாவு', qty: 2, unit: 'kg', unitLabel: 'கிலோ', rate: 50, amount: 100 },
        { id: 'vn-2', name: 'dal', label: 'பருப்பு', qty: 0.5, unit: 'kg', unitLabel: 'கிலோ', rate: 130, amount: 65 },
        { id: 'vn-3', name: 'tea', label: 'டீ தூள்', qty: 1, unit: 'packet', unitLabel: 'பாக்கெட்', rate: 120, amount: 120 },
        { id: 'vn-4', name: 'soap', label: 'சோப்பு', qty: 1, unit: 'piece', unitLabel: 'எண்ணம்', rate: 40, amount: 40 },
      ],
    },
  ],
};

function ensureDataDir(): { dataDir: string; dbPath: string; shopPath: string } {
  const { dataDir, dbPath, shopPath } = getDataPaths();
  if (!dbPath.startsWith(dataDir + path.sep) || !shopPath.startsWith(dataDir + path.sep)) {
    throw new Error('Invalid data path');
  }
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  return { dataDir, dbPath, shopPath };
}

function ensureDataFile(): { dataDir: string; dbPath: string } {
  const { dataDir, dbPath } = ensureDataDir();
  if (!fs.existsSync(dbPath)) {
    fs.writeFileSync(dbPath, JSON.stringify(SEED_DB, null, 2), 'utf-8');
  }
  return { dataDir, dbPath };
}

export function readProfile(): ShopProfile | null {
  const { shopPath } = ensureDataDir();
  if (!fs.existsSync(shopPath)) {
    return null;
  }
  try {
    const raw = fs.readFileSync(shopPath, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<ShopProfile>;
    if (!parsed.ownerName || !parsed.shopName) {
      return null;
    }
    return {
      ownerName: String(parsed.ownerName),
      shopName: String(parsed.shopName),
      mobileNumber: String(parsed.mobileNumber || ''),
      upiId: String(parsed.upiId || ''),
      language: parsed.language === 'hi' || parsed.language === 'en' ? parsed.language : 'ta',
      createdAt: String(parsed.createdAt || new Date().toISOString()),
      updatedAt: String(parsed.updatedAt || new Date().toISOString()),
    };
  } catch {
    return null;
  }
}

export function writeProfile(profile: ShopProfile): void {
  const { shopPath } = ensureDataDir();
  const tmpPath = `${shopPath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(profile, null, 2), 'utf-8');
  fs.renameSync(tmpPath, shopPath);
}

export function readDb(): ShopDatabase {
  const { dbPath } = ensureDataFile();
  try {
    const raw = fs.readFileSync(dbPath, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<ShopDatabase>;
    return {
      shopName: parsed.shopName || SEED_DB.shopName,
      language: parsed.language || SEED_DB.language,
      setupCompleted: typeof parsed.setupCompleted === 'boolean' ? parsed.setupCompleted : SEED_DB.setupCompleted,
      baseOpeningCash: typeof parsed.baseOpeningCash === 'number' ? parsed.baseOpeningCash : SEED_DB.baseOpeningCash,
      baseOpeningCredit: typeof parsed.baseOpeningCredit === 'number' ? parsed.baseOpeningCredit : SEED_DB.baseOpeningCredit,
      entries: Array.isArray(parsed.entries) ? parsed.entries : structuredClone(SEED_DB.entries),
      balances: Array.isArray(parsed.balances) ? parsed.balances : structuredClone(SEED_DB.balances),
      voiceNotes:
        Array.isArray(parsed.voiceNotes) && parsed.voiceNotes.length > 0
          ? parsed.voiceNotes
          : structuredClone(SEED_DB.voiceNotes),
    };
  } catch {
    return structuredClone(SEED_DB);
  }
}

export function writeDb(db: ShopDatabase): void {
  const { dbPath } = ensureDataFile();
  const tmpPath = `${dbPath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf-8');
  fs.renameSync(tmpPath, dbPath);
}

export function resetDemoDb(profile: ShopProfile | null): ShopDatabase {
  const fresh = structuredClone(SEED_DB);
  if (profile) {
    fresh.shopName = profile.shopName;
    fresh.language = profile.language;
    fresh.setupCompleted = true;
  }
  writeDb(fresh);
  return fresh;
}

export function computeSummary(db: ShopDatabase) {
  const cashEntries = db.entries
    .filter((e) => e.payment === 'cash')
    .reduce((sum, e) => sum + e.total, 0);
  const upiEntries = db.entries
    .filter((e) => e.payment === 'upi')
    .reduce((sum, e) => sum + e.total, 0);
  const creditEntries = db.entries
    .filter((e) => e.payment === 'credit')
    .reduce((sum, e) => sum + e.total, 0);

  const cashTotal = db.baseOpeningCash + cashEntries + upiEntries;
  const creditTotal = db.baseOpeningCredit + creditEntries;
  const totalPendingUdhaar = db.balances.reduce((sum, b) => sum + Math.max(0, b.amount), 0);

  return {
    shopName: db.shopName,
    language: db.language,
    setupCompleted: db.setupCompleted,
    cashTotal,
    upiTotal: upiEntries,
    creditTotal,
    todayTotal: cashTotal + creditTotal,
    totalPendingUdhaar,
    entries: db.entries,
    balances: db.balances.filter((b) => b.amount > 0),
    voiceNotes: db.voiceNotes,
  };
}
