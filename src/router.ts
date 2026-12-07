import { useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';

/**
 * Hash-ruting med animerte sideoverganger (View Transitions, Safari 18+).
 * Retning: dypere = inn fra høyre, grunnere/«Tilbake» = ut mot høyre, fanebytte = kryssfade.
 * Uten støtte (eller med «Reduser bevegelse») byttes skjermen uten overgang.
 */
export type NavDir = 'forward' | 'back' | 'tab' | 'fade';

function getHash() {
  return window.location.hash || '#/ski';
}

let current = getHash();
let pendingDir: NavDir | null = null;
const listeners = new Set<() => void>();
const scrollPositions = new Map<string, number>();

function depth(hash: string) {
  return hash.replace(/^#\/?/, '').split('?')[0].split('/').filter(Boolean).length;
}
function section(hash: string) {
  return hash.replace(/^#\/?/, '').split(/[/?]/)[0];
}

function directionFor(from: string, to: string): NavDir {
  if (pendingDir) return pendingDir;
  const a = depth(from);
  const b = depth(to);
  if (a <= 1 && b <= 1) return 'tab';
  if (b > a) return 'forward';
  if (b < a) return 'back';
  return section(from) === section(to) ? 'fade' : 'forward';
}

export function prefersReducedMotion() {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

function apply(dir: NavDir) {
  scrollPositions.set(current, window.scrollY);
  current = getHash();
  listeners.forEach((l) => l());
  window.scrollTo(0, dir === 'back' ? (scrollPositions.get(current) ?? 0) : 0);
}

window.addEventListener('hashchange', () => {
  const next = getHash();
  if (next === current) return;
  const dir = directionFor(current, next);
  pendingDir = null;
  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => { finished: Promise<void>; ready: Promise<void> };
  };
  if (!doc.startViewTransition || prefersReducedMotion()) {
    apply(dir);
    return;
  }
  document.documentElement.dataset.nav = dir;
  const t = doc.startViewTransition(() => flushSync(() => apply(dir)));
  // En overgang kan avbrytes (f.eks. når tastaturet endrer skjermstørrelsen). Skjermen byttes likevel.
  t.ready.catch(() => undefined);
  t.finished.catch(() => undefined).finally(() => {
    if (document.documentElement.dataset.nav === dir) delete document.documentElement.dataset.nav;
  });
});

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export interface Route {
  parts: string[];
  query: URLSearchParams;
}

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => current);
  const [path, qs] = hash.replace(/^#\/?/, '').split('?');
  return { parts: path.split('/').filter(Boolean).map(decodeURIComponent), query: new URLSearchParams(qs ?? '') };
}

/** Sett retning for neste navigering (brukes av fanelinjen og «Tilbake»). */
export function setNextDirection(dir: NavDir) {
  pendingDir = dir;
}

export function navigate(path: string, opts: boolean | { replace?: boolean; dir?: NavDir } = {}) {
  const { replace = false, dir } = typeof opts === 'boolean' ? { replace: opts } : opts;
  const target = `#${path.startsWith('/') ? path : `/${path}`}`;
  if (target === window.location.hash) return;
  if (dir) pendingDir = dir;
  if (replace) window.location.replace(target);
  else window.location.hash = target;
}
