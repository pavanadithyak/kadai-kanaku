import React, { useEffect, useRef, useState } from 'react';
import { Language, PriceListItem, ShopProfile } from '../types';
import { Translations, translations } from '../i18n/translations';

interface ProfileScreenProps {
  profile: ShopProfile;
  prices: PriceListItem[];
  language: Language;
  t: Translations;
  onGoHome: () => void;
  onSaveProfile: (payload: {
    ownerName: string;
    shopName: string;
    mobileNumber: string;
    upiId: string;
    language: Language;
    prices?: Array<{ id: string; rate: number }>;
  }) => Promise<void>;
  onResetDemoData: () => Promise<void>;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  profile,
  prices,
  language,
  t,
  onGoHome,
  onSaveProfile,
  onResetDemoData,
}) => {
  // Both cards always open in View mode on mount/reload
  const [ownerEditing, setOwnerEditing] = useState(false);
  const [pricesEditing, setPricesEditing] = useState(false);

  // Owner edit form state
  const [ownerName, setOwnerName] = useState(profile.ownerName);
  const [shopName, setShopName] = useState(profile.shopName);
  const [mobileNumber, setMobileNumber] = useState(profile.mobileNumber);
  const [upiId, setUpiId] = useState(profile.upiId);
  const [editLanguage, setEditLanguage] = useState<Language>(profile.language);
  const [ownerSaving, setOwnerSaving] = useState(false);
  const [ownerError, setOwnerError] = useState<string | null>(null);
  const [ownerSavedNotice, setOwnerSavedNotice] = useState(false);

  // Price list edit form state
  const [rateMap, setRateMap] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const item of prices) {
      initial[item.id] = String(item.rate);
    }
    return initial;
  });
  const [pricesSaving, setPricesSaving] = useState(false);
  const [pricesError, setPricesError] = useState<string | null>(null);
  const [pricesSavedNotice, setPricesSavedNotice] = useState(false);

  const [confirmingReset, setConfirmingReset] = useState(false);
  const [isResettingDemo, setIsResettingDemo] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);

  const ownerTimerRef = useRef<number | null>(null);
  const pricesTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (ownerTimerRef.current !== null) window.clearTimeout(ownerTimerRef.current);
      if (pricesTimerRef.current !== null) window.clearTimeout(pricesTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!ownerEditing) {
      setOwnerName(profile.ownerName);
      setShopName(profile.shopName);
      setMobileNumber(profile.mobileNumber);
      setUpiId(profile.upiId);
      setEditLanguage(profile.language);
    }
  }, [profile, ownerEditing]);

  useEffect(() => {
    if (!pricesEditing) {
      const next: Record<string, string> = {};
      for (const item of prices) {
        next[item.id] = String(item.rate);
      }
      setRateMap(next);
    }
  }, [prices, pricesEditing]);

  const langOptions: { code: Language; label: string; displayName: string }[] = [
    { code: 'ta', label: 'தமிழ்', displayName: 'தமிழ்' },
    { code: 'hi', label: 'हिन्दी', displayName: 'हिन्दी' },
    { code: 'en', label: 'EN', displayName: 'English' },
  ];

  const currentLangDisplay =
    langOptions.find((l) => l.code === profile.language)?.displayName || 'English';

  function startOwnerEdit() {
    setOwnerName(profile.ownerName);
    setShopName(profile.shopName);
    setMobileNumber(profile.mobileNumber);
    setUpiId(profile.upiId);
    setEditLanguage(profile.language);
    setOwnerError(null);
    setOwnerSavedNotice(false);
    setOwnerEditing(true);
  }

  function cancelOwnerEdit() {
    setOwnerName(profile.ownerName);
    setShopName(profile.shopName);
    setMobileNumber(profile.mobileNumber);
    setUpiId(profile.upiId);
    setEditLanguage(profile.language);
    setOwnerError(null);
    setOwnerEditing(false);
  }

  async function handleOwnerSave(e: React.FormEvent) {
    e.preventDefault();
    if (ownerSaving) return;
    const activeT = translations[editLanguage];
    if (!ownerName.trim() || !shopName.trim()) {
      setOwnerError(activeT.signupValidationError);
      return;
    }

    setOwnerError(null);
    setOwnerSaving(true);
    try {
      await onSaveProfile({
        ownerName: ownerName.trim(),
        shopName: shopName.trim(),
        mobileNumber: mobileNumber.trim(),
        upiId: upiId.trim(),
        language: editLanguage,
      });
      setOwnerEditing(false);
      setOwnerSavedNotice(true);
      if (ownerTimerRef.current !== null) window.clearTimeout(ownerTimerRef.current);
      ownerTimerRef.current = window.setTimeout(() => {
        setOwnerSavedNotice(false);
      }, 3000);
    } catch (err: unknown) {
      setOwnerError(err instanceof Error ? err.message : activeT.signupValidationError);
    } finally {
      setOwnerSaving(false);
    }
  }

  function startPricesEdit() {
    const next: Record<string, string> = {};
    for (const item of prices) {
      next[item.id] = String(item.rate);
    }
    setRateMap(next);
    setPricesError(null);
    setPricesSavedNotice(false);
    setPricesEditing(true);
  }

  function cancelPricesEdit() {
    const next: Record<string, string> = {};
    for (const item of prices) {
      next[item.id] = String(item.rate);
    }
    setRateMap(next);
    setPricesError(null);
    setPricesEditing(false);
  }

  async function handlePricesSave(e: React.FormEvent) {
    e.preventDefault();
    if (pricesSaving) return;

    const updatedPrices: Array<{ id: string; rate: number }> = [];
    for (const item of prices) {
      const raw = (rateMap[item.id] ?? '').trim();
      const numeric = Number(raw);
      if (!raw || !Number.isFinite(numeric) || numeric <= 0) {
        setPricesError(t.priceValidationError);
        return;
      }
      updatedPrices.push({ id: item.id, rate: Math.round(numeric) });
    }

    setPricesError(null);
    setPricesSaving(true);
    try {
      await onSaveProfile({
        ownerName: profile.ownerName,
        shopName: profile.shopName,
        mobileNumber: profile.mobileNumber,
        upiId: profile.upiId,
        language: profile.language,
        prices: updatedPrices,
      });
      setPricesEditing(false);
      setPricesSavedNotice(true);
      if (pricesTimerRef.current !== null) window.clearTimeout(pricesTimerRef.current);
      pricesTimerRef.current = window.setTimeout(() => {
        setPricesSavedNotice(false);
      }, 3000);
    } catch (err: unknown) {
      setPricesError(err instanceof Error ? err.message : t.priceValidationError);
    } finally {
      setPricesSaving(false);
    }
  }

  return (
    <div className="flex flex-col w-full gap-5 py-1">
      {/* 1. Top Bar with Accent Home Button */}
      <header className="flex flex-wrap items-center justify-between gap-3">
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

        <h1 className="text-[22px] sm:text-[26px] font-bold text-[#12142b] leading-[1.4] bg-[#fffefa] border border-[#ddd8cb] rounded-[16px] px-4 py-2">
          {t.profileTitle}
        </h1>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
        {/* 2. Card 1: Owner & Shop Details (View / Edit) */}
        <section
          aria-label={t.ownerDetailsTitle}
          className="flex flex-col gap-4 bg-[#fffefa] border border-[#ddd8cb] rounded-[16px] p-4 sm:p-5"
        >
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[17px] font-semibold text-[#12142b] leading-[1.4]">
              {t.ownerDetailsTitle}
            </h2>
            {!ownerEditing && (
              <button
                type="button"
                onClick={startOwnerEdit}
                className="btn-key btn-key-lime px-5 flex items-center justify-center gap-1.5 text-[15px] font-semibold shrink-0"
              >
                <span aria-hidden="true" className="material-symbols-outlined text-[20px]">
                  edit
                </span>
                <span>{t.editBtn}</span>
              </button>
            )}
          </div>

          {ownerSavedNotice && (
            <p role="status" className="text-[14px] font-semibold text-[#12142b]">
              {t.savedLine}
            </p>
          )}

          {!ownerEditing ? (
            <div className="flex flex-col divide-y divide-[#ddd8cb]">
              <div className="py-3 flex items-baseline justify-between gap-4">
                <span className="text-[14px] font-medium text-[#5c5e70] shrink-0">
                  {t.ownerNameLabel}
                </span>
                <span className="text-[16px] font-semibold text-[#12142b] text-right min-w-0 [overflow-wrap:anywhere]">
                  {profile.ownerName}
                </span>
              </div>
              <div className="py-3 flex items-baseline justify-between gap-4">
                <span className="text-[14px] font-medium text-[#5c5e70] shrink-0">
                  {t.shopNameLabel}
                </span>
                <span className="text-[16px] font-semibold text-[#12142b] text-right min-w-0 [overflow-wrap:anywhere]">
                  {profile.shopName}
                </span>
              </div>
              <div className="py-3 flex items-baseline justify-between gap-4">
                <span className="text-[14px] font-medium text-[#5c5e70] shrink-0">
                  {t.mobileOptionalLabel}
                </span>
                <span className="text-[16px] font-medium text-[#12142b] text-right min-w-0 [overflow-wrap:anywhere]">
                  {profile.mobileNumber || '—'}
                </span>
              </div>
              <div className="py-3 flex items-baseline justify-between gap-4">
                <span className="text-[14px] font-medium text-[#5c5e70] shrink-0">
                  {t.upiOptionalLabel}
                </span>
                <span className="text-[16px] font-medium text-[#12142b] text-right min-w-0 [overflow-wrap:anywhere]">
                  {profile.upiId || '—'}
                </span>
              </div>
              <div className="py-3 flex items-baseline justify-between gap-4">
                <span className="text-[14px] font-medium text-[#5c5e70] shrink-0">
                  {t.languageLabel}
                </span>
                <span className="text-[16px] font-semibold text-[#12142b] text-right">
                  {currentLangDisplay}
                </span>
              </div>
            </div>
          ) : (
            <form onSubmit={handleOwnerSave} noValidate className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <span className="text-[14px] font-semibold text-[#12142b]">
                  {t.languageLabel}
                </span>
                <div
                  aria-label={t.languageLabel}
                  role="radiogroup"
                  className="w-full bg-[#eeedf0] rounded-full p-1 flex items-center justify-between min-h-[56px]"
                >
                  {langOptions.map((opt) => {
                    const active = editLanguage === opt.code;
                    return (
                      <button
                        key={opt.code}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setEditLanguage(opt.code)}
                        className={`flex-1 min-h-[48px] rounded-full text-[15px] transition-colors flex items-center justify-center whitespace-nowrap px-2 ${
                          active
                            ? 'bg-[#12142b] text-[#ffffff] font-semibold'
                            : 'bg-transparent text-[#12142b] hover:bg-[#ddd8cb]/40'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="profile-owner" className="text-[14px] font-semibold text-[#12142b]">
                  {t.ownerNameLabel}
                </label>
                <input
                  id="profile-owner"
                  type="text"
                  value={ownerName}
                  onChange={(e) => {
                    setOwnerName(e.target.value);
                    if (ownerError) setOwnerError(null);
                  }}
                  className="w-full h-12 bg-[#faf8f4] border border-[#ddd8cb] rounded-[12px] px-3.5 text-[16px] text-[#12142b]"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="profile-shop" className="text-[14px] font-semibold text-[#12142b]">
                  {t.shopNameLabel}
                </label>
                <input
                  id="profile-shop"
                  type="text"
                  value={shopName}
                  onChange={(e) => {
                    setShopName(e.target.value);
                    if (ownerError) setOwnerError(null);
                  }}
                  className="w-full h-12 bg-[#faf8f4] border border-[#ddd8cb] rounded-[12px] px-3.5 text-[16px] text-[#12142b]"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="profile-mobile" className="text-[14px] font-semibold text-[#12142b]">
                  {t.mobileOptionalLabel}
                </label>
                <input
                  id="profile-mobile"
                  type="tel"
                  value={mobileNumber}
                  onChange={(e) => setMobileNumber(e.target.value)}
                  className="w-full h-12 bg-[#faf8f4] border border-[#ddd8cb] rounded-[12px] px-3.5 text-[16px] text-[#12142b]"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="profile-upi" className="text-[14px] font-semibold text-[#12142b]">
                  {t.upiOptionalLabel}
                </label>
                <input
                  id="profile-upi"
                  type="text"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  className="w-full h-12 bg-[#faf8f4] border border-[#ddd8cb] rounded-[12px] px-3.5 text-[16px] text-[#12142b]"
                />
              </div>

              {ownerError && (
                <div
                  role="alert"
                  className="rounded-[12px] bg-[#ffdad6] text-[#93000a] px-4 py-3 text-[15px] font-medium"
                >
                  {ownerError}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="submit"
                  disabled={ownerSaving}
                  className="btn-key btn-key-primary flex-1 px-6 flex items-center justify-center gap-2 text-[16px] font-semibold"
                >
                  <span aria-hidden="true" className="material-symbols-outlined text-[20px]">
                    check
                  </span>
                  <span>{t.saveProfileBtn}</span>
                </button>
                <button
                  type="button"
                  disabled={ownerSaving}
                  onClick={cancelOwnerEdit}
                  className="btn-text px-5 text-[16px] font-semibold"
                >
                  {t.cancel}
                </button>
              </div>
            </form>
          )}
        </section>

        {/* 3. Card 2: Shop Price List (View / Edit) */}
        <section
          aria-label={t.priceListHeading}
          className="flex flex-col gap-4 bg-[#fffefa] border border-[#ddd8cb] rounded-[16px] p-4 sm:p-5"
        >
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[17px] font-semibold text-[#12142b] leading-[1.4]">
              {t.priceListHeading}
            </h2>
            {!pricesEditing && (
              <button
                type="button"
                onClick={startPricesEdit}
                className="btn-key btn-key-lime px-5 flex items-center justify-center gap-1.5 text-[15px] font-semibold shrink-0"
              >
                <span aria-hidden="true" className="material-symbols-outlined text-[20px]">
                  edit
                </span>
                <span>{t.editBtn}</span>
              </button>
            )}
          </div>

          {pricesSavedNotice && (
            <p role="status" className="text-[14px] font-semibold text-[#12142b]">
              {t.savedLine}
            </p>
          )}

          {!pricesEditing ? (
            <div className="flex flex-col divide-y divide-[#ddd8cb]">
              {prices.map((item) => (
                <div key={item.id} className="py-2.5 flex items-baseline justify-between gap-3">
                  <span className="text-[16px] text-[#12142b] leading-[1.5] break-words">
                    <span className="font-semibold">{item.labels[language]}</span>
                    <span className="text-[#5c5e70]">
                      , {t.perUnitWord} {item.unitLabels[language]}
                    </span>
                  </span>
                  <span className="font-display-amount text-[17px] font-semibold text-[#12142b] shrink-0">
                    ₹{item.rate}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <form onSubmit={handlePricesSave} noValidate className="flex flex-col gap-4">
              <div className="flex flex-col divide-y divide-[#ddd8cb]">
                {prices.map((item) => (
                  <div key={item.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="flex flex-col min-w-0">
                      <label
                        htmlFor={`price-${item.id}`}
                        className="text-[16px] font-medium text-[#12142b] leading-[1.5] break-words"
                      >
                        {item.labels[language]}
                      </label>
                      <span className="text-[13px] text-[#5c5e70]">
                        {t.perUnitWord} {item.unitLabels[language]}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[16px] font-semibold text-[#5c5e70]">₹</span>
                      <input
                        id={`price-${item.id}`}
                        type="number"
                        min={1}
                        step={1}
                        value={rateMap[item.id] ?? ''}
                        onChange={(e) => {
                          setRateMap((prev) => ({ ...prev, [item.id]: e.target.value }));
                          if (pricesError) setPricesError(null);
                        }}
                        className="w-24 h-11 px-3 rounded-[12px] bg-[#faf8f4] border border-[#ddd8cb] font-display-amount text-[17px] font-semibold text-[#12142b] text-right"
                      />
                    </div>
                  </div>
                ))}
              </div>

              {pricesError && (
                <div
                  role="alert"
                  className="rounded-[12px] bg-[#ffdad6] text-[#93000a] px-4 py-3 text-[15px] font-medium"
                >
                  {pricesError}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="submit"
                  disabled={pricesSaving}
                  className="btn-key btn-key-primary flex-1 px-6 flex items-center justify-center gap-2 text-[16px] font-semibold"
                >
                  <span aria-hidden="true" className="material-symbols-outlined text-[20px]">
                    check
                  </span>
                  <span>{t.saveProfileBtn}</span>
                </button>
                <button
                  type="button"
                  disabled={pricesSaving}
                  onClick={cancelPricesEdit}
                  className="btn-text px-5 text-[16px] font-semibold"
                >
                  {t.cancel}
                </button>
              </div>
            </form>
          )}
        </section>
      </div>

      {/* 4. Reset Demo Data Text Control (with confirmation) */}
      <div className="flex flex-col items-center pt-1">
        {!confirmingReset ? (
          <button
            type="button"
            onClick={() => {
              setResetError(null);
              setConfirmingReset(true);
            }}
            className="btn-text px-4 text-[14px] font-medium text-[#12142b]"
          >
            {t.resetDemoBtn}
          </button>
        ) : (
          <div
            role="alertdialog"
            aria-label={t.resetDemoBtn}
            className="w-full max-w-[520px] bg-[#fffefa] border border-[#ddd8cb] rounded-[16px] p-4 flex flex-col gap-3"
          >
            <p className="text-[15px] font-medium text-[#12142b] leading-[1.5]">
              {t.resetDemoConfirmText}
            </p>
            {resetError && (
              <p role="alert" className="text-[14px] font-medium text-[#93000a] bg-[#ffdad6] rounded-[12px] px-3 py-2">
                {resetError}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={isResettingDemo}
                onClick={async () => {
                  setIsResettingDemo(true);
                  setResetError(null);
                  try {
                    await onResetDemoData();
                    setConfirmingReset(false);
                  } catch (err: unknown) {
                    setResetError(err instanceof Error ? err.message : 'Reset failed');
                  } finally {
                    setIsResettingDemo(false);
                  }
                }}
                className="btn-key btn-key-primary px-5 text-[15px] font-semibold"
              >
                {t.resetDemoConfirmBtn}
              </button>
              <button
                type="button"
                disabled={isResettingDemo}
                onClick={() => setConfirmingReset(false)}
                className="btn-text px-4 text-[15px] font-semibold"
              >
                {t.cancel}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
