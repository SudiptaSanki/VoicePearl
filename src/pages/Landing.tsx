import {
  ArrowRight,
  Check,
  Cloud,
  Code2,
  Download,
  FileText,
  ListChecks,
  Lock,
  Mic,
  Moon,
  Play,
  ShieldCheck,
  Sigma,
  Sun,
  Volume2,
} from 'lucide-react';
import { Link } from '../components/Link';
import { VoiceMark } from '../components/VoiceMark';
import { useTheme } from '../hooks/useTheme';
import './Landing.css';

const GITHUB_URL = 'https://github.com/SudiptaSanki/VoicePearl';

function GithubMark({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M12 2C6.48 2 2 6.58 2 12.23c0 4.52 2.87 8.35 6.84 9.71.5.09.68-.22.68-.49 0-.24-.01-.88-.01-1.72-2.78.62-3.37-1.37-3.37-1.37-.45-1.18-1.11-1.49-1.11-1.49-.91-.63.07-.62.07-.62 1 .07 1.53 1.05 1.53 1.05.89 1.56 2.34 1.11 2.91.85.09-.66.35-1.11.63-1.37-2.22-.26-4.56-1.14-4.56-5.06 0-1.12.39-2.03 1.03-2.75-.1-.26-.45-1.3.1-2.71 0 0 .84-.27 2.75 1.05A9.4 9.4 0 0 1 12 6.95c.85 0 1.71.12 2.51.34 1.91-1.32 2.75-1.05 2.75-1.05.55 1.41.2 2.45.1 2.71.64.72 1.03 1.63 1.03 2.75 0 3.93-2.34 4.8-4.57 5.05.36.32.68.94.68 1.9 0 1.37-.01 2.47-.01 2.81 0 .27.18.59.69.49A10.24 10.24 0 0 0 22 12.23C22 6.58 17.52 2 12 2Z" />
    </svg>
  );
}

function Scribble({ className = '' }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 320 18"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M4 13C47 4 91 15 137 9c49-6 92-2 139 3 13 1 26 0 40-3"
        fill="none"
        stroke="currentColor"
        strokeWidth="5"
        strokeLinecap="round"
      />
    </svg>
  );
}

const features = [
  {
    icon: Sigma,
    title: 'Math that sounds like math',
    copy: 'Fractions, roots, sums, integrals, Greek letters, and matrices become words a voice can say. Bare TeX is handled too.',
  },
  {
    icon: FileText,
    title: 'Markdown without the markup',
    copy: 'Headings, links, citations, emphasis, and tables are stripped before the voice sees them. The argument remains.',
  },
  {
    icon: Code2,
    title: 'Code stays quiet',
    copy: 'Fenced blocks are skipped by default, so a README reads like prose. Turn them on from the clean-up panel when you need them.',
  },
  {
    icon: Mic,
    title: 'Dictate the first draft',
    copy: 'Speak into the editor and watch the transcript land at the cursor. Long dictation restarts after pauses until you stop it.',
  },
  {
    icon: Lock,
    title: 'Your tab is the server',
    copy: 'There is no backend to receive your file. The document lives in sessionStorage and closing the tab forgets it.',
  },
  {
    icon: Volume2,
    title: 'Voices you already have',
    copy: 'Playback uses the browser speech engine. Pick an on-device voice for local reading, or a cloud voice for more range.',
  },
  {
    icon: Download,
    title: 'Take it offline as MP3',
    copy: 'Export any page as an MP3 with a natural neural voice generated on your device. The voice downloads once, then works offline.',
  },
  {
    icon: ListChecks,
    title: 'The short version',
    copy: 'Summary & notes picks the strongest sentences and key terms from the page itself. No model, no API — it cannot invent what was never written.',
  },
];

const steps = [
  {
    number: '01',
    title: 'Drop a text file',
    copy: 'Open the reader and drop a .txt or .md file, a photo of a printed page to scan, paste from the clipboard, or start typing. PDFs are the one format it refuses.',
    tag: 'TXT / MD',
  },
  {
    number: '02',
    title: 'Let the cleaner work',
    copy: 'A deterministic rule engine turns LaTeX into words and removes markdown, links, citations, and fenced code.',
    tag: 'In this tab',
  },
  {
    number: '03',
    title: 'Press play',
    copy: 'Choose a voice and speed. Every short passage is spoken in order, with the current sentence highlighted.',
    tag: 'Browser voice',
  },
];

