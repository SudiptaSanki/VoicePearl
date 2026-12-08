import { useEffect } from 'react';
import { Landing } from './pages/Landing';
import { NotFound } from './pages/NotFound';
import { ReaderPage } from './pages/ReaderPage';
import { routeFor, usePathname } from './lib/router';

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

  if (route === 'reader') return <ReaderPage />;
  if (route === 'not-found') return <NotFound />;
  return <Landing />;
}
