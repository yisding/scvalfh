/**
 * The phone bar's More sheet (src/site/shell/MoreMenu.tsx; DESIGN §33): a press that opens no page closes the sheet, on
 * the row of the page the reader is on and on a preference. The route does not change there, so nothing else would.
 *
 * React's hooks are replaced by what they answer in a browser with a team pinned, so the component is called as a
 * function, and a press runs the handlers of the row's element and of every element around it.
 */
import { Children, isValidElement, type ReactElement, type ReactNode } from 'react';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

const page = vi.hoisted(() => ({ path: '/', sheet: { open: true, querySelector: () => null } }));

vi.mock('next/navigation', () => ({ usePathname: () => page.path }));
vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useRef: () => ({ current: page.sheet }),
  useEffect: () => {},
  useSyncExternalStore: (_subscribe: unknown, read: () => unknown) => read(),
}));

import { RegionSwitcher } from '../../../src/site/prefs/LeagueSwitcher';
import ThemeToggle from '../../../src/site/prefs/ThemeToggle';
import { PINNED_TEAM_KEY } from '../../../src/site/prefs/pinned-team-script';
import { MoreMenu } from '../../../src/site/shell/MoreMenu';

vi.stubGlobal('window', { localStorage: { getItem: (key: string) => (key === PINNED_TEAM_KEY ? 'north-high' : null) } });
afterAll(() => vi.unstubAllGlobals());

type El = ReactElement<{ href?: string; children?: ReactNode; onClick?: (event: unknown) => void; 'aria-current'?: string }>;

/** The elements from the outermost one down to the first that `match` accepts, or null. */
function pathTo(node: ReactNode, match: (el: El) => boolean): El[] | null {
  for (const child of Children.toArray(node)) {
    if (!isValidElement(child)) continue;
    const el = child as El;
    const below = match(el) ? [] : pathTo(el.props.children, match);
    if (below) return [el, ...below];
  }
  return null;
}

/** Whether the sheet is still open after a press on what `match` finds while the reader is on `path`; `tag` is its tag. */
function openAfterPress(path: string, tag: 'a' | 'button', match: (el: El) => boolean): boolean {
  page.path = path;
  const menu = MoreMenu({
    lead: { href: '/club-season', label: 'Club season', exact: ['/'] },
    links: [{ href: '/jv', label: 'JV' }],
    teamNames: { 'north-high': 'North High' },
  });
  const pressed = pathTo(menu, match);
  if (!pressed) throw new Error('no such row');
  const matches: Readonly<Record<string, boolean>> = {
    '[aria-current=page]': pressed.at(-1)!.props['aria-current'] === 'page',
    button: tag === 'button',
  };
  const target = { closest: (selector: string) => (selector.split(',').some((part) => matches[part]) ? {} : null) };
  for (const el of pressed.reverse()) el.props.onClick?.({ target });
  return page.sheet.open;
}

const row = (href: string) => (el: El) => el.props.href === href;

describe('a press on a row of the More sheet', () => {
  beforeEach(() => {
    page.sheet.open = true;
  });

  it.each(['/club-season', '/teams/north-high', '/jv'])('closes the sheet on the row’s own page (%s)', (href) => {
    expect(openAfterPress(href, 'a', row(href))).toBe(false);
  });

  it.each([
    ['/standings', '/club-season'],
    ['/teams', '/teams/north-high'],
    ['/teams/north-high', '/jv'],
  ])('leaves it to the change of route anywhere else (on %s, the %s row)', (path, href) => {
    expect(openAfterPress(path, 'a', row(href))).toBe(true);
  });

  it.each([ThemeToggle, RegionSwitcher])('closes it on a preference, so the reader sees the page change', (control) => {
    expect(openAfterPress('/standings', 'button', (el) => el.type === control)).toBe(false);
  });
});
