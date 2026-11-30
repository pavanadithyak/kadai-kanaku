import React from 'react';
import { Language, LedgerEntry } from '../types';
import { Translations } from '../i18n/translations';
import { formatINR } from '../utils/audioAndApi';

interface HomeHubScreenProps {
  language: Language;
  shopName: string;
  cashTotal: number;
  udhaarTotal: number;
  entries: LedgerEntry[];
  t: Translations;
  onChangeLanguage: (lang: Language) => void;
  onOpenLedger: () => void;
  onOpenVoiceNote: (voiceNoteId?: string) => void;
  onSelectEntry: (entry: LedgerEntry) => void;
}

export const HomeHubScreen: React.FC<HomeHubScreenProps> = ({
  language,
  shopName,
  cashTotal,
  udhaarTotal,
  entries,
  t,
  onChangeLanguage,
  onOpenLedger,
  onOpenVoiceNote,
  onSelectEntry,
}) => {
  const combinedTotal = Math.max(1, cashTotal + udhaarTotal);
  const cashPct = Math.round((cashTotal / combinedTotal) * 1000) / 10;
  const udhaarPct = Math.max(0, Math.round((100 - cashPct) * 10) / 10);
  const visibleEntries = entries.slice(0, 3);

  const langOptions: { code: Language; label: string }[] = [
    { code: 'ta', label: 'தமிழ்' },
    { code: 'hi', label: 'हिन्दी' },
    { code: 'en', label: 'EN' },
  ];

  const getModeLabel = (mode: LedgerEntry['payment']) => {
    if (mode === 'credit') return t.udhaarMode;
    if (mode === 'upi') return t.upiMode;
    return t.cashMode;
  };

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

  return (
    <div className="flex flex-col w-full flex-1 gap-5 py-1">
      {/* 1. Header Card: Shop Name + Language Switch */}
      <header className="flex flex-wrap items-center justify-between gap-3 w-full bg-[#fffefa] border border-[#ddd8cb] rounded-[16px] p-4 sm:p-5">
        <div className="flex flex-col min-w-0">
          <span className="text-[12px] font-semibold tracking-[0.06em] uppercase text-[#5c5e70]">
            {t.homeBtn}
          </span>
          <h1 className="text-[22px] sm:text-[26px] leading-[1.35] font-bold text-[#12142b] break-words">
            {shopName}
          </h1>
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
                className={`px-3 py-1.5 min-h-[42px] rounded-full text-[13px] font-medium transition-colors whitespace-nowrap ${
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

      {/* 2. TODAY Card: Two-Colour Cash / Udhaar Bar */}
      <section
        aria-label={t.todayEyebrow}
        className="flex flex-col bg-[#fffefa] border border-[#ddd8cb] rounded-[16px] p-5 gap-3"
      >
        <span className="text-[13px] font-semibold tracking-[0.06em] uppercase text-[#5c5e70]">
          {t.todayEyebrow}
        </span>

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

        <div className="flex items-baseline justify-between pt-1 gap-3">
          <div className="flex flex-col">
            <span className="text-[14px] font-medium text-[#5c5e70] leading-[1.5]">
              {t.cashLabel}
            </span>
            <span className="font-display-amount text-[30px] sm:text-[34px] leading-[40px] font-semibold text-[#12142b] tracking-tight">
              {formatINR(cashTotal)}
            </span>
          </div>

          <div className="flex flex-col items-end">
            <span className="text-[14px] font-medium text-[#8a5300] leading-[1.5]">
              {t.udhaarLabel}
            </span>
            <span className="font-display-amount text-[30px] sm:text-[34px] leading-[40px] font-semibold text-[#8a5300] tracking-tight">
              {formatINR(udhaarTotal)}
            </span>
          </div>
        </div>
      </section>

      {/* 3. Last 3 Entries & Customer Voice Note Card */}
      <section
        aria-label={t.last3EntriesHeading}
        className="flex flex-col bg-[#fffefa] border border-[#ddd8cb] rounded-[16px] p-4 sm:p-5 gap-2"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
          <button
            type="button"
            onClick={onOpenLedger}
            className="text-[13px] font-semibold tracking-[0.06em] uppercase text-[#625087] hover:underline flex items-center gap-1 py-1"
          >
            <span>{t.last3EntriesHeading}</span>
            <span aria-hidden="true" className="material-symbols-outlined text-[16px]">
              arrow_forward
            </span>
          </button>

          <button
            type="button"
            onClick={() => onOpenVoiceNote()}
            className="text-[14px] font-semibold text-[#12142b] underline flex items-center gap-1.5 py-1"
          >
            <span aria-hidden="true" className="material-symbols-outlined text-[18px]">
              graphic_eq
            </span>
            <span>{t.whatsappVoiceBillShortcut}</span>
          </button>
        </div>

        <div className="flex flex-col divide-y divide-[#ddd8cb]">
          {visibleEntries.map((entry) => {
            const isCredit = entry.payment === 'credit';
            return (
              <button
                key={entry.id}
                type="button"
                onClick={() =>
                  entry.voiceNoteId ? onOpenVoiceNote(entry.voiceNoteId) : onSelectEntry(entry)
                }
                className="w-full text-left flex items-center justify-between py-3 px-2 hover:bg-[#eeedf0]/60 transition-colors min-h-[56px] gap-3"
              >
                <div className="flex flex-col min-w-0">
                  <span className="text-[17px] leading-[1.4] text-[#12142b] font-semibold break-words flex items-center gap-1.5">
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
                  <span className="text-[13px] text-[#5c5e70] leading-[1.4]">
                    {getRelativeTime(entry)} · {getModeLabel(entry.payment)}
                  </span>
                </div>
                <span
                  className={`font-display-amount text-[20px] leading-[28px] font-semibold shrink-0 ${
                    isCredit ? 'text-[#8a5300]' : 'text-[#12142b]'
                  }`}
                >
                  {formatINR(entry.total)}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4. Centered Microphone Prompt Area Above Footer (no duplicate mic) */}
      <div className="flex-1 flex flex-col items-center justify-center py-3 text-center">
        <button
          type="button"
          onClick={onOpenLedger}
          className="bg-[#fffefa] border border-[#ddd8cb] rounded-full px-5 py-2.5 text-[14px] font-medium text-[#12142b] hover:bg-[#eeedf0] transition-colors"
        >
          {t.tapToSpeakSale}
        </button>
      </div>
    </div>
  );
};
