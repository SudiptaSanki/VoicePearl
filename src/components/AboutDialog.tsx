import {
  AlertTriangle,
  Check,
  Cloud,
  Code2,
  Keyboard,
  Lock,
  Mic,
  Sigma,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';

interface AboutDialogProps {
  supported: boolean;
  voiceCount: number;
  onClose: () => void;
  onOpenCleanup: () => void;
}

const steps = [
  {
    number: '01',
    icon: Code2,
    title: 'Protect the structure',
    copy: 'Fenced code, display math, and inline math are pulled out before markdown or punctuation can touch them.',
  },
  {
    number: '02',
    icon: Sigma,
    title: 'Translate the notation',
    copy: 'Fractions, roots, limits, integrals, Greek letters, vectors, and matrices become words a voice can say.',
  },
  {
    number: '03',
    icon: Sparkles,
    title: 'Tidy the speech',
    copy: 'Headings, links, citations, emoji, URLs, abbreviations, and stray markup are removed or spoken plainly.',
  },
];

export function AboutDialog({ supported, voiceCount, onClose, onOpenCleanup }: AboutDialogProps) {
  return (
    <div className="dialog-layer" role="presentation">
      <button type="button" className="dialog-scrim" onClick={onClose} aria-label="Close" />
      <div className="about-dialog" role="dialog" aria-modal="true" aria-labelledby="about-title">
        <button type="button" className="panel-close about-dialog__close" onClick={onClose} aria-label="Close" autoFocus>
          <X size={18} />
        </button>

        <header className="about-dialog__head">
          <span className="panel-eyebrow">How Voice Pearl works</span>
          <h2 id="about-title">A voice that respects the notation.</h2>
          <p>
            Most readers stumble the moment a page contains a formula, a code block, or a citation.
            This one cleans the page first, using a small deterministic engine that runs entirely in
            your browser.
          </p>
        </header>

        <div className="about-steps">
          {steps.map((step) => {
            const Icon = step.icon;
            return (
              <article className="about-step" key={step.number}>
                <span className="about-step__number">{step.number}</span>
                <span className="about-step__icon" aria-hidden="true">
                  <Icon size={17} />
                </span>
                <h3>{step.title}</h3>
                <p>{step.copy}</p>
              </article>
            );
          })}
        </div>

        <div className="about-columns">
          <section>
            <h3>
              <Lock size={15} aria-hidden="true" /> Privacy, stated plainly
            </h3>
            <ul className="about-list about-list--check">
              <li>
                <Check size={13} aria-hidden="true" />
                Your text is never uploaded to this site. There is no backend to receive it.
              </li>
              <li>
                <Check size={13} aria-hidden="true" />
                Settings live in local storage. The document lives in this tab only.
              </li>
              <li>
                <Check size={13} aria-hidden="true" />
                Uploaded .txt and .md files and scanned page photos are read on your device.
                Nothing is sent to a server.
              </li>
            </ul>
            <p className="about-caveat">
              <Cloud size={13} aria-hidden="true" />
              Some browser voices are cloud voices. When you pick one, the browser vendor may process
              the text. Pick an “On device” voice for fully local reading.
            </p>
            <p className="about-caveat">
              <Cloud size={13} aria-hidden="true" />
              The first scan downloads the OCR engine, and the first MP3 downloads a neural voice
              model, from public CDNs. Only that code is fetched — never your text or images.
            </p>
            <p className="about-caveat">
              <Mic size={13} aria-hidden="true" />
              Dictation uses your browser's speech recognition. Chrome and Edge may send microphone
              audio to their vendor's service. Voice Pearl does not record or store it.
            </p>
          </section>

          <section>
            <h3>
              <AlertTriangle size={15} aria-hidden="true" /> What it will not do
            </h3>
            <ul className="about-list about-list--plain">
              <li>It will not open PDFs. Scan a printed page as a photo instead, or convert a PDF to .txt or .md first.</li>
              <li>It will not clone a voice from a recording. MP3 export uses voices built into the app, downloaded once to your device.</li>
              <li>It will not answer questions about your document. The summary only picks sentences that are already on the page.</li>
            </ul>
            <p className="about-caveat">
              <Wand2 size={13} aria-hidden="true" />
              The clean-up is rule-based. That is the point: the same page always sounds the same.
            </p>
          </section>
        </div>

        <footer className="about-dialog__foot">
          <div className="about-status">
            <span className={`status-dot ${supported ? 'is-live' : 'is-off'}`} aria-hidden="true" />
            <span>
              {supported
                ? `${voiceCount.toLocaleString()} ${
                    voiceCount === 1 ? 'voice' : 'voices'
                  } available in this browser`
                : 'This browser has no speech engine'}
            </span>
            <span className="about-kbd">
              <Keyboard size={13} aria-hidden="true" /> Space to play · Esc to close
            </span>
          </div>
          <button type="button" className="primary-button" onClick={onOpenCleanup}>
            <Wand2 size={15} />
            Tune the clean-up
          </button>
        </footer>
      </div>
    </div>
  );
}
