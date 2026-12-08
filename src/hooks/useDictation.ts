import { useCallback, useEffect, useRef, useState } from 'react';

interface UseDictationOptions {
  onFinal: (text: string) => void;
}

const RESTART_DELAY_MS = 380;

function dictationErrorMessage(code: string): string | null {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone access was blocked. Allow it in the address bar, then try again.';
    case 'audio-capture':
      return 'No microphone was found. Check your input device and try again.';
    case 'network':
      return 'Dictation needs a network connection in this browser.';
    case 'language-not-supported':
      return 'That language is not available for dictation here.';
    case 'aborted':
    case 'no-speech':
      return null;
    default:
      return 'Dictation stopped unexpectedly. Try again.';
  }
}

/**
 * Wraps the browser SpeechRecognition API. Chrome, Edge, and Safari can end a
 * session after a pause, so a long dictation is restarted until the person
 * presses stop. The microphone audio is handled by the browser, never by this
 * app.
 */
export function useDictation({ onFinal }: UseDictationOptions) {
  const Recognition =
    typeof window !== 'undefined'
      ? window.SpeechRecognition ?? window.webkitSpeechRecognition ?? null
      : null;
  const supported = Recognition !== null;

  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [error, setError] = useState<string | null>(null);

  const listeningRef = useRef(false);
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const restartTimerRef = useRef<number | null>(null);
  const onFinalRef = useRef(onFinal);

  useEffect(() => {
    onFinalRef.current = onFinal;
  }, [onFinal]);

  const clearRestart = useCallback(() => {
    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
  }, []);

  const releaseRecognition = useCallback(() => {
    const recognition = recognitionRef.current;
    recognitionRef.current = null;
    if (!recognition) return;
    recognition.onresult = null;
    recognition.onerror = null;
    recognition.onend = null;
    recognition.onstart = null;
    try {
      recognition.abort();
    } catch {
      // The browser may already have closed the session.
    }
  }, []);

  const stop = useCallback(() => {
    listeningRef.current = false;
    clearRestart();
    releaseRecognition();
    setListening(false);
    setInterim('');
  }, [clearRestart, releaseRecognition]);

  const dismissError = useCallback(() => {
    setError(null);
  }, []);

  const start = useCallback(
    (lang: string) => {
      if (!Recognition) {
        setError('Dictation is not available in this browser. Try Chrome, Edge, or Safari.');
        return;
      }
      if (listeningRef.current) return;

      setError(null);
      setInterim('');
      listeningRef.current = true;
      setListening(true);

      const fail = (message: string) => {
        listeningRef.current = false;
        clearRestart();
        releaseRecognition();
        setListening(false);
        setInterim('');
        setError(message);
      };

      const begin = () => {
        if (!listeningRef.current) return;

        const recognition = new Recognition();
        recognition.lang = lang || 'en-US';
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.maxAlternatives = 1;
        recognitionRef.current = recognition;

        recognition.onstart = () => {
          if (recognitionRef.current !== recognition) return;
          setError(null);
        };

        recognition.onresult = (event) => {
          if (recognitionRef.current !== recognition) return;
          let finalText = '';
          let interimText = '';

          for (let index = event.resultIndex; index < event.results.length; index += 1) {
            const result = event.results[index];
            const transcript = result[0]?.transcript ?? '';
            if (result.isFinal) finalText += `${transcript} `;
            else interimText += transcript;
          }

          if (finalText.trim()) onFinalRef.current(finalText.trim());
          setInterim(interimText.trim());
        };

        recognition.onerror = (event) => {
          if (recognitionRef.current !== recognition) return;
          const message = dictationErrorMessage(event.error);
          if (message) fail(message);
        };

        recognition.onend = () => {
          if (recognitionRef.current !== recognition) return;
          recognitionRef.current = null;
          if (!listeningRef.current) return;
          clearRestart();
          restartTimerRef.current = window.setTimeout(() => {
            restartTimerRef.current = null;
            begin();
          }, RESTART_DELAY_MS);
        };

        try {
          recognition.start();
        } catch {
          fail('The microphone could not start. Close other dictation tabs and try again.');
        }
      };

      begin();
    },
    [Recognition, clearRestart, releaseRecognition],
  );

  useEffect(() => {
    return () => {
      listeningRef.current = false;
      clearRestart();
      releaseRecognition();
    };
  }, [clearRestart, releaseRecognition]);

  return {
    supported,
    listening,
    interim,
    error,
    start,
    stop,
    dismissError,
  };
}
