import React, { useState } from 'react';
import { Language } from '../types';
import { Translations } from '../i18n/translations';

interface SignupScreenProps {
  language: Language;
  t: Translations;
  isSubmitting: boolean;
  serverError: string | null;
  onChangeLanguage: (lang: Language) => void;
  onCreateShop: (payload: {
    ownerName: string;
    shopName: string;
    mobileNumber: string;
    upiId: string;
    language: Language;
  }) => void;
}

export const SignupScreen: React.FC<SignupScreenProps> = ({
  language,
  t,
  isSubmitting,
  serverError,
  onChangeLanguage,
  onCreateShop,
}) => {
  const [ownerName, setOwnerName] = useState('');
  const [shopName, setShopName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [upiId, setUpiId] = useState('');
  const [showOptional, setShowOptional] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const langOptions: { code: Language; label: string }[] = [
    { code: 'ta', label: 'தமிழ்' },
    { code: 'hi', label: 'हिन्दी' },
    { code: 'en', label: 'English' },
  ];

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!ownerName.trim() || !shopName.trim()) {
      setValidationError(t.signupValidationError);
      return;
    }
    setValidationError(null);
    onCreateShop({
      ownerName: ownerName.trim(),
      shopName: shopName.trim(),
      mobileNumber: mobileNumber.trim(),
      upiId: upiId.trim(),
      language,
    });
  }

  const displayError = validationError || serverError;

  const inputClasses =
    'w-full min-h-[56px] bg-white/35 border-0 rounded-[16px] px-4 text-[17px] text-[#12142b] placeholder:text-[#5a5a6a] shadow-none transition-colors focus:bg-white/60 focus:outline-2 focus:outline-[#12142b] focus:outline-offset-0';

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="flex flex-col w-full max-w-[600px] mx-auto gap-6 py-4"
    >
      {/* 1. Title + Subtitle */}
      <header>
        <h1 className="text-[28px] sm:text-[32px] font-bold text-[#12142b] leading-[1.35]">
          {t.signupTitle}
        </h1>
        <p className="text-[16px] text-[#12142b]/80 mt-1.5 leading-[1.6]">
          {t.signupSubtitle}
        </p>
      </header>

      {/* 2. Language Selector (Soft translucent pill, full "English" label) */}
      <section className="flex flex-col gap-2">
        <span className="text-[18px] font-semibold text-[#12142b]">
          {t.languageLabel}
        </span>
        <div
          aria-label={t.languageLabel}
          role="radiogroup"
          className="w-full max-w-[380px] bg-white/35 rounded-full p-1 flex items-center justify-between min-h-[56px]"
        >
          {langOptions.map((opt) => {
            const active = language === opt.code;
            return (
              <button
                key={opt.code}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => {
                  onChangeLanguage(opt.code);
                  if (validationError) setValidationError(null);
                }}
                className={`flex-1 min-h-[48px] rounded-full text-[15px] sm:text-[16px] transition-colors flex items-center justify-center whitespace-nowrap px-3 ${
                  active
                    ? 'bg-[#12142b] text-[#ffffff] font-semibold'
                    : 'bg-transparent text-[#12142b] hover:bg-white/30'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Direct-on-background Translucent Inputs (Owner & Shop first, optional collapsed) */}
      <section className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <label htmlFor="signup-owner" className="text-[18px] font-semibold text-[#12142b]">
            {t.ownerNameLabel}
          </label>
          <input
            id="signup-owner"
            type="text"
            value={ownerName}
            onChange={(e) => {
              setOwnerName(e.target.value);
              if (validationError) setValidationError(null);
            }}
            placeholder={t.ownerNamePlaceholder}
            className={inputClasses}
          />
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="signup-shop" className="text-[18px] font-semibold text-[#12142b]">
            {t.shopNameLabel}
          </label>
          <input
            id="signup-shop"
            type="text"
            value={shopName}
            onChange={(e) => {
              setShopName(e.target.value);
              if (validationError) setValidationError(null);
            }}
            placeholder={t.shopNamePlaceholder}
            className={inputClasses}
          />
        </div>

        {!showOptional ? (
          <div className="flex justify-start">
            <button
              type="button"
              onClick={() => setShowOptional(true)}
              aria-expanded={false}
              className="btn-text px-1 text-[16px] font-semibold text-[#12142b] underline text-left"
            >
              {t.addPhoneUpiBtn}
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-5 pt-1">
            <div className="flex flex-col gap-2">
              <label htmlFor="signup-mobile" className="text-[18px] font-semibold text-[#12142b]">
                {t.mobileOptionalLabel}
              </label>
              <input
                id="signup-mobile"
                type="tel"
                value={mobileNumber}
                onChange={(e) => setMobileNumber(e.target.value)}
                placeholder={t.mobilePlaceholder}
                className={inputClasses}
              />
            </div>

            <div className="flex flex-col gap-2">
              <label htmlFor="signup-upi" className="text-[18px] font-semibold text-[#12142b]">
                {t.upiOptionalLabel}
              </label>
              <input
                id="signup-upi"
                type="text"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder={t.upiPlaceholder}
                className={inputClasses}
              />
            </div>
          </div>
        )}
      </section>

      {displayError && (
        <div
          role="alert"
          className="rounded-[16px] bg-[#ffdad6] text-[#93000a] px-4 py-3 text-[15px] font-medium leading-[1.6]"
        >
          {displayError}
        </div>
      )}

      {/* 4. Create My Shop Full-Width Navy Pill + Device Notice */}
      <div className="flex flex-col items-center gap-3 pt-2 pb-4">
        <button
          type="submit"
          disabled={isSubmitting}
          className="btn-key btn-key-primary w-full px-6 py-3 flex items-center justify-center gap-2 text-[18px] font-semibold"
        >
          <span aria-hidden="true" className="material-symbols-outlined text-[22px]">
            storefront
          </span>
          <span>{t.createShopBtn}</span>
        </button>
        <p className="text-[14px] font-medium text-[#12142b]/80 text-center">
          {t.savedOnlyDeviceNotice}
        </p>
      </div>
    </form>
  );
};
