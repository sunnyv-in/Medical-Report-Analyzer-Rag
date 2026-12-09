import React, { useEffect, useState } from 'react';
import { Square, Volume2 } from 'lucide-react';

const BCP47_MAP = {
  en: 'en-US',
  hi: 'hi-IN',
  pa: 'pa-IN',
  bn: 'bn-IN',
  ta: 'ta-IN',
  es: 'es-ES',
};

export function SpeechPlayer({ text, language = 'en' }) {
  const [status, setStatus] = useState('idle');
  const [message, setMessage] = useState('');

  const speechSupported =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined';

  useEffect(() => {
    if (speechSupported) {
      window.speechSynthesis.cancel();
      setStatus('idle');
      setMessage('');
    }
    return () => {
      if (speechSupported) {
        window.speechSynthesis.cancel();
      }
    };
  }, [text, language, speechSupported]);

  function handleSpeak() {
    setMessage('');
    if (!speechSupported) {
      setMessage('Voice playback is not supported in this browser.');
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = BCP47_MAP[language] || 'en-US';
    const voices = window.speechSynthesis.getVoices?.() || [];
    const match = voices.find((v) => v.lang.toLowerCase().startsWith(language.toLowerCase()));
    if (match) utterance.voice = match;
    utterance.onend = () => setStatus('idle');
    utterance.onerror = () => {
      setStatus('idle');
      setMessage('No compatible speech voice is available on this device.');
    };
    window.speechSynthesis.speak(utterance);
    setStatus('speaking');
  }

  function handleStop() {
    if (!speechSupported) return;
    window.speechSynthesis.cancel();
    setStatus('idle');
  }

  return (
    <div className="inline-flex items-center gap-2">
      {status === 'speaking' ? (
        <button
          type="button"
          onClick={handleStop}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <Square className="w-3.5 h-3.5" />
          Stop Audio
        </button>
      ) : (
        <button
          type="button"
          onClick={handleSpeak}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <Volume2 className="w-3.5 h-3.5" />
          Listen
        </button>
      )}
      {message && (
        <span className="speech-note text-xs text-amber-700 dark:text-amber-300">{message}</span>
      )}
    </div>
  );
}
