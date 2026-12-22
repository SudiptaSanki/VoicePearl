import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent, DragEvent } from 'react';
import { CircleHelp, Loader2, Moon, Sun } from 'lucide-react';
import './ReaderPage.css';
import { AboutDialog } from '../components/AboutDialog';
import { DictationBar } from '../components/DictationBar';
import { Link } from '../components/Link';
import { Reader } from '../components/Reader';
import { ReadingBar } from '../components/ReadingBar';
import { SettingsPanel } from '../components/SettingsPanel';
import { SummaryDialog } from '../components/SummaryDialog';
import { Sidebar } from '../components/Sidebar';
import { VoiceMark } from '../components/VoiceMark';
import { useDictation } from '../hooks/useDictation';
import { useLocalDictation } from '../hooks/useLocalDictation';
import { useDocument } from '../hooks/useDocument';
import { useStoredState } from '../hooks/useLocalStorage';
import { useSpeech } from '../hooks/useSpeech';
import { useTheme } from '../hooks/useTheme';
import { useVoices, languageName, pickDefaultVoice, shortVoiceName } from '../hooks/useVoices';
import { chunkForSpeech, countWords, estimateSeconds, formatDuration } from '../lib/chunk';
import { acceptedFileTypes, fileTitle, readDocumentFile } from '../lib/files';
import { exportTextToMp3, kokoroVoiceFor } from '../lib/mp3';
import { recogniseImage } from '../lib/ocr';
import { summarizePage, summaryToText } from '../lib/summary';
import {
  defaultCleanupOptions,
  normalizeText,
  type CleanupOptions,
} from '../lib/normalize';
import type { SampleDocument } from '../lib/samples';
import { samples } from '../lib/samples';
import { readerTitle } from '../lib/readerText';
import type {
  HighlightColor,
  HighlightMode,
  PanelTab,
  ReadingFont,
  ViewMode,
} from '../types';

type ToastTone = 'ok' | 'error';

interface ToastMessage {
  text: string;
  tone: ToastTone;
}

interface SpeechPrefs {
  rate: number;
  pitch: number;
  volume: number;
}

interface SpeedPreset {
  label: string;
  rate: number;
  pitch: number;
  volume: number;
}

