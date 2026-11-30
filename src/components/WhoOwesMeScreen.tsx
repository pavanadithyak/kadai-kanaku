import React, { useMemo, useState } from 'react';
import { CustomerBalance, Language, PaymentMode } from '../types';
import { Translations } from '../i18n/translations';
import { formatINR } from '../utils/audioAndApi';

interface WhoOwesMeScreenProps {
  customers: CustomerBalance[];
  cashCollectedTotal: number;
  shopName: string;
  language: Language;
  voiceAnswerBanner: string | null;
  t: Translations;
  onGoHome: () => void;
  onRemindCustomer: (customerId: string) => void;
  onRemindAll: () => void;
  onRecordPayment: (customerId: string, paidAmount: number, mode: PaymentMode) => void;
}

type SortKey = 'highest' | 'oldest' | 'name';

export const WhoOwesMeScreen: React.FC<WhoOwesMeScreenProps> = ({
  customers,
  cashCollectedTotal,
  shopName,
  language,
  voiceAnswerBanner,
  t,
  onGoHome,
  onRemindCustomer,
  onRemindAll,
  onRecordPayment,
}) => {
  const [sortBy, setSortBy] = useState<SortKey>('highest');
  const [showControls, setShowControls] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [settlingCustomer, setSettlingCustomer] = useState<CustomerBalance | null>(null);
  const [settleAmount, setSettleAmount] = useState('');
  const [settleMode, setSettleMode] = useState<PaymentMode>('cash');

  const pendingCustomers = useMemo(
    () => customers.filter((c) => c.amount > 0),
    [customers]
  );

  const totalPending = useMemo(
    () => pendingCustomers.reduce((sum, c) => sum + c.amount, 0),
    [pendingCustomers]
  );

  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = q
      ? pendingCustomers.filter(
          (c) =>
            c.customer.toLowerCase().includes(q) ||
            c.displayName[language].toLowerCase().includes(q)
        )
      : [...pendingCustomers];

    if (sortBy === 'highest') {
      list.sort((a, b) => b.amount - a.amount);
    } else if (sortBy === 'oldest') {
      list.sort((a, b) => b.daysPending - a.daysPending);
    } else {
      list.sort((a, b) => a.displayName[language].localeCompare(b.displayName[language]));
    }
    return list;
  }, [pendingCustomers, searchQuery, sortBy, language]);

  const ratioDenominator = Math.max(1, totalPending + cashCollectedTotal);
  const pendingPct = Math.round((totalPending / ratioDenominator) * 100);
  const collectedPct = Math.max(0, 100 - pendingPct);

  function buildRemindUrl(customer: CustomerBalance): string {
    const name = customer.displayName[language] || customer.customer;
    const amt = formatINR(customer.amount);
    const msg =
      language === 'ta'
        ? `வணக்கம் ${name}, ${shopName} கடையில் உங்கள் உதார் பாக்கி ${amt} (${customer.daysPending} நாட்கள்). தயவுசெய்து செலுத்தவும்.`
        : language === 'hi'
          ? `नमस्ते ${name}, ${shopName} पर आपका उधार ${amt} (${customer.daysPending} दिन) बाकी है। कृपया भुगतान करें।`
          : `Hello ${name}, gentle reminder from ${shopName}: pending balance is ${amt} (${customer.daysPending} days). Thank you.`;
    return `https://wa.me/?text=${encodeURIComponent(msg)}`;
  }

  function openSettleSheet(customer: CustomerBalance) {
    setSettlingCustomer(customer);
    setSettleAmount(String(customer.amount));
    setSettleMode('cash');
  }

  function submitSettlement() {
    if (!settlingCustomer) return;
    const numeric = Math.max(
      1,
      Math.min(settlingCustomer.amount, Math.round(Number(settleAmount) || 0))
    );
    onRecordPayment(settlingCustomer.id, numeric, settleMode);
    setSettlingCustomer(null);
  }

  return (
    <div className="flex flex-col w-full text-[#12142b] gap-5 py-1">
      {/* 1. Top Navigation Bar with Home + Sort */}
      <header className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onGoHome}
          className="btn-key btn-key-outline px-4 flex items-center justify-center gap-1.5 text-[15px] font-semibold shrink-0"
        >
          <span className="material-symbols-outlined text-[20px]">home</span>
          <span>{t.homeBtn}</span>
        </button>

        <button
          type="button"
          onClick={() => setShowControls((v) => !v)}
          className={`btn-key px-4 flex items-center justify-center gap-1.5 text-[14px] font-semibold shrink-0 ${
            showControls ? 'btn-key-primary' : 'btn-key-outline'
          }`}
        >
          <span className="material-symbols-outlined text-[18px]">tune</span>
          <span>{t.sortFilterBtn}</span>
        </button>
      </header>

      {voiceAnswerBanner && (
        <div className="rounded-[14px] bg-[#e8ecdf] px-4 py-3 flex items-start gap-2.5 text-[#12142b]">
          <span className="material-symbols-outlined text-[20px] text-[#12142b] shrink-0 mt-0.5">
            volume_up
          </span>
          <p className="text-[15px] leading-[1.6] font-medium">{voiceAnswerBanner}</p>
        </div>
      )}

      {showControls && (
        <div className="p-4 rounded-[16px] bg-[#fffefa] border border-[#ddd8cb] flex flex-col gap-3">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.searchCustomersPlaceholder}
            className="w-full h-12 px-3.5 rounded-[14px] bg-[#faf8f4] border border-[#ddd8cb] text-[15px] text-[#12142b]"
          />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {(
              [
                { key: 'highest', label: t.sortHighest },
                { key: 'oldest', label: t.sortOldest },
                { key: 'name', label: t.sortName },
              ] as { key: SortKey; label: string }[]
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setSortBy(opt.key)}
                className={`btn-key px-3 text-[14px] font-semibold ${
                  sortBy === opt.key ? 'btn-key-primary' : 'btn-key-outline'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Two-Column Desktop Layout */}
      <div className="grid grid-cols-1 md:grid-cols-[320px_1fr] gap-6 items-start">
        {/* Left Column: Summary + Bulk Action */}
        <div className="flex flex-col gap-4 bg-[#fffefa] border border-[#ddd8cb] rounded-[16px] p-5">
          <h1 className="text-[24px] leading-[1.4] font-bold text-[#12142b]">
            {t.whoOwesMeTitle}
          </h1>

          <section aria-labelledby="total-pending-label" className="flex flex-col gap-1">
            <span
              id="total-pending-label"
              className="text-[13px] uppercase text-[#5c5e70] font-semibold tracking-[0.06em]"
            >
              {t.totalPendingLabel}
            </span>
            <div className="flex items-baseline justify-between gap-2 flex-wrap">
              <span className="font-display-amount text-[36px] leading-[44px] font-semibold text-[#8a5300] tracking-tight">
                {formatINR(totalPending)}
              </span>
              <span className="text-[14px] font-medium text-[#5c5e70]">
                {pendingCustomers.length} {t.peoplePendingSuffix}
              </span>
            </div>
          </section>

          <div className="w-full pt-1">
            <div
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={pendingPct}
              className="w-full h-2.5 rounded-full bg-[#eeedf0] overflow-hidden flex"
            >
              <div
                className="bg-[#8a5300] h-full rounded-full transition-all duration-300"
                style={{ width: `${pendingPct}%` }}
              />
            </div>
            <div className="flex justify-between items-center pt-2">
              <span className="text-[14px] text-[#8a5300] font-medium">
                {t.udhaarPercentPrefix} {pendingPct}%
              </span>
              <span className="text-[14px] text-[#5c5e70]">
                {t.cashPercentPrefix} {collectedPct}%
              </span>
            </div>
          </div>

          {pendingCustomers.length > 0 && (
            <button
              type="button"
              onClick={onRemindAll}
              className="btn-key btn-key-primary w-full py-3 px-5 font-semibold text-[16px] flex items-center justify-center gap-2 mt-2"
            >
              <span className="material-symbols-outlined text-[20px]">send</span>
              <span>{t.sendAllBtn}</span>
            </button>
          )}
        </div>

        {/* Right Column: Customer Rows sorted highest first */}
        <section
          aria-label={t.whoOwesMeTitle}
          className="flex flex-col bg-[#fffefa] border border-[#ddd8cb] rounded-[16px] px-4 py-2"
        >
          {filteredCustomers.length === 0 ? (
            <div className="py-10 text-center text-[#5c5e70] text-[16px]">
              {t.noPendingMessage}
            </div>
          ) : (
            filteredCustomers.map((customer, idx) => {
              const recentlyReminded =
                customer.lastRemindedAt && Date.now() - customer.lastRemindedAt < 60000;
              return (
                <React.Fragment key={customer.id}>
                  <div className="flex flex-col py-4 gap-3">
                    <div className="flex items-baseline justify-between gap-3">
                      <div className="flex flex-col min-w-0">
                        <span className="text-[18px] font-semibold text-[#12142b] break-words leading-[1.5]">
                          {customer.displayName[language]}
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-[14px] text-[#5c5e70] leading-[1.5]">
                          <span
                            aria-hidden="true"
                            className="w-2 h-2 rounded-full bg-[#c87a60] shrink-0"
                          />
                          <span>
                            {customer.daysPending} {t.daysPendingSuffix}
                          </span>
                        </span>
                      </div>
                      <span className="font-display-amount text-[24px] leading-[32px] text-[#8a5300] font-semibold shrink-0">
                        {formatINR(customer.amount)}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-1">
                      <a
                        href={buildRemindUrl(customer)}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => onRemindCustomer(customer.id)}
                        className="btn-key btn-key-lime px-4 flex items-center justify-center gap-1.5 text-[15px] font-semibold"
                      >
                        <span className="material-symbols-outlined text-[18px]">
                          {recentlyReminded ? 'check' : 'chat'}
                        </span>
                        <span>{recentlyReminded ? t.remindedBtn : t.remindBtn}</span>
                      </a>

                      <button
                        type="button"
                        onClick={() => openSettleSheet(customer)}
                        className="btn-key btn-key-primary px-4 flex items-center justify-center gap-1.5 text-[15px] font-semibold"
                      >
                        <span className="material-symbols-outlined text-[18px]">
                          payments
                        </span>
                        <span>{t.gotPaidBtn}</span>
                      </button>
                    </div>
                  </div>
                  {idx < filteredCustomers.length - 1 && (
                    <div className="h-[1px] w-full bg-[#ddd8cb]" role="separator" />
                  )}
                </React.Fragment>
              );
            })
          )}
        </section>
      </div>

      {/* Got Paid Modal (flat card, 3D pill buttons) */}
      {settlingCustomer && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#12142b]/50 p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-[420px] bg-[#faf8f4] rounded-t-3xl sm:rounded-3xl p-5 border border-[#ddd8cb] flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-[18px] font-semibold text-[#12142b]">{t.settleTitle}</h2>
                <p className="text-[14px] text-[#5c5e70]">
                  {settlingCustomer.displayName[language]} — {formatINR(settlingCustomer.amount)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSettlingCustomer(null)}
                className="btn-key btn-key-outline px-4 flex items-center gap-1 text-[13px] font-semibold"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
                <span>{t.closeBtn}</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="number"
                min={1}
                max={settlingCustomer.amount}
                value={settleAmount}
                onChange={(e) => setSettleAmount(e.target.value)}
                className="flex-1 h-14 px-4 rounded-[14px] bg-[#fffefa] border border-[#ddd8cb] font-display-amount text-[20px] font-semibold text-[#12142b]"
              />
              <button
                type="button"
                onClick={() => setSettleAmount(String(settlingCustomer.amount))}
                className="btn-key btn-key-outline px-4 text-[13px] font-semibold"
              >
                {t.fullAmountBtn}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {(['cash', 'upi'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setSettleMode(m)}
                  className={`btn-key font-semibold text-[15px] ${
                    settleMode === m ? 'btn-key-primary' : 'btn-key-outline'
                  }`}
                >
                  {m === 'cash' ? t.cashMode : t.upiMode}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={submitSettlement}
              className="btn-key btn-key-primary w-full font-semibold text-[16px] flex items-center justify-center gap-2"
            >
              <span className="material-symbols-outlined text-[20px]">check</span>
              <span>{t.recordPaymentBtn}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
