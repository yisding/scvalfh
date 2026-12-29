'use client';

import { useSyncExternalStore } from 'react';

import { subscribeStore, useIsHydrated, writeStored } from './local-store';

import { THEME_META_ID, THEME_STORAGE_KEY, themeMetaColor } from './theme-script';

/**
 * The theme preference (DESIGN §33): ONE text button, not a switch. The site follows the device
 * (`prefers-color-scheme`); the button's label names what a press does: "Dark mode" while the page
 * is light, "Light mode" while it is dark. Rendered in the footer (`sx-textbtn`) and, as a list row
 * (`face="row"`), in the phone More sheet. Never in the header.
 *
 * A press sets `data-theme` on `<html>` and stores the choice. When the chosen theme is the
 * device's own, the stored override is REMOVED instead, so the site goes back to following the
 * device: there is no third "System" state to show or to get stuck outside of.
 *
 * The button reads that attribute, not storage, as use-league.ts does: the page's colours come from it, so the label
 * agrees with them where storage is blocked or full.
 *
 * `color-scheme` on `:root` (set by the CSS tokens) keeps form controls and scrollbars in step. The
 * pre-paint script in layout.tsx has already stamped the attribute, so there is no flash. The
 * browser chrome's `theme-color` follows the choice through one media-less meta that an explicit
 * theme prepends and following the device removes (src/site/prefs/theme-script.ts says why it is
 * not the layout's).
 *
 * Without JS the button would look live and do nothing, so it is `sx-js-only` (the device's scheme
 * still applies), and it is `disabled` until hydrated. The stamp and the device's scheme are
 * `useSyncExternalStore` reads whose server snapshots are "no stamp" and "light", so the hydrating
 * render matches the HTML and the label settles a render later.
 */
type Theme = 'light' | 'dark';

const osDarkQuery = () => window.matchMedia('(prefers-color-scheme: dark)');

function subscribeOsScheme(onChange: () => void): () => void {
  const query = osDarkQuery();
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

const osIsDark = () => osDarkQuery().matches;
const serverOsIsDark = () => false;

/** The theme stamped on `<html>`: null while the site follows the device. */
const readStamp = () => document.documentElement.getAttribute('data-theme');
const serverStamp = () => null;

/** Show `theme`, or the device's own for null or a stored word that names none, without writing storage. */
function stampTheme(theme: string | null) {
  const root = document.documentElement;
  document.getElementById(THEME_META_ID)?.remove();
  if (theme !== 'dark' && theme !== 'light') {
    root.removeAttribute('data-theme');
    return;
  }
  root.setAttribute('data-theme', theme);
  const meta = document.createElement('meta');
  meta.name = 'theme-color';
  meta.id = THEME_META_ID;
  meta.content = themeMetaColor(theme);
  document.head.prepend(meta);
}

/** Show `theme` and remember it; null drops the override. Notifies every button, also when nothing could be stored. */
function applyTheme(theme: Theme | null) {
  stampTheme(theme);
  writeStored(THEME_STORAGE_KEY, theme);
}

/** Another tab's choice is stamped here too; `key` and `newValue` are null when it cleared storage. */
const subscribeStamp = (onChange: () => void) =>
  subscribeStore(onChange, ({ key, newValue }) => {
    if (key === null || key === THEME_STORAGE_KEY) stampTheme(newValue);
  });

export interface ThemeToggleProps {
  /** 'text' (default) is the footer's text button; 'row' is a More-sheet list row (the sheet styles it). */
  face?: 'text' | 'row';
}

export function ThemeToggle({ face = 'text' }: ThemeToggleProps) {
  const hydrated = useIsHydrated();
  const stamped = useSyncExternalStore(subscribeStamp, readStamp, serverStamp);
  const osDark = useSyncExternalStore(subscribeOsScheme, osIsDark, serverOsIsDark);
  const dark = stamped === null ? osDark : stamped === 'dark';

  return (
    <button
      type="button"
      data-theme-toggle=""
      disabled={!hydrated}
      // Off the device's theme, a press goes back to it, which needs no override.
      onClick={() => applyTheme(dark !== osDark ? null : dark ? 'light' : 'dark')}
      className={face === 'text' ? 'sx-js-only sx-textbtn' : 'sx-js-only'}
    >
      {dark ? 'Light mode' : 'Dark mode'}
    </button>
  );
}

export default ThemeToggle;
