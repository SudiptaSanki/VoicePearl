import { Suspense, lazy, useEffect } from 'react';
import { Landing } from './pages/Landing';
import { routeFor, usePathname } from './lib/router';

// The reader (speech engine, OCR/MP3 helpers, cleaner) is a large share of
// the bundle. Load it — and the 404 page — only when the route needs them,
// so the landing page ships with just its own code.
const ReaderPage = lazy(() =>
  import('./pages/ReaderPage').then((module) => ({ default: module.ReaderPage })),
);
const NotFound = lazy(() =>
  import('./pages/NotFound').then((module) => ({ default: module.NotFound })),
);

const TITLES = {
  home: 'Voice Pearl — Hear a hard page read clean',
  reader: 'Reader · Voice Pearl',
  'not-found': 'Page not found · Voice Pearl',
} as const;

export default function App() {
  const pathname = usePathname();
  const route = routeFor(pathname);

  useEffect(() => {
    document.title = TITLES[route];
  }, [route]);

  if (route === 'reader') {
    return (
      <Suspense fallback={null}>
        <ReaderPage />
      </Suspense>
    );
  }
  if (route === 'not-found') {
    return (
      <Suspense fallback={null}>
        <NotFound />
      </Suspense>
    );
  }
  return <Landing />;
}
