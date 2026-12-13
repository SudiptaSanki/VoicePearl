import { useCallback, useEffect, useRef, useState } from 'react';
import type { SpeechChunk } from '../lib/chunk';

export type PlaybackStatus = 'idle' | 'playing' | 'paused' | 'error';

export interface SpeakSettings {
  voice: SpeechSynthesisVoice | null;
  rate: number;
  pitch: number;
  volume: number;
  lang: string;
}

const EMPTY_SETTINGS: SpeakSettings = {
  voice: null,
  rate: 1,
  pitch: 1,
  volume: 1,
  lang: 'en-US',
};

/**
 * Chrome's desktop speech engine goes silent after roughly 15 seconds with
 * some voices. Chunks stay short, and a gentle pause/resume nudge keeps the
 * engine awake on longer passages. Android turns pause() into cancel(), so the
 * nudge is skipped there.
 *
 * Pausing never uses the engine's own pause(): support is uneven (some
 * engines turn it into a cancel that fires end events, which the watchdog
 * then "recovers" from by playing the next chunk). Instead pause cancels the
 * utterance, remembers the word it stopped on, and clears every timer, so
 * nothing can restart the voice until the reader presses play again. Resume
 * speaks the rest of that chunk from the remembered word.
 */
const CHUNK_GAP_MS = 90;
const START_GAP_MS = 60;
const KEEP_ALIVE_MS = 10000;
const isAndroid =
  typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);

function speechErrorMessage(code: string): string {
  switch (code) {
    case 'not-allowed':
      return 'Your browser blocked speech. Press play again to allow it.';
    case 'voice-unavailable':
      return 'That voice is no longer available. Pick another one.';
    case 'audio-busy':
      return 'Another tab is using the speech engine. Close it and try again.';
    case 'network':
      return 'This voice needs a network connection. Try a local voice.';
    case 'synthesis-unavailable':
      return 'Speech synthesis is unavailable in this browser.';
    case 'language-unavailable':
      return 'This voice does not support the selected language.';
    default:
      return 'The voice stopped unexpectedly. Try again.';
  }
}

