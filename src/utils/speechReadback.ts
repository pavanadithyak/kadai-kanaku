import { Language } from '../types';
import { generateTtsAudio } from './audioAndApi';

const LANG_PREFIX: Record<Language, string[]> = {
  ta: ['ta-in', 'ta'],
  hi: ['hi-in', 'hi'],
  en: ['en-in', 'en-gb', 'en-us', 'en'],
};

export function findDeviceVoice(lang: Language): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return null;
  }
  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) return null;

  const prefixes = LANG_PREFIX[lang];
  for (const prefix of prefixes) {
    const match = voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
    if (match) return match;
  }
  return null;
}

export async function speakOrFallback(params: {
  text: string;
  lang: Language;
  hasServerKey: boolean;
  onStart?: () => void;
  onEnd?: () => void;
}): Promise<{ spoken: boolean; usedMethod: 'device' | 'server' | 'none'; audioEl?: HTMLAudioElement }> {
  const { text, lang, hasServerKey, onStart, onEnd } = params;

  const deviceVoice = findDeviceVoice(lang);
  if (deviceVoice && typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = deviceVoice;
    utterance.lang = deviceVoice.lang;
    utterance.rate = 0.96;
    utterance.onstart = () => onStart?.();
    utterance.onend = () => onEnd?.();
    utterance.onerror = () => onEnd?.();
    window.speechSynthesis.speak(utterance);
    return { spoken: true, usedMethod: 'device' };
  }

  if (hasServerKey) {
    try {
      onStart?.();
      const audio = await generateTtsAudio(text, lang);
      audio.onended = () => onEnd?.();
      audio.onerror = () => onEnd?.();
      await audio.play();
      return { spoken: true, usedMethod: 'server', audioEl: audio };
    } catch {
      onEnd?.();
    }
  }

  return { spoken: false, usedMethod: 'none' };
}
