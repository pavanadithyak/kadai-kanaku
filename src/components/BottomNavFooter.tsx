import React, { useEffect, useRef, useState } from 'react';
import { ScreenId } from '../types';
import { Translations } from '../i18n/translations';

interface BottomNavFooterProps {
  t: Translations;
  activeScreen: ScreenId;
  isListening: boolean;
  onOpenReminders: () => void;
  onOpenLedger: () => void;
  onTriggerVoice: () => void;
  onOpenProfile: () => void;
}

type FooterBtnId = 'reminders' | 'mic' | 'profile';

export const BottomNavFooter: React.FC<BottomNavFooterProps> = ({
  t,
  activeScreen,
  isListening,
  onOpenReminders,
  onOpenLedger,
  onTriggerVoice,
  onOpenProfile,
}) => {
  const [longPressId, setLongPressId] = useState<FooterBtnId | null>(null);
  const holdTimerRef = useRef<number | null>(null);
  const hideTimerRef = useRef<number | null>(null);
  const longPressTriggeredRef = useRef(false);

  const isMicRoute = activeScreen === 'ledger' || activeScreen === 'confirm';
  const centerLabel = isMicRoute
    ? isListening
      ? t.listeningNow
      : t.tapToSpeakSale
    : t.voiceLedgerBtn;

  useEffect(() => {
    return () => {
      if (holdTimerRef.current !== null) window.clearTimeout(holdTimerRef.current);
      if (hideTimerRef.current !== null) window.clearTimeout(hideTimerRef.current);
    };
  }, []);

  function clearHoldTimer() {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  }

  function handlePointerDown(id: FooterBtnId, e: React.PointerEvent) {
    if (e.pointerType !== 'touch') return;
    longPressTriggeredRef.current = false;
    clearHoldTimer();
    holdTimerRef.current = window.setTimeout(() => {
      longPressTriggeredRef.current = true;
      setLongPressId(id);
      if (hideTimerRef.current !== null) window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = window.setTimeout(() => {
        setLongPressId((prev) => (prev === id ? null : prev));
      }, 1800);
    }, 420);
  }

  function handlePointerEnd() {
    clearHoldTimer();
  }

  function handleButtonClick(action: () => void) {
    if (longPressTriggeredRef.current) {
      longPressTriggeredRef.current = false;
      return;
    }
    setLongPressId(null);
    action();
  }

  const tooltipClass = (id: FooterBtnId, align: 'left' | 'center' | 'right') => {
    const posClass =
      align === 'left'
        ? 'left-0 sm:left-1/2 sm:-translate-x-1/2'
        : align === 'right'
          ? 'right-0 sm:right-auto sm:left-1/2 sm:-translate-x-1/2'
          : 'left-1/2 -translate-x-1/2';
    return `pointer-events-none absolute bottom-full mb-2.5 ${posClass} px-3 py-1.5 rounded-lg bg-[#12142b] text-[#ffffff] text-[12px] font-medium whitespace-nowrap z-50 transition-[opacity,transform] duration-150 ease-out ${
      longPressId === id
        ? 'opacity-100 translate-y-0'
        : 'opacity-0 translate-y-1.5 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-hover:translate-y-0 group-focus-visible:opacity-100 group-focus-visible:translate-y-0'
    }`;
  };

  return (
    <footer className="fixed bottom-0 left-0 right-0 z-40 footer-safe bg-[#eeedf0]/90 backdrop-blur-md border-t border-[#ddd8cb]">
      <nav
        aria-label={t.homeBtn}
        className="w-full max-w-[560px] mx-auto px-6 pt-2 flex items-center justify-around gap-4"
      >
        {/* Left: Who owes me? (56px navy circle, lime wallet icon) */}
        <button
          type="button"
          onPointerDown={(e) => handlePointerDown('reminders', e)}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          onClick={() => handleButtonClick(onOpenReminders)}
          aria-label={t.whoOwesMeCta}
          className="relative group w-[56px] h-[56px] rounded-full bg-[#12142b] hover:bg-[#202347] active:bg-[#0b0d1c] text-[#cff25a] flex items-center justify-center transition-colors duration-150 shrink-0"
        >
          <span
            aria-hidden="true"
            className="material-symbols-outlined text-[24px] text-[#cff25a]"
          >
            account_balance_wallet
          </span>
          <span className="sr-only">{t.whoOwesMeCta}</span>
          <span role="tooltip" className={tooltipClass('reminders', 'left')}>
            {t.whoOwesMeCta}
          </span>
        </button>

        {/* Centre: Prominent Microphone (72px mobile / 80px desktop lime circle, raised slightly above footer edge) */}
        <button
          type="button"
          onPointerDown={(e) => handlePointerDown('mic', e)}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          onClick={() => handleButtonClick(isMicRoute ? onTriggerVoice : onOpenLedger)}
          aria-label={centerLabel}
          className={`relative group -mt-6 w-[72px] h-[72px] sm:w-[80px] sm:h-[80px] rounded-full aspect-square bg-[#cff25a] hover:bg-[#daf679] active:bg-[#b9de3e] text-[#12142b] flex items-center justify-center transition-colors duration-150 shrink-0 ${
            isListening ? 'ring-4 ring-[#cff25a]/65' : ''
          }`}
        >
          {isListening && (
            <span
              aria-hidden="true"
              className="mic-pulse-ring absolute inset-0 rounded-full border-4 border-[#cff25a] pointer-events-none"
            />
          )}
          <span
            aria-hidden="true"
            className="material-symbols-outlined text-[28px] sm:text-[32px] text-[#12142b]"
          >
            mic
          </span>
          <span className="sr-only">{centerLabel}</span>
          <span role="tooltip" className={tooltipClass('mic', 'center')}>
            {centerLabel}
          </span>
        </button>

        {/* Right: Shop profile (56px navy circle, lime store icon) */}
        <button
          type="button"
          onPointerDown={(e) => handlePointerDown('profile', e)}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          onClick={() => handleButtonClick(onOpenProfile)}
          aria-label={t.shopProfileBtn}
          className="relative group w-[56px] h-[56px] rounded-full bg-[#12142b] hover:bg-[#202347] active:bg-[#0b0d1c] text-[#cff25a] flex items-center justify-center transition-colors duration-150 shrink-0"
        >
          <span
            aria-hidden="true"
            className="material-symbols-outlined text-[24px] text-[#cff25a]"
          >
            storefront
          </span>
          <span className="sr-only">{t.shopProfileBtn}</span>
          <span role="tooltip" className={tooltipClass('profile', 'right')}>
            {t.shopProfileBtn}
          </span>
        </button>
      </nav>
    </footer>
  );
};
