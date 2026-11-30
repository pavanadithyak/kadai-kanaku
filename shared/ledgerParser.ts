export type Language = 'ta' | 'hi' | 'en';
export type PaymentMode = 'cash' | 'upi' | 'credit';
export type VoiceIntent = 'entry' | 'yes' | 'no' | 'owes' | 'total' | 'unclear';

export interface PriceListItem {
  id: string;
  rate: number;
  defaultUnit: string;
  labels: Record<Language, string>;
  unitLabels: Record<Language, string>;
  aliases: string[];
}

export interface PricedBillItem {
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

export interface RawParsedItem {
  name: string;
  qty?: number | null;
  unit?: string;
  explicitAmount?: number;
}

export interface LocalInterpretResult {
  transcript: string;
  intent: VoiceIntent;
  entry: {
    customer: string;
    items: PricedBillItem[];
    total: number;
    payment: PaymentMode;
  } | null;
  unknownItems?: string[];
  say: string;
  usedFallback: boolean;
}

const PAYMENT_LABELS: Record<Language, Record<PaymentMode, string>> = {
  ta: { cash: 'ரொக்கம்', upi: 'யுபிஐ', credit: 'உதார்' },
  hi: { cash: 'नकद', upi: 'यूपीआई', credit: 'उधार' },
  en: { cash: 'cash', upi: 'UPI', credit: 'credit' },
};

const UNIT_TRANSLATIONS: Record<string, Record<Language, string>> = {
  kg: { ta: 'கிலோ', hi: 'किलो', en: 'kg' },
  kilo: { ta: 'கிலோ', hi: 'किलो', en: 'kg' },
  litre: { ta: 'லிட்டர்', hi: 'लीटर', en: 'litre' },
  liter: { ta: 'லிட்டர்', hi: 'लीटर', en: 'litre' },
  ml: { ta: 'மில்லி', hi: 'मिली', en: 'ml' },
  packet: { ta: 'பாக்கெட்', hi: 'पैकेट', en: 'packet' },
  pack: { ta: 'பாக்கெட்', hi: 'पैकेट', en: 'packet' },
  piece: { ta: 'எண்ணம்', hi: 'पीस', en: 'piece' },
  g: { ta: 'கிராம்', hi: 'ग्राम', en: 'g' },
};

export function findCatalogItem(rawName: string, priceList: PriceListItem[]): PriceListItem | undefined {
  const q = rawName.trim().toLowerCase();
  if (!q) return undefined;
  return (
    priceList.find((item) => item.id === q || item.aliases.some((a) => a.toLowerCase() === q)) ||
    priceList.find((item) =>
      item.aliases.some((a) => {
        const lowerA = a.toLowerCase();
        return lowerA.length >= 3 && (q.includes(lowerA) || lowerA.includes(q));
      })
    )
  );
}

export function normalizeUnitKey(rawUnit: string, fallbackUnit: string): string {
  const u = rawUnit.trim().toLowerCase();
  if (!u) return fallbackUnit;
  if (u === 'g' || u === 'gm' || u === 'gms' || u.includes('gram') || u.includes('கிராம்') || u.includes('ग्राम')) {
    return 'g';
  }
  if (u === 'ml' || u.includes('milli') || u.includes('மில்லி') || u.includes('मिली')) {
    return 'ml';
  }
  if (u.includes('kilo') || u === 'kg' || u.includes('கிலோ') || u.includes('किलो')) return 'kg';
  if (u.includes('lit') || u === 'l' || u.includes('லிட்டர்') || u.includes('लीटर')) return 'litre';
  if (u.includes('pack') || u.includes('பாக்கெட்') || u.includes('पैकेट')) return 'packet';
  if (u.includes('piece') || u.includes('எண்ணம்') || u.includes('पीस') || u === 'pc' || u === 'pcs') {
    return 'piece';
  }
  return fallbackUnit;
}

export function priceItemsWithList(
  rawItems: RawParsedItem[],
  priceList: PriceListItem[],
  lang: Language,
  options?: { includeUnknownFlagged?: boolean }
): {
  pricedItems: PricedBillItem[];
  unknownItems: string[];
  missingQtyItems: string[];
} {
  const includeUnknownFlagged = Boolean(options?.includeUnknownFlagged);
  const pricedItems: PricedBillItem[] = [];
  const unknownItems: string[] = [];
  const missingQtyItems: string[] = [];

  rawItems.forEach((raw, idx) => {
    const cleanName = raw.name.trim();
    if (!cleanName) return;

    const matched = findCatalogItem(cleanName, priceList);
    const hasValidQty = typeof raw.qty === 'number' && Number.isFinite(raw.qty) && raw.qty > 0;

    if (!matched) {
      unknownItems.push(cleanName);
      if (includeUnknownFlagged) {
        const qty = hasValidQty ? Number(raw.qty) : 1;
        const unitKey = normalizeUnitKey(raw.unit || '', 'piece');
        const unitLabel = UNIT_TRANSLATIONS[unitKey]?.[lang] || unitKey;
        pricedItems.push({
          id: `item-${Date.now()}-${idx}`,
          name: cleanName,
          label: cleanName,
          qty,
          unit: unitKey,
          unitLabel,
          rate: 0,
          amount: 0,
          notInPriceList: true,
        });
      }
      return;
    }

    if (!hasValidQty) {
      missingQtyItems.push(matched.labels[lang]);
      if (!includeUnknownFlagged) {
        return;
      }
    }

    let qty = hasValidQty ? Number(raw.qty) : 1;
    const rawUnitKey = normalizeUnitKey(raw.unit || '', matched.defaultUnit);
    if (matched.defaultUnit === 'kg' && rawUnitKey === 'g' && qty >= 10) {
      qty = Math.round((qty / 1000) * 1000) / 1000;
    } else if (matched.defaultUnit === 'litre' && rawUnitKey === 'ml' && qty >= 10) {
      qty = Math.round((qty / 1000) * 1000) / 1000;
    }

    const unitKey = matched.defaultUnit;
    const unitLabel = matched.unitLabels[lang] || UNIT_TRANSLATIONS[unitKey]?.[lang] || unitKey;
    const label = matched.labels[lang];
    const rate = matched.rate;
    const amount = Math.round(qty * rate);

    pricedItems.push({
      id: `item-${Date.now()}-${idx}`,
      name: matched.id,
      label,
      qty,
      unit: unitKey,
      unitLabel,
      rate,
      amount,
      notInPriceList: false,
    });
  });

  return { pricedItems, unknownItems, missingQtyItems };
}

export function buildEntryReadbackSentence(
  customer: string,
  items: PricedBillItem[],
  total: number,
  payment: PaymentMode,
  lang: Language
): string {
  const payLabel = PAYMENT_LABELS[lang][payment];
  const itemPart = items.map((it) => `${it.qty} ${it.unitLabel} ${it.label}`).join(', ');

  if (lang === 'ta') {
    return `${customer}, ${itemPart}. மொத்தம் ${total} ரூபாய், ${payLabel}. சேமிக்கலாமா?`;
  }
  if (lang === 'hi') {
    return `${customer}, ${itemPart}. कुल ${total} रुपये, ${payLabel}. क्या सेव करूँ?`;
  }
  return `${customer}, ${itemPart}. Total ${total} rupees, ${payLabel}. Shall I save?`;
}

export function buildOwesSummarySentence(
  balances: Array<{ customer: string; amount: number }>,
  lang: Language
): string {
  const pending = balances.filter((b) => b.amount > 0);
  const total = pending.reduce((s, b) => s + b.amount, 0);
  if (pending.length === 0) {
    if (lang === 'ta') return 'எந்த வாடிக்கையாளருக்கும் பாக்கி இல்லை.';
    if (lang === 'hi') return 'किसी ग्राहक का उधार बाकी नहीं है।';
    return 'No customer has any pending balance.';
  }
  const topList = pending
    .map((b) =>
      lang === 'ta'
        ? `${b.customer} ${b.amount} ரூபாய்`
        : lang === 'hi'
          ? `${b.customer} ${b.amount} रुपये`
          : `${b.customer} ${b.amount} rupees`
    )
    .join(', ');

  if (lang === 'ta') {
    return `மொத்த பாக்கி ${total} ரூபாய், ${pending.length} நபர்கள். ${topList}.`;
  }
  if (lang === 'hi') {
    return `कुल बाकी उधार ${total} रुपये, ${pending.length} ग्राहक. ${topList}.`;
  }
  return `Total pending credit is ${total} rupees across ${pending.length} customers: ${topList}.`;
}

export function buildTodayTotalSentence(
  cashTotal: number,
  upiTotal: number,
  creditTotal: number,
  lang: Language
): string {
  const combined = cashTotal + upiTotal + creditTotal;
  if (lang === 'ta') {
    return `இன்றைய மொத்த விற்பனை ${combined} ரூபாய். ரொக்கம் ${cashTotal} ரூபாய், உதார் ${creditTotal} ரூபாய்.`;
  }
  if (lang === 'hi') {
    return `आज की कुल बिक्री ${combined} रुपये है। नकद ${cashTotal} रुपये और उधार ${creditTotal} रुपये।`;
  }
  return `Today's total is ${combined} rupees: cash ${cashTotal} rupees and credit ${creditTotal} rupees.`;
}

export function buildUnclearSentence(lang: Language): string {
  if (lang === 'ta') return 'தெளிவாகக் கேட்கவில்லை, தயவுசெய்து மீண்டும் சொல்லுங்கள்.';
  if (lang === 'hi') return 'साफ सुनाई नहीं दिया, कृपया दोबारा बोलें।';
  return 'I could not hear clearly, please say it again';
}

export function buildMissingQtySentence(items: string[], lang: Language): string {
  const list = items.join(', ');
  if (lang === 'ta') return `${list} அளவு எவ்வளவு என்று சொல்லுங்கள்.`;
  if (lang === 'hi') return `कृपया ${list} की मात्रा बताएं।`;
  return `Please say the quantity for ${list}.`;
}

// --- Deterministic Multilingual Rule-Based Fallback Parser (English, Tamil, Hindi & Romanized) ---

const NUMBER_WORDS: Record<string, number> = {
  quarter: 0.25,
  '1/4': 0.25,
  'கால்': 0.25,
  kaal: 0.25,
  'पाव': 0.25,
  half: 0.5,
  '1/2': 0.5,
  'அரை': 0.5,
  arai: 0.5,
  'आधा': 0.5,
  aadha: 0.5,
  adha: 0.5,
  '3/4': 0.75,
  'முக்கால்': 0.75,
  mukkaal: 0.75,
  'पौना': 0.75,
  one: 1,
  a: 1,
  an: 1,
  '1': 1,
  'ஒன்று': 1,
  'ஒரு': 1,
  oru: 1,
  'एक': 1,
  ek: 1,
  '1.25': 1.25,
  'सवा': 1.25,
  sava: 1.25,
  '1.5': 1.5,
  'ஒன்றரை': 1.5,
  onnarai: 1.5,
  'डेढ़': 1.5,
  dedh: 1.5,
  two: 2,
  '2': 2,
  'இரண்டு': 2,
  'ரெண்டு': 2,
  rendu: 2,
  'दो': 2,
  do: 2,
  '2.5': 2.5,
  'இரண்டரை': 2.5,
  rendarai: 2.5,
  'ढाई': 2.5,
  dhai: 2.5,
  three: 3,
  '3': 3,
  'மூன்று': 3,
  'மூணு': 3,
  moonu: 3,
  'तीन': 3,
  teen: 3,
  four: 4,
  '4': 4,
  'நான்கு': 4,
  'நாலு': 4,
  naalu: 4,
  'चार': 4,
  chaar: 4,
  five: 5,
  '5': 5,
  'ஐந்து': 5,
  'அஞ்சு': 5,
  anju: 5,
  'पांच': 5,
  'पाँच': 5,
  paanch: 5,
  six: 6,
  '6': 6,
  'ஆறு': 6,
  aaru: 6,
  'छह': 6,
  cheh: 6,
  seven: 7,
  '7': 7,
  'ஏழு': 7,
  ezhu: 7,
  'सात': 7,
  saat: 7,
  eight: 8,
  '8': 8,
  'எட்டு': 8,
  ettu: 8,
  'आठ': 8,
  aath: 8,
  nine: 9,
  '9': 9,
  'ஒன்பது': 9,
  onbadhu: 9,
  'नौ': 9,
  nau: 9,
  ten: 10,
  '10': 10,
  'பத்து': 10,
  pathu: 10,
  'दस': 10,
  das: 10,
};

const UNIT_BRIDGE_WORDS = new Set([
  'kg',
  'kilo',
  'kilos',
  'kilogram',
  'kilograms',
  'g',
  'gm',
  'gms',
  'gram',
  'grams',
  'packet',
  'packets',
  'pack',
  'packs',
  'piece',
  'pieces',
  'pc',
  'pcs',
  'l',
  'litre',
  'litres',
  'liter',
  'liters',
  'ml',
  'of',
  'கிலோ',
  'கிராம்',
  'பாக்கெட்',
  'எண்ணம்',
  'லிட்டர்',
  'மில்லி',
  'किलो',
  'ग्राम',
  'पैकेट',
  'पीस',
  'लीटर',
  'मिली',
]);

const NON_ITEM_WORDS = new Set([
  'cash',
  'credit',
  'udhaar',
  'udhar',
  'upi',
  'gpay',
  'phonepe',
  'paytm',
  'baaki',
  'baki',
  'kadan',
  'please',
  'send',
  'pack',
  'give',
  'anna',
  'akka',
  'bhaiya',
  'didi',
  'bought',
  'for',
  'and',
  'to',
  'ரொக்கம்',
  'கடன்',
  'உதார்',
  'பாக்கி',
  'அனுப்புங்க',
  'கொடுங்க',
  'नकद',
  'उधार',
  'बाकी',
  'भेज',
  'दो',
]);

const YES_PATTERNS =
  /\b(yes|yeah|yep|ok|okay|confirm|save|haan|ha|hanji|aam|aama|sari)\b|ஆம்|ஆமா|சரி|சேமி|हाँ|हां|जी|ठीक|सेव/i;
const NO_PATTERNS =
  /\b(no|nope|cancel|stop|discard|nahi|mat|illa|illai|vendam)\b|இல்லை|வேண்டாம்|ரத்து|नहीं|मत|रद्द/i;
const OWES_PATTERNS =
  /\b(who owes|owes|pending|udhaar list|baaki|baki|yaar|yaarukku|kiska)\b|யாருக்கு பாக்கி|பாக்கி யார்|किसका उधार|किसका बाकी|कितना बाकी/i;
const TOTAL_PATTERNS =
  /\b(today.?s? total|today total|total sales?|how much today|summary|inraiya|aaj ki bikri|aaj ka total)\b|இன்றைய மொத்தம்|மொத்த விற்பனை|आज की कुल|आज कितना/i;

function isWordBoundaryMatch(text: string, idx: number, length: number): boolean {
  const before = idx > 0 ? text[idx - 1] : ' ';
  const after = idx + length < text.length ? text[idx + length] : ' ';
  const isAsciiLetter = (ch: string) => /[a-z0-9]/i.test(ch);
  return !isAsciiLetter(before) && !isAsciiLetter(after);
}

function expandStuckQuantityUnitTokens(tokens: string[]): string[] {
  const expanded: string[] = [];
  for (const rawTok of tokens) {
    const tok = rawTok.toLowerCase().replace(/^[,.:-]+|[,.:-]+$/g, '');
    if (!tok) continue;
    const stuckMatch = tok.match(
      /^(\d+(?:\.\d+)?)(kg|kilo|kilos|g|gm|gms|gram|grams|l|litre|litres|liter|liters|ml|pc|pcs|pack|packs|packet|packets|கிலோ|கிராம்|பாக்கெட்|किलो|ग्राम|पैकेट)$/i
    );
    if (stuckMatch) {
      expanded.push(stuckMatch[1], stuckMatch[2]);
    } else {
      expanded.push(tok);
    }
  }
  return expanded;
}

function parseQtyToken(tok: string): number | null {
  if (/^\d+(\.\d+)?$/.test(tok)) {
    const val = Number(tok);
    return Number.isFinite(val) && val > 0 ? val : null;
  }
  if (NUMBER_WORDS[tok] !== undefined) {
    return NUMBER_WORDS[tok];
  }
  return null;
}

export function parseWithRulesWithList(
  rawText: string,
  priceList: PriceListItem[],
  lang: Language,
  hasPending: boolean
): {
  transcript: string;
  intent: VoiceIntent;
  customer: string;
  payment: PaymentMode;
  rawItems: RawParsedItem[];
} {
  const transcript = rawText.trim();
  const lower = transcript.toLowerCase();

  if (hasPending && YES_PATTERNS.test(transcript) && transcript.length < 40) {
    return { transcript, intent: 'yes', customer: '', payment: 'cash', rawItems: [] };
  }
  if (hasPending && NO_PATTERNS.test(transcript) && transcript.length < 40) {
    return { transcript, intent: 'no', customer: '', payment: 'cash', rawItems: [] };
  }
  if (OWES_PATTERNS.test(transcript)) {
    return { transcript, intent: 'owes', customer: '', payment: 'credit', rawItems: [] };
  }
  if (TOTAL_PATTERNS.test(transcript)) {
    return { transcript, intent: 'total', customer: '', payment: 'cash', rawItems: [] };
  }

  let payment: PaymentMode = 'cash';
  if (/(\budhaar\b|\budhar\b|\bcredit\b|\bkadan\b|\bbaaki\b|\bbaki\b|கடன்|உதார்|பாக்கி|उधार|बाकी)/i.test(lower)) {
    payment = 'credit';
  } else if (/(\bupi\b|\bgpay\b|\bgoogle\s*pay\b|\bphonepe\b|\bpaytm\b|ஜிபே|யுபிஐ|यूपीआई)/i.test(lower)) {
    payment = 'upi';
  }

  const candidateMatches: Array<{ item: PriceListItem; index: number; alias: string }> = [];
  for (const item of priceList) {
    let bestIdx = -1;
    let bestAlias = '';
    for (const alias of item.aliases) {
      const lowerAlias = alias.toLowerCase();
      let searchFrom = 0;
      while (searchFrom < lower.length) {
        const idx = lower.indexOf(lowerAlias, searchFrom);
        if (idx === -1) break;
        if (isWordBoundaryMatch(lower, idx, lowerAlias.length)) {
          if (bestIdx === -1 || alias.length > bestAlias.length) {
            bestIdx = idx;
            bestAlias = alias;
          }
          break;
        }
        searchFrom = idx + 1;
      }
    }
    if (bestIdx !== -1) {
      candidateMatches.push({ item, index: bestIdx, alias: bestAlias });
    }
  }

  // Resolve overlapping spans preferring longest match, then earliest position
  candidateMatches.sort((a, b) => b.alias.length - a.alias.length || a.index - b.index);
  const found: Array<{ item: PriceListItem; index: number; alias: string }> = [];
  for (const cand of candidateMatches) {
    const candStart = cand.index;
    const candEnd = cand.index + cand.alias.length;
    const overlaps = found.some((existing) => {
      const exStart = existing.index;
      const exEnd = existing.index + existing.alias.length;
      return candStart < exEnd && candEnd > exStart;
    });
    if (!overlaps) {
      found.push(cand);
    }
  }
  found.sort((a, b) => a.index - b.index);

  const rawItems: RawParsedItem[] = [];
  let lastConsumedEnd = 0;
  for (let i = 0; i < found.length; i++) {
    const curr = found[i];
    const prevEnd = Math.max(
      lastConsumedEnd,
      i === 0 ? 0 : found[i - 1].index + found[i - 1].alias.length
    );
    const rawPrefixSlice = transcript.slice(Math.max(prevEnd, curr.index - 45), curr.index);
    const prefixClause = (rawPrefixSlice.split(/[,;\n]/).pop() || '').trim();
    const prefixTokens = expandStuckQuantityUnitTokens(prefixClause.split(/\s+/).filter(Boolean));

    let qty: number | null = null;
    let detectedUnit = curr.item.defaultUnit;
    for (let tIdx = prefixTokens.length - 1; tIdx >= 0; tIdx--) {
      const tok = prefixTokens[tIdx];
      const parsedNum = parseQtyToken(tok);
      if (parsedNum !== null) {
        qty = parsedNum;
        break;
      }
      if (UNIT_BRIDGE_WORDS.has(tok)) {
        detectedUnit = normalizeUnitKey(tok, detectedUnit);
        continue;
      }
      break;
    }

    // Look ahead if quantity was spoken after item (e.g., "rice 2 kg", "அரிசி 2 கிலோ")
    const currEnd = curr.index + curr.alias.length;
    lastConsumedEnd = Math.max(lastConsumedEnd, currEnd);
    if (qty === null) {
      const nextStart = i + 1 < found.length ? found[i + 1].index : transcript.length;
      const rawSuffix = transcript.slice(currEnd, Math.min(nextStart, currEnd + 28));
      const suffixClause = (rawSuffix.split(/[,;\n]/)[0] || '').trim();
      const suffixTokens = expandStuckQuantityUnitTokens(suffixClause.split(/\s+/).filter(Boolean));
      if (suffixTokens.length > 0) {
        const firstParsed = parseQtyToken(suffixTokens[0]);
        if (firstParsed !== null) {
          qty = firstParsed;
          if (suffixTokens[1] && UNIT_BRIDGE_WORDS.has(suffixTokens[1])) {
            detectedUnit = normalizeUnitKey(suffixTokens[1], detectedUnit);
          }
          lastConsumedEnd = currEnd + rawSuffix.indexOf(suffixClause) + suffixClause.length;
        }
      }
    }

    rawItems.push({
      name: curr.item.id,
      qty,
      unit: detectedUnit,
    });
  }

  const clauses = transcript.split(/[,;\n]+|\s+\band\b\s+|\s+மற்றும்\s+|\s+और\s+/i);
  for (const clause of clauses) {
    const trimmedClause = clause.trim();
    if (!trimmedClause) continue;
    const clauseLower = trimmedClause.toLowerCase();
    const matchesKnown = found.some((f) => clauseLower.includes(f.alias.toLowerCase()));
    if (matchesKnown) continue;

    const m = trimmedClause.match(
      /^(\d+(?:\.\d+)?|1\/2|1\/4|3\/4|one|two|three|four|five|half|quarter|ஒரு|ரெண்டு|அரை|கால்|एक|दो|आधा|पाव)\s*(?:(?:kg|kilo|kilos|g|gm|gram|grams|packet|pack|piece|litre|dozen|கிலோ|கிராம்|பாக்கெட்|किलो|ग्राम|पैकेट)\s+)?([^\d,]+)$/i
    );
    if (m) {
      const rawWord = m[2]
        .replace(/\b(credit|cash|upi|udhaar|udhar|please|send|pack)\b/gi, '')
        .replace(/(கடன்|உதார்|ரொக்கம்|उधार|नकद)/g, '')
        .trim();
      const cleanedLower = rawWord.toLowerCase();
      if (rawWord.length >= 2 && !NON_ITEM_WORDS.has(cleanedLower)) {
        const qTok = m[1].toLowerCase();
        const qVal = /^\d+(?:\.\d+)?$/.test(qTok) ? Number(qTok) : NUMBER_WORDS[qTok] ?? null;
        rawItems.push({
          name: rawWord,
          qty: qVal,
          unit: 'piece',
        });
      }
    }
  }

  const defaultWalkIn =
    lang === 'ta' ? 'நேரடி வாடிக்கையாளர்' : lang === 'hi' ? 'नकद ग्राहक' : 'Walk-in Customer';
  let customer = defaultWalkIn;

  const firstItemIdx = found.length > 0 ? found[0].index : transcript.length;
  const leading = transcript.slice(0, firstItemIdx).trim();
  const cleanedLeading = leading
    .replace(/[\d.,/]+/g, ' ')
    .replace(
      /\b(kilo|kg|kilos|gm|gram|grams|litre|liter|ml|packet|pack|piece|half|quarter|one|two|three|four|five|six|seven|eight|nine|ten|rupees?|rs|bought|for|to|of)\b/gi,
      ' '
    )
    .replace(
      /(கிலோ|கிராம்|லிட்டர்|பாக்கெட்|எண்ணம்|ரூபாய்|வாங்கினார்|ஒன்று|ஒரு|இரண்டு|ரெண்டு|மூன்று|மூணு|நான்கு|நாலு|ஐந்து|அஞ்சு|அரை|கால்|ஒன்றரை|இரண்டரை)/g,
      ' '
    )
    .replace(
      /(किलो|ग्राम|लीटर|पैकेट|पीस|रुपये|रुपए|एक|दो|तीन|चार|पांच|पाँच|आधा|पाव|डेढ़|ढाई|सवा|ने|को|का|की)/g,
      ' '
    )
    .replace(/\s+/g, ' ')
    .trim();

  if (cleanedLeading.length >= 2 && !NON_ITEM_WORDS.has(cleanedLeading.toLowerCase())) {
    customer = cleanedLeading.replace(/(வுக்கு|க்கு|ku)$/i, '').trim() || defaultWalkIn;
  } else if (found.length > 0) {
    const lastFound = found[found.length - 1];
    const trailing = transcript.slice(lastFound.index + lastFound.alias.length).trim();
    const cleanedTrailing = trailing
      .replace(/(\budhaar\b|\budhar\b|\bcredit\b|\bkadan\b|\bbaaki\b|\bbaki\b|\bcash\b|\bupi\b|\bgpay\b|\bphonepe\b|\bpaytm\b|கடன்|உதார்|பாக்கி|ரொக்கம்|யுபிஐ|उधार|बाकी|नकद|यूपीआई)/gi, ' ')
      .replace(/[,.;:-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const forMatch = cleanedTrailing.match(/(?:^|\s)(?:for|to)\s+([^\d]+)$/i);
    if (forMatch && forMatch[1].trim().length >= 2) {
      const candidateName = forMatch[1].trim();
      if (!NON_ITEM_WORDS.has(candidateName.toLowerCase())) {
        customer = candidateName;
      }
    }
  }

  if (rawItems.length === 0) {
    return { transcript, intent: 'unclear', customer, payment, rawItems: [] };
  }

  return {
    transcript,
    intent: 'entry',
    customer,
    payment,
    rawItems,
  };
}

export function interpretVoiceTurnLocally(params: {
  text: string;
  lang: Language;
  hasPending: boolean;
  priceList: PriceListItem[];
  balances?: Array<{ customer: string; amount: number }>;
  cashTotal?: number;
  upiTotal?: number;
  creditTotal?: number;
}): LocalInterpretResult {
  const {
    text,
    lang,
    hasPending,
    priceList,
    balances = [],
    cashTotal = 0,
    upiTotal = 0,
    creditTotal = 0,
  } = params;
  const parsed = parseWithRulesWithList(text, priceList, lang, hasPending);

  if (parsed.intent === 'owes') {
    return {
      transcript: parsed.transcript,
      intent: 'owes',
      entry: null,
      say: buildOwesSummarySentence(balances, lang),
      usedFallback: true,
    };
  }

  if (parsed.intent === 'total') {
    return {
      transcript: parsed.transcript,
      intent: 'total',
      entry: null,
      say: buildTodayTotalSentence(cashTotal, upiTotal, creditTotal, lang),
      usedFallback: true,
    };
  }

  if (parsed.intent === 'yes') {
    const say =
      lang === 'ta'
        ? 'சரி, கணக்கில் சேமிக்கிறேன்.'
        : lang === 'hi'
          ? 'ठीक है, खाते में सेव कर रहा हूँ।'
          : 'Okay, saving entry.';
    return {
      transcript: parsed.transcript,
      intent: 'yes',
      entry: null,
      say,
      usedFallback: true,
    };
  }

  if (parsed.intent === 'no') {
    const say =
      lang === 'ta'
        ? 'ரத்து செய்யப்பட்டது.'
        : lang === 'hi'
          ? 'रद्द कर दिया गया।'
          : 'Entry discarded.';
    return {
      transcript: parsed.transcript,
      intent: 'no',
      entry: null,
      say,
      usedFallback: true,
    };
  }

  if (parsed.intent === 'unclear' || parsed.rawItems.length === 0) {
    return {
      transcript: parsed.transcript,
      intent: 'unclear',
      entry: null,
      say: buildUnclearSentence(lang),
      usedFallback: true,
    };
  }

  const { pricedItems, unknownItems, missingQtyItems } = priceItemsWithList(
    parsed.rawItems,
    priceList,
    lang,
    { includeUnknownFlagged: false }
  );

  if (missingQtyItems.length > 0) {
    return {
      transcript: parsed.transcript,
      intent: 'unclear',
      entry: null,
      unknownItems,
      say: buildMissingQtySentence(missingQtyItems, lang),
      usedFallback: true,
    };
  }

  if (pricedItems.length === 0) {
    return {
      transcript: parsed.transcript,
      intent: 'unclear',
      entry: null,
      unknownItems,
      say: buildUnclearSentence(lang),
      usedFallback: true,
    };
  }

  const total = pricedItems.reduce((sum, it) => sum + it.amount, 0);
  const defaultCustomer =
    lang === 'ta' ? 'நேரடி வாடிக்கையாளர்' : lang === 'hi' ? 'नकद ग्राहक' : 'Walk-in Customer';
  const customer = parsed.customer || defaultCustomer;
  const say = buildEntryReadbackSentence(customer, pricedItems, total, parsed.payment, lang);

  return {
    transcript: parsed.transcript,
    intent: 'entry',
    entry: {
      customer,
      items: pricedItems,
      total,
      payment: parsed.payment,
    },
    unknownItems,
    say,
    usedFallback: true,
  };
}
