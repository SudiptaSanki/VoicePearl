import { useCallback, useEffect, useRef, useState } from 'react';
import {
  punctuatePhrase,
  startLocalDictation,
  type LocalDictationSession,
} from '../lib/localDictation';

interface UseLocalDictationOptions {
  onFinal: (text: string) => void;
}

export type LocalDictationError =
  | 'denied'
  | 'no-device'
  | 'unavailable'
  | 'load-failed';

/**
 * Drives the on-device Vosk engine. Same surface as the browser dictation
 * hook so the page can swap engines freely: final phrases arrive already
 * punctuated, and the caret in the editor tracks sentence boundaries so
 * capitalisation stays correct across phrases.
 */
export function useLocalDictation({ onFinal }: UseLocalDictationOptions) {
  const [listening, setListening] = useState(false);
  const [loading, setLoading] = useState(false);
  const [interim, setInterim] = useState('');
  const [error, setError] = useState<string | null>(null);

  const sessionRef = useRef<LocalDictationSession | null>(null);
  const generationRef = useRef(0);
  const onFinalRef = useRef(onFinal);
  const atSentenceStartRef = useRef(true);

  useEffect(() => {
    onFinalRef.current = onFinal;
  }, [onFinal]);

  const stop = useCallback(() => {
    generationRef.current += 1;
    sessionRef.current?.stop();
    sessionRef.current = null;
    setListening(false);
    setLoading(false);
    setInterim('');
  }, []);

  const dismissError = useCallback(() => setError(null), []);

  const start = useCallback(async () => {
    if (sessionRef.current) return;
    const generation = generationRef.current + 1;
    generationRef.current = generation;

    if (!navigator.mediaDevices?.getUserMedia) {
      setError('This browser cannot use the microphone here. Try Chrome, Edge, or Safari.');
      return;
    }

    setError(null);
    setInterim('');
    setLoading(true);

    try {
      const session = await startLocalDictation({
        onProgress: (message) => {
          if (generationRef.current === generation) setInterim(message);
        },
        onInterim: (text) => {
          if (generationRef.current !== generation) return;
          setLoading(false);
          setListening(true);
          setInterim(text);
        },
        onFinal: (raw) => {
          if (generationRef.current !== generation) return;
          const startsSentence = atSentenceStartRef.current;
          const phrase = punctuatePhrase(raw, startsSentence);
          if (!phrase.trim()) return;
          const trimmed = phrase.trim();
          atSentenceStartRef.current = /[.!?…]$/.test(trimmed);
          onFinalRef.current(phrase);
        },
      });

      if (generationRef.current !== generation) {
        session.stop();
        return;
      }
      sessionRef.current = session;
      setLoading(false);
      setListening(true);
    } catch (cause) {
      if (generationRef.current !== generation) return;
      setLoading(false);
      setListening(false);
      const name = cause instanceof DOMException ? cause.name : '';
      if (name === 'NotAllowedError' || name === 'SecurityError') {
        setError('Microphone access was blocked. Allow it in the address bar, then try again.');
      } else if (name === 'NotFoundError' || name === 'OverconstrainedError') {
        setError('No microphone was found. Check your input device and try again.');
      } else if (cause instanceof Error && cause.message === 'cancelled') {
        // Stopped while the engine was loading; nothing to report.
      } else {
        setError(
          'The offline voice engine could not start. Check your connection for the first download, then try again.',
        );
      }
    }
  }, []);

  useEffect(() => {
    return () => {
      generationRef.current += 1;
      sessionRef.current?.stop();
      sessionRef.current = null;
    };
  }, []);

  return {
    supported: true,
    listening,
    loading,
    interim,
    error,
    start,
    stop,
    dismissError,
  };
}
