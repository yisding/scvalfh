/**
 * What a press on the theme button does, and how the button follows a choice made in another tab
 * (src/site/prefs/ThemeToggle.tsx; DESIGN §33). The label names what a press does, so it must always agree with the
 * colours on screen, which come from `<html data-theme>`.
 *
 * React's store hook is replaced by a read of the browser's snapshot (and a live subscription), so the component is
 * called as a function against a fake page. Its markup is tests/site/prefs/league-switcher.test.ts's.
 */
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useSyncExternalStore: (subscribe: (onChange: () => void) => () => void, read: () => unknown) => {
    subscribe(() => {});
    return read();
  },
}));

import ThemeToggle from '../../../src/site/prefs/ThemeToggle';
import { THEME_META_ID, THEME_STORAGE_KEY } from '../../../src/site/prefs/theme-script';

afterEach(() => vi.unstubAllGlobals());

const blocked = () => {
  throw new Error('SecurityError: storage is blocked');
};

/** A page on a device of the given scheme, with storage that works, or that throws on every access or on a write. */
function openPage(device: 'light' | 'dark', storage: 'works' | 'blocked' | 'full' = 'works') {
  const stored = new Map<string, string>();
  const attrs = new Map<string, string>();
  const head: Array<{ id: string; content: string; remove: () => void }> = [];
  const storageListeners = new Set<(event: { key: string | null; newValue: string | null }) => void>();
  vi.stubGlobal('document', {
    documentElement: {
      getAttribute: (name: string) => attrs.get(name) ?? null,
      setAttribute: (name: string, value: string) => void attrs.set(name, value),
      removeAttribute: (name: string) => void attrs.delete(name),
    },
    getElementById: (id: string) => head.find((el) => el.id === id) ?? null,
    createElement: () => {
      const el = { id: '', content: '', remove: () => void head.splice(head.indexOf(el), 1) };
      return el;
    },
    head: { prepend: (el: (typeof head)[number]) => void head.unshift(el) },
  });
  vi.stubGlobal('window', {
    localStorage: {
      getItem: storage === 'blocked' ? blocked : (key: string) => stored.get(key) ?? null,
      setItem: storage === 'works' ? (key: string, value: string) => void stored.set(key, value) : blocked,
      removeItem: storage === 'blocked' ? blocked : (key: string) => void stored.delete(key),
    },
    matchMedia: () => ({ matches: device === 'dark', addEventListener: () => {}, removeEventListener: () => {} }),
    addEventListener: (type: string, fn: (event: { key: string | null; newValue: string | null }) => void) => {
      if (type === 'storage') storageListeners.add(fn);
    },
    removeEventListener: () => {},
    dispatchEvent: () => true,
  });

  const button = () => ThemeToggle({}) as ReactElement<{ children: string; onClick: () => void }>;
  const metas = () => head.filter((el) => el.id === THEME_META_ID).length;
  return {
    stored,
    press: () => button().props.onClick(),
    /** The stamped theme (null: the device's), the button's words, and how many theme-color metas the choice added. */
    state: () => ({ theme: attrs.get('data-theme') ?? null, label: button().props.children, metas: metas() }),
    /** Another tab writes `value`, or clears storage (`key` null), and the browser tells this one. */
    otherTab: (key: string | null, value: string | null) => {
      if (value === null) stored.delete(THEME_STORAGE_KEY);
      else stored.set(key ?? THEME_STORAGE_KEY, value);
      for (const fn of storageListeners) fn({ key, newValue: value });
    },
  };
}

const LIGHT = { theme: null, label: 'Dark mode', metas: 0 };
const DARK = { theme: 'dark', label: 'Light mode', metas: 1 };

describe('a press on the theme button', () => {
  it.each(['works', 'blocked', 'full'] as const)('turns dark mode on, and the next one off (storage: %s)', (storage) => {
    const page = openPage('light', storage);
    expect(page.state()).toEqual(LIGHT);
    page.press();
    expect(page.state()).toEqual(DARK);
    page.press();
    expect(page.state()).toEqual(LIGHT);
    page.press();
    expect(page.state()).toEqual(DARK);
  });

  it('stores a choice that differs from the device, and forgets it when the reader goes back to the device’s', () => {
    const page = openPage('dark');
    expect(page.state()).toEqual({ theme: null, label: 'Light mode', metas: 0 });
    page.press();
    expect(page.state()).toEqual({ theme: 'light', label: 'Dark mode', metas: 1 });
    expect(page.stored.get(THEME_STORAGE_KEY)).toBe('light');
    page.press();
    expect(page.state()).toEqual({ theme: null, label: 'Light mode', metas: 0 });
    expect(page.stored.has(THEME_STORAGE_KEY)).toBe(false);
  });
});

describe('a choice made in another tab', () => {
  it('changes this page’s colours and its button together, both ways', () => {
    const page = openPage('light');
    page.state();
    page.otherTab(THEME_STORAGE_KEY, 'dark');
    expect(page.state()).toEqual(DARK);
    page.otherTab(THEME_STORAGE_KEY, null);
    expect(page.state()).toEqual(LIGHT);
  });

  it('is dropped here too when the other tab clears storage', () => {
    const page = openPage('light');
    page.press();
    page.state();
    page.otherTab(null, null);
    expect(page.state()).toEqual(LIGHT);
  });

  it('is no theme when the other tab wrote another key, or a word that names none', () => {
    const page = openPage('light');
    page.press();
    page.state();
    page.otherTab('scvalfh.league', 'bval');
    expect(page.state()).toEqual(DARK);
    page.otherTab(THEME_STORAGE_KEY, 'sepia');
    expect(page.state()).toEqual(LIGHT);
  });
});
