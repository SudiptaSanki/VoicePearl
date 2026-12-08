import { ArrowLeft, BookOpen } from 'lucide-react';
import { Link } from '../components/Link';
import { VoiceMark } from '../components/VoiceMark';
import './NotFound.css';

export function NotFound() {
  return (
    <div className="not-found">
      <header className="not-found__header">
        <Link href="/" className="not-found__brand">
          <VoiceMark className="not-found__mark" />
          <span>Voice Pearl</span>
        </Link>
      </header>

      <main className="not-found__main">
        <span className="not-found__code">404</span>
        <span className="not-found__icon" aria-hidden="true">
          <BookOpen size={24} />
        </span>
        <h1>That page is not in the reading room.</h1>
        <p>
          The reader lives at <code>/reader</code>. The front door is <code>/</code>.
        </p>
        <div className="not-found__actions">
          <Link href="/" className="button button--primary button--large">
            <ArrowLeft size={17} />
            Back home
          </Link>
          <Link href="/reader" className="button button--quiet button--large">
            Open the reader
          </Link>
        </div>
      </main>
    </div>
  );
}
