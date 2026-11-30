import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';
import {
  buildEntryReadbackSentence,
  buildMissingQtySentence,
  buildOwesSummarySentence,
  buildTodayTotalSentence,
  buildUnclearSentence,
  getPriceList,
  Language,
  parseWithRules,
  PaymentMode,
  priceItemsFromCatalog,
  RawParsedItem,
  resetPriceOverrides,
  savePriceOverrides,
  VoiceIntent,
} from './server/catalog';
import {
  computeSummary,
  readDb,
  readProfile,
  resetDemoDb,
  ShopProfile,
  StoredLedgerEntry,
  StoredVoiceNote,
  writeDb,
  writeProfile,
} from './server/db';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getDefaultModel(): string {
  return process.env.GEMINI_MODEL?.trim() || 'gemini-4-hydrogen';
}

function getConfiguredGeminiKey(): string {
  const raw = process.env.GEMINI_API_KEY?.trim() || '';
  if (!raw || /^your[_-]?/i.test(raw) || /^placeholder$/i.test(raw)) {
    return '';
  }
  return raw;
}

function getConfiguredUpiId(): string {
  const raw = process.env.UPI_ID?.trim() || '';
  if (!raw || /^your[_-]?/i.test(raw)) {
    return '';
  }
  return raw;
}

