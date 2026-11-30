import {
  AppConfig,
  BillItem,
  CustomerVoiceNote,
  Language,
  PaymentMode,
  PriceListItem,
  ProfileResponse,
  SummaryResponse,
  VoiceApiResponse,
} from '../types';
import {
  cacheConfigSnapshot,
  cacheProfileSnapshot,
  cacheSummarySnapshot,
  createProfileOffline,
  createVoiceNoteOffline,
  getOfflineProfileResponse,
  markVoiceNoteSentOffline,
  OfflineMutation,
  readOfflineQueue,
  readOfflineSnapshot,
  resetDemoOffline,
  runOfflineVoiceTurn,
  saveEntryOffline,
  settleCustomerOffline,
  updateProfileOffline,
  updateSettingsOffline,
  updateVoiceNoteItemsOffline,
  writeOfflineQueue,
} from './offlineLedger';

export function formatINR(amount: number): string {
  const rounded = Math.round(amount);
  return `₹${rounded.toLocaleString('en-IN')}`;
}

function isNetworkOrGatewayFailure(err: unknown, status?: number): boolean {
  if (typeof status === 'number' && status >= 502 && status <= 504) {
    return true;
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return true;
  }
  if (err instanceof TypeError) {
    return true;
  }
  const msg = err instanceof Error ? err.message.toLowerCase() : '';
  return msg.includes('failed to fetch') || msg.includes('networkerror') || msg.includes('load failed');
}

async function replayMutation(mut: OfflineMutation, idMap: Map<string, string>): Promise<void> {
  if (mut.type === 'create_profile') {
    await fetch('/api/profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(mut.payload),
    });
    return;
  }
  if (mut.type === 'update_profile') {
    await fetch('/api/profile', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(mut.payload),
    });
    return;
  }
  if (mut.type === 'update_settings') {
    await fetch('/api/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(mut.payload),
    });
    return;
  }
  if (mut.type === 'save_entry') {
    await fetch('/api/entries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(mut.payload),
    });
    return;
  }
  if (mut.type === 'settle_customer') {
    await fetch(`/api/customers/${encodeURIComponent(mut.payload.customerId)}/settle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        paidAmount: mut.payload.paidAmount,
        payment: mut.payload.payment,
        label: mut.payload.label,
      }),
    });
    return;
  }
  if (mut.type === 'create_voice_note') {
    const res = await fetch('/api/voice-notes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: mut.payload.text,
        customerName: mut.payload.customerName,
        lang: mut.payload.lang,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.voiceNote?.id) {
        idMap.set(mut.payload.localId, data.voiceNote.id);
      }
    }
    return;
  }
  if (mut.type === 'update_voice_note') {
    const targetId = idMap.get(mut.payload.id) || mut.payload.id;
    await fetch(`/api/voice-notes/${encodeURIComponent(targetId)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: mut.payload.items }),
    });
    return;
  }
  if (mut.type === 'send_voice_note') {
    const targetId = idMap.get(mut.payload.id) || mut.payload.id;
    await fetch(`/api/voice-notes/${encodeURIComponent(targetId)}/send`, {
      method: 'POST',
    });
  }
}

let flushInFlight: Promise<void> | null = null;

export async function flushOfflineQueue(): Promise<void> {
  if (flushInFlight) return flushInFlight;
  const queue = readOfflineQueue();
  if (queue.length === 0) return;

  flushInFlight = (async () => {
    const remaining: OfflineMutation[] = [];
    const idMap = new Map<string, string>();
    let stoppedOnNetwork = false;

    for (let i = 0; i < queue.length; i++) {
      if (stoppedOnNetwork) {
        remaining.push(queue[i]);
        continue;
      }
      try {
        await replayMutation(queue[i], idMap);
      } catch {
        stoppedOnNetwork = true;
        remaining.push(queue[i]);
      }
    }
    writeOfflineQueue(remaining);
  })().finally(() => {
    flushInFlight = null;
  });

  return flushInFlight;
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    flushOfflineQueue().catch(() => undefined);
  });
}

export async function fetchConfig(): Promise<AppConfig> {
  try {
    const res = await fetch('/api/config');
    if (!res.ok) {
      if (res.status >= 502) return readOfflineSnapshot().config;
      throw new Error('Failed to load config');
    }
    const cfg = (await res.json()) as AppConfig;
    cacheConfigSnapshot(cfg);
    return cfg;
  } catch (err) {
    if (isNetworkOrGatewayFailure(err)) {
      return readOfflineSnapshot().config;
    }
    throw err;
  }
}

