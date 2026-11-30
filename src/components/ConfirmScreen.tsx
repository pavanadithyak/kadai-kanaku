import React, { useEffect, useRef, useState } from 'react';
import { BillItem, DraftBill, Language, PaymentMode } from '../types';
import { Translations } from '../i18n/translations';
import { formatINR } from '../utils/audioAndApi';
import { findDeviceVoice, speakOrFallback } from '../utils/speechReadback';

interface ConfirmScreenProps {
  draft: DraftBill;
  language: Language;
  hasServerKey: boolean;
  t: Translations;
  onGoHome: () => void;
  onCancel: () => void;
  onSpeakAgain: () => void;
  onVoiceConfirm: () => void;
  onSave: (finalDraft: DraftBill) => void;
}

export const ConfirmScreen: React.FC<ConfirmScreenProps> = ({
  draft,
  language,
  hasServerKey,
  t,
  onGoHome,
  onCancel,
  onSpeakAgain,
  onVoiceConfirm,
  onSave,
}) => {
  const [customer, setCustomer] = useState(draft.customer);
  const [editingCustomer, setEditingCustomer] = useState(false);
  const [items, setItems] = useState<BillItem[]>(draft.items);
  const [payment, setPayment] = useState<PaymentMode>(draft.payment);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState('');
  const [editQty, setEditQty] = useState('');
  const [editAmount, setEditAmount] = useState('');

  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [noDeviceVoice, setNoDeviceVoice] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    setCustomer(draft.customer);
    setItems(draft.items);
    setPayment(draft.payment);
    setEditingItemId(null);

    const hasDevice = Boolean(findDeviceVoice(language));
    setNoDeviceVoice(!hasDevice);

    let cancelled = false;
    const runAutoReadback = async () => {
      if (!draft.say) return;
      const result = await speakOrFallback({
        text: draft.say,
        lang: language,
        hasServerKey,
        onStart: () => {
          if (!cancelled) setIsPlayingAudio(true);
        },
        onEnd: () => {
          if (!cancelled) setIsPlayingAudio(false);
        },
      });
      if (!cancelled && result.audioEl) {
        audioRef.current = result.audioEl;
      }
      if (!cancelled && (!hasDevice || !result.spoken)) {
        setNoDeviceVoice(true);
      }
    };

    runAutoReadback();

    return () => {
      cancelled = true;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, [draft, language, hasServerKey]);

  const totalAmount = items.reduce((sum, item) => sum + item.amount, 0);

  function startEditItem(item: BillItem) {
    setEditingItemId(item.id);
    setEditLabel(item.label);
    setEditQty(String(item.qty));
    setEditAmount(String(item.amount));
  }

  function saveItemEdit(id: string) {
    setItems((prev) =>
      prev.map((it) => {
        if (it.id !== id) return it;
        const newQty = Math.max(0.1, Number(editQty) || it.qty);
        const newAmt = Math.max(0, Math.round(Number(editAmount) || 0));
        return {
          ...it,
          label: editLabel.trim() || it.label,
          qty: newQty,
          amount: newAmt,
          rate: Math.round(newAmt / newQty),
        };
      })
    );
    setEditingItemId(null);
  }

  function deleteItem(id: string) {
    setItems((prev) => prev.filter((it) => it.id !== id));
    setEditingItemId(null);
  }

  function addNewItem() {
    const newId = `item-${Date.now()}`;
    const placeholderLabel =
      language === 'ta' ? 'புதிய பொருள்' : language === 'hi' ? 'नया सामान' : 'New Item';
    const placeholderUnit =
      language === 'ta' ? 'பாக்கெட்' : language === 'hi' ? 'पैकेट' : 'packet';
    const newItem: BillItem = {
      id: newId,
      name: placeholderLabel,
      label: placeholderLabel,
      qty: 1,
      unit: 'packet',
      unitLabel: placeholderUnit,
      rate: 50,
      amount: 50,
    };
    setItems((prev) => [...prev, newItem]);
    startEditItem(newItem);
  }

  async function handleReadback() {
    if (isPlayingAudio) {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      setIsPlayingAudio(false);
      return;
    }

    const textToSpeak =
      draft.say ||
      `${customer}. ${items.map((it) => `${it.qty} ${it.unitLabel} ${it.label}`).join(', ')}. ${totalAmount}`;

    const res = await speakOrFallback({
      text: textToSpeak,
      lang: language,
      hasServerKey,
      onStart: () => setIsPlayingAudio(true),
      onEnd: () => setIsPlayingAudio(false),
    });

    if (res.audioEl) audioRef.current = res.audioEl;
    if (!res.spoken) {
      setNoDeviceVoice(true);
    }
  }

  const modeButtons: { mode: PaymentMode; label: string }[] = [
    { mode: 'cash', label: t.cashMode },
    { mode: 'credit', label: t.udhaarMode },
    { mode: 'upi', label: t.upiMode },
  ];

  return (
    <div className="flex flex-col w-full text-[#12142b] gap-5 py-1">
      {/* Top Bar */}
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
          <h1 className="text-[22px] sm:text-[24px] leading-[1.4] font-semibold text-[#12142b]">
            {t.confirmTitle}
          </h1>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="btn-text px-4 flex items-center justify-center text-[15px] font-semibold shrink-0"
        >
          {t.cancel}
        </button>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-[1fr_360px] gap-6 items-start">
        {/* Left Column: Transcript, Readback, Customer & Items */}
        <div className="flex flex-col gap-4">
          {/* Sage Heard Strip */}
          <div className="flex items-start gap-2.5 px-4 py-3 rounded-[14px] bg-[#e8ecdf] text-[#12142b]">
            <span className="material-symbols-outlined text-[18px] text-[#12142b] shrink-0 mt-0.5">
              graphic_eq
            </span>
            <p className="text-[15px] text-[#12142b] leading-[1.6] break-words">
              {t.heardPrefix} “{draft.transcript}”
            </p>
          </div>

          {noDeviceVoice && draft.say && (
            <div className="p-4 rounded-[16px] bg-[#fffefa] border border-[#ddd8cb]">
              <p className="text-[20px] font-semibold text-[#12142b] leading-[1.6]">
                “{draft.say}”
              </p>
              <p className="text-[14px] text-[#5c5e70] font-medium mt-1.5 leading-[1.6]">
                {t.voiceConfirmFallbackPrompt}
              </p>
            </div>
          )}

          {/* Customer & Items Flat Card */}
          <div className="bg-[#fffefa] border border-[#ddd8cb] rounded-[16px] p-4 sm:p-5 flex flex-col gap-3">
            <div>
              <span className="text-[13px] font-semibold tracking-[0.06em] uppercase text-[#5c5e70] block mb-1">
                {t.customerLabel}
              </span>
              {editingCustomer ? (
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={customer}
                    onChange={(e) => setCustomer(e.target.value)}
                    autoFocus
                    className="flex-1 h-12 px-3.5 rounded-[14px] bg-[#faf8f4] border border-[#625087] text-[18px] font-semibold text-[#12142b]"
                  />
                  <button
                    type="button"
                    onClick={() => setEditingCustomer(false)}
                    className="btn-key btn-key-primary px-4 text-[14px] font-semibold"
                  >
                    {t.saveItemBtn}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setEditingCustomer(true)}
                  className="flex items-center gap-2.5 text-left min-h-[44px]"
                >
                  <span className="text-[24px] leading-[1.4] font-semibold text-[#12142b] break-words">
                    {customer}
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#f5f2ea] border border-[#ddd8cb] text-[13px] font-medium text-[#5c5e70] shrink-0">
                    <span className="material-symbols-outlined text-[16px]">edit</span>
                    <span>{t.editBtn}</span>
                  </span>
                </button>
              )}
            </div>

            <div className="flex flex-col">
              {items.map((item) => {
                const isEditing = editingItemId === item.id;
                if (isEditing) {
                  return (
                    <div
                      key={item.id}
                      className="py-3 px-3 my-1 rounded-[14px] bg-[#faf8f4] border border-[#ddd8cb] flex flex-col gap-2.5"
                    >
                      <input
                        type="text"
                        value={editLabel}
                        onChange={(e) => setEditLabel(e.target.value)}
                        placeholder={t.itemNameLabel}
                        className="h-11 px-3 rounded-[14px] bg-[#fffefa] border border-[#ddd8cb] text-[15px] text-[#12142b]"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="number"
                          step="0.25"
                          min="0.25"
                          value={editQty}
                          onChange={(e) => setEditQty(e.target.value)}
                          placeholder={t.qtyLabel}
                          className="h-11 px-3 rounded-[14px] bg-[#fffefa] border border-[#ddd8cb] text-[15px] font-display-amount text-[#12142b]"
                        />
                        <input
                          type="number"
                          min={0}
                          value={editAmount}
                          onChange={(e) => setEditAmount(e.target.value)}
                          placeholder={t.priceLabel}
                          className="h-11 px-3 rounded-[14px] bg-[#fffefa] border border-[#ddd8cb] text-[15px] font-display-amount text-[#12142b]"
                        />
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => deleteItem(item.id)}
                          className="btn-key btn-key-outline px-4 text-[#93000a] text-[14px] font-semibold"
                        >
                          {t.deleteItemBtn}
                        </button>
                        <button
                          type="button"
                          onClick={() => saveItemEdit(item.id)}
                          className="btn-key btn-key-primary px-5 text-[14px] font-semibold"
                        >
                          {t.saveItemBtn}
                        </button>
                      </div>
                    </div>
                  );
                }

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => startEditItem(item)}
                    className="w-full text-left flex items-center justify-between py-3.5 border-b border-[#ddd8cb] hover:bg-[#f5f2ea] transition-colors min-h-[60px]"
                  >
                    <div className="flex flex-col pr-2">
                      <span className="text-[18px] leading-[1.5] text-[#12142b] font-medium">
                        {item.label}
                      </span>
                      <span className="text-[14px] text-[#5c5e70] leading-[1.5]">
                        {item.qty} {item.unitLabel}
                      </span>
                    </div>
                    <div className="font-display-amount text-[24px] leading-[32px] font-semibold text-[#12142b] shrink-0">
                      {formatINR(item.amount)}
                    </div>
                  </button>
                );
              })}

              <div className="flex items-center justify-between pt-3 gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={addNewItem}
                  className="btn-key btn-key-outline px-4 text-[14px] font-semibold flex items-center gap-1"
                >
                  <span className="material-symbols-outlined text-[18px]">add</span>
                  <span>{t.addItemBtn}</span>
                </button>
                <span className="text-[13px] text-[#5c5e70]">{t.tapLineToEdit}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Total, Payment Mode, Readback & Confirmation Buttons */}
        <div className="flex flex-col gap-4 bg-[#fffefa] border border-[#ddd8cb] rounded-[16px] p-5">
          <div className="flex items-baseline justify-between">
            <span className="text-[13px] font-semibold tracking-[0.06em] uppercase text-[#625087]">
              {t.totalLabel}
            </span>
            <div
              className={`font-display-amount text-[36px] leading-[44px] font-bold tracking-tight ${
                payment === 'credit' ? 'text-[#8a5300]' : 'text-[#12142b]'
              }`}
            >
              {formatINR(totalAmount)}
            </div>
          </div>

          <div
            role="radiogroup"
            aria-label={t.totalLabel}
            className="min-h-[56px] p-1 bg-[#eeedf0] rounded-full flex items-center justify-between"
          >
            {modeButtons.map((btn) => {
              const active = payment === btn.mode;
              return (
                <button
                  key={btn.mode}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setPayment(btn.mode)}
                  className={`flex-1 min-h-[48px] rounded-full flex items-center justify-center text-[15px] font-semibold transition-colors ${
                    active
                      ? 'bg-[#12142b] text-[#ffffff]'
                      : 'text-[#12142b] hover:bg-[#ddd8cb]/40'
                  }`}
                >
                  {btn.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleReadback}
            className="btn-key btn-key-outline w-full flex items-center justify-center gap-1.5 px-4 text-[15px] font-semibold"
          >
            <span className="material-symbols-outlined text-[20px]">
              {isPlayingAudio ? 'stop_circle' : 'volume_up'}
            </span>
            <span>{isPlayingAudio ? t.playingAudio : t.listenAgain}</span>
          </button>

          <button
            type="button"
            disabled={items.length === 0}
            onClick={() =>
              onSave({
                ...draft,
                customer: customer.trim() || draft.customer,
                payment,
                items,
              })
            }
            className="btn-key btn-key-primary w-full flex items-center justify-center gap-2 text-[17px] font-semibold"
          >
            <span className="material-symbols-outlined text-[22px]">check</span>
            <span>{t.saveYesBtn}</span>
          </button>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onVoiceConfirm}
              className="btn-key btn-key-lime flex items-center justify-center gap-1.5 px-3 py-2"
            >
              <span className="material-symbols-outlined material-symbols-filled text-[20px] shrink-0">
                mic
              </span>
              <span className="text-[14px] font-semibold leading-[1.3] text-center">
                {t.voiceConfirmBtn}
              </span>
            </button>

            <button
              type="button"
              onClick={onSpeakAgain}
              className="btn-key btn-key-lime flex items-center justify-center gap-1.5 px-3 py-2"
            >
              <span className="material-symbols-outlined text-[20px] shrink-0">
                replay
              </span>
              <span className="text-[14px] font-semibold leading-[1.3] text-center">
                {t.speakAgainBtn}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
