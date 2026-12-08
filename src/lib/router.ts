import { useSyncExternalStore } from 'react';

export type Route = 'home' | 'reader' | 'not-found';

function normalize(pathname: string): string {
  const trimmed = pathname.replace(/\/+$/, '');
  return trimmed || '/';
}

export function routeFor(pathname: string): Route {
  const path = normalize(pathname);
  if (path === '/') return 'home';
  if (path === '/reader') return 'reader';
  return 'not-found';
}

function subscribe(callback: () => void) {
  window.addEventListener('popstate', callback);
  return () => window.removeEventListener('popstate', callback);
}

function getSnapshot(): string {
  return normalize(window.location.pathname);
}

export function usePathname(): string {
  return useSyncExternalStore(subscribe, getSnapshot, () => '/');
}

export function navigate(href: string) {
  const target = normalize(href);
  if (normalize(window.location.pathname) === target) {
    window.scrollTo(0, 0);
    return;
  }
  window.history.pushState(null, '', target);
  window.dispatchEvent(new PopStateEvent('popstate'));
  window.scrollTo(0, 0);
}