export async function fetchProfile(): Promise<ProfileResponse> {
  try {
    await flushOfflineQueue();
    const res = await fetch('/api/profile');
    if (!res.ok) {
      if (res.status >= 502) return getOfflineProfileResponse();
      throw new Error('Failed to load shop profile');
    }
    const data = (await res.json()) as ProfileResponse;
    cacheProfileSnapshot(data);
    return data;
  } catch (err) {
    if (isNetworkOrGatewayFailure(err)) {
      return getOfflineProfileResponse();
    }
    throw err;
  }
}

export async function createShopProfile(payload: {
  ownerName: string;
  shopName: string;
  mobileNumber?: string;
  upiId?: string;
  language: Language;
}): Promise<ProfileResponse> {
  try {
    const res = await fetch('/api/profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      if (res.status >= 502) return createProfileOffline(payload);
      throw new Error(data.error || 'Failed to create shop profile');
    }
    const profRes = data as ProfileResponse;
    cacheProfileSnapshot(profRes);
    return profRes;
  } catch (err) {
    if (isNetworkOrGatewayFailure(err)) {
      return createProfileOffline(payload);
    }
    throw err;
  }
}

export async function updateShopProfile(payload: {
  ownerName: string;
  shopName: string;
  mobileNumber?: string;
  upiId?: string;
  language: Language;
  prices?: Array<{ id: string; rate: number }>;
}): Promise<ProfileResponse> {
  try {
    const res = await fetch('/api/profile', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      if (res.status >= 502) return updateProfileOffline(payload);
      throw new Error(data.error || 'Failed to update shop profile');
    }
    const profRes = data as ProfileResponse;
    cacheProfileSnapshot(profRes);
    return profRes;
  } catch (err) {
    if (isNetworkOrGatewayFailure(err)) {
      return updateProfileOffline(payload);
    }
    throw err;
  }
}

export async function fetchSummary(): Promise<SummaryResponse> {
  try {
    await flushOfflineQueue();
    const res = await fetch('/api/summary');
    if (!res.ok) {
      if (res.status >= 502) return readOfflineSnapshot().summary;
      throw new Error('Failed to load shop ledger summary');
    }
    const summary = (await res.json()) as SummaryResponse;
    cacheSummarySnapshot(summary);
    return summary;
  } catch (err) {
    if (isNetworkOrGatewayFailure(err)) {
      return readOfflineSnapshot().summary;
    }
    throw err;
  }
}

export async function updateShopSettings(payload: {
  shopName?: string;
  language?: Language;
  setupCompleted?: boolean;
}): Promise<void> {
  try {
    const res = await fetch('/api/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok && res.status >= 502) {
      updateSettingsOffline(payload);
      return;
    }
    const snap = readOfflineSnapshot();
    if (payload.shopName) snap.summary.shopName = payload.shopName;
    if (payload.language) snap.summary.language = payload.language;
    if (typeof payload.setupCompleted === 'boolean') snap.summary.setupCompleted = payload.setupCompleted;
    cacheSummarySnapshot(snap.summary);
  } catch {
    updateSettingsOffline(payload);
  }
}