const faqs = [
  {
    question: 'What files can I open?',
    answer:
      'Plain text (.txt) and Markdown (.md) documents, plus photos of printed pages, which are scanned into editable text on your device. PDFs and every other format are refused. Convert a PDF to text first if you need to listen.',
  },
  {
    question: 'Does my document leave the browser?',
    answer:
      'Not through Voice Pearl. There is no backend and no analytics. The text is read locally and kept in this tab. Some browser voices and dictation services are cloud services, so the browser vendor may process text or microphone audio when you use them.',
  },
  {
    question: 'Why does it read formulas differently?',
    answer:
      'A rule engine converts common LaTeX into spoken English before the voice sees it. For example, a fraction becomes “a over b” and a sum becomes “the sum from i equals one to n”. It is deterministic, not an AI guess.',
  },
  {
    question: 'Why did my old reader stop mid-page?',
    answer:
      'Several browser voices go silent after roughly fifteen seconds on one long utterance, which can swallow the rest of a paragraph. Voice Pearl splits the page into short passages and nudges the speech engine so every line is spoken.',
  },
  {
    question: 'Can I dictate instead of typing?',
    answer:
      'Yes, in browsers that expose the SpeechRecognition API, including Chrome, Edge, and Safari. Dictation restarts after a pause until you press stop. Firefox does not offer it today.',
  },
  {
    question: 'Can I keep the reading as audio?',
    answer:
      'Yes. The download button exports the page as an MP3 using a natural neural voice generated on your device. The first export downloads that voice once (about 90 MB); after that it works offline. Your text is never sent anywhere to make the file.',
  },
  {
    question: 'Does it work offline?',
    answer:
      'The app shell can load after the first visit, and on-device voices work without a connection. Cloud voices and most dictation services need the network. Voice Pearl never calls an API of its own.',
  },
  {
    question: 'Is it free?',
    answer:
      'Yes. Voice Pearl is MIT licensed and open source. There is no account, no subscription, and no API key.',
  },
];

function HeroDemo() {
  return (
    <div className="hero-demo" aria-hidden="true">
      <div className="demo-stack">
        <div className="demo-paper">
          <div className="demo-paper__bar">
            <span className="demo-file">
              <FileText size={13} />
              reader.md
            </span>
            <span className="demo-badge">Local</span>
          </div>

          <div className="demo-paper__body">
            <span className="demo-kicker">Now reading</span>
            <h3>The shape of a sentence</h3>
            <p>
              Reading out loud gives every clause a little time to land.{' '}
              <mark>The voice slows the page down.</mark> A formula like{' '}
              <span className="demo-math">x² + y² = r²</span> arrives as words, not
              symbols.
            </p>
            <p className="demo-muted">
              Fenced code stays quiet. Citations disappear. The argument remains.
            </p>
          </div>

          <div className="demo-player">
            <span className="demo-play">
              <Play size={15} fill="currentColor" />
            </span>
            <span className="demo-wave">
              {Array.from({ length: 34 }, (_, index) => (
                <i
                  key={index}
                  style={{
                    height: `${6 + ((index * 13) % 17)}px`,
                    opacity: index > 11 && index < 21 ? 1 : 0.42,
                  }}
                />
              ))}
            </span>
            <span className="demo-time">2:14</span>
          </div>
        </div>
      </div>

      <span className="demo-chip demo-chip--math">
        <Sigma size={13} />
        LaTeX to words
      </span>
      <span className="demo-chip demo-chip--privacy">
        <Lock size={13} />
        Stays in this tab
      </span>
    </div>
  );
}

