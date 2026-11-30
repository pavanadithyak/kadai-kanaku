import React, { useEffect, useRef, useState } from 'react';
import { Language, VoiceApiResponse } from '../types';
import { SAMPLE_VOICE_PROMPTS, Translations } from '../i18n/translations';
import { sendVoiceTurn } from '../utils/audioAndApi';
import { blobToBase64, convertAudioBlobTo16kMonoWavBase64 } from '../utils/wavRecorder';

interface VoiceCaptureModalProps {
  isOpen: boolean;
  language: Language;
  hasKey: boolean;
  pendingMode: boolean;
  t: Translations;
  onClose: () => void;
  onListeningChange?: (listening: boolean) => void;
  onVoiceResult: (result: VoiceApiResponse) => void;
}

const MAX_RECORDING_SECONDS = 15;

export const VoiceCaptureModal: React.FC<VoiceCaptureModalProps> = ({
  isOpen,
  language,
  hasKey,
  pendingMode,
  t,
  onClose,
  onListeningChange,
  onVoiceResult,
}) => {
  const [textInput, setTextInput] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const liveTranscriptRef = useRef<string>('');

  useEffect(() => {
    onListeningChange?.(isRecording);
  }, [isRecording, onListeningChange]);

  useEffect(() => {
    if (!isOpen) {
      cleanupRecording();
      setIsRecording(false);
      setElapsedSec(0);
      setIsProcessing(false);
      setErrorMsg(null);
      return;
    }
    return () => {
      cleanupRecording();
    };
  }, [isOpen]);

  function stopSpeechRecognitionBackup() {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
  }

  function startSpeechRecognitionBackup() {
    liveTranscriptRef.current = '';
    if (typeof window === 'undefined') return;
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        continuous: boolean;
        onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        continuous: boolean;
        onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        start: () => void;
        stop: () => void;
      };
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) return;
    try {
      const rec = new SpeechRec();
      rec.lang = language === 'ta' ? 'ta-IN' : language === 'hi' ? 'hi-IN' : 'en-IN';
      rec.interimResults = true;
      rec.continuous = true;
      rec.onresult = (ev) => {
        const parts: string[] = [];
        for (let i = 0; i < ev.results.length; i++) {
          const item = ev.results[i]?.[0]?.transcript;
          if (item) parts.push(item);
        }
        liveTranscriptRef.current = parts.join(' ').trim();
      };
      rec.onerror = () => {
        // backup only; ignore errors
      };
      rec.start();
      recognitionRef.current = rec;
    } catch {
      // ignore if unsupported in browser context
    }
  }

  function cleanupRecording() {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    stopSpeechRecognitionBackup();
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  }

  async function startRecording() {
    setErrorMsg(null);
    if (!hasKey) {
      setErrorMsg(t.noKeyNotice);
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setErrorMsg(t.micPermissionDenied);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/mp4')
          ? 'audio/mp4'
          : '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      chunksRef.current = [];
      startSpeechRecognitionBackup();

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        if (timerRef.current !== null) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        stopSpeechRecognitionBackup();
        const backupTranscript = liveTranscriptRef.current.trim();
        const recordedMime = recorder.mimeType || 'audio/webm';
        const rawBlob = new Blob(chunksRef.current, { type: recordedMime });
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((tr) => tr.stop());
          streamRef.current = null;
        }
        if (rawBlob.size < 400 && !backupTranscript) {
          setIsRecording(false);
          setElapsedSec(0);
          setErrorMsg(t.unclearSpeechHint);
          return;
        }

        setIsRecording(false);
        setElapsedSec(0);
        setIsProcessing(true);

        try {
          let payload: { audioBase64: string; audioMimeType: string };
          try {
            payload = await convertAudioBlobTo16kMonoWavBase64(rawBlob);
          } catch {
            const fallbackBase64 = await blobToBase64(rawBlob);
            payload = {
              audioBase64: fallbackBase64,
              audioMimeType: recordedMime.split(';')[0] || 'audio/wav',
            };
          }

          const result = await sendVoiceTurn({
            audioBase64: payload.audioBase64,
            audioMimeType: payload.audioMimeType,
            text: backupTranscript || undefined,
            lang: language,
            pending: pendingMode,
          });
          if (result.intent === 'unclear') {
            setErrorMsg(result.say || t.unclearSpeechHint);
          } else {
            onVoiceResult(result);
          }
        } catch (err: unknown) {
          setErrorMsg(err instanceof Error ? err.message : t.unclearSpeechHint);
        } finally {
          setIsProcessing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setElapsedSec(0);

      const startedAt = Date.now();
      timerRef.current = window.setInterval(() => {
        const secs = Math.floor((Date.now() - startedAt) / 1000);
        setElapsedSec(Math.min(MAX_RECORDING_SECONDS, secs));
        if (secs >= MAX_RECORDING_SECONDS) {
          stopAndSubmitRecording();
        }
      }, 250);
    } catch {
      setErrorMsg(t.micPermissionDenied);
      setIsRecording(false);
    }
  }

  function stopAndSubmitRecording() {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    stopSpeechRecognitionBackup();
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    } else {
      setIsRecording(false);
    }
  }

  async function handleTextSubmit(phrase?: string) {
    const query = (phrase ?? textInput).trim();
    if (!query || isProcessing) return;
    setErrorMsg(null);
    setIsProcessing(true);
    try {
      const result = await sendVoiceTurn({
        text: query,
        lang: language,
        pending: pendingMode,
      });
      if (result.intent === 'unclear') {
        setErrorMsg(result.say || t.unclearSpeechHint);
      } else {
        setTextInput('');
        onVoiceResult(result);
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to extract bill');
    } finally {
      setIsProcessing(false);
    }
  }

  if (!isOpen) return null;

  const samples = pendingMode
    ? language === 'ta'
      ? ['ஆம்', 'இல்லை']
      : language === 'hi'
        ? ['हाँ', 'नहीं']
        : ['Yes', 'No']
    : SAMPLE_VOICE_PROMPTS[language];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#12142b]/50 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.voiceCaptureTitle}
    >
      <div className="w-full max-w-[440px] bg-[#faf8f4] rounded-t-3xl sm:rounded-3xl p-5 pt-4 pb-6 border border-[#ddd8cb] flex flex-col gap-4 max-h-[90dvh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-[20px] font-semibold text-[#12142b] leading-[1.4]">
              {pendingMode ? t.voiceConfirmBtn : t.voiceCaptureTitle}
            </h2>
            <p className="text-[14px] text-[#5c5e70] mt-0.5 leading-[1.5]">
              {t.voiceCaptureSubtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-key btn-key-outline px-4 flex items-center justify-center gap-1 text-[13px] font-semibold shrink-0"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
            <span>{t.closeBtn}</span>
          </button>
        </div>

        {/* Live 15s WAV Microphone Trigger */}
        <div className="flex flex-col items-center py-1">
          <button
            type="button"
            disabled={isProcessing}
            onClick={isRecording ? stopAndSubmitRecording : startRecording}
            className={`btn-key btn-key-primary px-7 flex items-center justify-center gap-3 font-semibold text-[16px] ${
              isRecording ? 'ring-4 ring-[#cff25a]' : ''
            }`}
          >
            {isRecording ? (
              <>
                <span className="w-3 h-3 rounded-full bg-[#cff25a] shrink-0" />
                <span>
                  {t.stopAndParse} ({elapsedSec}s / {MAX_RECORDING_SECONDS}s)
                </span>
              </>
            ) : (
              <>
                <span className="material-symbols-outlined material-symbols-filled text-[24px] text-[#ffffff]">
                  mic
                </span>
                <span>{t.startRecording}</span>
              </>
            )}
          </button>
          <p className="text-[13px] text-[#5c5e70] mt-2">
            {isRecording ? t.listeningNow : t.maxSecondsLabel}
          </p>
        </div>

        {!hasKey && (
          <div className="rounded-[14px] bg-[#f5f2ea] border border-[#ddd8cb] px-3.5 py-2.5 text-[14px] text-[#12142b] leading-[1.5]">
            {t.noKeyNotice}
          </div>
        )}

        {errorMsg && (
          <div className="rounded-[14px] bg-[#ffdad6] text-[#93000a] px-4 py-3 text-[14px] leading-[1.5]">
            {errorMsg}
          </div>
        )}

        {/* Text Fallback Input */}
        <div className="flex flex-col gap-3">
          <textarea
            rows={2}
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            placeholder={t.typeOrSpeakPlaceholder}
            className="w-full rounded-[14px] bg-[#fffefa] border border-[#ddd8cb] px-4 py-3 text-[16px] text-[#12142b] placeholder:text-[#5c5e70] resize-none"
          />
          <button
            type="button"
            disabled={!textInput.trim() || isProcessing}
            onClick={() => handleTextSubmit()}
            className="btn-key btn-key-primary w-full font-semibold text-[16px] flex items-center justify-center gap-2"
          >
            <span className="material-symbols-outlined text-[20px]">check</span>
            <span>{isProcessing ? t.parsingWait : t.parseWithAiBtn}</span>
          </button>
        </div>

        {/* Sample Entries */}
        <div className="pt-2 border-t border-[#ddd8cb]">
          <p className="text-[13px] font-medium text-[#5c5e70] mb-2">
            {t.trySamplesLabel}
          </p>
          <div className="flex flex-col gap-2">
            {samples.map((phrase, idx) => (
              <button
                key={idx}
                type="button"
                disabled={isProcessing}
                onClick={() => {
                  setTextInput(phrase);
                  handleTextSubmit(phrase);
                }}
                className="w-full text-left px-3.5 py-2.5 rounded-[14px] bg-[#fffefa] border border-[#ddd8cb] hover:bg-[#f5f2ea] text-[14px] text-[#12142b] flex items-center justify-between gap-2 disabled:opacity-50"
              >
                <span className="leading-[1.5]">“{phrase}”</span>
                <span className="material-symbols-outlined text-[18px] text-[#625087] shrink-0">
                  arrow_forward
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
