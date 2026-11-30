import React, { useEffect, useState } from 'react';
import {
  AppConfig,
  CustomerBalance,
  CustomerVoiceNote,
  DraftBill,
  Language,
  LedgerEntry,
  PaymentMode,
  PriceListItem,
  ScreenId,
  ShopProfile,
  SummaryResponse,
  VoiceApiResponse,
} from './types';
import { DEFAULT_SHOP_NAMES, translations } from './i18n/translations';
import {
  createShopProfile,
  fetchConfig,
  fetchProfile,
  fetchSummary,
  formatINR,
  markVoiceNoteSentApi,
  remindAllApi,
  remindCustomerApi,
  resetDemoDataApi,
  saveConfirmedEntry,
  settleCustomerApi,
  updateShopProfile,
  updateShopSettings,
} from './utils/audioAndApi';
import { speakOrFallback } from './utils/speechReadback';
import { SignupScreen } from './components/SignupScreen';
import { HomeHubScreen } from './components/HomeHubScreen';
import { LedgerScreen } from './components/LedgerScreen';
import { ProfileScreen } from './components/ProfileScreen';
import { ConfirmScreen } from './components/ConfirmScreen';
import { WhoOwesMeScreen } from './components/WhoOwesMeScreen';
import { CustomerVoiceNoteScreen } from './components/CustomerVoiceNoteScreen';
import { VoiceCaptureModal } from './components/VoiceCaptureModal';
import { BottomNavFooter } from './components/BottomNavFooter';