function getAiClient(): GoogleGenAI | null {
  const apiKey = getConfiguredGeminiKey();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function languageLabel(lang: Language): string {
  if (lang === 'ta') return 'Tamil';
  if (lang === 'hi') return 'Hindi';
  return 'English';
}

function buildModelConfig(model: string, systemInstruction: string, responseSchema: Record<string, unknown>) {
  const isGemini4 = model.startsWith('gemini-4');
  return {
    ...(isGemini4 ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : { temperature: 0 }),
    systemInstruction,
    responseMimeType: 'application/json',
    responseSchema,
  };
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Gemini request timed out after ${ms}ms`));
    }, ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function formatFriendlyGeminiError(err: unknown, lang: Language): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();
  if (lower.includes('429') || lower.includes('quota') || lower.includes('rate')) {
    return {
      status: 429,
      message:
        lang === 'ta'
          ? 'குரல் சேவை வரம்பு முடிந்தது. சற்று நேரம் கழித்து முயற்சிக்கவும் அல்லது தட்டச்சு செய்யவும்.'
          : lang === 'hi'
            ? 'वॉइस सेवा की सीमा पूरी हो गई है। थोड़ी देर बाद प्रयास करें या टाइप करें।'
            : 'Voice service rate limit reached. Please wait a moment or type your entry.',
    };
  }
  if (lower.includes('401') || lower.includes('403') || lower.includes('api key') || lower.includes('permission')) {
    return {
      status: 400,
      message:
        lang === 'ta'
          ? 'Gemini API சாவி செல்லுபடியாகவில்லை. கீழே தட்டச்சு செய்யவும்.'
          : lang === 'hi'
            ? 'Gemini API कुंजी अमान्य है। कृपया नीचे टाइप करें।'
            : 'Gemini API key is invalid or not authorized. Type your entry instead.',
    };
  }
  return {
    status: 502,
    message:
      lang === 'ta'
        ? 'குரல் சேவையில் பிழை. கீழே தட்டச்சு செய்யவும்.'
        : lang === 'hi'
          ? 'वॉइस सेवा उपलब्ध नहीं है। कृपया टाइप करें।'
          : 'Voice service is temporarily unavailable. Type your entry instead.',
  };
}

const voiceUnifiedSchema = {
  type: Type.OBJECT,
  properties: {
    transcript: {
      type: Type.STRING,
      description: 'Verbatim transcript in original script (Tamil, Devanagari Hindi, or English).',
    },
    intent: {
      type: Type.STRING,
      description: 'One of: entry, yes, no, owes, total, unclear.',
    },
    customer: {
      type: Type.STRING,
      description: 'Customer name if mentioned (e.g. Murugan, முருகன் அண்ணன், मुरुगन भैया), or empty string.',
    },
    payment: {
      type: Type.STRING,
      description: 'One of: cash, upi, credit.',
    },
    items: {
      type: Type.ARRAY,
      description:
        'List of grocery items with canonical catalog ID if in price list, or spoken name as-is if not in price list, numeric quantity (0 if not stated), and unit.',
      items: {
        type: Type.OBJECT,
        properties: {
          name: {
            type: Type.STRING,
            description:
              'Canonical catalog ID (rice, sugar, dal, salt, atta, oil, tea, milk, soap) or spoken item name if outside the price list.',
          },
          qty: {
            type: Type.NUMBER,
            description: 'Numeric quantity spoken (e.g. 2, 0.5, 1). Set 0 if no quantity was spoken.',
          },
          unit: {
            type: Type.STRING,
            description: 'Unit such as kg, packet, piece.',
          },
        },
        required: ['name', 'qty', 'unit'],
      },
    },
  },
  required: ['transcript', 'intent', 'customer', 'payment', 'items'],
};

async function runUnifiedVoiceParse(params: {
  audioBase64?: string;
  audioMimeType?: string;
  text?: string;
  lang: Language;
  hasPending: boolean;
}): Promise<{
  transcript: string;
  intent: VoiceIntent;
  customer: string;
  payment: PaymentMode;
  rawItems: RawParsedItem[];
  usedFallback: boolean;
}> {
  const { audioBase64, audioMimeType, text, lang, hasPending } = params;
  const ai = getAiClient();
  const model = getDefaultModel();

  if (!ai) {
    if (!text || !text.trim()) {
      const msg =
        lang === 'ta'
          ? 'API சாவி அமைக்கப்படவில்லை — கீழே தட்டச்சு செய்யலாம்.'
          : lang === 'hi'
            ? 'API कुंजी सेट नहीं है — कृपया नीचे टाइप करें।'
            : 'Gemini API key not set — type your entry to continue.';
      throw Object.assign(new Error(msg), { statusCode: 400 });
    }
    const fallback = parseWithRules(text, lang, hasPending);
    return {
      ...fallback,
      usedFallback: true,
    };
  }

  const catalogIds = getPriceList().map((i) => `${i.id} (${i.aliases.slice(0, 4).join('/')})`).join('; ');
  const systemInstruction = `You are a single-call multilingual voice ledger interpreter for an Indian kirana (grocery) shop.
The user speaks Tamil, Hindi, English, or code-mixed speech.
Analyze the audio or text and return JSON:
1. "transcript": exact words spoken in original script (Tamil script for Tamil, Devanagari for Hindi, Latin for English). If audio is silent or unintelligible noise, return empty string and intent "unclear".
2. "intent":
   - "yes": if pending confirmation is active (${hasPending ? 'YES' : 'NO'}) and user says yes/confirm/save/ஆம்/ஆமா/சரி/हाँ/हां/ठीक.
   - "no": if pending confirmation is active and user says no/cancel/discard/இல்லை/வேண்டாம்/नहीं/रद्द.
   - "owes": if user asks who owes money / pending udhaar / யாருக்கு பாக்கி / किसका उधार / बाकी.
   - "total": if user asks today's total sales / இன்றைய மொத்தம் / आज की कुल बिक्री.
   - "entry": if user describes a sale or order.
   - "unclear": if silent, background noise, unintelligible, or unrelated.
3. "customer": customer name (keep honorifics naturally if spoken, e.g. "முருகன் அண்ணன்" or "Murugan", or empty string if none).
4. "payment": "credit" if கடன்/உதார்/பாக்கி/udhaar/credit/उधार/बाकी is spoken; "upi" if UPI/GPay/PhonePe/Paytm; otherwise "cash".
5. "items": match items ONLY to these 9 catalog IDs when spoken: ${catalogIds}. If the speaker asks for an item NOT in those 9 (e.g. bananas), return the spoken item name as-is (do NOT map it to another catalog item and NEVER invent prices). Extract numeric qty (e.g. ரெண்டு=2, दो=2, half/அரை/आधा=0.5); if NO quantity was stated for an item, set qty to 0 (never guess 1).`;

  const parts: Array<{ inlineData?: { mimeType: string; data: string }; text?: string }> = [];
  if (audioBase64 && audioMimeType) {
    parts.push({
      inlineData: {
        mimeType: audioMimeType,
        data: audioBase64,
      },
    });
    parts.push({
      text: `Primary UI language: ${languageLabel(lang)}. Pending confirmation active: ${hasPending}. Listen to the shop audio and extract the JSON.`,
    });
  } else {
    parts.push({
      text: `Primary UI language: ${languageLabel(lang)}. Pending confirmation active: ${hasPending}. Input text: "${text}"`,
    });
  }

  try {
    const response = await withTimeout(
      ai.models.generateContent({
        model,
        contents: { parts },
        config: buildModelConfig(model, systemInstruction, voiceUnifiedSchema),
      }),
      12000
    );

    const parsed = JSON.parse((response.text ?? '{}').trim());
    const validIntents: VoiceIntent[] = ['entry', 'yes', 'no', 'owes', 'total', 'unclear'];
    const intent: VoiceIntent = validIntents.includes(parsed.intent) ? parsed.intent : 'unclear';
    const payment: PaymentMode =
      parsed.payment === 'credit' || parsed.payment === 'upi' ? parsed.payment : 'cash';

    return {
      transcript: String(parsed.transcript || text || '').trim(),
      intent,
      customer: String(parsed.customer || '').trim(),
      payment,
      rawItems: Array.isArray(parsed.items)
        ? parsed.items.map((it: { name?: string; qty?: number; unit?: string }) => ({
            name: String(it.name || ''),
            qty: typeof it.qty === 'number' && it.qty > 0 ? it.qty : null,
            unit: String(it.unit || ''),
          }))
        : [],
      usedFallback: false,
    };
  } catch (err: unknown) {
    // D10 + H2: If typed text was supplied and Gemini fails (bad key/rate limit/network), fall back cleanly to rule-based parser
    if (text && text.trim()) {
      const fallback = parseWithRules(text, lang, hasPending);
      return {
        ...fallback,
        usedFallback: true,
      };
    }
    const friendly = formatFriendlyGeminiError(err, lang);
    throw Object.assign(new Error(friendly.message), { statusCode: friendly.status });
  }
}

export async function createApp(options?: { enableVite?: boolean }) {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/config', (_req, res) => {
    const profile = readProfile();
    const upiId = profile?.upiId?.trim() || getConfiguredUpiId();
    res.json({
      hasKey: Boolean(getConfiguredGeminiKey()),
      model: getDefaultModel(),
      hasUpi: Boolean(upiId),
      upiId,
    });
  });

  app.get('/api/profile', (_req, res) => {
    const profile = readProfile();
    res.json({
      exists: Boolean(profile),
      profile,
      prices: getPriceList(),
    });
  });

  app.post('/api/profile', (req, res) => {
    const {
      ownerName,
      shopName,
      mobileNumber = '',
      upiId = '',
      language = 'ta',
    } = req.body ?? {};
    const validLang: Language = language === 'hi' || language === 'en' ? language : 'ta';
    const cleanOwner = typeof ownerName === 'string' ? ownerName.trim().slice(0, 80) : '';
    const cleanShop = typeof shopName === 'string' ? shopName.trim().slice(0, 80) : '';

    if (!cleanOwner || !cleanShop) {
      const message =
        validLang === 'ta'
          ? 'உரிமையாளர் பெயர் மற்றும் கடையின் பெயரை உள்ளிடவும்.'
          : validLang === 'hi'
            ? 'मालिक का नाम और दुकान का नाम दर्ज करें।'
            : 'Please enter both owner name and shop name.';
      return res.status(400).json({ error: message });
    }

    const now = new Date().toISOString();
    const profile: ShopProfile = {
      ownerName: cleanOwner,
      shopName: cleanShop,
      mobileNumber: typeof mobileNumber === 'string' ? mobileNumber.trim().slice(0, 30) : '',
      upiId: typeof upiId === 'string' ? upiId.trim().slice(0, 80) : '',
      language: validLang,
      createdAt: now,
      updatedAt: now,
    };
    writeProfile(profile);

    const db = readDb();
    db.shopName = cleanShop;
    db.language = validLang;
    db.setupCompleted = true;
    writeDb(db);

    return res.json({
      exists: true,
      profile,
      prices: getPriceList(),
      summary: computeSummary(db),
    });
  });

  const handleUpdateProfile: express.RequestHandler = (req, res) => {
    const existing = readProfile();
    const {
      ownerName,
      shopName,
      mobileNumber,
      upiId,
      language,
      prices,
    } = req.body ?? {};
    const validLang: Language =
      language === 'ta' || language === 'hi' || language === 'en'
        ? language
        : existing?.language || 'ta';

    const nextOwner =
      typeof ownerName === 'string' ? ownerName.trim().slice(0, 80) : existing?.ownerName || '';
    const nextShop =
      typeof shopName === 'string' ? shopName.trim().slice(0, 80) : existing?.shopName || '';

    if (!nextOwner || !nextShop) {
      const message =
        validLang === 'ta'
          ? 'உரிமையாளர் பெயர் மற்றும் கடையின் பெயரை உள்ளிடவும்.'
          : validLang === 'hi'
            ? 'मालिक का नाम और दुकान का नाम दर्ज करें।'
            : 'Please enter both owner name and shop name.';
      return res.status(400).json({ error: message });
    }

    const now = new Date().toISOString();
    const updated: ShopProfile = {
      ownerName: nextOwner,
      shopName: nextShop,
      mobileNumber:
        typeof mobileNumber === 'string'
          ? mobileNumber.trim().slice(0, 30)
          : existing?.mobileNumber || '',
      upiId:
        typeof upiId === 'string' ? upiId.trim().slice(0, 80) : existing?.upiId || '',
      language: validLang,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };
    writeProfile(updated);

    let updatedPrices = getPriceList();
    if (Array.isArray(prices)) {
      for (const p of prices as Array<{ id?: string; rate?: number }>) {
        const numeric = Number(p?.rate);
        if (!Number.isFinite(numeric) || numeric <= 0) {
          const message =
            validLang === 'ta'
              ? 'அனைத்து விலைகளும் 0 விட அதிகமான எண்ணாக இருக்க வேண்டும்.'
              : validLang === 'hi'
                ? 'सभी कीमतें 0 से अधिक संख्या होनी चाहिए।'
                : 'All prices must be numbers greater than 0.';
          return res.status(400).json({ error: message });
        }
      }
      updatedPrices = savePriceOverrides(
        prices.map((p: { id?: string; rate?: number }) => ({
          id: String(p.id || ''),
          rate: Number(p.rate),
        }))
      );
    }

    const db = readDb();
    db.shopName = nextShop;
    db.language = validLang;
    db.setupCompleted = true;
    writeDb(db);

    return res.json({
      exists: true,
      profile: updated,
      prices: updatedPrices,
      summary: computeSummary(db),
    });
  };

  app.put('/api/profile', handleUpdateProfile);
  app.patch('/api/profile', handleUpdateProfile);

  app.get('/api/summary', (_req, res) => {
    const db = readDb();
    const summary = computeSummary(db);
    res.json({
      ...summary,
      priceList: getPriceList(),
    });
  });

  app.patch('/api/settings', (req, res) => {
    const { shopName, language, setupCompleted } = req.body ?? {};
    const db = readDb();
    if (typeof shopName === 'string' && shopName.trim()) {
      db.shopName = shopName.trim().slice(0, 80);
    }
    if (language === 'ta' || language === 'hi' || language === 'en') {
      db.language = language;
    }
    if (typeof setupCompleted === 'boolean') {
      db.setupCompleted = setupCompleted;
    }
    writeDb(db);
    const existingProfile = readProfile();
    if (existingProfile) {
      writeProfile({
        ...existingProfile,
        shopName: db.shopName,
        language: db.language,
        updatedAt: new Date().toISOString(),
      });
    }
    res.json({
      shopName: db.shopName,
      language: db.language,
      setupCompleted: db.setupCompleted,
    });
  });

  app.post('/api/demo/reset', (_req, res) => {
    const prices = resetPriceOverrides();
    const db = resetDemoDb(readProfile());
    res.json({
      summary: computeSummary(db),
      prices,
    });
  });

  // POST /api/voice {audio|text, lang, pending} -> transcript, intent, entry, say
  app.post('/api/voice', async (req, res) => {
    try {
      const { audioBase64, audioMimeType, text, lang = 'ta', pending } = req.body ?? {};
      const validLang: Language = lang === 'hi' || lang === 'en' ? lang : 'ta';
      const hasPending = Boolean(pending);

      if (!audioBase64 && (!text || typeof text !== 'string' || !text.trim())) {
        return res.status(400).json({ error: 'Provide either audio or text input.' });
      }

      const result = await runUnifiedVoiceParse({
        audioBase64,
        audioMimeType,
        text,
        lang: validLang,
        hasPending,
      });

      const db = readDb();
      const summary = computeSummary(db);

      if (result.intent === 'owes') {
        const mappedBalances = db.balances
          .filter((b) => b.amount > 0)
          .sort((a, b) => b.amount - a.amount)
          .map((b) => ({
            customer: b.displayName[validLang] || b.customer,
            amount: b.amount,
          }));
        return res.json({
          transcript: result.transcript,
          intent: 'owes',
          entry: null,
          say: buildOwesSummarySentence(mappedBalances, validLang),
          usedFallback: result.usedFallback,
        });
      }

      if (result.intent === 'total') {
        return res.json({
          transcript: result.transcript,
          intent: 'total',
          entry: null,
          say: buildTodayTotalSentence(summary.cashTotal, summary.upiTotal, summary.creditTotal, validLang),
          usedFallback: result.usedFallback,
        });
      }

      if (result.intent === 'yes') {
        const say =
          validLang === 'ta'
            ? 'சரி, கணக்கில் சேமிக்கிறேன்.'
            : validLang === 'hi'
              ? 'ठीक है, खाते में सेव कर रहा हूँ।'
              : 'Okay, saving entry.';
        return res.json({
          transcript: result.transcript,
          intent: 'yes',
          entry: null,
          say,
          usedFallback: result.usedFallback,
        });
      }

      if (result.intent === 'no') {
        const say =
          validLang === 'ta'
            ? 'ரத்து செய்யப்பட்டது.'
            : validLang === 'hi'
              ? 'रद्द कर दिया गया।'
              : 'Entry discarded.';
        return res.json({
          transcript: result.transcript,
          intent: 'no',
          entry: null,
          say,
          usedFallback: result.usedFallback,
        });
      }

      if (result.intent === 'unclear' || result.rawItems.length === 0) {
        return res.json({
          transcript: result.transcript,
          intent: 'unclear',
          entry: null,
          say: buildUnclearSentence(validLang),
          usedFallback: result.usedFallback,
        });
      }

      const { pricedItems, unknownItems, missingQtyItems } = priceItemsFromCatalog(
        result.rawItems,
        validLang,
        { includeUnknownFlagged: false }
      );

      // D8: Never guess quantity when user omitted it
      if (missingQtyItems.length > 0) {
        return res.json({
          transcript: result.transcript,
          intent: 'unclear',
          entry: null,
          say: buildMissingQtySentence(missingQtyItems, validLang),
          unknownItems,
          usedFallback: result.usedFallback,
        });
      }

      // D3: Never invent items outside price list
      if (pricedItems.length === 0) {
        return res.json({
          transcript: result.transcript,
          intent: 'unclear',
          entry: null,
          say: buildUnclearSentence(validLang),
          unknownItems,
          usedFallback: result.usedFallback,
        });
      }

      const total = pricedItems.reduce((sum, it) => sum + it.amount, 0);
      const defaultCustomer =
        validLang === 'ta' ? 'நேரடி வாடிக்கையாளர்' : validLang === 'hi' ? 'नकद ग्राहक' : 'Walk-in Customer';
      const customer = result.customer || defaultCustomer;
      const say = buildEntryReadbackSentence(customer, pricedItems, total, result.payment, validLang);

      return res.json({
        transcript: result.transcript,
        intent: 'entry',
        entry: {
          customer,
          items: pricedItems,
          total,
          payment: result.payment,
        },
        unknownItems,
        say,
        usedFallback: result.usedFallback,
      });
    } catch (err: unknown) {
      const status =
        typeof err === 'object' && err !== null && 'statusCode' in err
          ? Number((err as { statusCode: number }).statusCode)
          : 500;
      const message = err instanceof Error ? err.message : 'Voice processing failed.';
      if (status >= 500) {
        console.error('/api/voice error:', message);
      }
      return res.status(status).json({ error: message });
    }
  });

  // POST /api/entries saves confirmed entry to data/db.json
  app.post('/api/entries', (req, res) => {
    try {
      const { customer, items, payment = 'cash', transcript } = req.body ?? {};
      if (!Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: 'At least one item is required.' });
      }

      const validPayment: PaymentMode =
        payment === 'credit' || payment === 'upi' ? payment : 'cash';
      const normalizedItems = items.map(
        (
          it: {
            id?: string;
            name?: string;
            label?: string;
            qty?: number;
            unit?: string;
            unitLabel?: string;
            rate?: number;
            amount?: number;
          },
          idx: number
        ) => {
          const qty = Math.max(0.1, Number(it.qty) || 1);
          const amount = Math.max(0, Math.round(Number(it.amount) || 0));
          const rate = Math.max(0, Math.round(Number(it.rate) || (qty > 0 ? amount / qty : amount)));
          return {
            id: String(it.id || `item-${Date.now()}-${idx}`),
            name: String(it.name || it.label || 'Item'),
            label: String(it.label || it.name || 'Item'),
            qty,
            unit: String(it.unit || 'packet'),
            unitLabel: String(it.unitLabel || it.unit || 'packet'),
            rate,
            amount,
          };
        }
      );

      const total = normalizedItems.reduce((sum, it) => sum + it.amount, 0);
      const customerName = String(customer || 'Walk-in Customer').trim();

      const db = readDb();
      const newEntry: StoredLedgerEntry = {
        id: `entry-${Date.now()}`,
        timestamp: new Date().toISOString(),
        customer: customerName,
        items: normalizedItems,
        total,
        payment: validPayment,
        transcript: typeof transcript === 'string' ? transcript : undefined,
      };
      db.entries.unshift(newEntry);

      if (validPayment === 'credit' && total > 0) {
        const lowerCust = customerName.toLowerCase();
        const normalizeName = (s: string) => s.split('(')[0].trim().toLowerCase();
        const existing = db.balances.find(
          (b) =>
            normalizeName(b.customer) === lowerCust ||
            Object.values(b.displayName).some((d) => normalizeName(d) === lowerCust)
        );
        if (existing) {
          existing.amount += total;
        } else {
          db.balances.unshift({
            id: `cust-${Date.now()}`,
            customer: customerName,
            displayName: { ta: customerName, hi: customerName, en: customerName },
            amount: total,
            daysPending: 0,
          });
        }
      }

      writeDb(db);
      return res.json({ entry: newEntry, summary: computeSummary(db) });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to save entry.';
      return res.status(500).json({ error: message });
    }
  });

  app.post('/api/customers/:id/remind', (req, res) => {
    const { id } = req.params;
    const db = readDb();
    const target = db.balances.find((b) => b.id === id);
    if (target) {
      target.lastRemindedAt = Date.now();
      writeDb(db);
    }
    res.json({ ok: true, balances: db.balances.filter((b) => b.amount > 0) });
  });

  app.post('/api/customers/remind-all', (_req, res) => {
    const db = readDb();
    const now = Date.now();
    db.balances.forEach((b) => {
      if (b.amount > 0) b.lastRemindedAt = now;
    });
    writeDb(db);
    res.json({ ok: true, balances: db.balances.filter((b) => b.amount > 0) });
  });

  app.post('/api/customers/:id/settle', (req, res) => {
    const { id } = req.params;
    const { paidAmount, payment = 'cash', label = 'Got paid' } = req.body ?? {};
    const db = readDb();
    const target = db.balances.find((b) => b.id === id);
    if (!target) {
      return res.status(404).json({ error: 'Customer not found.' });
    }
    const amt = Math.max(1, Math.min(target.amount, Math.round(Number(paidAmount) || 0)));
    target.amount = Math.max(0, target.amount - amt);

    if (target.amount === 0) {
      db.balances = db.balances.filter((b) => b.id !== id);
    }

    const validPayment: PaymentMode = payment === 'upi' ? 'upi' : 'cash';
    db.entries.unshift({
      id: `pay-${Date.now()}`,
      timestamp: new Date().toISOString(),
      customer: target.displayName[db.language] || target.customer,
      total: amt,
      payment: validPayment,
      items: [
        {
          id: `pi-${Date.now()}`,
          name: 'repayment',
          label: String(label),
          qty: 1,
          unit: 'payment',
          unitLabel: '',
          rate: amt,
          amount: amt,
        },
      ],
    });

    writeDb(db);
    res.json({ summary: computeSummary(db) });
  });

  // Customer WhatsApp Voice Note -> Draft Bill
  app.post('/api/voice-notes', async (req, res) => {
    try {
      const { audioBase64, audioMimeType, text, customerName, lang = 'ta' } = req.body ?? {};
      const validLang: Language = lang === 'hi' || lang === 'en' ? lang : 'ta';

      const parsed = await runUnifiedVoiceParse({
        audioBase64,
        audioMimeType,
        text,
        lang: validLang,
        hasPending: false,
      });

      const { pricedItems } = priceItemsFromCatalog(parsed.rawItems, validLang, {
        includeUnknownFlagged: true,
      });
      const resolvedName =
        (typeof customerName === 'string' && customerName.trim()) ||
        parsed.customer ||
        (validLang === 'ta' ? 'வாடிக்கையாளர்' : validLang === 'hi' ? 'ग्राहक' : 'Customer');

      const db = readDb();
      const newNote: StoredVoiceNote = {
        id: `vn-${Date.now()}`,
        customerName: resolvedName,
        transcript: parsed.transcript,
        items: pricedItems,
        createdAt: Date.now(),
        sentOnWhatsApp: false,
      };
      db.voiceNotes.unshift(newNote);
      writeDb(db);

      return res.json({ voiceNote: newNote, usedFallback: parsed.usedFallback });
    } catch (err: unknown) {
      const status =
        typeof err === 'object' && err !== null && 'statusCode' in err
          ? Number((err as { statusCode: number }).statusCode)
          : 500;
      const message = err instanceof Error ? err.message : 'Failed to process customer voice note.';
      if (status >= 500) {
        console.error('/api/voice-notes error:', message);
      }
      return res.status(status).json({ error: message });
    }
  });

  app.put('/api/voice-notes/:id', (req, res) => {
    const { id } = req.params;
    const { items } = req.body ?? {};
    const db = readDb();
    const note = db.voiceNotes.find((v) => v.id === id);
    if (!note) return res.status(404).json({ error: 'Voice note not found.' });
    if (Array.isArray(items)) {
      note.items = items;
      writeDb(db);
    }
    res.json({ voiceNote: note });
  });

  app.post('/api/voice-notes/:id/send', (req, res) => {
    const { id } = req.params;
    const db = readDb();
    const note = db.voiceNotes.find((v) => v.id === id);
    if (!note) return res.status(404).json({ error: 'Voice note not found.' });

    note.sentOnWhatsApp = true;
    const total = note.items.reduce((s, it) => s + it.amount, 0);
    db.entries.unshift({
      id: `wa-${Date.now()}`,
      timestamp: new Date().toISOString(),
      customer: note.customerName,
      total,
      payment: 'cash',
      transcript: note.transcript,
      voiceNoteId: note.id,
      items: note.items,
    });
    writeDb(db);
    res.json({ voiceNote: note, summary: computeSummary(db) });
  });

  // Optional Gemini TTS readback when GEMINI_API_KEY is available
  app.post('/api/tts', async (req, res) => {
    try {
      const { text, language = 'ta' } = req.body ?? {};
      if (!text || typeof text !== 'string') {
        return res.status(400).json({ error: 'Text is required.' });
      }
      const ai = getAiClient();
      if (!ai) {
        return res.status(404).json({ error: 'Gemini API key not set.' });
      }

      const targetLang = languageLabel(language === 'hi' || language === 'en' ? language : 'ta');
      const response = await withTimeout(
        ai.models.generateContent({
          model: 'gemini-3.8-flash-lite-tts',
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: text.trim(),
                  speechMetadata: {
                    style: `Warm, clear Indian shopkeeper speaking in ${targetLang}`,
                  },
                },
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: 'Kore' },
              },
            },
          },
        }),
        8000
      );

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        return res.status(502).json({ error: 'No audio returned from TTS model.' });
      }

      return res.json({ audioBase64: base64Audio, mimeType: 'audio/wav' });
    } catch (err: unknown) {
      const friendly = formatFriendlyGeminiError(err, languageLabel(req.body?.language) === 'Hindi' ? 'hi' : languageLabel(req.body?.language) === 'English' ? 'en' : 'ta');
      return res.status(friendly.status).json({ error: friendly.message });
    }
  });

  if (options?.enableVite !== false) {
    if (process.env.NODE_ENV !== 'production') {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    } else {
      const distPath = path.resolve(__dirname, 'dist');
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  return app;
}

const isEntrypoint =
  process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isEntrypoint && process.env.KADAI_NO_LISTEN !== 'true') {
  createApp()
    .then((app) => {
      app.listen(PORT, '0.0.0.0', () => {
        console.log(`Kadai Kanakku server listening on http://0.0.0.0:${PORT}`);
      });
    })
    .catch((err) => {
      console.error('Failed to start server:', err);
      process.exit(1);
    });
}