export async function sendVoiceTurn(payload: {
  audioBase64?: string;
  audioMimeType?: string;
  text?: string;
  lang: Language;
  pending?: boolean;
}): Promise<VoiceApiResponse> {
  const backupText = payload.text?.trim();
  try {
    const response = await fetch('/api/voice', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await response.json();
    if (!response.ok) {
      if (backupText && (response.status >= 500 || response.status === 429 || response.status === 400)) {
        return runOfflineVoiceTurn({
          text: backupText,
          lang: payload.lang,
          pending: payload.pending,
        });
      }
      throw new Error(data.error || 'Could not process voice input.');
    }
    return data as VoiceApiResponse;
  } catch (err) {
    if (backupText && isNetworkOrGatewayFailure(err)) {
      return runOfflineVoiceTurn({
        text: backupText,
        lang: payload.lang,
        pending: payload.pending,
      });
    }
    throw err;
  }
}

export async function saveConfirmedEntry(payload: {
  customer: string;
  items: BillItem[];
  payment: PaymentMode;
  transcript?: string;
}): Promise<{ summary: SummaryResponse }> {
  try {
    const response = await fetch('/api/entries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await response.json();
    if (!response.ok) {
      if (response.status >= 502) return saveEntryOffline(payload);
      throw new Error(data.error || 'Failed to save entry.');
    }
    if (data?.summary) cacheSummarySnapshot(data.summary);
    return data;
  } catch (err) {
    if (isNetworkOrGatewayFailure(err)) {
      return saveEntryOffline(payload);
    }
    throw err;
  }
}

export async function remindCustomerApi(customerId: string): Promise<void> {
  try {
    await fetch(`/api/customers/${encodeURIComponent(customerId)}/remind`, {
      method: 'POST',
    });
  } catch {
    // offline remind link (wa.me) still works without backend call
  }
}

export async function remindAllApi(): Promise<void> {
  try {
    await fetch('/api/customers/remind-all', {
      method: 'POST',
    });
  } catch {
    // non-fatal when offline
  }
}

export async function settleCustomerApi(
  customerId: string,
  paidAmount: number,
  payment: PaymentMode,
  label: string
): Promise<{ summary: SummaryResponse }> {
  try {
    const response = await fetch(`/api/customers/${encodeURIComponent(customerId)}/settle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paidAmount, payment, label }),
    });
    const data = await response.json();
    if (!response.ok) {
      if (response.status >= 502) {
        return settleCustomerOffline(customerId, paidAmount, payment, label);
      }
      throw new Error(data.error || 'Failed to record payment');
    }
    if (data?.summary) cacheSummarySnapshot(data.summary);
    return data;
  } catch (err) {
    if (isNetworkOrGatewayFailure(err)) {
      return settleCustomerOffline(customerId, paidAmount, payment, label);
    }
    throw err;
  }
}

export async function createVoiceNoteOrder(payload: {
  audioBase64?: string;
  audioMimeType?: string;
  text?: string;
  customerName?: string;
  lang: Language;
}): Promise<{ voiceNote: CustomerVoiceNote }> {
  const backupText = payload.text?.trim();
  try {
    const response = await fetch('/api/voice-notes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await response.json();
    if (!response.ok) {
      if (backupText && (response.status >= 500 || response.status === 429 || response.status === 400)) {
        return createVoiceNoteOffline({
          text: backupText,
          customerName: payload.customerName,
          lang: payload.lang,
        });
      }
      throw new Error(data.error || 'Failed to parse customer voice note.');
    }
    if (data?.voiceNote) {
      const snap = readOfflineSnapshot();
      snap.summary.voiceNotes = [
        data.voiceNote,
        ...snap.summary.voiceNotes.filter((v) => v.id !== data.voiceNote.id),
      ];
      cacheSummarySnapshot(snap.summary);
    }
    return data;
  } catch (err) {
    if (backupText && isNetworkOrGatewayFailure(err)) {
      return createVoiceNoteOffline({
        text: backupText,
        customerName: payload.customerName,
        lang: payload.lang,
      });
    }
    throw err;
  }
}

export async function updateVoiceNoteItems(
  id: string,
  items: BillItem[]
): Promise<{ voiceNote: CustomerVoiceNote }> {
  try {
    const response = await fetch(`/api/voice-notes/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items }),
    });
    const data = await response.json();
    if (!response.ok) {
      if (response.status >= 502) return updateVoiceNoteItemsOffline(id, items);
      throw new Error(data.error || 'Failed to update bill items');
    }
    return data;
  } catch (err) {
    if (isNetworkOrGatewayFailure(err)) {
      return updateVoiceNoteItemsOffline(id, items);
    }
    throw err;
  }
}

export async function markVoiceNoteSentApi(
  id: string
): Promise<{ summary: SummaryResponse }> {
  try {
    const response = await fetch(`/api/voice-notes/${encodeURIComponent(id)}/send`, {
      method: 'POST',
    });
    const data = await response.json();
    if (!response.ok) {
      if (response.status >= 502) return markVoiceNoteSentOffline(id);
      throw new Error(data.error || 'Failed to send WhatsApp bill');
    }
    if (data?.summary) cacheSummarySnapshot(data.summary);
    return data;
  } catch (err) {
    if (isNetworkOrGatewayFailure(err)) {
      return markVoiceNoteSentOffline(id);
    }
    throw err;
  }
}

export async function generateTtsAudio(text: string, language: Language): Promise<HTMLAudioElement> {
  const response = await fetch('/api/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, language }),
  });
  const data = await response.json();
  if (!response.ok || !data.audioBase64) {
    throw new Error(data.error || 'Could not generate voice readback.');
  }
  return new Audio(`data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`);
}

export async function resetDemoDataApi(): Promise<{
  summary: SummaryResponse;
  prices: PriceListItem[];
}> {
  try {
    const res = await fetch('/api/demo/reset', {
      method: 'POST',
    });
    const data = await res.json();
    if (!res.ok) {
      if (res.status >= 502) return resetDemoOffline();
      throw new Error(data.error || 'Failed to reset demo data.');
    }
    const result = data as { summary: SummaryResponse; prices: PriceListItem[] };
    cacheSummarySnapshot({ ...result.summary, priceList: result.prices });
    writeOfflineQueue([]);
    return result;
  } catch (err) {
    if (isNetworkOrGatewayFailure(err)) {
      return resetDemoOffline();
    }
    throw err;
  }
}
