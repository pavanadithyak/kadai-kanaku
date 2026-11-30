import React from 'react';
import { Language, LedgerEntry } from '../types';
import { Translations } from '../i18n/translations';
import { formatINR } from '../utils/audioAndApi';

interface LedgerScreenProps {
  language: Language;
  shopName: string;
  cashTotal: number;
  udhaarTotal: number;
  entries: LedgerEntry[];
  voiceAnswerBanner: string | null;
  isListening: boolean;
  t: Translations;
  onGoHome: () => void;
  onChangeLanguage: (lang: Language) => void;
  onOpenVoiceNote: (voiceNoteId?: string) => void;
  onSelectEntry: (entry: LedgerEntry) => void;
  onDismissBanner: () => void;
}

export const LedgerScreen: React.FC<LedgerScreenProps> = ({
  language,
  shopName,
  cashTotal,
  udhaarTotal,
  entries,
  voiceAnswerBanner,
  isListening,
  t,
  onGoHome,
  onChangeLanguage,
  onOpenVoiceNote,
  onSelectEntry,
  onDismissBanner,
}) => {
  const combinedTotal = Math.max(1, cashTotal + udhaarTotal);
  const cashPct = Math.round((cashTotal / combinedTotal) * 1000) / 10;
  const udhaarPct = Math.max(0, Math.round((100 - cashPct) * 10) / 10);

  const langOptions: { code: Language; label: string }[] = [
    { code: 'ta', label: 'தமிழ்' },
    { code: 'hi', label: 'हिन्दी' },
    { code: 'en', label: 'EN' },
  ];

  const getRelativeTime = (entry: LedgerEntry) => {
    if (entry.relativeTimeLabel) {
      return entry.relativeTimeLabel[language];
    }
    const ts = new Date(entry.timestamp).getTime();
    const diffMins = Math.max(0, Math.floor((Date.now() - ts) / 60000));
    if (diffMins < 1) return t.justNow;
    if (language === 'ta') return `${diffMins} நிமிடம் முன்`;
    if (language === 'hi') return `${diffMins} मिनट पहले`;
    return `${diffMins} mins ago`;
  };

  const getModeLabel = (mode: LedgerEntry['payment']) => {
    if (mode === 'credit') return t.udhaarMode;
    if (mode === 'upi') return t.upiMode;
    return t.cashMode;
  };

  return (
    <div className="flex flex-col w-full flex-1 gap-5 py-1">
      {/* 1. Top Bar Card: Accent Home button + Shop Name + Language Switch */}
      <header className="flex flex-wrap items-center justify-between gap-3 w-full bg-[#fffefa] border border-[#ddd8cb] rounded-[16px] p-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onGoHome}
            className="btn-key btn-key-lime px-5 flex items-center justify-center gap-1.5 text-[15px] font-semibold shrink-0"
          >
            <span aria-hidden="true" className="material-symbols-outlined text-[20px]">
              home
            </span>
            <span>{t.homeBtn}</span>
          </button>
          <span className="text-[18px] sm:text-[20px] leading-[1.4] font-semibold text-[#12142b] break-words min-w-0">
            {shopName}
          </span>
        </div>

        <div
          aria-label={t.languageLabel}
          role="radiogroup"
          className="flex items-center p-1 bg-[#eeedf0] rounded-full shrink-0"
        >
          {langOptions.map((opt) => {
            const active = language === opt.code;
            return (
              <button
                key={opt.code}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onChangeLanguage(opt.code)}
                className={`px-3 py-1.5 min-h-[40px] rounded-full text-[13px] font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#12142b] text-[#ffffff] font-semibold'
                    : 'text-[#12142b] hover:bg-[#ddd8cb]/40'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start flex-1">
        {/* Left Column: Summary Card + Centered Prompt Above Footer (no duplicate mic) */}
        <div className="flex flex-col gap-4 h-full">
          <section
            aria-label={t.todayEyebrow}
            className="flex flex-col bg-[#fffefa] border border-[#ddd8cb] rounded-[16px] p-5 gap-3"
          >
            <div>
              <span className="text-[13px] font-semibold tracking-[0.06em] uppercase text-[#5c5e70] mb-1 block">
                {t.todayEyebrow}
              </span>
              <p className="text-[22px] leading-[1.45] font-semibold text-[#12142b]">
                {t.homeHeroLine1}
              </p>
              <p className="text-[22px] leading-[1.45] font-semibold text-[#625087]">
                {t.homeHeroLine2}
              </p>
            </div>

            <div
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(cashPct)}
              className="w-full h-2.5 rounded-full flex overflow-hidden bg-[#eeedf0]"
            >
              <div
                className="h-full bg-[#12142b] transition-all duration-300"
                style={{ width: `${cashPct}%` }}
              />
              <div
                className="h-full bg-[#8a5300] transition-all duration-300"
                style={{ width: `${udhaarPct}%` }}
              />
            </div>

            <div className="flex items-baseline justify-between pt-1 gap-2">
              <div className="flex flex-col">
                <span className="text-[14px] font-medium text-[#5c5e70] leading-[1.5]">
                  {t.cashLabel}
                </span>
                <span className="font-display-amount text-[28px] leading-[36px] font-semibold text-[#12142b] tracking-tight">
                  {formatINR(cashTotal)}
                </span>
              </div>

              <div className="flex flex-col items-end">
                <span className="text-[14px] font-medium text-[#8a5300] leading-[1.5]">
                  {t.udhaarLabel}
                </span>
                <span className="font-display-amount text-[28px] leading-[36px] font-semibold text-[#8a5300] tracking-tight">
                  {formatINR(udhaarTotal)}
                </span>
              </div>
            </div>
          </section>

          {voiceAnswerBanner && (
            <div className="rounded-[16px] bg-[#fffefa] border border-[#ddd8cb] px-4 py-3 flex items-start justify-between gap-2 text-[#12142b]">
              <div className="flex items-start gap-2.5">
                <span aria-hidden="true" className="material-symbols-outlined text-[20px] text-[#12142b] shrink-0 mt-0.5">
                  volume_up
                </span>
                <p className="text-[15px] leading-[1.6] font-medium">{voiceAnswerBanner}</p>
              </div>
              <button
                type="button"
                onClick={onDismissBanner}
                className="btn-key btn-key-lime px-4 text-[13px] font-semibold shrink-0 flex items-center gap-1"
              >
                <span aria-hidden="true" className="material-symbols-outlined text-[16px]">
                  close
                </span>
                <span>{t.closeBtn}</span>
              </button>
            </div>
          )}

          {/* Centered Microphone Caption Prompt Above Footer (footer mic is the only mic) */}
          <div className="flex-1 flex flex-col items-center justify-center py-3 text-center">
            <span className="bg-[#fffefa] border border-[#ddd8cb] rounded-full px-5 py-2.5 text-[14px] font-medium text-[#12142b]">
              {isListening ? t.listeningNow : t.tapToSpeakSale}
            </span>
          </div>
        </div>

        {/* Right Column: Last 3 Entries + Customer Voice Note link (scrolls naturally above footer) */}
        <section className="flex flex-col bg-[#fffefa] border border-[#ddd8cb] rounded-[16px] p-4 sm:p-5 gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
            <h2 className="text-[13px] font-semibold tracking-[0.06em] uppercase text-[#5c5e70]">
              {t.last3EntriesHeading}
            </h2>
            <button
              type="button"
              onClick={() => onOpenVoiceNote()}
              className="text-[14px] font-semibold text-[#12142b] underline flex items-center gap-1 py-1"
            >
              <span aria-hidden="true" className="material-symbols-outlined text-[18px]">
                graphic_eq
              </span>
              <span>{t.whatsappVoiceBillShortcut}</span>
            </button>
          </div>

          <div className="flex flex-col divide-y divide-[#ddd8cb]">
            {entries.map((entry) => {
              const isCredit = entry.payment === 'credit';
              const statusText =
                entry.payment === 'credit'
                  ? t.pendingStatus
                  : entry.payment === 'upi'
                    ? t.upiStatus
                    : t.receivedStatus;

              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() =>
                    entry.voiceNoteId ? onOpenVoiceNote(entry.voiceNoteId) : onSelectEntry(entry)
                  }
                  className="w-full text-left flex items-center justify-between py-3.5 px-2 hover:bg-[#f5f2ea] transition-colors min-h-[60px] gap-3"
                >
                  <div className="flex flex-col pr-2 min-w-0">
                    <span className="text-[18px] leading-[1.5] text-[#12142b] font-medium break-words flex items-center gap-1.5">
                      <span>{entry.customer}</span>
                      {entry.voiceNoteId && (
                        <span
                          aria-hidden="true"
                          className="material-symbols-outlined text-[17px] text-[#625087] shrink-0"
                        >
                          graphic_eq
                        </span>
                      )}
                    </span>
                    <span className="text-[14px] text-[#5c5e70] leading-[1.5]">
                      {getRelativeTime(entry)} · {getModeLabel(entry.payment)}
                    </span>
                  </div>

                  <div className="flex flex-col items-end shrink-0">
                    <span
                      className={`font-display-amount text-[20px] leading-[28px] font-semibold ${
                        isCredit ? 'text-[#8a5300]' : 'text-[#12142b]'
                      }`}
                    >
                      {formatINR(entry.total)}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[#5c5e70]">
                      {isCredit && (
                        <span
                          aria-hidden="true"
                          className="w-2 h-2 rounded-full bg-[#c87a60] shrink-0"
                        />
                      )}
                      <span className={isCredit ? 'text-[#8a5300]' : 'text-[#5c5e70]'}>
                        {statusText}
                      </span>
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
