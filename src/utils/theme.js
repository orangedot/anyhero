import { useEffect, useState, useCallback } from 'react';

const STORAGE_KEY = 'color-scheme';
const THEME_EVENT = 'kalimba-theme-change';

/**
 * Returns the user's persisted theme preference ('light' | 'dark' | 'system').
 */
export function getStoredTheme() {
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    if (val === 'light' || val === 'dark') return val;
  } catch (e) {}
  return 'system';
}

/**
 * Returns the current OS/browser prefers-color-scheme value ('light' | 'dark').
 */
export function getSystemTheme() {
  if (typeof window === 'undefined' || !window.matchMedia) return 'dark';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/**
 * Resolves the active effective theme ('light' | 'dark').
 */
export function getResolvedTheme() {
  const stored = getStoredTheme();
  return stored === 'system' ? getSystemTheme() : stored;
}

/**
 * Persists a color scheme preference ('system' | 'light' | 'dark') and updates <meta name="color-scheme">.
 */
export function setThemePreference(pref) {
  const metaContent = pref === 'light' || pref === 'dark' ? pref : 'light dark';
  const meta = typeof document !== 'undefined'
    ? document.querySelector('meta[name="color-scheme"]')
    : null;
  if (meta) meta.content = metaContent;

  try {
    if (pref === 'light' || pref === 'dark') {
      localStorage.setItem(STORAGE_KEY, pref);
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  } catch (e) {}

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(THEME_EVENT));
  }
}

/**
 * Two-state comfort toggle: toggles against the rendered theme, reverting to 'system' when matching OS.
 */
export function toggleTheme() {
  const target = getResolvedTheme() === 'dark' ? 'light' : 'dark';
  if (target === getSystemTheme()) {
    setThemePreference('system');
  } else {
    setThemePreference(target);
  }
}

/**
 * React hook tracking stored preference, effective resolved theme, and setters.
 */
export function useTheme() {
  const [preference, setPreference] = useState(getStoredTheme);
  const [resolvedTheme, setResolvedTheme] = useState(getResolvedTheme);

  const sync = useCallback(() => {
    const stored = getStoredTheme();
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) {
      meta.content = stored === 'system' ? 'light dark' : stored;
    }
    setPreference(stored);
    setResolvedTheme(stored === 'system' ? getSystemTheme() : stored);
  }, []);

  useEffect(() => {
    const mql = window.matchMedia('(prefers-color-scheme: dark)');
    const handleMedia = () => sync();
    const handleStorage = (e) => {
      if (e.key === STORAGE_KEY || e.key === null) sync();
    };

    mql.addEventListener('change', handleMedia);
    window.addEventListener('storage', handleStorage);
    window.addEventListener(THEME_EVENT, sync);

    return () => {
      mql.removeEventListener('change', handleMedia);
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener(THEME_EVENT, sync);
    };
  }, [sync]);

  return {
    preference,
    resolvedTheme,
    setThemePreference,
    toggleTheme
  };
}
