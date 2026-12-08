import { AudioLines, Cloud, Square, X } from 'lucide-react';

interface DictationBarProps {
  listening: boolean;
  interim: string;
  error: string | null;
  onStop: () => void;
  onDismissError: () => void;
}

export function DictationBar({
  listening,
  interim,
  error,
  onStop,
  onDismissError,
}: DictationBarProps) {
  if (!listening && !error) return null;

  return (
    <div
      className={`dictation-bar ${error ? 'is-error' : ''}`}
      role="status"
      aria-live="polite"
    >
      <span className="dictation-bar__mark" aria-hidden="true">
        {error ? <X size={16} /> : <AudioLines size={17} />}
      </span>

      <div className="dictation-bar__copy">
        <strong>{error ? 'Dictation stopped' : 'Listening'}</strong>
        <span>{error ?? (interim || 'Speak naturally. Your words appear in the editor.')}</span>
      </div>

      <span className="dictation-bar__privacy">
        <Cloud size={12} aria-hidden="true" />
        Browser speech service
      </span>

      {error ? (
        <button
          type="button"
          className="dictation-bar__button"
          onClick={onDismissError}
          aria-label="Dismiss dictation message"
        >
          <X size={15} />
        </button>
      ) : (
        <button type="button" className="dictation-bar__button" onClick={onStop}>
          <Square size={13} fill="currentColor" aria-hidden="true" />
          Stop
        </button>
      )}
    </div>
  );
}
