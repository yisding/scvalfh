/**
 * Which rounds of a bracket show (src/site/shared/brackets/BracketRounds.tsx and its rules in app/globals.css).
 *
 * Below 1024px one round shows at a time, from the first paint: were the page to start with every round stacked and fold
 * them once its scripts ran, everything under a bracket would move while the browser is still scrolling to the section
 * the address names. Where no tab can be pressed, without JavaScript and on paper, every round shows.
 *
 * React's hooks are replaced by what they answer in a browser, so the component is called as a function for an address.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { Children, isValidElement, type ReactElement, type ReactNode } from 'react';
import { afterAll, describe, expect, it, vi } from 'vitest';

const effects = vi.hoisted((): Array<() => void> => []);
vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useState: (initial: unknown) => [initial, () => {}],
  useEffect: (run: () => void) => void effects.push(run),
  useSyncExternalStore: (_subscribe: unknown, read: () => unknown, server: () => unknown) =>
    typeof window === 'undefined' ? server() : read(),
}));

import { BracketRounds } from '../../../../src/site/shared/brackets/BracketRounds';
import { REPO } from '../../../support/helpers';

afterAll(() => vi.unstubAllGlobals());

const ROUNDS = ['quarterfinals', 'semifinals', 'final'].map((key) => ({
  key,
  tab: key,
  ids: [`${key}-1`],
  content: key,
}));

type Node = ReactElement<{ children?: ReactNode; className?: string; 'data-current'?: string; 'aria-pressed'?: boolean }>;

function elements(node: ReactNode): Node[] {
  return Children.toArray(node).flatMap((child) =>
    isValidElement(child) ? [child as Node, ...elements((child as Node).props.children)] : [],
  );
}

/** The bracket opened on its semifinals: the round marked current, the tab pressed, and what was scrolled to. */
function open(hash: string | null) {
  const scrolled: string[] = [];
  vi.unstubAllGlobals();
  if (hash !== null) {
    vi.stubGlobal('window', { location: { hash } });
    vi.stubGlobal('document', {
      getElementById: (id: string) => ({ scrollIntoView: (at: { block?: string }) => scrolled.push(`${id} ${at.block}`) }),
    });
  }
  effects.length = 0;
  const all = elements(BracketRounds({ rounds: ROUNDS, current: 1, label: 'Rounds' }));
  for (const run of effects) run();
  return {
    current: all.filter((el) => el.props.className === 'sx-round' && el.props['data-current'] === '').map((el) => el.props.children),
    pressed: all.filter((el) => el.props['aria-pressed'] === true).map((el) => el.props.children),
    scrolled,
  };
}

describe('the round a bracket opens on', () => {
  it('is the current one in the server’s HTML, which marks no other', () => {
    expect(open(null)).toEqual({ current: ['semifinals'], pressed: ['semifinals'], scrolled: [] });
  });

  it('is the current one for an address that names a section of the page, which it leaves to the browser', () => {
    expect(open('#scval')).toEqual({ current: ['semifinals'], pressed: ['semifinals'], scrolled: [] });
  });

  it('is the round of the cell the address names, and the cell is put in the middle of the screen', () => {
    expect(open('#final-1')).toEqual({ current: ['final'], pressed: ['final'], scrolled: ['final-1 center'] });
  });
});

describe('the rules that hide a round (app/globals.css)', () => {
  const css = readFileSync(path.join(REPO, 'app', 'globals.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

  it('are one: on a narrow screen with JavaScript, a round that is not the current one', () => {
    const hiding = [...css.matchAll(/^.*\.sx-round(?![-\w])[^{}]*\{[^{}]*display:\s*none[^{}]*\}.*$/gm)].map((m) => m[0].trim());
    expect(hiding).toEqual([
      '@media screen and (width < 64rem) { [data-js] .sx-round:not([data-current]) { display: none; } }',
    ]);
  });
});
