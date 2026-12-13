import type { CSSProperties, ReactNode } from 'react';
import {
  AlertCircle,
  ChevronDown,
  Download,
  Gauge,
  Mic,
  Minus,
  Pause,
  Play,
  Plus,
  Settings2,
  SkipBack,
  SkipForward,
  Square,
  Trash2,
  Type,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import type { PlaybackStatus } from '../hooks/useSpeech';
import type { ViewMode } from '../types';

interface ToolButtonProps {
  label: string;
  onClick: () => void;
  children: ReactNode;
  disabled?: boolean;
  active?: boolean;
  className?: string;
}

function ToolButton({ label, onClick, children, disabled, active, className = '' }: ToolButtonProps) {
  return (
    <button
      type="button"
      className={`icon-button ${active ? 'is-active' : ''} ${className}`.trim()}
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
    >
      {children}
    </button>
  );
}

interface ReadingBarProps {
  view: ViewMode;
  onViewChange: (view: ViewMode) => void;
  supported: boolean;
  status: PlaybackStatus;
  finished: boolean;
  error: string | null;
  onDismissError: () => void;
  onPlayPause: () => void;
  onPrev: () => void;
  onNext: () => void;
  onStop: () => void;
  onOpenVoice: () => void;
  onOpenSpeed: () => void;
  onOpenCleanup: () => void;
  onOpenAppearance: () => void;
  onUpload: () => void;
  onDownloadMp3: () => void;
  exportingMp3: boolean;
  onClear: () => void;
  dictating: boolean;
  onDictate: () => void;
  voiceName: string;
  voiceLanguage: string;
  voiceLocal: boolean | null;
  hasVoices: boolean;
  rate: number;
  fontSize: number;
  onFontSize: (size: number) => void;
  progress: number;
  elapsed: string;
  total: string;
  chunkIndex: number;
  chunkCount: number;
  canPlay: boolean;
  onSeek: (ratio: number) => void;
}

export function ReadingBar({
  view,
  onViewChange,
  supported,
  status,
  finished,
  error,
  onDismissError,
  onPlayPause,
  onPrev,
  onNext,
  onStop,
  onOpenVoice,
  onOpenSpeed,
  onOpenCleanup,
  onOpenAppearance,
  onUpload,
  onDownloadMp3,
  exportingMp3,
  onClear,
  dictating,
  onDictate,
  voiceName,
  voiceLanguage,
  voiceLocal,
  hasVoices,
  rate,
  fontSize,
  onFontSize,
  progress,
  elapsed,
  total,
  chunkIndex,
  chunkCount,
  canPlay,
  onSeek,
}: ReadingBarProps) {
  const isPlaying = status === 'playing';
  const isPaused = status === 'paused';
  const active = isPlaying || isPaused;
  const progressStyle = { '--progress': `${Math.round(progress * 1000) / 10}%` } as CSSProperties;

  return (
    <div className="reading-bar">
      <div className="reading-bar__row">
        <button
          type="button"
          className="voice-pill"
          onClick={onOpenVoice}
          title="Choose a voice"
        >
          <span className="visually-hidden">Choose a voice. Current voice: </span>
          <span className="voice-pill__avatar" aria-hidden="true">
            {hasVoices ? voiceName.slice(0, 1).toUpperCase() : <Volume2 size={15} />}
          </span>
          <span className="voice-pill__copy">
            <span className="voice-pill__name">{voiceName}</span>
            <span className="voice-pill__lang">
              {voiceLanguage}
              {voiceLocal === true ? ' · local' : voiceLocal === false ? ' · cloud' : ''}
            </span>
          </span>
          <ChevronDown size={15} className="voice-pill__chevron" aria-hidden="true" />
        </button>

        <div className="transport" role="group" aria-label="Playback controls">
          <ToolButton label="Previous sentence" onClick={onPrev} disabled={!active}>
            <SkipBack size={18} />
          </ToolButton>
          <button
            type="button"
            className="play-button"
            onClick={onPlayPause}
            disabled={!canPlay || !supported}
            aria-label={isPlaying ? 'Pause' : finished ? 'Read again' : 'Play'}
            title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
          >
            {isPlaying ? <Pause size={22} fill="currentColor" /> : <Play size={22} fill="currentColor" />}
          </button>
          <ToolButton label="Next sentence" onClick={onNext} disabled={!active}>
            <SkipForward size={18} />
          </ToolButton>
          <ToolButton label="Stop" onClick={onStop} disabled={!active}>
            <Square size={15} fill="currentColor" />
          </ToolButton>
        </div>

        <div className="reading-bar__actions">
          <button
            type="button"
            className="speed-pill"
            onClick={onOpenSpeed}
            title="Reading speed"
            aria-label={`Reading speed ${rate.toFixed(2)}×`}
          >
            <Gauge size={15} aria-hidden="true" />
            <span>{rate.toFixed(2)}×</span>
          </button>

          <div className="font-stepper" role="group" aria-label="Text size">
            <ToolButton
              label="Smaller text"
              onClick={() => onFontSize(Math.max(15, fontSize - 1))}
              disabled={fontSize <= 15}
            >
              <Minus size={15} />
            </ToolButton>
            <span className="font-stepper__icon" aria-hidden="true">
              <Type size={14} />
            </span>
            <ToolButton
              label="Larger text"
              onClick={() => onFontSize(Math.min(28, fontSize + 1))}
              disabled={fontSize >= 28}
            >
              <Plus size={15} />
            </ToolButton>
          </div>

          <div className="view-switch" role="group" aria-label="Editor view">
            <button
              type="button"
              className={view === 'edit' ? 'is-active' : ''}
              onClick={() => onViewChange('edit')}
              aria-pressed={view === 'edit'}
            >
              Edit
            </button>
            <button
              type="button"
              className={view === 'read' ? 'is-active' : ''}
              onClick={() => onViewChange('read')}
              aria-pressed={view === 'read'}
            >
              Read
            </button>
          </div>

          <div className="reading-bar__utility">
            <ToolButton label="Upload a document" onClick={onUpload}>
              <Upload size={17} />
            </ToolButton>
            <ToolButton
              label={exportingMp3 ? 'Preparing MP3' : 'Download MP3'}
              onClick={onDownloadMp3}
              disabled={exportingMp3 || !canPlay}
              active={exportingMp3}
            >
              <Download size={17} />
            </ToolButton>
            <ToolButton
              label={dictating ? 'Stop dictation' : 'Dictate'}
              onClick={onDictate}
              active={dictating}
              className={dictating ? 'is-recording' : ''}
            >
              <Mic size={17} />
            </ToolButton>
            <ToolButton label="Clear the text" onClick={onClear}>
              <Trash2 size={17} />
            </ToolButton>
            <ToolButton label="Clean-up settings" onClick={onOpenCleanup}>
              <Settings2 size={17} />
            </ToolButton>
            <ToolButton label="Appearance" onClick={onOpenAppearance}>
              <span className="appearance-dot" aria-hidden="true" />
            </ToolButton>
          </div>
        </div>
      </div>

      {error ? (
        <div className="reading-alert" role="alert">
          <AlertCircle size={16} aria-hidden="true" />
          <span>{error}</span>
          <button type="button" onClick={onDismissError} aria-label="Dismiss message">
            <X size={15} />
          </button>
        </div>
      ) : null}

      <div className="progress-row">
        <span className="progress-time">{elapsed}</span>
        <input
          type="range"
          className="progress-range"
          min={0}
          max={1000}
          step={1}
          value={Math.round(progress * 1000)}
          onChange={(event) => onSeek(Number(event.target.value) / 1000)}
          disabled={chunkCount === 0}
          style={progressStyle}
          aria-label="Playback position"
          aria-valuetext={`${elapsed} of ${total}`}
        />
        <span className="progress-time">{total}</span>
        <span className="progress-count">
          {chunkCount > 0 ? `${Math.min(chunkIndex + 1, chunkCount)} / ${chunkCount}` : '0 / 0'}
        </span>
      </div>
    </div>
  );
}