function hashToScreen(hash: string): ScreenId {
  const clean = hash.replace(/^#/, '');
  if (clean === '/signup') return 'signup';
  if (clean === '/ledger') return 'ledger';
  if (clean === '/reminders' || clean === '/owes') return 'reminders';
  if (clean === '/profile') return 'profile';
  if (clean === '/confirm') return 'confirm';
  if (clean === '/note') return 'voice-note';
  return 'home';
}

function screenToHash(screen: ScreenId): string {
  if (screen === 'signup') return '#/signup';
  if (screen === 'ledger') return '#/ledger';
  if (screen === 'reminders') return '#/reminders';
  if (screen === 'profile') return '#/profile';
  if (screen === 'confirm') return '#/confirm';
  if (screen === 'voice-note') return '#/note';
  return '#/home';
}

export default function App() {
  const [config, setConfig] = useState<AppConfig>({
    hasKey: false,
    model: 'gemini-4-hydrogen',
    hasUpi: false,
    upiId: '',
  });
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [profile, setProfile] = useState<ShopProfile | null>(null);
  const [prices, setPrices] = useState<PriceListItem[]>([]);
  const [signupSubmitting, setSignupSubmitting] = useState(false);
  const [signupError, setSignupError] = useState<string | null>(null);

  const [language, setLanguage] = useState<Language>('ta');
  const [shopName, setShopName] = useState<string>(DEFAULT_SHOP_NAMES.ta);
  const [cashTotal, setCashTotal] = useState<number>(14250);
  const [udhaarTotal, setUdhaarTotal] = useState<number>(3420);
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [balances, setBalances] = useState<CustomerBalance[]>([]);
  const [voiceNotes, setVoiceNotes] = useState<CustomerVoiceNote[]>([]);
  const [activeVoiceNoteId, setActiveVoiceNoteId] = useState<string>('vn-priya');

  const [activeScreen, setActiveScreen] = useState<ScreenId>(() =>
    typeof window !== 'undefined' ? hashToScreen(window.location.hash) : 'home'
  );
  const [draftBill, setDraftBill] = useState<DraftBill>({
    transcript: 'கார்த்திக் அண்ணாக்கு 5 கிலோ அரிசி, 1 பாக்கெட் எண்ணெய், 2 கிலோ உப்பு கடன்',
    customer: 'கார்த்திக் அண்ணா',
    payment: 'credit',
    items: [
      { id: 'd-1', name: 'rice', label: 'அரிசி', qty: 5, unit: 'kg', unitLabel: 'கிலோ', rate: 60, amount: 300 },
      { id: 'd-2', name: 'oil', label: 'எண்ணெய்', qty: 1, unit: 'packet', unitLabel: 'பாக்கெட்', rate: 150, amount: 150 },
      { id: 'd-3', name: 'salt', label: 'உப்பு', qty: 2, unit: 'kg', unitLabel: 'கிலோ', rate: 20, amount: 40 },
    ],
    say: 'கார்த்திக் அண்ணா, 5 கிலோ அரிசி, 1 பாக்கெட் எண்ணெய், 2 கிலோ உப்பு. மொத்தம் 490 ரூபாய், உதார். சேமிக்கலாமா?',
    sourceScreen: 'ledger',
  });

  const [voiceModalOpen, setVoiceModalOpen] = useState(false);
  const [voiceModalPending, setVoiceModalPending] = useState(false);
  const [isMicListening, setIsMicListening] = useState(false);
  const [voiceAnswerBanner, setVoiceAnswerBanner] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const t = translations[language];
  const profileExists = Boolean(profile);

  function navigate(screen: ScreenId) {
    const resolved = !profileExists ? 'signup' : screen;
    setActiveScreen(resolved);
    setVoiceModalOpen(false);
    setIsMicListening(false);
    const targetHash = screenToHash(resolved);
    if (typeof window !== 'undefined' && window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
  }

  function applySummary(summary: SummaryResponse) {
    setShopName(summary.shopName);
    setLanguage(summary.language);
    setCashTotal(summary.cashTotal);
    setUdhaarTotal(summary.creditTotal);
    setEntries(summary.entries);
    setBalances(summary.balances);
    setVoiceNotes(summary.voiceNotes);
    if (summary.priceList && summary.priceList.length > 0) {
      setPrices(summary.priceList);
    }
    if (summary.voiceNotes.length > 0) {
      setActiveVoiceNoteId((prev) =>
        summary.voiceNotes.some((v) => v.id === prev) ? prev : summary.voiceNotes[0].id
      );
    }
  }

  useEffect(() => {
    const onHashChange = () => {
      if (!profileLoaded) return;
      if (!profile) {
        setActiveScreen('signup');
        if (window.location.hash !== '#/signup') {
          window.location.hash = '#/signup';
        }
        return;
      }
      const rawHash = window.location.hash;
      if (rawHash === '#/owes') {
        window.location.hash = '#/reminders';
        setActiveScreen('reminders');
        return;
      }
      const next = hashToScreen(rawHash);
      if (next === 'signup') {
        window.location.hash = '#/home';
        setActiveScreen('home');
        return;
      }
      setActiveScreen(next);
      if (next !== 'ledger' && next !== 'confirm') {
        setVoiceModalOpen(false);
        setIsMicListening(false);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [profileLoaded, profile]);

  useEffect(() => {
    Promise.all([fetchConfig(), fetchProfile(), fetchSummary()])
      .then(([cfg, profRes, summary]) => {
        setConfig(cfg);
        setPrices(profRes.prices || summary.priceList || []);
        applySummary(summary);
        if (!profRes.exists || !profRes.profile) {
          setProfile(null);
          setActiveScreen('signup');
          if (window.location.hash !== '#/signup') {
            window.location.hash = '#/signup';
          }
        } else {
          setProfile(profRes.profile);
          setLanguage(profRes.profile.language);
          setShopName(profRes.profile.shopName);
          const rawHash = window.location.hash;
          if (rawHash === '#/owes') {
            window.location.hash = '#/reminders';
            setActiveScreen('reminders');
          } else {
            const target = hashToScreen(rawHash);
            if (!rawHash || rawHash === '#' || rawHash === '#/' || target === 'signup') {
              window.location.hash = '#/home';
              setActiveScreen('home');
            } else {
              setActiveScreen(target);
            }
          }
        }
        setProfileLoaded(true);
      })
      .catch(() => {
        setProfileLoaded(true);
      });
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const isSignupView = profileLoaded && (!profileExists || activeScreen === 'signup');
  const showFooter = profileLoaded && profileExists && activeScreen !== 'signup';

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.body.classList.toggle('signup-screen-bg', isSignupView);
    }
    return () => {
      if (typeof document !== 'undefined') {
        document.body.classList.remove('signup-screen-bg');
      }
    };
  }, [isSignupView]);

  function showToast(msg: string) {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 2600);
  }

  async function handleLanguageChange(newLang: Language) {
    setLanguage(newLang);
    if (!profile) {
      return;
    }
    setProfile((prev) => (prev ? { ...prev, language: newLang } : prev));
    try {
      await updateShopSettings({ language: newLang });
    } catch {
      // non-fatal
    }
  }

  async function handleCreateShop(payload: {
    ownerName: string;
    shopName: string;
    mobileNumber: string;
    upiId: string;
    language: Language;
  }) {
    setSignupSubmitting(true);
    setSignupError(null);
    try {
      const res = await createShopProfile(payload);
      setProfile(res.profile);
      if (res.prices) setPrices(res.prices);
      if (res.summary) applySummary(res.summary);
      fetchConfig().then(setConfig).catch(() => undefined);
      setActiveScreen('home');
      window.location.hash = '#/home';
    } catch (err: unknown) {
      setSignupError(err instanceof Error ? err.message : t.signupValidationError);
    } finally {
      setSignupSubmitting(false);
    }
  }

  async function handleSaveProfile(payload: {
    ownerName: string;
    shopName: string;
    mobileNumber: string;
    upiId: string;
    language: Language;
    prices?: Array<{ id: string; rate: number }>;
  }) {
    const res = await updateShopProfile(payload);
    if (res.profile) {
      setProfile(res.profile);
    }
    setPrices(res.prices);
    if (res.summary) {
      applySummary(res.summary);
    } else if (res.profile) {
      setLanguage(res.profile.language);
      setShopName(res.profile.shopName);
    }
    fetchConfig().then(setConfig).catch(() => undefined);
  }

  async function handleResetDemoData() {
    const res = await resetDemoDataApi();
    setPrices(res.prices);
    applySummary(res.summary);
    showToast(t.resetDemoDoneToast);
  }

  async function handleVoiceResult(result: VoiceApiResponse) {
    setVoiceModalOpen(false);
    setIsMicListening(false);

    if (result.intent === 'entry' && result.entry) {
      setVoiceAnswerBanner(null);
      setDraftBill({
        transcript: result.transcript,
        customer: result.entry.customer,
        payment: result.entry.payment,
        items: result.entry.items,
        say: result.say,
        sourceScreen: 'ledger',
        usedFallback: result.usedFallback,
      });
      navigate('confirm');
      return;
    }

    if (result.intent === 'yes' && activeScreen === 'confirm') {
      await handleSaveConfirmedBill(draftBill);
      return;
    }

    if (result.intent === 'no' && activeScreen === 'confirm') {
      navigate('ledger');
      showToast(t.discardedSaleToast);
      return;
    }

    if (result.intent === 'owes') {
      setVoiceAnswerBanner(result.say);
      navigate('reminders');
      speakOrFallback({
        text: result.say,
        lang: language,
        hasServerKey: config.hasKey,
      }).catch(() => undefined);
      return;
    }

    if (result.intent === 'total') {
      setVoiceAnswerBanner(result.say);
      navigate('ledger');
      speakOrFallback({
        text: result.say,
        lang: language,
        hasServerKey: config.hasKey,
      }).catch(() => undefined);
    }
  }

  async function handleSaveConfirmedBill(finalDraft: DraftBill) {
    try {
      const { summary } = await saveConfirmedEntry({
        customer: finalDraft.customer,
        items: finalDraft.items,
        payment: finalDraft.payment,
        transcript: finalDraft.transcript,
      });
      applySummary(summary);
      navigate('ledger');
      showToast(t.savedSaleToast);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Save failed');
    }
  }

  async function handleRemindCustomer(customerId: string) {
    setBalances((prev) =>
      prev.map((c) => (c.id === customerId ? { ...c, lastRemindedAt: Date.now() } : c))
    );
    showToast(t.whatsappRemindToast);
    try {
      await remindCustomerApi(customerId);
    } catch {
      // non-fatal
    }
  }

  async function handleRemindAll() {
    const now = Date.now();
    setBalances((prev) => prev.map((c) => ({ ...c, lastRemindedAt: now })));
    showToast(t.whatsappRemindToast);
    try {
      await remindAllApi();
    } catch {
      // non-fatal
    }
  }

  async function handleRecordPayment(customerId: string, paidAmount: number, mode: PaymentMode) {
    try {
      const { summary } = await settleCustomerApi(customerId, paidAmount, mode, t.gotPaidBtn);
      applySummary(summary);
      showToast(t.paymentRecordedToast);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to record payment');
    }
  }

  function handleUpdateVoiceNote(updated: CustomerVoiceNote) {
    setVoiceNotes((prev) => {
      const exists = prev.some((v) => v.id === updated.id);
      if (exists) {
        return prev.map((v) => (v.id === updated.id ? updated : v));
      }
      return [updated, ...prev];
    });
    setActiveVoiceNoteId(updated.id);
  }

  async function handleSendWhatsAppBill(note: CustomerVoiceNote) {
    try {
      const { summary } = await markVoiceNoteSentApi(note.id);
      applySummary(summary);
      showToast(t.whatsappBillSentToast);
      navigate('ledger');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to send WhatsApp bill');
    }
  }

  const activeVoiceNote: CustomerVoiceNote = voiceNotes.find((v) => v.id === activeVoiceNoteId) ||
    voiceNotes[0] || {
      id: 'vn-priya',
      customerName: 'பிரியா அக்கா',
      transcript: 'அண்ணே, 2 கிலோ கோதுமை மாவு, அரை கிலோ பருப்பு, 1 டீ தூள், 1 சோப்பு அனுப்புங்க',
      createdAt: Date.now(),
      items: [
        { id: 'vn-1', name: 'atta', label: 'கோதுமை மாவு', qty: 2, unit: 'kg', unitLabel: 'கிலோ', rate: 50, amount: 100 },
        { id: 'vn-2', name: 'dal', label: 'பருப்பு', qty: 0.5, unit: 'kg', unitLabel: 'கிலோ', rate: 130, amount: 65 },
        { id: 'vn-3', name: 'tea', label: 'டீ தூள்', qty: 1, unit: 'packet', unitLabel: 'பாக்கெட்', rate: 120, amount: 120 },
        { id: 'vn-4', name: 'soap', label: 'சோப்பு', qty: 1, unit: 'piece', unitLabel: 'எண்ணம்', rate: 40, amount: 40 },
      ],
    };

  const allowMicOnScreen =
    profileExists && (activeScreen === 'ledger' || activeScreen === 'confirm');

  return (
    <div className="min-h-screen w-full text-[#12142b] flex flex-col items-center px-4 min-[600px]:px-6 py-4 min-[600px]:py-6">
      <main
        className={`w-full max-w-[960px] mx-auto flex-1 flex flex-col ${
          showFooter ? 'pb-footer-clearance' : ''
        }`}
      >
        {!profileLoaded ? (
          <div className="flex-1" aria-busy="true" />
        ) : !profileExists || activeScreen === 'signup' ? (
          <SignupScreen
            language={language}
            t={t}
            isSubmitting={signupSubmitting}
            serverError={signupError}
            onChangeLanguage={handleLanguageChange}
            onCreateShop={handleCreateShop}
          />
        ) : (
          <>
            {activeScreen === 'home' && (
              <HomeHubScreen
                language={language}
                shopName={shopName}
                cashTotal={cashTotal}
                udhaarTotal={udhaarTotal}
                entries={entries}
                t={t}
                onChangeLanguage={handleLanguageChange}
                onOpenLedger={() => navigate('ledger')}
                onOpenVoiceNote={(vnId) => {
                  if (vnId) setActiveVoiceNoteId(vnId);
                  navigate('voice-note');
                }}
                onSelectEntry={(entry) => {
                  setDraftBill({
                    transcript: entry.transcript || `${entry.customer} — ${formatINR(entry.total)}`,
                    customer: entry.customer,
                    payment: entry.payment,
                    items: entry.items,
                    say: '',
                    sourceScreen: 'home',
                  });
                  navigate('confirm');
                }}
              />
            )}

            {activeScreen === 'ledger' && (
              <LedgerScreen
                language={language}
                shopName={shopName}
                cashTotal={cashTotal}
                udhaarTotal={udhaarTotal}
                entries={entries}
                voiceAnswerBanner={voiceAnswerBanner}
                isListening={isMicListening}
                t={t}
                onGoHome={() => navigate('home')}
                onChangeLanguage={handleLanguageChange}
                onOpenVoiceNote={(vnId) => {
                  if (vnId) setActiveVoiceNoteId(vnId);
                  navigate('voice-note');
                }}
                onSelectEntry={(entry) => {
                  setDraftBill({
                    transcript: entry.transcript || `${entry.customer} — ${formatINR(entry.total)}`,
                    customer: entry.customer,
                    payment: entry.payment,
                    items: entry.items,
                    say: '',
                    sourceScreen: 'ledger',
                  });
                  navigate('confirm');
                }}
                onDismissBanner={() => setVoiceAnswerBanner(null)}
              />
            )}

            {activeScreen === 'profile' && profile && (
              <ProfileScreen
                profile={profile}
                prices={prices}
                language={language}
                t={t}
                onGoHome={() => navigate('home')}
                onSaveProfile={handleSaveProfile}
                onResetDemoData={handleResetDemoData}
              />
            )}

            {activeScreen === 'confirm' && (
              <ConfirmScreen
                draft={draftBill}
                language={language}
                hasServerKey={config.hasKey}
                t={t}
                onGoHome={() => navigate('home')}
                onCancel={() => navigate('ledger')}
                onSpeakAgain={() => {
                  setVoiceModalPending(false);
                  setVoiceModalOpen(true);
                }}
                onVoiceConfirm={() => {
                  setVoiceModalPending(true);
                  setVoiceModalOpen(true);
                }}
                onSave={handleSaveConfirmedBill}
              />
            )}

            {activeScreen === 'reminders' && (
              <WhoOwesMeScreen
                customers={balances}
                cashCollectedTotal={cashTotal}
                shopName={shopName}
                language={language}
                voiceAnswerBanner={voiceAnswerBanner}
                t={t}
                onGoHome={() => {
                  setVoiceAnswerBanner(null);
                  navigate('home');
                }}
                onRemindCustomer={handleRemindCustomer}
                onRemindAll={handleRemindAll}
                onRecordPayment={handleRecordPayment}
              />
            )}

            {activeScreen === 'voice-note' && (
              <CustomerVoiceNoteScreen
                voiceNote={activeVoiceNote}
                language={language}
                shopName={shopName}
                hasServerKey={config.hasKey}
                upiId={config.upiId}
                t={t}
                onGoHome={() => navigate('home')}
                onUpdateVoiceNote={handleUpdateVoiceNote}
                onSendWhatsAppBill={handleSendWhatsAppBill}
                onShowToast={showToast}
              />
            )}
          </>
        )}
      </main>

      {showFooter && (
        <BottomNavFooter
          t={t}
          activeScreen={activeScreen}
          isListening={isMicListening}
          onOpenReminders={() => {
            setVoiceAnswerBanner(null);
            navigate('reminders');
          }}
          onOpenLedger={() => navigate('ledger')}
          onTriggerVoice={() => {
            setVoiceModalPending(activeScreen === 'confirm');
            setVoiceModalOpen(true);
          }}
          onOpenProfile={() => navigate('profile')}
        />
      )}

      {allowMicOnScreen && (
        <VoiceCaptureModal
          isOpen={voiceModalOpen}
          language={language}
          hasKey={config.hasKey}
          pendingMode={voiceModalPending}
          t={t}
          onClose={() => {
            setVoiceModalOpen(false);
            setIsMicListening(false);
          }}
          onListeningChange={setIsMicListening}
          onVoiceResult={handleVoiceResult}
        />
      )}

      {toastMessage && (
        <div
          role="status"
          className={`fixed left-1/2 -translate-x-1/2 px-5 py-3 rounded-full bg-[#12142b] text-[#ffffff] border border-[#ddd8cb] text-[14px] font-medium flex items-center gap-2 w-max max-w-[calc(100vw-32px)] sm:max-w-[360px] z-50 ${
            showFooter ? 'bottom-28' : 'bottom-6'
          }`}
        >
          <span
            aria-hidden="true"
            className="w-2.5 h-2.5 rounded-full bg-[#cff25a] shrink-0"
          />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