export function Landing() {
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="landing">
      <a className="skip-link" href="#main">
        Skip to content
      </a>

      <header className="landing-nav">
        <Link href="/" className="landing-brand">
          <VoiceMark className="landing-brand__mark" />
          <span className="landing-brand__copy">
            <strong>Voice Pearl</strong>
            <span>Local reading room</span>
          </span>
        </Link>

        <nav className="landing-nav__links" aria-label="Main">
          <a href="#features">What it handles</a>
          <a href="#how">How it works</a>
          <a href="#privacy">Privacy</a>
          <a href="#faq">FAQ</a>
        </nav>

        <div className="landing-nav__actions">
          <a
            className="landing-icon"
            href={GITHUB_URL}
            target="_blank"
            rel="noreferrer"
            aria-label="Voice Pearl on GitHub"
            title="Voice Pearl on GitHub"
          >
            <GithubMark size={18} />
          </a>
          <button
            type="button"
            className="landing-icon"
            onClick={toggleTheme}
            aria-label={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
            title={theme === 'light' ? 'Dark theme' : 'Light theme'}
          >
            {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
          </button>
          <Link href="/reader" className="button button--primary landing-nav__cta">
            Open the reader
            <ArrowRight size={16} />
          </Link>
        </div>
      </header>

      <main id="main">
        <section className="tool-picker" aria-labelledby="tools-title">
          <div className="tool-picker__head">
            <span className="sticker sticker--pink">Start here</span>
            <h1 id="tools-title" className="tool-picker__title">
              Two tools. Pick one and try it.
            </h1>
            <p className="tool-picker__sub">
              Voice Pearl reads pages aloud and writes down what you say. Both run locally in
              this tab — no account, no upload, no API key.
            </p>
          </div>

          <div className="tool-grid">
            <article className="tool-card tool-card--tts">
              <span className="tool-card__icon" aria-hidden="true">
                <Volume2 size={22} />
              </span>
              <div className="tool-card__copy">
                <h2>Text to speech</h2>
                <p>
                  Drop a .txt or .md file, scan a page photo, or paste text. Formulas become
                  words, markup falls away, and the page is read aloud with each sentence
                  highlighted.
                </p>
                <ul className="tool-card__notes">
                  <li>LaTeX read as words, not symbols</li>
                  <li>Citations, links, and code stay quiet</li>
                  <li>MP3 export for offline listening</li>
                </ul>
              </div>
              <Link href="/reader?mode=tts" className="button button--primary button--large tool-card__cta">
                <Play size={17} aria-hidden="true" />
                Read a page aloud
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
            </article>

            <article className="tool-card tool-card--stt">
              <span className="tool-card__icon" aria-hidden="true">
                <Mic size={22} />
              </span>
              <div className="tool-card__copy">
                <h2>Speech to text</h2>
                <p>
                  Speak into the microphone and watch sentences land in the editor, punctuated
                  for you. The on-device engine transcribes locally — audio never leaves this
                  tab.
                </p>
                <ul className="tool-card__notes">
                  <li>Automatic punctuation and capitals</li>
                  <li>Say “new paragraph” to break lines</li>
                  <li>Then press play and hear it read back</li>
                </ul>
              </div>
              <Link href="/reader?mode=stt" className="button button--primary button--large tool-card__cta">
                <Mic size={17} aria-hidden="true" />
                Start dictating
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
            </article>
          </div>

          <p className="tool-picker__note">
            Free and MIT licensed. The browser service engine is also available in the reader
            for more languages.
          </p>
        </section>

        <section className="hero" aria-label="About Voice Pearl">
          <div className="hero__copy">
            <span className="sticker sticker--yellow">A local reading room</span>
            <h2 className="hero__title">
              Hear a hard page{' '}
              <span className="hero__title-accent">
                read clean.
                <Scribble className="hero__scribble" />
              </span>
            </h2>
            <p className="hero__sub">
              Voice Pearl turns plain text and Markdown into clear speech. Formulas
              become words, markup falls away, and the document never leaves your
              tab.
            </p>
            <div className="hero__actions">
              <Link href="/reader" className="button button--primary button--large">
                Open the reader
                <ArrowRight size={18} />
              </Link>
              <a href="#how" className="button button--quiet button--large">
                See how it works
              </a>
            </div>
            <p className="hero__note">
              Free and MIT licensed. No account, no upload, no API key.
            </p>
            <ul className="hero__proof" aria-label="At a glance">
              <li>
                <FileText size={14} aria-hidden="true" />
                TXT + MD
              </li>
              <li>
                <Volume2 size={14} aria-hidden="true" />
                Browser voices
              </li>
              <li>
                <ShieldCheck size={14} aria-hidden="true" />
                No upload
              </li>
            </ul>
          </div>

          <HeroDemo />
        </section>

        <section className="tagline" aria-label="Keep the argument. Lose the syntax.">
          <div className="tagline__inner">
            <p className="tagline__line">
              Keep the argument.
              <br />
              <span>
                Lose the syntax.
                <Scribble className="tagline__scribble" />
              </span>
            </p>
            <span className="sticker tagline__stamp">Built for the spoken word</span>
          </div>
        </section>

        <section className="section" id="features">
          <div className="section__head">
            <span className="sticker">What it handles</span>
            <h2 className="section__title">Built for pages that fight back.</h2>
            <p className="section__sub">
              The cleaner deals with the notation, so you can hear the argument.
            </p>
          </div>

          <div className="feature-grid">
            {features.map((feature, index) => {
              const Icon = feature.icon;
              return (
                <article className="feature-card" key={feature.title}>
                  <div className="feature-card__top">
                    <span className="feature-card__icon" aria-hidden="true">
                      <Icon size={18} />
                    </span>
                    <span className="feature-card__num" aria-hidden="true">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                  </div>
                  <h3>{feature.title}</h3>
                  <p>{feature.copy}</p>
                </article>
              );
            })}
          </div>
        </section>

        <section className="section section--split" id="how">
          <div className="section__head">
            <span className="sticker sticker--pink">How it works</span>
            <h2 className="section__title">Three steps, no setup.</h2>
            <p className="section__sub">
              No account, no install, no file sent to a server. The reader is a
              page like any other.
            </p>
            <span className="sticker section__note">TXT + MD only</span>
          </div>

          <ol className="step-list">
            {steps.map((step) => (
              <li className="step" key={step.number}>
                <span className="step__number">{step.number}</span>
                <div className="step__copy">
                  <h3>{step.title}</h3>
                  <p>{step.copy}</p>
                </div>
                <span className="step__tag">{step.tag}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className="privacy-band" id="privacy">
          <div className="privacy-band__inner">
            <div className="privacy-band__head">
              <span className="sticker sticker--yellow">
                <Lock size={13} aria-hidden="true" />
                Privacy, stated plainly
              </span>
              <h2 className="section__title">The document stays in the tab.</h2>
              <p>
                Voice Pearl is a static page. There is no server to receive your
                file, no account to create, and no analytics script counting the
                visit.
              </p>
            </div>

            <ul className="privacy-list">
              <li>
                <Check size={15} aria-hidden="true" />
                <span>
                  <strong>Local by default.</strong> The cleaner runs in the
                  browser. The document lives in sessionStorage and disappears when
                  the tab closes.
                </span>
              </li>
              <li>
                <Check size={15} aria-hidden="true" />
                <span>
                  <strong>Text files and page photos.</strong> .txt and .md are
                  accepted, and a photo of a printed page is scanned into text on
                  your device. PDFs and other formats are refused before anything
                  is read.
                </span>
              </li>
              <li>
                <Check size={15} aria-hidden="true" />
                <span>
                  <strong>Settings stay here.</strong> Voice, speed, theme, and
                  clean-up choices live in local storage, not on a server.
                </span>
              </li>
            </ul>

            <aside className="privacy-caveat">
              <span className="privacy-caveat__icon" aria-hidden="true">
                <Cloud size={18} />
              </span>
              <div>
                <h3>The honest caveat</h3>
                <p>
                  Some browser voices are cloud voices. When you choose one, the
                  browser vendor may process the text. Dictation uses the browser
                  speech service, which may also be in the cloud. Pick an on-device
                  voice for fully local reading.
                </p>
              </div>
            </aside>
          </div>
        </section>

        <section className="section section--faq" id="faq">
          <div className="section__head">
            <span className="sticker">Questions</span>
            <h2 className="section__title">Questions worth asking.</h2>
            <p className="section__sub">
              The short answers. The reader shows the rest as you use it.
            </p>
          </div>

          <div className="faq-list">
            {faqs.map((faq) => (
              <details className="faq" key={faq.question}>
                <summary>
                  <span>{faq.question}</span>
                  <span className="faq__mark" aria-hidden="true" />
                </summary>
                <p>{faq.answer}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="final-cta">
          <span className="sticker sticker--yellow">Free and open source</span>
          <h2>Give the next long page a voice.</h2>
          <p>
            Open the reader, drop a .txt or .md file, and press play. Nothing to
            install, nothing to sign.
          </p>
          <Link href="/reader" className="button button--primary button--large">
            Open the reader
            <ArrowRight size={18} />
          </Link>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-footer__brand">
          <VoiceMark className="landing-footer__mark" />
          <strong>Voice Pearl</strong>
        </div>

        <p className="landing-footer__note">
          No accounts. No analytics. No document uploads.
        </p>

        <nav className="landing-footer__links" aria-label="Footer">
          <Link href="/reader">Reader</Link>
          <a href={GITHUB_URL} target="_blank" rel="noreferrer">
            GitHub
          </a>
          <a href={`${GITHUB_URL}/blob/main/LICENSE`} target="_blank" rel="noreferrer">
            MIT License
          </a>
          <a href="#privacy">Privacy</a>
        </nav>
      </footer>
    </div>
  );
}
