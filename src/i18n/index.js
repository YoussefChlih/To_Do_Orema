import fr from './fr.js';
import en from './en.js';
import ar from './ar.js';
import { store } from '../state/store.js';

const DICTS = { fr, en, ar };

export function t(path) {
  const lang = store.language || 'fr';
  const dict = DICTS[lang] || fr;
  const parts = path.split('.');
  let cur = dict;
  for (const p of parts) {
    if (cur && typeof cur === 'object' && p in cur) {
      cur = cur[p];
    } else {
      cur = null;
      break;
    }
  }
  if (cur !== null) return cur;
  // Fallback to French
  let fb = fr;
  for (const p of parts) {
    fb = fb?.[p];
  }
  return fb ?? path;
}

export function applyLanguageAndTheme(language, theme, accent) {
  const lang = ['fr', 'en', 'ar'].includes(language) ? language : 'fr';
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';

  let resolvedTheme = theme || 'light';
  if (resolvedTheme === 'system') {
    resolvedTheme = window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  document.documentElement.setAttribute('data-theme', resolvedTheme);

  if (accent && /^#[0-9A-Fa-f]{6}$/.test(accent)) {
    document.documentElement.style.setProperty('--primary', accent);
  } else {
    document.documentElement.style.removeProperty('--primary');
  }
}
