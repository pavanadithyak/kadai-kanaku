import fs from 'fs';
import path from 'path';
import {
  buildEntryReadbackSentence,
  buildMissingQtySentence,
  buildOwesSummarySentence,
  buildTodayTotalSentence,
  buildUnclearSentence,
  findCatalogItem as findCatalogItemWithList,
  Language,
  normalizeUnitKey,
  parseWithRulesWithList,
  PaymentMode,
  PricedBillItem,
  priceItemsWithList,
  PriceListItem,
  RawParsedItem,
  VoiceIntent,
} from '../shared/ledgerParser';

export type { Language, PaymentMode, PricedBillItem, PriceListItem, RawParsedItem, VoiceIntent };
export {
  buildEntryReadbackSentence,
  buildMissingQtySentence,
  buildOwesSummarySentence,
  buildTodayTotalSentence,
  buildUnclearSentence,
  normalizeUnitKey,
};

function getBasePricesPath(): string {
  const candidates = [
    path.resolve(process.cwd(), 'prices.json'),
    path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', 'prices.json'),
  ];
  for (const filePath of candidates) {
    if (fs.existsSync(filePath)) {
      return filePath;
    }
  }
  throw new Error('prices.json not found');
}

function getOverridePricesPath(): string {
  const dataDir = process.env.KADAI_DATA_DIR
    ? path.resolve(process.env.KADAI_DATA_DIR)
    : path.resolve(process.cwd(), 'data');
  return path.resolve(dataDir, 'prices.json');
}

export function getPriceList(): PriceListItem[] {
  const baseRaw = fs.readFileSync(getBasePricesPath(), 'utf-8');
  const baseItems = JSON.parse(baseRaw) as PriceListItem[];

  const overridePath = getOverridePricesPath();
  if (fs.existsSync(overridePath)) {
    try {
      const overrideRaw = fs.readFileSync(overridePath, 'utf-8');
      const overrides = JSON.parse(overrideRaw) as Record<string, number>;
      return baseItems.map((item) => {
        const customRate = overrides[item.id];
        if (typeof customRate === 'number' && Number.isFinite(customRate) && customRate > 0) {
          return { ...item, rate: Math.round(customRate) };
        }
        return item;
      });
    } catch {
      return baseItems;
    }
  }
  return baseItems;
}

export function savePriceOverrides(updates: Array<{ id: string; rate: number }>): PriceListItem[] {
  const current = getPriceList();
  const map: Record<string, number> = {};
  for (const item of current) {
    map[item.id] = item.rate;
  }
  for (const upd of updates) {
    if (upd && typeof upd.id === 'string' && typeof upd.rate === 'number' && Number.isFinite(upd.rate) && upd.rate > 0) {
      map[upd.id] = Math.round(upd.rate);
    }
  }

  const overridePath = getOverridePricesPath();
  const dir = path.dirname(overridePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const tmpPath = `${overridePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(map, null, 2), 'utf-8');
  fs.renameSync(tmpPath, overridePath);
  return getPriceList();
}

export function resetPriceOverrides(): PriceListItem[] {
  const overridePath = getOverridePricesPath();
  if (fs.existsSync(overridePath)) {
    fs.unlinkSync(overridePath);
  }
  return getPriceList();
}

export function findCatalogItem(rawName: string, priceList: PriceListItem[] = getPriceList()): PriceListItem | undefined {
  return findCatalogItemWithList(rawName, priceList);
}

export function priceItemsFromCatalog(
  rawItems: RawParsedItem[],
  lang: Language,
  options?: { includeUnknownFlagged?: boolean }
): {
  pricedItems: PricedBillItem[];
  unknownItems: string[];
  missingQtyItems: string[];
} {
  return priceItemsWithList(rawItems, getPriceList(), lang, options);
}

export function parseWithRules(
  rawText: string,
  lang: Language,
  hasPending: boolean
): {
  transcript: string;
  intent: VoiceIntent;
  customer: string;
  payment: PaymentMode;
  rawItems: RawParsedItem[];
} {
  return parseWithRulesWithList(rawText, getPriceList(), lang, hasPending);
}
