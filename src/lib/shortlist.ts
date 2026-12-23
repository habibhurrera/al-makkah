'use client';

import { useCallback, useSyncExternalStore } from 'react';

/**
 * The visitor's shortlist: reference numbers, kept in their own browser.
 *
 * No account and nothing sent to us. The references are the same ones quoted
 * over the phone, so a shared shortlist link still means something to a person
 * reading it.
 */
const KEY = 'shortlist';
export const SHORTLIST_LIMIT = 12;

const EMPTY: readonly string[] = [];
const listeners = new Set<() => void>();
let raw: string | null = null;
let current: readonly string[] = EMPTY;

function read(): readonly string[] {
  let stored: string | null = null;
  try {
    stored = window.localStorage.getItem(KEY);
  } catch {
    // Storage can be blocked. The shortlist then lasts for this page only.
    return current;
  }
  // Same text, same array: React compares snapshots by identity.
  if (stored === raw) return current;
  raw = stored;
  try {
    const parsed: unknown = JSON.parse(stored ?? '[]');
    current = Array.isArray(parsed)
      ? parsed.filter((ref): ref is string => typeof ref === 'string')
      : EMPTY;
  } catch {
    current = EMPTY;
  }
  return current;
}

function write(next: readonly string[]) {
  const text = JSON.stringify(next);
  current = next;
  try {
    window.localStorage.setItem(KEY, text);
    raw = text;
  } catch {
    // See read().
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener('storage', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
}

export function useShortlist() {
  const refs = useSyncExternalStore(subscribe, read, () => EMPTY);

  const toggle = useCallback((ref: string) => {
    const now = read();
    if (now.includes(ref)) write(now.filter((item) => item !== ref));
    else write([ref, ...now].slice(0, SHORTLIST_LIMIT));
  }, []);

  const addAll = useCallback((more: readonly string[]) => {
    write([...new Set([...read(), ...more])].slice(0, SHORTLIST_LIMIT));
  }, []);

  return { refs, toggle, addAll };
}