function ReaderPage() {
  const { supported, status, chunkIndex, charIndex, error, finished, boundarySeen, play, pause, resume, stop, halt, updateSettings, dismissError } =
    useSpeech();
  const { voices } = useVoices();
  const { text, setText, sourceTitle, setSourceTitle } = useDocument();
  const { theme, setTheme, toggleTheme } = useTheme();

  // The reader opens in the editor. An empty page stays in the editor even
  // if an older session left the view on "read".
  const [view, setView] = useStoredState<ViewMode>('voice.view.v2', 'edit');
  const [storedOptions, setStoredOptions] = useStoredState<CleanupOptions>(
    'voice.cleanup.v1',
    defaultCleanupOptions,
  );
  // Settings saved by an older version may not know newer keys yet.
  const options = useMemo(
    () => ({ ...defaultCleanupOptions, ...storedOptions }),
    [storedOptions],
  );
  const [voiceURI, setVoiceURI] = useStoredState<string>('voice.voiceURI.v1', '');
  const [speechPrefs, setSpeechPrefs] = useStoredState<SpeechPrefs>('voice.speech.v2', {
    rate: 1,
    pitch: 1,
    volume: 1,
  });
  const [fontSize, setFontSize] = useStoredState<number>('voice.fontSize.v1', 19);
  const [highlightMode, setHighlightMode] = useStoredState<HighlightMode>(
    'voice.highlightMode.v1',
    'sentence-word',
  );
  const [highlightColor, setHighlightColor] = useStoredState<HighlightColor>(
    'voice.highlightColor.v1',
    'ember',
  );
  const [readingFont, setReadingFont] = useStoredState<ReadingFont>('voice.readingFont.v1', 'serif');

  const [panel, setPanel] = useState<PanelTab | null>(null);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [busyFile, setBusyFile] = useState(false);
  const [busyLabel, setBusyLabel] = useState('');
  const [exportingMp3, setExportingMp3] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [showSamples, setShowSamples] = useState(false);

  const toastTimer = useRef<number | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const ocrInputRef = useRef<HTMLInputElement>(null);
  const pendingCaretRef = useRef<number | null>(null);

  const notify = useCallback((message: string, tone: ToastTone = 'ok') => {
    setToast({ text: message, tone });
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => {
      toastTimer.current = null;
      setToast(null);
    }, 4200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    };
  }, []);

  const insertDictation = useCallback(
    (phrase: string) => {
      const clean = phrase.replace(/\s+/g, ' ').trim();
      if (!clean) return;

      setText((current) => {
        const element = textareaRef.current;
        const start = element?.selectionStart ?? current.length;
        const end = element?.selectionEnd ?? current.length;
        const before = current.slice(0, start);
        const after = current.slice(end);
        const lead = before.length > 0 && !/\s$/.test(before) ? ' ' : '';
        const trail = after.length > 0 && !/^\s/.test(after) ? ' ' : '';
        const insertion = `${lead}${clean}${trail}`;
        pendingCaretRef.current = start + insertion.length;
        return `${before}${insertion}${after}`;
      });
    },
    [setText],
  );

  const dictation = useDictation({ onFinal: insertDictation });
  const localDictation = useLocalDictation({ onFinal: insertDictation });
  const [dictationEngine, setDictationEngine] = useStoredState<'local' | 'browser'>(
    'voice.dictationEngine.v1',
    'local',
  );

  const usingLocalDictation = dictationEngine === 'local';
  const dictationSupported = usingLocalDictation
    ? localDictation.supported
    : dictation.supported;
  const dictating = usingLocalDictation ? localDictation.listening : dictation.listening;
  const dictationLoading = usingLocalDictation ? localDictation.loading : false;
  const dictationInterim = usingLocalDictation ? localDictation.interim : dictation.interim;
  const dictationError = usingLocalDictation ? localDictation.error : dictation.error;
  const startDictation = useCallback(
    (lang: string) => {
      if (usingLocalDictation) void localDictation.start();
      else dictation.start(lang);
    },
    [dictation, localDictation, usingLocalDictation],
  );
  const stopDictation = useCallback(() => {
    localDictation.stop();
    dictation.stop();
  }, [dictation, localDictation]);
  const dismissDictationError = useCallback(() => {
    localDictation.dismissError();
    dictation.dismissError();
  }, [dictation, localDictation]);

  // React owns the textarea value, so put the caret back after the transcript
  // lands. Without this, every dictated phrase would jump to the end.
  useEffect(() => {
    const caret = pendingCaretRef.current;
    if (caret === null) return;
    pendingCaretRef.current = null;
    const frame = window.requestAnimationFrame(() => {
      const element = textareaRef.current;
      if (!element) return;
      element.focus();
      element.setSelectionRange(caret, caret);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [text]);

  useEffect(() => {
    if (!panel && !aboutOpen && !summaryOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [aboutOpen, panel, summaryOpen]);

  const voice = useMemo(() => {
    if (voiceURI) {
      return voices.find((item) => item.voiceURI === voiceURI) ?? pickDefaultVoice(voices) ?? null;
    }
    return pickDefaultVoice(voices) ?? null;
  }, [voiceURI, voices]);

  // A saved voice may belong to a browser profile that is no longer here.
  // Once the real list arrives, fall back to Automatic instead of leaving a
  // selected-looking card with nothing checked in the panel.
  useEffect(() => {
    if (voices.length === 0 || !voiceURI) return;
    if (!voices.some((item) => item.voiceURI === voiceURI)) setVoiceURI('');
  }, [setVoiceURI, voiceURI, voices]);

  const { rate, pitch, volume } = speechPrefs;
  const speakSettings = useMemo(
    () => ({
      voice,
      rate,
      pitch,
      volume,
      lang: voice?.lang ?? 'en-US',
    }),
    [pitch, rate, voice, volume],
  );

  useEffect(() => {
    updateSettings(speakSettings);
  }, [speakSettings, updateSettings]);

  const cleaned = useMemo(() => normalizeText(text, options), [options, text]);
  const title = useMemo(() => readerTitle(sourceTitle, cleaned.text || text), [cleaned.text, sourceTitle, text]);

  // A markdown document's own H1 is already shown as the page title. Reading
  // it twice makes the first line look like a mistake, so the heading is
  // dropped from the spoken body while the title above keeps it.
  const body = useMemo(() => {
    if (!/^\s*#{1,6}\s+\S/.test(text)) return cleaned.text;
    const lines = cleaned.text.split('\n');
    const index = lines.findIndex((line) => line.trim().length > 0);
    if (index === -1) return cleaned.text;
    if (lines[index].trim().toLowerCase() !== title.trim().toLowerCase()) return cleaned.text;
    lines.splice(index, 1);
    return lines.join('\n').replace(/^\s*\n/, '');
  }, [cleaned.text, text, title]);

  const chunks = useMemo(() => chunkForSpeech(body), [body]);
  const wordCount = useMemo(() => countWords(body), [body]);
  const totalSeconds = useMemo(() => estimateSeconds(wordCount, rate), [rate, wordCount]);

  // Editing the page while it is being read would leave the voice on stale
  // text, so a change to the cleaned document quietly stops playback.
  const lastCleanedRef = useRef(cleaned.text);
  useEffect(() => {
    if (lastCleanedRef.current === cleaned.text) return;
    lastCleanedRef.current = cleaned.text;
    if (status === 'playing' || status === 'paused') stop();
  }, [cleaned.text, status, stop]);

  const playFrom = useCallback(
    (index: number) => {
      if (!supported) {
        notify('This browser has no speech engine. Try Chrome, Edge, or Safari.', 'error');
        return;
      }
      if (chunks.length === 0) {
        notify('There is nothing readable yet. Paste text or turn on code or math.', 'error');
        return;
      }
      stopDictation();
      play(chunks, index, speakSettings);
      setView('read');
    },
    [chunks, notify, play, setView, speakSettings, stopDictation, supported],
  );

  const handlePlayPause = useCallback(() => {
    if (status === 'playing') {
      pause();
      return;
    }
    if (status === 'paused') {
      resume();
      setView('read');
      return;
    }
    if (chunks.length === 0) {
      notify('There is nothing readable yet. Paste text first.', 'error');
      return;
    }
    playFrom(finished || status === 'error' ? 0 : chunkIndex);
  }, [chunkIndex, chunks.length, finished, notify, pause, playFrom, resume, setView, status]);

  const handlePrev = useCallback(() => {
    if (status !== 'playing' && status !== 'paused') return;
    playFrom(Math.max(0, chunkIndex - 1));
  }, [chunkIndex, playFrom, status]);

  const handleNext = useCallback(() => {
    if (status !== 'playing' && status !== 'paused') return;
    playFrom(Math.min(chunks.length - 1, chunkIndex + 1));
  }, [chunkIndex, chunks.length, playFrom, status]);

  const handleStop = useCallback(() => {
    stop();
  }, [stop]);

  const handleSeek = useCallback(
    (ratio: number) => {
      if (chunks.length === 0) return;
      const target = ratio * body.length;
      const index = Math.max(
        0,
        chunks.findIndex((chunk) => chunk.end >= target),
      );
      playFrom(index === -1 ? chunks.length - 1 : index);
    },
    [body.length, chunks, playFrom],
  );

  const activePlayback = status === 'playing' || status === 'paused';

  const chooseVoice = useCallback(
    (next: SpeechSynthesisVoice | null) => {
      setVoiceURI(next?.voiceURI ?? '');
      const resolved = next ?? pickDefaultVoice(voices) ?? null;
      const nextSettings = {
        ...speakSettings,
        voice: resolved,
        lang: resolved?.lang ?? 'en-US',
      };
      updateSettings(nextSettings);
      if (activePlayback && chunks.length > 0) {
        play(chunks, chunkIndex, nextSettings);
      }
    },
    [activePlayback, chunkIndex, chunks, play, setVoiceURI, speakSettings, updateSettings, voices],
  );

  const previewVoice = useCallback(
    (next: SpeechSynthesisVoice) => {
      if (!supported) {
        notify('This browser has no speech engine.', 'error');
        return;
      }
      halt();
      const utterance = new SpeechSynthesisUtterance(
        'Here is how this voice reads a page. Clear, unhurried, and easy to follow.',
      );
      utterance.voice = next;
      utterance.lang = next.lang;
      utterance.rate = rate;
      utterance.pitch = pitch;
      utterance.volume = volume;
      window.setTimeout(() => window.speechSynthesis.speak(utterance), 90);
    },
    [halt, notify, pitch, rate, supported, volume],
  );

  const applyPreset = useCallback(
    (preset: SpeedPreset) => {
      const nextPrefs = { rate: preset.rate, pitch: preset.pitch, volume: preset.volume };
      setSpeechPrefs(nextPrefs);
      const nextSettings = { ...speakSettings, ...nextPrefs };
      updateSettings(nextSettings);
      if (activePlayback && chunks.length > 0) {
        play(chunks, chunkIndex, nextSettings);
      }
    },
    [activePlayback, chunkIndex, chunks, play, setSpeechPrefs, speakSettings, updateSettings],
  );

  const setOption = useCallback(
    (key: keyof CleanupOptions, value: boolean) => {
      setStoredOptions((current) => ({ ...defaultCleanupOptions, ...current, [key]: value }));
    },
    [setStoredOptions],
  );

  const resetOptions = useCallback(() => {
    setStoredOptions(defaultCleanupOptions);
  }, [setStoredOptions]);

  const handleTextChange = useCallback(
    (value: string) => {
      setText(value);
    },
    [setText],
  );

  const handleViewChange = useCallback(
    (next: ViewMode) => {
      if (next === 'read' && !text.trim()) {
        notify('Add some text first. Drop a file, paste, or start typing.', 'error');
        return;
      }
      setView(next);
    },
    [notify, setView, text],
  );

  const toggleDictation = useCallback(() => {
    if (dictating || dictationLoading) {
      stopDictation();
      return;
    }
    if (!dictationSupported) {
      notify('Dictation is not available in this browser. Try Chrome, Edge, or Safari.', 'error');
      return;
    }
    stop();
    setPanel(null);
    setAboutOpen(false);
    setView('edit');
    setShowSamples(false);
    startDictation(voice?.lang || 'en-US');
    window.requestAnimationFrame(() => textareaRef.current?.focus());
  }, [
    dictating,
    dictationLoading,
    dictationSupported,
    notify,
    setView,
    startDictation,
    stop,
    stopDictation,
    voice?.lang,
  ]);

  // Deep links from the landing-page tool picker: ?mode=stt opens the
  // reader ready to dictate, ?mode=tts opens it plain. Consumed once so a
  // refresh does not restart dictation.
  const modeHandledRef = useRef(false);
  useEffect(() => {
    if (modeHandledRef.current) return;
    modeHandledRef.current = true;
    const mode = new URLSearchParams(window.location.search).get('mode');
    if (mode === 'stt' && dictationSupported) {
      window.setTimeout(() => {
        toggleDictation();
      }, 250);
    }
  }, [dictationSupported, toggleDictation]);

  const handleClear = useCallback(() => {
    stopDictation();
    stop();
    setText('');
    setSourceTitle('');
    setView('edit');
    setShowSamples(false);
    notify('Cleared. Paste text or drop a file to start again.');
    window.requestAnimationFrame(() => textareaRef.current?.focus());
  }, [notify, setSourceTitle, setText, setView, stop, stopDictation]);

  const handleSample = useCallback(
    (sample: SampleDocument) => {
      stopDictation();
      stop();
      setText(sample.text);
      setSourceTitle(sample.title);
      setView('edit');
      setPanel(null);
      setShowSamples(false);
      window.requestAnimationFrame(() => textareaRef.current?.focus());
    },
    [setSourceTitle, setText, setView, stop, stopDictation],
  );

  const handlePaste = useCallback(async () => {
    try {
      const clipboard = await navigator.clipboard.readText();
      if (!clipboard.trim()) {
        notify('The clipboard is empty.', 'error');
        return;
      }
      stopDictation();
      stop();
      setText(clipboard);
      setSourceTitle('');
      setView('edit');
      setShowSamples(false);
      notify('Pasted from the clipboard.');
    } catch {
      textareaRef.current?.focus();
      notify('Clipboard access was blocked. Use Ctrl+V in the editor instead.', 'error');
    }
  }, [notify, setSourceTitle, setText, setView, stop, stopDictation]);

  const loadFile = useCallback(
    async (file: File) => {
      setBusyFile(true);
      try {
        const content = await readDocumentFile(file);
        stopDictation();
        stop();
        setText(content);
        setSourceTitle(fileTitle(file));
        setView('edit');
        setShowSamples(false);
        notify(`Loaded ${file.name}.`);
      } catch (cause) {
        const message =
          cause instanceof Error ? cause.message : 'That file could not be read. Try another one.';
        notify(message, 'error');
      } finally {
        setBusyFile(false);
        setBusyLabel('');
      }
    },
    [notify, setSourceTitle, setText, setView, stop, stopDictation],
  );

  const openFilePicker = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const scanFiles = useCallback(
    async (files: File[]) => {
      if (files.length === 0) return;
      stopDictation();
      stop();
      setBusyFile(true);
      const pages: string[] = [];
      const failed: string[] = [];
      try {
        for (let index = 0; index < files.length; index += 1) {
          const file = files[index];
          setBusyLabel(
            files.length > 1
              ? `Scanning page ${index + 1} of ${files.length}…`
              : 'Scanning page…',
          );
          try {
            const scanned = await recogniseImage(file, (percent) => {
              setBusyLabel(
                files.length > 1
                  ? `Scanning page ${index + 1} of ${files.length}… ${percent}%`
                  : `Scanning page… ${percent}%`,
              );
            });
            if (scanned.trim()) pages.push(scanned.trim());
            else failed.push(file.name);
          } catch {
            failed.push(file.name);
          }
        }
      } finally {
        setBusyFile(false);
        setBusyLabel('');
      }

      const joined = pages.join('\n\n');
      if (!joined) {
        notify('No readable text was found in that image. Try a straighter, sharper photo.', 'error');
        return;
      }
      const baseName = files[0].name.replace(/\.[^.]+$/, '');
      setText((current) => (current.trim() ? `${current.trimEnd()}\n\n${joined}` : joined));
      setSourceTitle((current) => current || baseName);
      setView('edit');
      setShowSamples(false);
      notify(
        failed.length > 0
          ? `Scanned ${pages.length} page${pages.length === 1 ? '' : 's'}. ${failed.length} image${failed.length === 1 ? '' : 's'} had no readable text.`
          : `Scanned ${pages.length} page${pages.length === 1 ? '' : 's'} into text.`,
      );
    },
    [notify, setSourceTitle, setText, setView, stop, stopDictation],
  );

  const openScanPicker = useCallback(() => {
    ocrInputRef.current?.click();
  }, []);

  const handleOcrInput = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(event.target.files ?? []);
      event.target.value = '';
      if (files.length > 0) void scanFiles(files);
    },
    [scanFiles],
  );

  const handleDownloadMp3 = useCallback(async () => {
    if (exportingMp3) return;
    if (!body.trim()) {
      notify('Add some text first, then export it as MP3.', 'error');
      return;
    }
    halt();
    setExportingMp3(true);
    setBusyFile(true);
    setBusyLabel('Preparing MP3…');
    try {
      const blob = await exportTextToMp3(body, {
        voiceId: kokoroVoiceFor(voice?.lang ?? 'en-US', voice?.name ?? ''),
        speed: rate,
        onProgress: setBusyLabel,
      });
      const slug =
        title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'page';
      const name = `${slug}.mp3`;
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = name;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      notify(`Saved ${name}. The voice was generated on this device.`);
    } catch {
      notify(
        'MP3 export could not finish. The first export downloads the voice model, so check your connection and try again.',
        'error',
      );
    } finally {
      setExportingMp3(false);
      setBusyFile(false);
      setBusyLabel('');
    }
  }, [body, exportingMp3, halt, notify, rate, title, voice]);

  const handleFileInput = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = '';
      if (file) void loadFile(file);
    },
    [loadFile],
  );

  // Only file drags light up the drop zone; with a flicker-free zone the
  // overlay, the section handlers, and native text drops into the editor
  // never fight each other. dragover re-asserts the active state (React
  // bails out when nothing changed) so moving between child elements
  // cannot clear it, and dragleave only clears when the pointer truly
  // leaves the section. A window-level reset covers drags cancelled with
  // Esc or released outside the window.
  useEffect(() => {
    const reset = () => setDragActive(false);
    window.addEventListener('dragend', reset);
    window.addEventListener('drop', reset);
    return () => {
      window.removeEventListener('dragend', reset);
      window.removeEventListener('drop', reset);
    };
  }, []);

  const handleDragEnter = useCallback((event: DragEvent<HTMLElement>) => {
    if (!event.dataTransfer?.types.includes('Files')) return;
    event.preventDefault();
    setDragActive(true);
  }, []);

  const handleDragOver = useCallback((event: DragEvent<HTMLElement>) => {
    if (!event.dataTransfer?.types.includes('Files')) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    setDragActive(true);
  }, []);

  const handleDragLeave = useCallback((event: DragEvent<HTMLElement>) => {
    const next = event.relatedTarget as Node | null;
    if (!next || !event.currentTarget.contains(next)) setDragActive(false);
  }, []);

  const handleDrop = useCallback(
    (event: DragEvent<HTMLElement>) => {
      event.preventDefault();
      setDragActive(false);
      const file = event.dataTransfer.files?.[0];
      if (!file) return;
      if (file.type.startsWith('image/')) {
        void scanFiles([file]);
      } else {
        void loadFile(file);
      }
    },
    [loadFile, scanFiles],
  );

  const openPanel = useCallback((next: PanelTab) => {
    setAboutOpen(false);
    setSummaryOpen(false);
    setPanel(next);
  }, []);

  const closePanel = useCallback(() => setPanel(null), []);

  const openAbout = useCallback(() => {
    setPanel(null);
    setSummaryOpen(false);
    setAboutOpen(true);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setPanel(null);
        setAboutOpen(false);
        setSummaryOpen(false);
        return;
      }

      const target = event.target as HTMLElement | null;
      const typing = Boolean(
        target?.closest('input, textarea, select, [contenteditable="true"]'),
      );
      const onControl = Boolean(
        target?.closest('button, a, [role="button"], [role="tab"], [role="switch"]'),
      );
      if (typing || onControl || event.metaKey || event.ctrlKey || event.altKey) return;

      if (event.code === 'Space') {
        event.preventDefault();
        handlePlayPause();
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        handleNext();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        handlePrev();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleNext, handlePlayPause, handlePrev]);

  // A file dropped anywhere outside the reader (sidebar, player bar,
  // margins) would otherwise navigate the tab away and lose the page.
  // Guard the whole window: allow the drop only on the reader section and
  // on the editor textarea (so dragging selected text still works there).
  useEffect(() => {
    const onDragOver = (event: globalThis.DragEvent) => {
      const target = event.target as HTMLElement | null;
      const allowed = Boolean(
        target?.closest?.('.reader, .editor__textarea'),
      );
      if (!allowed && event.dataTransfer?.types.includes('Files')) {
        event.preventDefault();
      }
    };
    const onDrop = (event: globalThis.DragEvent) => {
      const target = event.target as HTMLElement | null;
      const allowed = Boolean(
        target?.closest?.('.reader, .editor__textarea'),
      );
      if (!allowed && event.dataTransfer?.types.includes('Files')) {
        event.preventDefault();
      }
    };
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('drop', onDrop);
    };
  }, []);

  // While a page is being read, claim the browser's media session so lock
  // screens and hardware keys pause/resume and skip like any other audio,
  // and hold a screen wake lock so the display does not sleep mid-page.
  // Cleanup runs when playback stops or the reader unmounts.
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    const session = navigator.mediaSession;
    session.metadata = new MediaMetadata({ title });
    session.setActionHandler('play', () => handlePlayPause());
    session.setActionHandler('pause', () => {
      if (status === 'playing') pause();
    });
    session.setActionHandler('previoustrack', () => handlePrev());
    session.setActionHandler('nexttrack', () => handleNext());
    session.setActionHandler('stop', () => handleStop());
    session.playbackState = status === 'playing' ? 'playing' : 'paused';
    return () => {
      session.setActionHandler('play', null);
      session.setActionHandler('pause', null);
      session.setActionHandler('previoustrack', null);
      session.setActionHandler('nexttrack', null);
      session.setActionHandler('stop', null);
      session.playbackState = 'none';
    };
  }, [handleNext, handlePlayPause, handlePrev, handleStop, pause, status, title]);

  useEffect(() => {
    if (status !== 'playing' || !('wakeLock' in navigator)) return;
    let wakeLock: WakeLockSentinel | null = null;
    let cancelled = false;
    const request = async () => {
      try {
        wakeLock = await navigator.wakeLock.request('screen');
        if (cancelled) void wakeLock.release();
      } catch {
        wakeLock = null;
      }
    };
    void request();
    const onVisible = () => {
      if (document.visibilityState === 'visible' && !wakeLock) void request();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisible);
      void wakeLock?.release().catch(() => undefined);
    };
  }, [status]);

  const charOffset = chunks[chunkIndex]
    ? chunks[chunkIndex].start + (status === 'idle' && !finished ? 0 : charIndex)
    : 0;
  const progress =
    body.length > 0
      ? Math.min(1, Math.max(0, charOffset / body.length))
      : 0;
  const elapsed = formatDuration(progress * totalSeconds);
  const total = formatDuration(totalSeconds);

  const voiceName = voice ? shortVoiceName(voice.name) : 'Automatic voice';
  const voiceLanguage = voice ? languageName(voice.lang) : 'Browser default';
  const voiceLocal = voice ? voice.localService : null;
  const pageSummary = useMemo(
    () => (summaryOpen ? summarizePage(body) : null),
    [body, summaryOpen],
  );
  const pageSummaryText = useMemo(
    () => (pageSummary ? summaryToText(pageSummary) : ''),
    [pageSummary],
  );

  const useSummaryAsText = useCallback(() => {
    if (!pageSummaryText) return;
    stopDictation();
    stop();
    setText(pageSummaryText);
    setSourceTitle('Summary');
    setView('edit');
    setSummaryOpen(false);
    notify('The page now holds the summary. Press play to hear it.');
    window.requestAnimationFrame(() => textareaRef.current?.focus());
  }, [notify, pageSummaryText, setSourceTitle, setText, setView, stop, stopDictation]);

  const shownView: ViewMode = text.trim() ? view : 'edit';

  return (
    <div className="app-shell">
      <header className="app-header">
        <Link href="/" className="brand">
          <VoiceMark className="brand__mark" />
          <div className="brand__copy">
            <h1 className="brand__name">Voice Pearl</h1>
            <span className="brand__sub">Reading room</span>
          </div>
        </Link>

        <p className="header-tagline">A local voice for hard pages.</p>

        <div className="header-status" title="The browser supplies the voices and the speech engine.">
          <span className={`status-dot ${supported ? 'is-live' : 'is-off'}`} aria-hidden="true" />
          <span>
            {busyFile
              ? 'Opening document…'
              : !supported
                ? 'No speech engine'
                : voices.length > 0
                  ? `${voices.length.toLocaleString()} ${voices.length === 1 ? 'voice' : 'voices'} ready`
                  : 'Loading voices…'}
          </span>
        </div>

        <div className="header-actions">
          <button type="button" className="ghost-button" onClick={openAbout}>
            <CircleHelp size={16} aria-hidden="true" />
            <span>How it works</span>
          </button>
          <button
            type="button"
            className="icon-button header-theme"
            onClick={toggleTheme}
            aria-label={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
            title={theme === 'light' ? 'Dark theme' : 'Light theme'}
          >
            {theme === 'light' ? <Moon size={17} /> : <Sun size={17} />}
          </button>
        </div>
      </header>

      {!supported ? (
        <div className="support-banner" role="alert">
          <strong>This browser cannot read aloud.</strong>
          <span>Open the page in Chrome, Edge, or Safari with at least one system voice installed.</span>
        </div>
      ) : null}

      <ReadingBar
        view={shownView}
        onViewChange={handleViewChange}
        supported={supported}
        status={status}
        finished={finished}
        error={error}
        onDismissError={dismissError}
        onPlayPause={handlePlayPause}
        onPrev={handlePrev}
        onNext={handleNext}
        onStop={handleStop}
        onOpenVoice={() => openPanel('voice')}
        onOpenSpeed={() => openPanel('speed')}
        onOpenCleanup={() => openPanel('cleanup')}
        onOpenAppearance={() => openPanel('appearance')}
        onUpload={openFilePicker}
        onDownloadMp3={handleDownloadMp3}
        exportingMp3={exportingMp3}
        onClear={handleClear}
        dictating={dictating}
        onDictate={toggleDictation}
        voiceName={voiceName}
        voiceLanguage={voiceLanguage}
        voiceLocal={voiceLocal}
        hasVoices={voices.length > 0}
        rate={rate}
        fontSize={fontSize}
        onFontSize={setFontSize}
        progress={progress}
        elapsed={elapsed}
        total={total}
        chunkIndex={chunkIndex}
        chunkCount={chunks.length}
        canPlay={chunks.length > 0}
        onSeek={handleSeek}
      />

      <main className="app-body">
        <Sidebar
          title={title}
          words={wordCount}
          seconds={totalSeconds}
          stats={cleaned.stats}
          options={options}
          voiceName={voiceName}
          voiceLanguage={voiceLanguage}
          voiceLocal={voiceLocal}
          hasVoices={voices.length > 0}
          onOpenVoice={() => openPanel('voice')}
          onOpenCleanup={() => openPanel('cleanup')}
          onOpenSummary={() => setSummaryOpen(true)}
          onOptionChange={setOption}
          onHowItWorks={openAbout}
        />

        <Reader
          view={shownView}
          text={text}
          onChange={handleTextChange}
          cleanedText={body}
          chunks={chunks}
          stats={cleaned.stats}
          wordCount={wordCount}
          totalSeconds={totalSeconds}
          title={title}
          status={status}
          chunkIndex={chunkIndex}
          charIndex={charIndex}
          hasBoundary={boundarySeen}
          highlightMode={highlightMode}
          highlightColor={highlightColor}
          fontSize={fontSize}
          readingFont={readingFont}
          onReadFrom={playFrom}
          onEnableCode={() => setOption('readCode', true)}
          onEnableMath={() => setOption('readMath', true)}
          onSample={handleSample}
          samples={samples}
          showSamples={showSamples}
          onToggleSamples={() => setShowSamples((current) => !current)}
          dictating={dictating}
          dictationSupported={dictationSupported}
          onDictate={toggleDictation}
          onUpload={openFilePicker}
          onPaste={handlePaste}
          onScan={openScanPicker}
          onSummarize={() => setSummaryOpen(true)}
          dragActive={dragActive}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDragEnter={handleDragEnter}
          textareaRef={textareaRef}
        />
      </main>

      {panel ? (
        <SettingsPanel
          tab={panel}
          onTabChange={setPanel}
          onClose={closePanel}
          supported={supported}
          voices={voices}
          voice={voice}
          voiceURI={voiceURI}
          onChooseVoice={chooseVoice}
          onPreviewVoice={previewVoice}
          dictationEngine={dictationEngine}
          onDictationEngineChange={setDictationEngine}
          dictationSupported={dictation.supported}
          rate={rate}
          pitch={pitch}
          volume={volume}
          onRateChange={(value) => setSpeechPrefs((current) => ({ ...current, rate: value }))}
          onPitchChange={(value) => setSpeechPrefs((current) => ({ ...current, pitch: value }))}
          onVolumeChange={(value) => setSpeechPrefs((current) => ({ ...current, volume: value }))}
          onApplyPreset={applyPreset}
          options={options}
          onOptionChange={setOption}
          onResetOptions={resetOptions}
          stats={cleaned.stats}
          cleanedPreview={body}
          theme={theme}
          onThemeChange={setTheme}
          highlightMode={highlightMode}
          onHighlightModeChange={setHighlightMode}
          highlightColor={highlightColor}
          onHighlightColorChange={setHighlightColor}
          fontSize={fontSize}
          onFontSizeChange={setFontSize}
          readingFont={readingFont}
          onReadingFontChange={setReadingFont}
        />
      ) : null}

      {aboutOpen ? (
        <AboutDialog
          supported={supported}
          voiceCount={voices.length}
          onClose={() => setAboutOpen(false)}
          onOpenCleanup={() => openPanel('cleanup')}
        />
      ) : null}

      {summaryOpen && pageSummary ? (
        <SummaryDialog
          summary={pageSummary}
          summaryText={pageSummaryText}
          onClose={() => setSummaryOpen(false)}
          onUseSummary={useSummaryAsText}
        />
      ) : null}

      <DictationBar
        listening={dictating}
        loading={dictationLoading}
        interim={dictationInterim}
        error={dictationError}
        localEngine={usingLocalDictation}
        onStop={stopDictation}
        onDismissError={dismissDictationError}
      />

      {busyFile ? (
        <div className="busy-overlay" role="status" aria-live="polite">
          <Loader2 size={20} className="spin" aria-hidden="true" />
          <span>{busyLabel || 'Opening your document…'}</span>
        </div>
      ) : null}

      {toast ? (
        <div className={`toast toast--${toast.tone}`} role="status" aria-live="polite">
          <span className="toast__dot" aria-hidden="true" />
          <span>{toast.text}</span>
          <button type="button" onClick={() => setToast(null)} aria-label="Dismiss message">
            ×
          </button>
        </div>
      ) : null}

      <input
        ref={fileInputRef}
        type="file"
        className="visually-hidden"
        accept={acceptedFileTypes}
        onChange={handleFileInput}
        tabIndex={-1}
        aria-label="Upload a document"
      />

      <input
        ref={ocrInputRef}
        type="file"
        className="visually-hidden"
        accept="image/png,image/jpeg,image/webp,image/bmp,image/gif,image/tiff"
        multiple
        onChange={handleOcrInput}
        tabIndex={-1}
        aria-label="Scan a page image"
      />
    </div>
  );
}

export { ReaderPage };
