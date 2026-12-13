import { useState } from 'react';
import { Check, Copy, FileText, ListChecks, X } from 'lucide-react';
import type { PageSummary } from '../lib/summary';

interface SummaryDialogProps {
  summary: PageSummary;
  summaryText: string;
  onClose: () => void;
  onUseSummary: () => void;
}

export function SummaryDialog({ summary, summaryText, onClose, onUseSummary }: SummaryDialogProps) {
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);

  const copySummary = async () => {
    setCopyFailed(false);
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopyFailed(true);
    }
  };

  return (
    <div className="dialog-layer" role="presentation">
      <button type="button" className="dialog-scrim" onClick={onClose} aria-label="Close summary" />
      <div className="about-dialog summary-dialog" role="dialog" aria-modal="true" aria-labelledby="summary-title">
        <button
          type="button"
          className="panel-close about-dialog__close"
          onClick={onClose}
          aria-label="Close summary"
          autoFocus
        >
          <X size={18} />
        </button>

        <header className="about-dialog__head">
          <span className="panel-eyebrow">Summary & notes</span>
          <h2 id="summary-title">The short version.</h2>
          <p>
            These sentences are picked from the page itself, by how often the page returns to their
            words and where they sit. Nothing is rewritten, no AI model runs, and nothing leaves
            this device.
          </p>
        </header>

        <section className="summary-section">
          <h3>
            <ListChecks size={15} aria-hidden="true" /> Summary
          </h3>
          {summary.sentences.length > 0 ? (
            <ol className="summary-list">
              {summary.sentences.map((sentence, index) => (
                <li key={`${index}-${sentence.slice(0, 24)}`}>{sentence}</li>
              ))}
            </ol>
          ) : (
            <p className="summary-empty">There is no readable text to summarise yet.</p>
          )}
        </section>

        {summary.terms.length > 0 ? (
          <section className="summary-section">
            <h3>Key terms</h3>
            <div className="term-chips">
              {summary.terms.map((term) => (
                <span className="term-chip" key={term}>
                  {term}
                </span>
              ))}
            </div>
          </section>
        ) : null}

        <div className="summary-actions">
          <button type="button" className="primary-button" onClick={copySummary} disabled={!summaryText}>
            {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
            {copied ? 'Copied' : 'Copy summary'}
          </button>
          <button type="button" className="soft-button" onClick={onUseSummary} disabled={!summaryText}>
            <FileText size={15} aria-hidden="true" />
            Use summary as the page text
          </button>
          {copyFailed ? (
            <span className="summary-copy-error">Copy was blocked. Select the text and copy it manually.</span>
          ) : null}
        </div>
      </div>
    </div>
  );
}
