import React, { useEffect, useRef, useState } from 'react';
import { BillItem, CustomerVoiceNote, Language } from '../types';
import { SAMPLE_CUSTOMER_VOICE_ORDERS, Translations } from '../i18n/translations';
import {
  createVoiceNoteOrder,
  formatINR,
  updateVoiceNoteItems,
} from '../utils/audioAndApi';
import { speakOrFallback } from '../utils/speechReadback';
import { blobToBase64, convertAudioBlobTo16kMonoWavBase64 } from '../utils/wavRecorder';

interface CustomerVoiceNoteScreenProps {
  voiceNote: CustomerVoiceNote;
  language: Language;
  shopName: string;
  hasServerKey: boolean;
  upiId: string;
  t: Translations;
  onGoHome: () => void;
  onUpdateVoiceNote: (updated: CustomerVoiceNote) => void;
  onSendWhatsAppBill: (note: CustomerVoiceNote) => void;
  onShowToast: (msg: string) => void;
}

export const CustomerVoiceNoteScreen: React.FC<CustomerVoiceNoteScreenProps> = ({
  voiceNote,
  language,
  shopName,
  hasServerKey,
  upiId,
  t,
  onGoHome,
  onUpdateVoiceNote,
  onSendWhatsAppBill,
  onShowToast,
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editQty, setEditQty] = useState('');
  const [editAmount, setEditAmount] = useState('');

  const [showNewOrderBox, setShowNewOrderBox] = useState(false);
  const [newOrderText, setNewOrderText] = useState('');
  const [isParsingOrder, setIsParsingOrder] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);

  const [showWhatsAppPreview, setShowWhatsAppPreview] = useState(false);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const totalBill = voiceNote.items.reduce((sum, item) => sum + item.amount, 0);

  async function togglePlayVoiceNote() {
    if (isPlaying) {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      setIsPlaying(false);
      return;
    }

    const res = await speakOrFallback({
      text: voiceNote.transcript,
      lang: language,
      hasServerKey,
      onStart: () => setIsPlaying(true),
      onEnd: () => setIsPlaying(false),
    });

    if (res.audioEl) audioRef.current = res.audioEl;
    if (!res.spoken) {
      setIsPlaying(false);
      onShowToast(t.voiceConfirmFallbackPrompt);
    }
  }

  function startEditItem(item: BillItem) {
    setEditingItemId(item.id);
    setEditQty(String(item.qty));
    setEditAmount(String(item.amount));
  }

  async function saveItemEdit(id: string) {
    const updatedItems = voiceNote.items.map((it) => {
      if (it.id !== id) return it;
      const newQty = Math.max(0.1, Number(editQty) || it.qty);
      const newAmt = Math.max(0, Math.round(Number(editAmount) || 0));
      return {
        ...it,
        qty: newQty,
        amount: newAmt,
        rate: Math.round(newAmt / newQty),
      };
    });
    const updated = { ...voiceNote, items: updatedItems };
    onUpdateVoiceNote(updated);
    setEditingItemId(null);
    try {
      await updateVoiceNoteItems(voiceNote.id, updatedItems);
    } catch {
      // non-fatal
    }
  }

  async function deleteItem(id: string) {
    const updatedItems = voiceNote.items.filter((it) => it.id !== id);
    const updated = { ...voiceNote, items: updatedItems };
    onUpdateVoiceNote(updated);
    setEditingItemId(null);
    try {
      await updateVoiceNoteItems(voiceNote.id, updatedItems);
    } catch {
      // non-fatal
    }
  }

  async function handleParseNewOrder(sample?: { customerName: string; transcript: string }) {
    const text = (sample ? sample.transcript : newOrderText).trim();
    if (!text || isParsingOrder) return;
    setParseError(null);
    setIsParsingOrder(true);
    try {
      const { voiceNote: created } = await createVoiceNoteOrder({
        text,
        customerName: sample?.customerName,
        lang: language,
      });
      onUpdateVoiceNote(created);
      setNewOrderText('');
      setShowNewOrderBox(false);
    } catch (err: unknown) {
      setParseError(err instanceof Error ? err.message : 'Failed to parse voice note');
    } finally {
      setIsParsingOrder(false);
    }
  }

  async function handleAudioFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || isParsingOrder) return;

    if (!hasServerKey) {
      setShowNewOrderBox(true);
      setParseError(t.noKeyNotice);
      return;
    }

    setParseError(null);
    setShowNewOrderBox(true);
    setIsParsingOrder(true);
    try {
      let payload: { audioBase64: string; audioMimeType: string };
      try {
        payload = await convertAudioBlobTo16kMonoWavBase64(file);
      } catch {
        const rawBase64 = await blobToBase64(file);
        payload = {
          audioBase64: rawBase64,
          audioMimeType: file.type || 'audio/wav',
        };
      }
      const { voiceNote: created } = await createVoiceNoteOrder({
        audioBase64: payload.audioBase64,
        audioMimeType: payload.audioMimeType,
        lang: language,
      });
      onUpdateVoiceNote(created);
      setShowNewOrderBox(false);
    } catch (err: unknown) {
      setParseError(err instanceof Error ? err.message : 'Failed to process audio file');
    } finally {
      setIsParsingOrder(false);
    }
  }

  const cleanUpiId = upiId.trim();
  const upiLink = cleanUpiId
    ? `upi://pay?pa=${encodeURIComponent(cleanUpiId)}&pn=${encodeURIComponent(shopName)}&am=${totalBill}&cu=INR`
    : '';

  const formattedReceipt = [
    `*${shopName}*`,
    `${t.customerLabel}: ${voiceNote.customerName}`,
    '---',
    ...voiceNote.items.map(
      (it) =>
        `• ${it.label} (${it.qty} ${it.unitLabel}) — ${
          it.notInPriceList && it.amount === 0 ? t.notInPriceListBadge : formatINR(it.amount)
        }`
    ),
    '---',
    `*${t.totalBillLabel}: ${formatINR(totalBill)}*`,
    ...(upiLink ? ['', `UPI: ${upiLink}`] : []),
  ].join('\n');

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(formattedReceipt)}`;

  async function copyReceipt() {
    try {
      await navigator.clipboard.writeText(formattedReceipt);
      onShowToast(t.copiedToast);
    } catch {
      onShowToast(t.copiedToast);
    }
  }

  const sampleOrders = SAMPLE_CUSTOMER_VOICE_ORDERS[language];

  return (
    <div className="flex flex-col w-full text-[#12142b] gap-5 py-1">
      {/* Top Navigation Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onGoHome}
            className="btn-key btn-key-outline px-4 flex items-center justify-center gap-1.5 text-[15px] font-semibold"
          >
            <span className="material-symbols-outlined text-[20px]">home</span>
            <span>{t.homeBtn}</span>
          </button>
          <h1 className="text-[22px] sm:text-[24px] leading-[1.4] text-[#12142b] font-semibold">
            {t.voiceBillTitle}
          </h1>
        </div>

        <button
          type="button"
          onClick={() => setShowNewOrderBox((v) => !v)}
          className="btn-key btn-key-outline px-4 text-[14px] font-semibold shrink-0 flex items-center gap-1.5"
        >
          <span className="material-symbols-outlined text-[18px]">add</span>
          <span>{t.newVoiceOrderBtn}</span>
        </button>
      </header>

      {/* Upload / Text Voice Note Box */}
      {showNewOrderBox && (
        <div className="p-4 rounded-[16px] bg-[#fffefa] border border-[#ddd8cb] flex flex-col gap-3">
          {!hasServerKey && (
            <div className="rounded-[14px] bg-[#faf8f4] border border-[#ddd8cb] px-3.5 py-2.5 text-[14px] text-[#5c5e70]">
              {t.noKeyNotice}
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*"
            onChange={handleAudioFileUpload}
            className="hidden"
          />
          <button
            type="button"
            disabled={isParsingOrder}
            onClick={() => fileInputRef.current?.click()}
            className="btn-key btn-key-outline w-full font-semibold text-[15px] flex items-center justify-center gap-2"
          >
            <span className="material-symbols-outlined text-[20px]">upload_file</span>
            <span>{t.uploadAudioBtn}</span>
          </button>

          <textarea
            rows={2}
            value={newOrderText}
            onChange={(e) => setNewOrderText(e.target.value)}
            placeholder={t.newCustomerOrderPlaceholder}
            className="w-full rounded-[14px] bg-[#faf8f4] border border-[#ddd8cb] px-3.5 py-2.5 text-[15px] text-[#12142b] resize-none"
          />
          {parseError && (
            <p className="text-[13px] text-[#93000a] bg-[#ffdad6] px-3 py-2 rounded-[14px]">
              {parseError}
            </p>
          )}
          <button
            type="button"
            disabled={!newOrderText.trim() || isParsingOrder}
            onClick={() => handleParseNewOrder()}
            className="btn-key btn-key-primary text-[15px] font-semibold"
          >
            {isParsingOrder ? t.parsingWait : t.parseCustomerOrderBtn}
          </button>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1">
            {sampleOrders.map((s, idx) => (
              <button
                key={idx}
                type="button"
                disabled={isParsingOrder}
                onClick={() => handleParseNewOrder(s)}
                className="text-left text-[13px] px-3 py-2.5 rounded-[14px] bg-[#faf8f4] border border-[#ddd8cb] text-[#12142b] leading-[1.5]"
              >
                <span className="font-semibold">{s.customerName}:</span> “{s.transcript}”
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-[340px_1fr] gap-6 items-start">
        {/* Left Column: Audio Transcript + Total + WhatsApp Action */}
        <div className="flex flex-col gap-4 bg-[#fffefa] border border-[#ddd8cb] rounded-[16px] p-5">
          <span className="text-[13px] font-semibold uppercase text-[#5c5e70] tracking-[0.06em]">
            {t.customerAudioEyebrow}
          </span>

          <div className="bg-[#e8ecdf] rounded-[14px] p-3.5 flex flex-col gap-3">
            <button
              type="button"
              onClick={togglePlayVoiceNote}
              className="btn-key btn-key-primary px-4 text-[14px] font-semibold flex items-center justify-center gap-1.5"
            >
              <span className="material-symbols-outlined material-symbols-filled text-[20px]">
                {isPlaying ? 'pause' : 'play_arrow'}
              </span>
              <span>{isPlaying ? t.pauseBtn : t.playBtn}</span>
            </button>
            <p className="text-[15px] text-[#12142b] leading-[1.6] break-words">
              {t.heardPrefix} “{voiceNote.transcript}”
            </p>
          </div>

          <div className="flex items-baseline justify-between pt-2">
            <span className="text-[18px] text-[#12142b] font-medium">{t.totalBillLabel}</span>
            <span className="font-display-amount text-[36px] leading-[44px] text-[#625087] font-semibold tracking-tight">
              {formatINR(totalBill)}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setShowWhatsAppPreview(true)}
            className="btn-key btn-key-primary w-full font-semibold text-[17px] flex items-center justify-center gap-2"
          >
            <span className="material-symbols-outlined text-[22px]">send</span>
            <span>{t.sendBillWhatsAppBtn}</span>
          </button>
        </div>

        {/* Right Column: Customer Name & Draft Bill Items */}
        <div className="flex flex-col bg-[#fffefa] border border-[#ddd8cb] rounded-[16px] p-5 gap-3">
          <div>
            <span className="text-[13px] font-semibold uppercase tracking-[0.06em] text-[#5c5e70]">
              {t.customerLabel}
            </span>
            <h2 className="text-[22px] leading-[1.4] text-[#12142b] font-semibold">
              {voiceNote.customerName}
            </h2>
          </div>

          <div className="flex flex-col w-full">
            {voiceNote.items.map((item) => {
              const isEditing = editingItemId === item.id;
              return (
                <React.Fragment key={item.id}>
                  {isEditing ? (
                    <div className="py-3 px-3 my-1 rounded-[14px] bg-[#faf8f4] border border-[#ddd8cb] flex flex-col gap-2.5">
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          step="0.25"
                          min="0.25"
                          value={editQty}
                          onChange={(e) => setEditQty(e.target.value)}
                          className="flex-1 h-11 px-3 rounded-[14px] bg-[#fffefa] border border-[#ddd8cb] font-display-amount text-[15px]"
                        />
                        <input
                          type="number"
                          min={0}
                          value={editAmount}
                          onChange={(e) => setEditAmount(e.target.value)}
                          className="w-28 h-11 px-3 rounded-[14px] bg-[#fffefa] border border-[#ddd8cb] font-display-amount text-[15px]"
                        />
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => deleteItem(item.id)}
                          className="btn-key btn-key-lime px-4 text-[13px] font-semibold"
                        >
                          {t.deleteItemBtn}
                        </button>
                        <button
                          type="button"
                          onClick={() => saveItemEdit(item.id)}
                          className="btn-key btn-key-primary px-5 text-[13px] font-semibold"
                        >
                          {t.saveItemBtn}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => startEditItem(item)}
                      className="w-full text-left flex items-center justify-between py-3.5 hover:bg-[#f5f2ea] transition-colors min-h-[60px] gap-3"
                    >
                      <div className="flex flex-col pr-2 min-w-0">
                        <span className="text-[18px] leading-[1.5] text-[#12142b] font-medium break-words">
                          {item.label}
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[14px] text-[#5c5e70] leading-[1.5]">
                            {item.qty} {item.unitLabel}
                          </span>
                          {item.notInPriceList && (
                            <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#8a5300]">
                              <span
                                aria-hidden="true"
                                className="w-2 h-2 rounded-full bg-[#c87a60]"
                              />
                              <span>{t.notInPriceListBadge}</span>
                            </span>
                          )}
                        </div>
                      </div>
                      <span
                        className={`font-display-amount text-[24px] leading-[32px] font-semibold shrink-0 ${
                          item.notInPriceList && item.amount === 0
                            ? 'text-[#8a5300]'
                            : 'text-[#12142b]'
                        }`}
                      >
                        {formatINR(item.amount)}
                      </span>
                    </button>
                  )}
                  <div className="w-full h-[1px] bg-[#ddd8cb]" />
                </React.Fragment>
              );
            })}
          </div>
        </div>
      </div>

      {/* WhatsApp Bill Preview Sheet */}
      {showWhatsAppPreview && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#12142b]/50 p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-[420px] bg-[#faf8f4] rounded-t-3xl sm:rounded-3xl p-5 border border-[#ddd8cb] flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-[18px] font-semibold text-[#12142b]">
                  {t.whatsappPreviewTitle}
                </h2>
                {upiLink && (
                  <p className="text-[13px] text-[#5c5e70] font-medium mt-0.5">
                    {t.upiLinkIncludedLabel}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setShowWhatsAppPreview(false)}
                className="btn-key btn-key-outline px-4 flex items-center gap-1 text-[13px] font-semibold"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
                <span>{t.closeBtn}</span>
              </button>
            </div>

            <pre className="whitespace-pre-wrap font-sans text-[14px] leading-[1.6] bg-[#e8ecdf] text-[#12142b] p-4 rounded-[14px] border border-[#ddd8cb] break-words">
              {formattedReceipt}
            </pre>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={copyReceipt}
                className="btn-key btn-key-outline font-semibold text-[14px] flex items-center justify-center gap-1.5"
              >
                <span className="material-symbols-outlined text-[18px]">content_copy</span>
                <span>{t.copyReceiptBtn}</span>
              </button>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-key btn-key-lime font-semibold text-[14px] flex items-center justify-center gap-1.5"
              >
                <span className="material-symbols-outlined text-[18px]">open_in_new</span>
                <span>{t.openWhatsAppBtn}</span>
              </a>
            </div>

            <button
              type="button"
              onClick={() => {
                setShowWhatsAppPreview(false);
                onSendWhatsAppBill(voiceNote);
              }}
              className="btn-key btn-key-primary w-full font-semibold text-[15px] flex items-center justify-center gap-1.5"
            >
              <span className="material-symbols-outlined text-[18px]">check</span>
              <span>{t.confirmSendSaveBtn}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
