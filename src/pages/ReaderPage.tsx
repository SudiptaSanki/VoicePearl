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
import { Sidebar } from '../components/Sidebar';
import { VoiceMark } from '../components/VoiceMark';
import { useDictation } from '../hooks/useDictation';
import { useDocument } from '../hooks/useDocument';
import { useStoredState } from '../hooks/useLocalStorage';
import { useSpeech } from '../hooks/useSpeech';
import { useTheme } from '../hooks/useTheme';
import { useVoices, languageName, pickDefaultVoice, shortVoiceName } from '../hooks/useVoices';
import { chunkForSpeech, countWords, estimateSeconds, formatDuration } from '../lib/chunk';
import { acceptedFileTypes, fileTitle, readDocumentFile } from '../lib/files';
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
  const [options, setOptions] = useStoredState<CleanupOptions>(
    'voice.cleanup.v1',
    defaultCleanupOptions,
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
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [busyFile, setBusyFile] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [showSamples, setShowSamples] = useState(false);

  const toastTimer = useRef<number | null>(null);
  const dragDepth = useRef(0);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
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
  const {
    supported: dictationSupported,
    listening: dictating,
    interim: dictationInterim,
    error: dictationError,
    start: startDictation,
    stop: stopDictation,
    dismissError: dismissDictationError,
  } = dictation;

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
    if (!panel && !aboutOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [aboutOpen, panel]);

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
      setOptions((current) => ({ ...current, [key]: value }));
    },
    [setOptions],
  );

  const resetOptions = useCallback(() => {
    setOptions(defaultCleanupOptions);
  }, [setOptions]);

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
    if (dictating) {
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
    dictationSupported,
    notify,
    setView,
    startDictation,
    stop,
    stopDictation,
    voice?.lang,
  ]);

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
      }
    },
    [notify, setSourceTitle, setText, setView, stop, stopDictation],
  );

  const openFilePicker = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleFileInput = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = '';
      if (file) void loadFile(file);
    },
    [loadFile],
  );

  const handleDragEnter = useCallback((event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    dragDepth.current += 1;
    setDragActive(true);
  }, []);

  const handleDragOver = useCallback((event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
  }, []);

  const handleDragLeave = useCallback((event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setDragActive(false);
  }, []);

  const handleDrop = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      dragDepth.current = 0;
      setDragActive(false);
      const file = event.dataTransfer.files?.[0];
      if (file) void loadFile(file);
    },
    [loadFile],
  );

  const openPanel = useCallback((next: PanelTab) => {
    setAboutOpen(false);
    setPanel(next);
  }, []);

  const closePanel = useCallback(() => setPanel(null), []);

  const openAbout = useCallback(() => {
    setPanel(null);
    setAboutOpen(true);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setPanel(null);
        setAboutOpen(false);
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

      <DictationBar
        listening={dictating}
        interim={dictationInterim}
        error={dictationError}
        onStop={stopDictation}
        onDismissError={dismissDictationError}
      />

      {busyFile ? (
        <div className="busy-overlay" role="status" aria-live="polite">
          <Loader2 size={20} className="spin" aria-hidden="true" />
          <span>Opening your document…</span>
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
    </div>
  );
}

export { ReaderPage };