export function useSpeech() {
  const supported =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    'SpeechSynthesisUtterance' in window;

  const [status, setStatus] = useState<PlaybackStatus>('idle');
  const [chunkIndex, setChunkIndex] = useState(0);
  const [charIndex, setCharIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);
  const [boundarySeen, setBoundarySeen] = useState(false);

  const statusRef = useRef<PlaybackStatus>('idle');
  const chunkIndexRef = useRef(0);
  const charIndexRef = useRef(0);
  const resumeOffsetRef = useRef(0);
  const chunksRef = useRef<SpeechChunk[]>([]);
  const settingsRef = useRef<SpeakSettings>(EMPTY_SETTINGS);
  const runRef = useRef(0);
  const tokenRef = useRef(0);
  const timerRef = useRef<number | null>(null);
  const keepAliveRef = useRef<number | null>(null);
  const watchdogRef = useRef<number | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const recentUtterancesRef = useRef<SpeechSynthesisUtterance[]>([]);
  const speakIndexRef = useRef<(index: number, run: number, offset?: number) => void>(() => {});

  const updateStatus = useCallback((next: PlaybackStatus) => {
    statusRef.current = next;
    setStatus(next);
  }, []);

  const updateChunk = useCallback((next: number) => {
    chunkIndexRef.current = next;
    setChunkIndex(next);
  }, []);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const clearKeepAlive = useCallback(() => {
    if (keepAliveRef.current !== null) {
      window.clearInterval(keepAliveRef.current);
      keepAliveRef.current = null;
    }
  }, []);

  const clearWatchdog = useCallback(() => {
    if (watchdogRef.current !== null) {
      window.clearTimeout(watchdogRef.current);
      watchdogRef.current = null;
    }
  }, []);

  const clearAllTimers = useCallback(() => {
    clearTimer();
    clearKeepAlive();
    clearWatchdog();
  }, [clearKeepAlive, clearTimer, clearWatchdog]);

  const startKeepAlive = useCallback(() => {
    clearKeepAlive();
    if (isAndroid) return;
    keepAliveRef.current = window.setInterval(() => {
      if (statusRef.current !== 'playing') return;
      const synth = window.speechSynthesis;
      if (!synth.speaking || synth.paused) return;
      synth.pause();
      synth.resume();
    }, KEEP_ALIVE_MS);
  }, [clearKeepAlive]);

  const finishChunk = useCallback(
    (index: number, run: number, token: number) => {
      if (run !== runRef.current || token !== tokenRef.current) return;
      tokenRef.current += 1;
      clearKeepAlive();
      clearWatchdog();
      clearTimer();
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        if (run === runRef.current && statusRef.current !== 'paused') {
          speakIndexRef.current(index + 1, run);
        }
      }, CHUNK_GAP_MS);
    },
    [clearKeepAlive, clearTimer, clearWatchdog],
  );

  const speakIndex = useCallback(
    (index: number, run: number, offset = 0) => {
      if (!supported || run !== runRef.current) return;
      if (statusRef.current === 'paused') return;
      const chunks = chunksRef.current;
      if (index >= chunks.length) {
        clearAllTimers();
        const last = Math.max(0, chunks.length - 1);
        updateStatus('idle');
        setFinished(true);
        updateChunk(last);
        setCharIndex(chunks[last]?.text.length ?? 0);
        return;
      }

      const settings = settingsRef.current;
      const chunk = chunks[index];
      const spokenText = offset > 0 ? chunk.text.slice(offset) : chunk.text;
      const utterance = new SpeechSynthesisUtterance(spokenText);
      if (settings.voice) utterance.voice = settings.voice;
      utterance.lang = settings.voice?.lang || settings.lang || 'en-US';
      utterance.rate = settings.rate;
      utterance.pitch = settings.pitch;
      utterance.volume = settings.volume;

      const token = tokenRef.current + 1;
      tokenRef.current = token;

      // Chrome has a long-standing bug where an utterance can be collected
      // before it finishes, which skips its end event and the next passage.
      utteranceRef.current = utterance;
      recentUtterancesRef.current.push(utterance);
      if (recentUtterancesRef.current.length > 8) recentUtterancesRef.current.shift();

      let ended = false;
      const complete = () => {
        if (ended) return;
        ended = true;
        finishChunk(index, run, token);
      };

      utterance.onstart = () => {
        if (run !== runRef.current || token !== tokenRef.current) return;
        updateStatus('playing');
        updateChunk(index);
        setBoundarySeen(false);
        charIndexRef.current = offset;
        setCharIndex(offset);
        startKeepAlive();
      };

      utterance.onboundary = (event) => {
        if (run !== runRef.current || token !== tokenRef.current) return;
        if (event.charIndex >= 0) {
          const at = offset + event.charIndex;
          setBoundarySeen(true);
          charIndexRef.current = at;
          setCharIndex(at);
        }
      };

      utterance.onend = () => {
        if (run !== runRef.current || token !== tokenRef.current) return;
        complete();
      };

      utterance.onerror = (event) => {
        if (run !== runRef.current || token !== tokenRef.current) return;
        const code = String(event.error);
        if (code === 'interrupted' || code === 'canceled') {
          // A cancel from this hook changes the token first, so reaching here
          // means the engine dropped the utterance on its own. Move on instead
          // of leaving the reader stuck on a silent passage.
          complete();
          return;
        }
        clearAllTimers();
        setError(speechErrorMessage(code));
        updateStatus('error');
      };

      const rate = Math.max(0.5, settings.rate || 1);
      const estimate = Math.min(
        60000,
        Math.max(7000, (spokenText.length / 11) * 1000 / rate + 5000),
      );

      const armWatchdog = () => {
        clearWatchdog();
        watchdogRef.current = window.setTimeout(() => {
          watchdogRef.current = null;
          if (run !== runRef.current || token !== tokenRef.current) return;
          if (statusRef.current !== 'playing') return;
          const synth = window.speechSynthesis;
          if (!synth.speaking) {
            // The engine stopped without firing end. Move on rather than
            // leaving the reader stuck on a silent passage.
            complete();
            return;
          }
          if (!synth.paused) {
            synth.pause();
            synth.resume();
          }
          armWatchdog();
        }, estimate);
      };
      armWatchdog();

      try {
        const synth = window.speechSynthesis;
        // A cancel() can leave Chrome in a paused state. Clear it before the
        // next utterance or the voice will queue in silence.
        if (synth.paused) synth.resume();
        synth.speak(utterance);
      } catch {
        clearAllTimers();
        setError('This browser could not start the voice. Try another voice.');
        updateStatus('error');
      }
    },
    [
      clearAllTimers,
      clearWatchdog,
      finishChunk,
      startKeepAlive,
      supported,
      updateChunk,
      updateStatus,
    ],
  );

  useEffect(() => {
    speakIndexRef.current = speakIndex;
  }, [speakIndex]);

  const startAt = useCallback(
    (index: number, offset = 0) => {
      if (!supported) {
        setError('This browser does not support the Web Speech API. Try Chrome, Edge, or Safari.');
        updateStatus('error');
        return;
      }
      const chunks = chunksRef.current;
      if (chunks.length === 0) return;

      const clamped = Math.max(0, Math.min(chunks.length - 1, index));
      const safeOffset =
        offset > 0 && offset < chunks[clamped].text.length ? offset : 0;
      const run = runRef.current + 1;
      runRef.current = run;
      tokenRef.current += 1;
      clearAllTimers();
      window.speechSynthesis.cancel();
      window.speechSynthesis.resume();
      resumeOffsetRef.current = 0;
      setError(null);
      setFinished(false);
      setBoundarySeen(false);
      charIndexRef.current = safeOffset;
      setCharIndex(safeOffset);
      updateChunk(clamped);
      updateStatus('playing');

      // A short gap after cancel() keeps Chrome from swallowing the first word.
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        if (run === runRef.current) speakIndexRef.current(clamped, run, safeOffset);
      }, START_GAP_MS);
    },
    [clearAllTimers, supported, updateChunk, updateStatus],
  );

  const play = useCallback(
    (chunks: SpeechChunk[], startIndex: number, settings: SpeakSettings) => {
      chunksRef.current = chunks;
      settingsRef.current = settings;
      startAt(startIndex);
    },
    [startAt],
  );

  const pause = useCallback(() => {
    if (!supported || statusRef.current !== 'playing') return;
    // Remember the word being spoken, backtracked to its start so resume
    // repeats at most that one word.
    const chunk = chunksRef.current[chunkIndexRef.current];
    let offset = 0;
    if (chunk && charIndexRef.current > 0 && charIndexRef.current < chunk.text.length) {
      const cut = chunk.text.lastIndexOf(' ', charIndexRef.current);
      offset = cut > 0 ? cut + 1 : 0;
    }
    resumeOffsetRef.current = offset;
    // Invalidate the live utterance and stop every timer before cancelling,
    // so its end/error events and the watchdog cannot advance playback.
    tokenRef.current += 1;
    clearAllTimers();
    window.speechSynthesis.cancel();
    updateStatus('paused');
  }, [clearAllTimers, supported, updateStatus]);

  const resume = useCallback(() => {
    if (!supported || statusRef.current !== 'paused') return;
    startAt(chunkIndexRef.current, resumeOffsetRef.current);
  }, [startAt, supported]);

  const stop = useCallback(() => {
    runRef.current += 1;
    tokenRef.current += 1;
    clearAllTimers();
    if (supported) window.speechSynthesis.cancel();
    resumeOffsetRef.current = 0;
    charIndexRef.current = 0;
    setError(null);
    setFinished(false);
    setBoundarySeen(false);
    setCharIndex(0);
    updateChunk(0);
    updateStatus('idle');
  }, [clearAllTimers, supported, updateChunk, updateStatus]);

  /**
   * Cancel the current utterance but keep the passage position, so a voice
   * preview or a temporary interruption can resume where the reader stopped.
   */
  const halt = useCallback(() => {
    runRef.current += 1;
    tokenRef.current += 1;
    clearAllTimers();
    if (supported) window.speechSynthesis.cancel();
    resumeOffsetRef.current = 0;
    setError(null);
    setBoundarySeen(false);
    updateStatus('idle');
  }, [clearAllTimers, supported, updateStatus]);

  /**
   * Settings apply to the next utterance. This lets a rate or voice change take
   * effect without chopping the sentence that is already being spoken.
   */
  const updateSettings = useCallback((next: SpeakSettings) => {
    settingsRef.current = next;
  }, []);

  const jumpTo = useCallback(
    (index: number) => {
      if (chunksRef.current.length === 0) return;
      startAt(index);
    },
    [startAt],
  );

  const dismissError = useCallback(() => {
    setError(null);
    if (statusRef.current === 'error') updateStatus('idle');
  }, [updateStatus]);

  useEffect(() => {
    return () => {
      runRef.current += 1;
      tokenRef.current += 1;
      clearAllTimers();
      if (supported) window.speechSynthesis.cancel();
    };
  }, [clearAllTimers, supported]);

  return {
    supported,
    status,
    chunkIndex,
    charIndex,
    error,
    finished,
    boundarySeen,
    play,
    pause,
    resume,
    stop,
    halt,
    jumpTo,
    updateSettings,
    dismissError,
  };
}
