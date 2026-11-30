import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kadai-kanakku-test-'));
process.env.KADAI_DATA_DIR = tempDir;
process.env.KADAI_NO_LISTEN = 'true';
process.env.GEMINI_API_KEY = '';

const { createApp } = await import('../server');
const app = await createApp({ enableVite: false });
const server = app.listen(0);
const port = (server.address() as AddressInfo).port;
const baseUrl = `http://127.0.0.1:${port}`;

test.after(() => {
  server.close();
  fs.rmSync(tempDir, { recursive: true, force: true });
});

async function postJson(pathname: string, body: unknown) {
  const res = await fetch(`${baseUrl}${pathname}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  return { status: res.status, data };
}

test('Seeded demo data: first run seeds 5 customers, 9 price-list items, and past entries', async () => {
  const sumRes = await fetch(`${baseUrl}/api/summary`);
  assert.equal(sumRes.status, 200);
  const summary = await sumRes.json();
  assert.equal(summary.balances.length, 5);
  assert.equal(summary.priceList.length, 9);
  assert.ok(summary.entries.length >= 3);
});

test('A3 & D10: audio without GEMINI_API_KEY returns localized key not set; typed input works', async () => {
  const enRes = await postJson('/api/voice', {
    audioBase64: 'UklGRg==',
    audioMimeType: 'audio/wav',
    lang: 'en',
  });
  assert.equal(enRes.status, 400);
  assert.match(String(enRes.data.error).toLowerCase(), /key not set/);

  const taRes = await postJson('/api/voice-notes', {
    audioBase64: 'UklGRg==',
    audioMimeType: 'audio/wav',
    lang: 'ta',
  });
  assert.equal(taRes.status, 400);
  assert.match(String(taRes.data.error), /சாவி அமைக்கப்படவில்லை/);

  const hiRes = await postJson('/api/voice-notes', {
    audioBase64: 'UklGRg==',
    audioMimeType: 'audio/wav',
    lang: 'hi',
  });
  assert.equal(hiRes.status, 400);
  assert.match(String(hiRes.data.error), /कुंजी सेट नहीं है/);
});

test('G1: English typed entry Murugan 2 kg rice + 1 oil credit = 270', async () => {
  const { status, data } = await postJson('/api/voice', {
    text: 'Murugan, 2 kg rice, 1 oil packet, credit',
    lang: 'en',
    pending: false,
  });
  assert.equal(status, 200);
  assert.equal(data.intent, 'entry');
  assert.equal(data.usedFallback, true);
  assert.equal(data.entry.customer, 'Murugan');
  assert.equal(data.entry.payment, 'credit');
  assert.equal(data.entry.total, 270);
  assert.equal(data.entry.items.length, 2);
  assert.equal(data.entry.items[0].name, 'rice');
  assert.equal(data.entry.items[0].amount, 120);
  assert.equal(data.entry.items[1].name, 'oil');
  assert.equal(data.entry.items[1].amount, 150);
  assert.match(data.say, /270/);
});

test('G2: Tamil typed entry totals 270 credit with Tamil read-back', async () => {
  const { status, data } = await postJson('/api/voice', {
    text: 'முருகன் அண்ணன் ரெண்டு கிலோ அரிசி ஒரு எண்ணெய் கடன்',
    lang: 'ta',
    pending: false,
  });
  assert.equal(status, 200);
  assert.equal(data.intent, 'entry');
  assert.equal(data.entry.payment, 'credit');
  assert.equal(data.entry.total, 270);
  assert.match(data.say, /மொத்தம் 270 ரூபாய்/);
  assert.match(data.say, /உதார்/);
});

test('G3: Hindi typed entry totals 270 credit with Hindi read-back', async () => {
  const { status, data } = await postJson('/api/voice', {
    text: 'मुरुगन भैया दो किलो चावल एक तेल उधार',
    lang: 'hi',
    pending: false,
  });
  assert.equal(status, 200);
  assert.equal(data.intent, 'entry');
  assert.equal(data.entry.payment, 'credit');
  assert.equal(data.entry.total, 270);
  assert.match(data.say, /कुल 270 रुपये/);
  assert.match(data.say, /उधार/);
});

test('D5, G4, C7: Entry saved only after POST /api/entries, who owes me reflects Murugan 270, Got paid reduces and clears balance', async () => {
  const g1 = await postJson('/api/voice', {
    text: 'Murugan, 2 kg rice, 1 oil packet, credit',
    lang: 'en',
  });
  // Before confirmation, Murugan 270 must NOT be in balances
  const beforeSummary = await (await fetch(`${baseUrl}/api/summary`)).json();
  const muruganBefore = beforeSummary.balances.find((b: { customer: string }) => b.customer === 'Murugan');
  assert.equal(muruganBefore, undefined);

  // Confirm & save G1
  const saved = await postJson('/api/entries', {
    customer: g1.data.entry.customer,
    items: g1.data.entry.items,
    payment: g1.data.entry.payment,
    transcript: g1.data.transcript,
  });
  assert.equal(saved.status, 200);
  const muruganSaved = saved.data.summary.balances.find((b: { customer: string }) => b.customer === 'Murugan');
  assert.equal(muruganSaved.amount, 270);

  // G4: ask "who owes me"
  const owesRes = await postJson('/api/voice', {
    text: 'who owes me',
    lang: 'en',
  });
  assert.equal(owesRes.status, 200);
  assert.equal(owesRes.data.intent, 'owes');
  assert.match(owesRes.data.say, /Murugan 270 rupees/);

  // C7: Got paid 100 -> 170 remaining; then Got paid 170 -> row removed
  const settlePartial = await postJson(`/api/customers/${muruganSaved.id}/settle`, {
    paidAmount: 100,
    payment: 'cash',
    label: 'Got paid',
  });
  assert.equal(settlePartial.status, 200);
  const muruganAfter100 = settlePartial.data.summary.balances.find(
    (b: { id: string }) => b.id === muruganSaved.id
  );
  assert.equal(muruganAfter100.amount, 170);

  const settleFull = await postJson(`/api/customers/${muruganSaved.id}/settle`, {
    paidAmount: 170,
    payment: 'cash',
    label: 'Got paid',
  });
  assert.equal(settleFull.status, 200);
  const muruganRemoved = settleFull.data.summary.balances.find(
    (b: { id: string }) => b.id === muruganSaved.id
  );
  assert.equal(muruganRemoved, undefined);
});

test('D3: Unknown items like bananas are never invented or priced', async () => {
  const mixed = await postJson('/api/voice', {
    text: 'Murugan, 2 kg rice, 2 bananas, credit',
    lang: 'en',
  });
  assert.equal(mixed.status, 200);
  assert.equal(mixed.data.intent, 'entry');
  assert.equal(mixed.data.entry.total, 120);
  assert.equal(mixed.data.entry.items.length, 1);
  assert.equal(mixed.data.entry.items[0].name, 'rice');
  assert.ok(mixed.data.unknownItems.includes('bananas'));

  const onlyUnknown = await postJson('/api/voice', {
    text: 'Murugan 2 bananas',
    lang: 'en',
  });
  assert.equal(onlyUnknown.status, 200);
  assert.equal(onlyUnknown.data.intent, 'unclear');
  assert.equal(onlyUnknown.data.entry, null);
});

test('D7 & D8: Unclear input gives exact retry prompt and missing quantity is not guessed', async () => {
  const unclear = await postJson('/api/voice', {
    text: 'hello testing background noise',
    lang: 'en',
  });
  assert.equal(unclear.status, 200);
  assert.equal(unclear.data.intent, 'unclear');
  assert.equal(unclear.data.entry, null);
  assert.equal(unclear.data.say, 'I could not hear clearly, please say it again');

  const noQty = await postJson('/api/voice', {
    text: 'Murugan rice credit',
    lang: 'en',
  });
  assert.equal(noQty.status, 200);
  assert.equal(noQty.data.intent, 'unclear');
  assert.equal(noQty.data.entry, null);
});

test('C8: Customer voice note flags items not in prices.json', async () => {
  const res = await postJson('/api/voice-notes', {
    text: '2 kg rice, 2 bananas',
    customerName: 'Priya',
    lang: 'en',
  });
  assert.equal(res.status, 200);
  const items = res.data.voiceNote.items;
  assert.equal(items.length, 2);
  assert.equal(items[0].name, 'rice');
  assert.equal(items[0].amount, 120);
  assert.equal(items[1].label, 'bananas');
  assert.equal(items[1].notInPriceList, true);
  assert.equal(items[1].amount, 0);
});

async function putJson(pathname: string, body: unknown) {
  const res = await fetch(`${baseUrl}${pathname}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  return { status: res.status, data };
}

test('S1, S2, S3: Fresh install has no profile, empty names fail in chosen language, valid profile persists in shop.json', async () => {
  // S1: No shop.json on fresh install
  const initialRes = await fetch(`${baseUrl}/api/profile`);
  const initial = await initialRes.json();
  assert.equal(initialRes.status, 200);
  assert.equal(initial.exists, false);
  assert.equal(initial.profile, null);
  assert.equal(initial.prices.length, 9);

  // S2: Empty shopName returns localized error in Tamil, Hindi, and English
  const errTa = await postJson('/api/profile', { ownerName: 'முருகன்', shopName: '', language: 'ta' });
  assert.equal(errTa.status, 400);
  assert.match(errTa.data.error, /உரிமையாளர்/);

  const errHi = await postJson('/api/profile', { ownerName: 'मुरुगन', shopName: '', language: 'hi' });
  assert.equal(errHi.status, 400);
  assert.match(errHi.data.error, /मालिक/);

  const errEn = await postJson('/api/profile', { ownerName: '', shopName: 'Sri Stores', language: 'en' });
  assert.equal(errEn.status, 400);
  assert.match(errEn.data.error, /owner name/i);

  // Still does not exist after failed validation
  const stillMissing = await (await fetch(`${baseUrl}/api/profile`)).json();
  assert.equal(stillMissing.exists, false);

  // S3: Valid profile saves into shop.json and returns exists: true + updates config UPI
  const created = await postJson('/api/profile', {
    ownerName: 'Murugan',
    shopName: 'Sri Murugan Stores',
    mobileNumber: '9876543210',
    upiId: 'murugan@okicici',
    language: 'en',
  });
  assert.equal(created.status, 200);
  assert.equal(created.data.exists, true);
  assert.equal(created.data.profile.shopName, 'Sri Murugan Stores');
  assert.equal(fs.existsSync(path.join(tempDir, 'shop.json')), true);

  const afterCreate = await (await fetch(`${baseUrl}/api/profile`)).json();
  assert.equal(afterCreate.exists, true);
  assert.equal(afterCreate.profile.ownerName, 'Murugan');
  assert.equal(afterCreate.profile.shopName, 'Sri Murugan Stores');

  const cfg = await (await fetch(`${baseUrl}/api/config`)).json();
  assert.equal(cfg.hasUpi, true);
  assert.equal(cfg.upiId, 'murugan@okicici');
});

test('S5: Updating rice price on profile updates subsequent bill totals immediately and rejects invalid owner/price edits', async () => {
  const emptyShopPut = await putJson('/api/profile', {
    ownerName: 'Murugan',
    shopName: '',
    language: 'ta',
  });
  assert.equal(emptyShopPut.status, 400);
  assert.match(emptyShopPut.data.error, /உரிமையாளர்/);

  const badPricePut = await putJson('/api/profile', {
    ownerName: 'Murugan',
    shopName: 'Sri Murugan Stores',
    language: 'en',
    prices: [{ id: 'rice', rate: 0 }],
  });
  assert.equal(badPricePut.status, 400);
  assert.match(badPricePut.data.error, /greater than 0/i);

  const updated = await putJson('/api/profile', {
    ownerName: 'Murugan',
    shopName: 'Sri Murugan Stores',
    language: 'en',
    prices: [{ id: 'rice', rate: 70 }],
  });
  assert.equal(updated.status, 200);
  const riceItem = updated.data.prices.find((p: { id: string }) => p.id === 'rice');
  assert.equal(riceItem.rate, 70);

  const sale = await postJson('/api/voice', {
    text: 'Murugan, 2 kg rice, credit',
    lang: 'en',
  });
  assert.equal(sale.status, 200);
  assert.equal(sale.data.intent, 'entry');
  assert.equal(sale.data.entry.total, 140);
  assert.equal(sale.data.entry.items[0].rate, 70);
  assert.equal(sale.data.entry.items[0].amount, 140);
});

test('Offline fallback: enhanced rule-based parsing handles stuck units, grams, post-item qty, trailing customer, and fractions', async () => {
  // Stuck units + gram-to-kg conversion (rice=70 from S5, dal=130 -> 2*70 + 0.5*130 = 205)
  const gramsRes = await postJson('/api/voice', {
    text: 'Murugan 2kg rice, 500g dal, credit',
    lang: 'en',
  });
  assert.equal(gramsRes.status, 200);
  assert.equal(gramsRes.data.intent, 'entry');
  assert.equal(gramsRes.data.entry.total, 205);
  assert.equal(gramsRes.data.entry.items[1].qty, 0.5);
  assert.equal(gramsRes.data.entry.items[1].amount, 65);

  // Quantity after item + trailing customer ("for Suresh")
  const postQtyRes = await postJson('/api/voice', {
    text: 'rice 2 kg, oil 1 packet for Suresh credit',
    lang: 'en',
  });
  assert.equal(postQtyRes.status, 200);
  assert.equal(postQtyRes.data.intent, 'entry');
  assert.equal(postQtyRes.data.entry.customer, 'Suresh');
  assert.equal(postQtyRes.data.entry.payment, 'credit');
  assert.equal(postQtyRes.data.entry.total, 290);

  // Tamil fractions + UPI
  const tamilFrac = await postJson('/api/voice', {
    text: 'ரவி அரை கிலோ பருப்பு, ஒன்றரை கிலோ சர்க்கரை, யுபிஐ',
    lang: 'ta',
  });
  assert.equal(tamilFrac.status, 200);
  assert.equal(tamilFrac.data.intent, 'entry');
  assert.equal(tamilFrac.data.entry.payment, 'upi');
  // 0.5 * 130 = 65; 1.5 * 45 = 67.5 -> 68; total = 133
  assert.equal(tamilFrac.data.entry.total, 133);

  // Hindi fractions + grams
  const hindiFrac = await postJson('/api/voice', {
    text: 'रमेश डेढ़ किलो चावल, 500 ग्राम नमक, नकद',
    lang: 'hi',
  });
  assert.equal(hindiFrac.status, 200);
  assert.equal(hindiFrac.data.intent, 'entry');
  assert.equal(hindiFrac.data.entry.payment, 'cash');
  // 1.5 * 70 = 105; 0.5 * 20 = 10; total = 115
  assert.equal(hindiFrac.data.entry.total, 115);
});

test('Offline fallback: shared local engine executes core ledger intents with zero server/Gemini access, and Gemini error falls back when backup text exists', async () => {
  const { interpretVoiceTurnLocally } = await import('../shared/ledgerParser');
  const basePrices = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'prices.json'), 'utf-8')
  );

  // Pure local execution (simulates browser completely offline)
  const localEntry = interpretVoiceTurnLocally({
    text: 'Karthik 2 kg rice, 1 oil, credit',
    lang: 'en',
    hasPending: false,
    priceList: basePrices,
  });
  assert.equal(localEntry.intent, 'entry');
  assert.equal(localEntry.usedFallback, true);
  assert.equal(localEntry.entry?.customer, 'Karthik');
  assert.equal(localEntry.entry?.total, 270);

  const localOwes = interpretVoiceTurnLocally({
    text: 'who owes me',
    lang: 'en',
    hasPending: false,
    priceList: basePrices,
    balances: [{ customer: 'Karthik', amount: 270 }],
  });
  assert.equal(localOwes.intent, 'owes');
  assert.match(localOwes.say, /Karthik 270 rupees/);

  const localTotal = interpretVoiceTurnLocally({
    text: "today's total",
    lang: 'en',
    hasPending: false,
    priceList: basePrices,
    cashTotal: 500,
    upiTotal: 100,
    creditTotal: 270,
  });
  assert.equal(localTotal.intent, 'total');
  assert.match(localTotal.say, /870 rupees/);

  const localConfirmYes = interpretVoiceTurnLocally({
    text: 'yes save',
    lang: 'en',
    hasPending: true,
    priceList: basePrices,
  });
  assert.equal(localConfirmYes.intent, 'yes');

  // Audio + backup text when Gemini is unreachable/unconfigured rescues via rule-based fallback
  const rescued = await postJson('/api/voice', {
    audioBase64: 'UklGRg==',
    audioMimeType: 'audio/wav',
    text: 'Murugan 1 kg sugar cash',
    lang: 'en',
  });
  assert.equal(rescued.status, 200);
  assert.equal(rescued.data.intent, 'entry');
  assert.equal(rescued.data.usedFallback, true);
  assert.equal(rescued.data.entry.total, 45);
});

test('Demo readiness: POST /api/demo/reset restores 5 customers, 3 entries, and default 9 prices while keeping shop profile', async () => {
  const resetRes = await postJson('/api/demo/reset', {});
  assert.equal(resetRes.status, 200);
  assert.equal(resetRes.data.summary.balances.length, 5);
  assert.equal(resetRes.data.summary.entries.length, 3);
  assert.equal(resetRes.data.prices.length, 9);
  const rice = resetRes.data.prices.find((p: { id: string }) => p.id === 'rice');
  assert.equal(rice.rate, 60);
  const profAfter = await (await fetch(`${baseUrl}/api/profile`)).json();
  assert.equal(profAfter.exists, true);
  assert.equal(profAfter.profile.shopName, 'Sri Murugan Stores');
});


