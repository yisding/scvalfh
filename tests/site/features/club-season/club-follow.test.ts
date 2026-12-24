/**
 * Following club teams (src/site/features/club-season/follow; DESIGN §41.8): the pre-paint head script run for real in a
 * `node:vm` context against a fake `localStorage` and `<html>`, its agreement with `parseFollowList`, the list rules a
 * team with a former slug needs (every entry a season and a slug), the generated stylesheet, the Follow control's every
 * state rendered, and the pruning piece's gating.
 */
import vm from 'node:vm';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { describe, expect, it, vi } from 'vitest';

import { restoreBuild, stubBuild } from '../../../support/home-build';
import { stripTags } from '../../../support/render-async';
import { buildClubFollowCss } from '../../../../src/site/features/club-season/follow/follow-css';
import {
  aliasesOf,
  CLUB_FOLLOWS,
  clubFollowHeadScript,
  followEntry,
  isFollowing,
  pruneFollows,
  withFollow,
} from '../../../../src/site/features/club-season/follow/follow-script';
import { CLUB_YOUR_TEAMS_PATH } from '../../../../src/site/shared/clubs/club-season-paths';
import { FOLLOW_MAX, parseFollowList } from '../../../../src/site/prefs/follow-list';

const { key: CLUB_FOLLOW_KEY, attr: CLUB_FOLLOW_ATTR, restamp: CLUB_FOLLOW_RESTAMP, entry } = CLUB_FOLLOWS;
const parseClubFollows = (value: string | null | undefined) => parseFollowList(value, entry);

function run(stored: string | null | 'throws') {
  const attrs = new Map<string, string>();
  const listeners: Record<string, (e: { key: string | null }) => void> = {};
  const store = { value: stored };
  const win: Record<string, unknown> = {
    addEventListener: (type: string, fn: (e: { key: string | null }) => void) => void (listeners[type] = fn),
  };
  const ctx = {
    document: { documentElement: { setAttribute: (k: string, v: string) => attrs.set(k, v), removeAttribute: (k: string) => attrs.delete(k) } },
    localStorage: { getItem: () => (store.value === 'throws' ? (() => { throw new Error('blocked'); })() : store.value) },
    window: win,
  };
  vm.createContext(ctx);
  vm.runInContext(clubFollowHeadScript(), ctx);
  return { attrs, win, listeners, store };
}

describe('the club follow head script', () => {
  it('stamps the stored entries on <html>, and nothing when there are none', () => {
    expect(run('2025-26/g16aaa1nc 2026-27/premier-league-48211').attrs.get(CLUB_FOLLOW_ATTR)).toBe('2025-26/g16aaa1nc 2026-27/premier-league-48211');
    expect(run(null).attrs.has(CLUB_FOLLOW_ATTR)).toBe(false);
    expect(run('').attrs.has(CLUB_FOLLOW_ATTR)).toBe(false);
  });

  it('drops a bare slug (the first version’s form) and stamps nothing for a list of them, throwing nothing', () => {
    expect(run('g16aaa1nc').attrs.has(CLUB_FOLLOW_ATTR)).toBe(false);
    expect(run('g16aaa1nc 2025-26/g16bbb1nc').attrs.get(CLUB_FOLLOW_ATTR)).toBe('2025-26/g16bbb1nc');
    expect(parseClubFollows('g16aaa1nc power-league-12')).toEqual([]);
  });

  it('reads a stored value the way the hook does', () => {
    const cases = [
      '2025-26/a 2025-26/b 2025-26/a 2026-27/a',
      'ok 2025-26/ok BAD 2025-26/BAD x"y 2025-26/x"y z',
      ' 2025-26/a  2025-26/b ',
      Array.from({ length: FOLLOW_MAX + 5 }, (_, i) => `2025-26/t${i}`).join(' '),
      '<script>',
      '2025-26/a>b',
      '2025-26/',
      '/a',
      '25-26/a',
      '2025-26/a/b',
      '2025-26\\a',
      'g16aaa1nc',
    ];
    for (const value of cases) {
      const expected = parseClubFollows(value);
      expect(run(value).attrs.get(CLUB_FOLLOW_ATTR) ?? '', value).toBe(expected.join(' '));
    }
  });

  it('leaves the page unmarked and throws nothing when storage is blocked', () => {
    expect(run('throws').attrs.has(CLUB_FOLLOW_ATTR)).toBe(false);
  });

  it('leaves a restamp for the hook and restamps on another tab’s write to its key only', () => {
    const r = run('2025-26/a');
    expect(typeof r.win[CLUB_FOLLOW_RESTAMP]).toBe('function');
    r.store.value = '2025-26/a 2025-26/b';
    r.listeners.storage({ key: 'other' });
    expect(r.attrs.get(CLUB_FOLLOW_ATTR)).toBe('2025-26/a');
    r.listeners.storage({ key: CLUB_FOLLOW_KEY });
    expect(r.attrs.get(CLUB_FOLLOW_ATTR)).toBe('2025-26/a 2025-26/b');
    r.store.value = null;
    r.listeners.storage({ key: null });
    expect(r.attrs.has(CLUB_FOLLOW_ATTR)).toBe(false);
  });

  it('can never read as a closing tag, and stays small', () => {
    const script = clubFollowHeadScript();
    expect(script).not.toMatch(/<|<\/script/i);
    expect(script.length).toBeLessThan(700);
  });

  it('uses a key and an attribute the festival’s follow list does not', () => {
    expect(CLUB_FOLLOW_KEY).not.toBe('scvalfh.festivalTeams');
    expect(CLUB_FOLLOW_ATTR).not.toBe('data-fest-follow');
  });
});

describe('the follow list rules', () => {
  const team = { slug: 'g16aaa1nc', formerSlugs: ['power-league-12', 'power-league-9'] };
  const S = '2026-27';

  it('finds a team of a season by its current slug or any former one, in that season only', () => {
    expect(aliasesOf(S, team)).toEqual(['2026-27/g16aaa1nc', '2026-27/power-league-12', '2026-27/power-league-9']);
    expect(isFollowing(['x', '2026-27/power-league-12'], aliasesOf(S, team))).toBe(true);
    expect(isFollowing(['x'], aliasesOf(S, team))).toBe(false);
    // Last season's team with the same code is another team: its entry never finds this one.
    expect(isFollowing(['2025-26/g16aaa1nc'], aliasesOf(S, team))).toBe(false);
    expect(aliasesOf(S, { slug: 's' })).toEqual(['2026-27/s']);
  });

  it('refuses to make an entry of anything but a season and a slug', () => {
    expect(followEntry('2025-26', 'g16aaa1nc')).toBe('2025-26/g16aaa1nc');
    for (const [season, slug] of [['2025', 'a'], ['2025-26', 'A'], ['2025-26', 'a b'], ['2025-26', ''], ['2025-26', 'a"]'], ['2025-26', 'a/b']]) {
      expect(() => followEntry(season, slug), `${season} ${slug}`).toThrow();
    }
  });

  it('follows with the current entry, replacing a former one in place and touching no other entry, another season’s included', () => {
    expect(withFollow(['a', '2026-27/power-league-12', 'b'], aliasesOf(S, team), true)).toEqual(['a', '2026-27/g16aaa1nc', 'b']);
    expect(withFollow(['2025-26/g16aaa1nc'], aliasesOf(S, team), true)).toEqual(['2025-26/g16aaa1nc', '2026-27/g16aaa1nc']);
    expect(withFollow(['a', '2026-27/g16aaa1nc', 'b', '2026-27/power-league-9', '2025-26/g16aaa1nc'], aliasesOf(S, team), false)).toEqual(['a', 'b', '2025-26/g16aaa1nc']);
  });

  it('refuses a follow past the most, and allows one that replaces', () => {
    const full = Array.from({ length: FOLLOW_MAX }, (_, i) => `2026-27/t${i}`);
    expect(withFollow(full, aliasesOf(S, team), true)).toBeNull();
    expect(withFollow([...full.slice(1), '2026-27/power-league-9'], aliasesOf(S, team), true)).toHaveLength(FOLLOW_MAX);
  });
});

describe('the follow stylesheet', () => {
  const teams = [
    { entry: '2026-27/g16aaa1nc', aliases: ['2026-27/g16aaa1nc', '2026-27/power-league-12'] },
    { entry: '2026-27/power-league-7', aliases: ['2026-27/power-league-7'] },
  ];

  it('keys marks and cards off the stamped attribute, for the current entry and each former one', () => {
    const css = buildClubFollowCss(teams, { cards: true, empty: true });
    expect(css.startsWith('@layer base{')).toBe(true);
    expect(css).toContain(`[${CLUB_FOLLOW_ATTR}~="2026-27/g16aaa1nc"] [data-club-team="2026-27/g16aaa1nc"]`);
    expect(css).toContain(`[${CLUB_FOLLOW_ATTR}~="2026-27/power-league-12"] [data-club-card="2026-27/g16aaa1nc"]`);
    expect(css).toContain(`html[${CLUB_FOLLOW_ATTR}] [data-club-empty]{display:none!important}`);
  });

  it('quotes every value, and refuses one that is not a season and a slug', () => {
    expect(buildClubFollowCss([{ entry: '2025-26/9abc', aliases: ['2025-26/9abc'] }])).toContain('~="2025-26/9abc"');
    for (const bad of ['a b', 'a"]{}', 'A', '', 'a]', 'g16aaa1nc', '2025-26/a"]{}', '2025-26/a b']) {
      expect(() => buildClubFollowCss([{ entry: bad, aliases: [bad] }]), bad).toThrow();
    }
  });

  it('writes no card rules for a page that has no cards, and no marks rules without teams', () => {
    expect(buildClubFollowCss(teams)).not.toContain('data-club-card');
    expect(buildClubFollowCss([], { cards: true })).not.toContain('~=');
  });

  it('hides an empty state once anything is followed, with or without cards (the hub has none)', () => {
    // The first version wrote the empty state's rule only beside the cards, so the hub's sentence never left.
    for (const opts of [{ empty: true }, { empty: true, cards: true }, { marks: false, empty: true, yours: true }]) {
      expect(buildClubFollowCss([], opts), JSON.stringify(opts)).toContain(`html[${CLUB_FOLLOW_ATTR}] [data-club-empty]{display:none!important}`);
    }
    expect(buildClubFollowCss(teams, { cards: true })).not.toContain('data-club-empty');
  });

  it('shows the stale line for any stamped list and hides it again for a list holding one of the page’s entries', () => {
    const css = buildClubFollowCss(teams, { marks: false, cards: true, empty: true, stale: true });
    const show = css.indexOf(`[${CLUB_FOLLOW_ATTR}]{--sx-club-stale:block}`);
    const hide = css.indexOf(`[${CLUB_FOLLOW_ATTR}~="2026-27/power-league-12"],`);
    expect(show).toBeGreaterThan(0);
    // As specific as the rule that shows it, and later, so it wins; every alias of every team is in it.
    expect(hide).toBeGreaterThan(show);
    expect(css).toContain(`[${CLUB_FOLLOW_ATTR}~="2026-27/power-league-7"]{--sx-club-stale:none}`);
    expect(css).toContain('[data-club-stale][hidden]{display:var(--sx-club-stale,none)!important}');
    expect(css.match(/\{--sx-club-stale:none\}/g)).toHaveLength(1);
    expect(buildClubFollowCss(teams, { cards: true })).not.toContain('stale');
    // No team: shown for any list, never hidden.
    expect(buildClubFollowCss([], { stale: true })).not.toContain('--sx-club-stale:none');
  });
});

describe('the list a page with every team’s card leaves behind', () => {
  const cards = [
    { entry: '2026-27/g16aaa1nc', former: [] as string[] },
    { entry: '2026-27/g16bbb1nc', former: ['2026-27/power-league-12'] },
  ];

  it('keeps a current entry, rewrites a former one to its team’s current entry in place, and drops one no team has', () => {
    expect(pruneFollows(['2026-27/g16aaa1nc', '2026-27/gone-team', '2026-27/power-league-12'], cards)).toEqual(['2026-27/g16aaa1nc', '2026-27/g16bbb1nc']);
  });

  it('matches a former slug in its own season only, and drops a team of a season the build does not have', () => {
    expect(pruneFollows(['2025-26/power-league-12', '2025-26/g16aaa1nc', '2026-27/g16aaa1nc'], cards)).toEqual(['2026-27/g16aaa1nc']);
  });

  it('gives a team one slot when both its former and its current entry are stored', () => {
    expect(pruneFollows(['2026-27/power-league-12', '2026-27/g16aaa1nc', '2026-27/g16bbb1nc'], cards)).toEqual(['2026-27/g16bbb1nc', '2026-27/g16aaa1nc']);
  });

  it('frees the slots of teams a build no longer has, so they stop counting toward the most', () => {
    const stale = Array.from({ length: FOLLOW_MAX }, (_, i) => `2026-27/old-team-${i}`);
    const next = pruneFollows([...stale.slice(0, 39), '2026-27/g16aaa1nc'], cards)!;
    expect(next).toEqual(['2026-27/g16aaa1nc']);
    expect(withFollow(next, ['2026-27/g16bbb1nc', '2026-27/power-league-12'], true)).not.toBeNull();
  });

  it('changes nothing when every entry is a card’s entry, and never empties a list for a page with no card', () => {
    expect(pruneFollows(['2026-27/g16bbb1nc', '2026-27/g16aaa1nc'], cards)).toBeNull();
    expect(pruneFollows([], cards)).toBeNull();
    expect(pruneFollows(['2026-27/whatever'], [])).toBeNull();
  });
});

describe('the pruning piece’s gating (PruneFollows)', () => {
  const cards = [
    { entry: '2026-27/g16aaa1nc', former: [] as string[] },
    { entry: '2026-27/g16bbb1nc', former: [] as string[] },
  ];
  /** `stored` is the list in storage when the effect writes, whatever the page rendered with. */
  async function prune(over: { ready?: boolean; available?: boolean; stored?: string[]; replaced?: boolean }) {
    const { pruneOnPage } = await import('../../../../src/site/features/club-season/follow/PruneFollows');
    const writes: (readonly string[])[] = [];
    let read = 0;
    const wrote = pruneOnPage({
      ready: over.ready ?? true,
      available: over.available ?? true,
      cards: () => ((read += 1), cards),
      update: (change) => {
        const next = change(over.stored ?? ['2026-27/g16aaa1nc', '2026-27/gone']);
        if (next === null) return false;
        writes.push(next);
        return over.replaced ?? true;
      },
    });
    return { wrote, writes, read };
  }

  it('reads and writes nothing before the list has been read, or when storage is unavailable', async () => {
    expect(await prune({ ready: false })).toEqual({ wrote: false, writes: [], read: 0 });
    expect(await prune({ available: false })).toEqual({ wrote: false, writes: [], read: 0 });
  });

  it('writes the pruned list once ready, and nothing when the list needs no change', async () => {
    expect(await prune({})).toEqual({ wrote: true, writes: [['2026-27/g16aaa1nc']], read: 1 });
    expect(await prune({ stored: ['2026-27/g16aaa1nc'] })).toEqual({ wrote: false, writes: [], read: 1 });
    // A write the browser refuses is reported as not written.
    expect((await prune({ replaced: false })).wrote).toBe(false);
  });

  it('prunes the list as stored when it writes, so a follow another tab stored after the render is kept', async () => {
    const { updateFollows } = await import('../../../../src/site/features/club-season/follow/use-club-follows');
    const { pruneOnPage } = await import('../../../../src/site/features/club-season/follow/PruneFollows');
    const store = new Map<string, string>();
    vi.stubGlobal('window', {
      localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) },
      dispatchEvent: () => true,
    });
    vi.stubGlobal('document', { documentElement: { setAttribute: () => {}, removeAttribute: () => {} } });
    try {
      // The page rendered with ['…aaa', '…gone']; before its effect ran, another tab followed '…bbb' (and stored a bare slug).
      store.set(CLUB_FOLLOW_KEY, '2026-27/g16aaa1nc 2026-27/gone 2026-27/g16bbb1nc g16ccc1nc');
      expect(pruneOnPage({ ready: true, available: true, cards: () => cards, update: updateFollows })).toBe(true);
      expect(store.get(CLUB_FOLLOW_KEY)).toBe('2026-27/g16aaa1nc 2026-27/g16bbb1nc');
      // Nothing to prune in what is stored: no write.
      expect(pruneOnPage({ ready: true, available: true, cards: () => cards, update: updateFollows })).toBe(false);
      expect(store.get(CLUB_FOLLOW_KEY)).toBe('2026-27/g16aaa1nc 2026-27/g16bbb1nc');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('changes nothing, and does not ask for a change, when storage cannot be read where it writes', async () => {
    const { updateFollows } = await import('../../../../src/site/features/club-season/follow/use-club-follows');
    vi.stubGlobal('window', {
      localStorage: { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); }, removeItem: () => {} },
      dispatchEvent: () => true,
    });
    try {
      const change = vi.fn(() => ['2026-27/g16aaa1nc']);
      expect(updateFollows(change)).toBe(false);
      expect(change).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('the Follow control, every state rendered (FollowTeamView)', () => {
  const aliases = ['2026-27/g16aaa1nc', '2026-27/power-league-12'];
  async function html(state: { follows?: string[]; ready?: boolean; available?: boolean; full?: boolean; failed?: boolean }) {
    const { FollowTeamView } = await import('../../../../src/site/features/club-season/follow/FollowTeamButton');
    return renderToStaticMarkup(
      createElement(FollowTeamView, {
        aliases,
        name: 'Alpha 16',
        follows: state.follows ?? [],
        ready: state.ready ?? true,
        available: state.available ?? true,
        full: state.full ?? false,
        failed: state.failed ?? false,
        onToggle: () => {},
      }),
    );
  }
  const text = (h: string) => stripTags(h).replace(/&#x27;/g, '’').replace(/\s+/g, ' ').trim();
  const buttons = (h: string) => h.match(/<button[^>]*>[\s\S]*?<\/button>/g) ?? [];

  it('is one button, "Follow — <team>, saved in this browser only", until the team is followed', async () => {
    const h = await html({});
    expect(buttons(h)).toHaveLength(1);
    expect(text(buttons(h)[0] ?? '')).toBe('Follow — Alpha 16, saved in this browser only');
    expect(h).not.toContain('aria-pressed');
    expect(h).not.toContain('Following');
    expect(h).not.toMatch(/<button[^>]*disabled/);
  });

  it('says "Following" beside one button, "Unfollow — <team>", once followed, under a former slug’s entry too', async () => {
    for (const follows of [['2026-27/g16aaa1nc'], ['x', '2026-27/power-league-12']]) {
      const h = await html({ follows });
      expect(buttons(h)).toHaveLength(1);
      expect(text(buttons(h)[0] ?? '')).toBe('Unfollow — Alpha 16');
      expect(text(h)).toMatch(/^Following\s*Unfollow — Alpha 16$/);
    }
    // Last season's team of the same code is not this one.
    expect(text(buttons(await html({ follows: ['2025-26/g16aaa1nc'] }))[0] ?? '')).toMatch(/^Follow —/);
  });

  it('is invisible, and says no state, until the stored list has been read', async () => {
    const h = await html({ ready: false, follows: ['2026-27/g16aaa1nc'] });
    expect(buttons(h)).toHaveLength(1);
    expect(buttons(h)[0] ?? '').toMatch(/class="[^"]*\binvisible\b/);
    expect(text(h)).not.toContain('Following');
  });

  it('is one sentence and no button when storage is unavailable', async () => {
    const h = await html({ available: false });
    expect(buttons(h)).toHaveLength(0);
    expect(text(h)).toBe('This browser is not saving followed teams.');
  });

  it('says a refused write in a status line, keeping the button', async () => {
    const h = await html({ failed: true });
    expect(buttons(h)).toHaveLength(1);
    expect(h).toMatch(/<span role="status"[^>]*>This browser did not save that\./);
  });

  it('with the list full, disables Follow and links "Your teams", where every followed team is listed', async () => {
    const h = await html({ full: true });
    expect(buttons(h)[0] ?? '').toMatch(/<button[^>]*disabled=""/);
    expect(text(h)).toContain(`You follow ${FOLLOW_MAX} teams, the most this browser keeps. To follow this one, unfollow another from its page; Your teams lists them.`);
    expect(h).toContain(`href="${CLUB_YOUR_TEAMS_PATH}"`);
    // A followed team's Unfollow is never disabled by a full list, and says nothing of it.
    const on = await html({ full: true, follows: ['2026-27/g16aaa1nc'] });
    expect(buttons(on)[0] ?? '').not.toMatch(/disabled/);
    expect(on).not.toContain(CLUB_YOUR_TEAMS_PATH);
  });
});

describe('the follow limits and the build’s head scripts', () => {
  it('keeps at most 40 teams', () => {
    expect(FOLLOW_MAX).toBe(40);
    expect(parseClubFollows(Array.from({ length: 60 }, (_, i) => `2025-26/t${i}`).join(' '))).toHaveLength(40);
  });

  it('has no build with both the festival and the club league (the root layout carries one of the two head scripts)', async () => {
    try {
      for (const sport of ['field-hockey', 'soccer', 'basketball', 'volleyball', 'val-soccer'] as const) {
        stubBuild(sport);
        vi.resetModules();
        const { SPORT_FEATURES } = await import('../../../../src/catalog/sports/features');
        expect(SPORT_FEATURES.festival && SPORT_FEATURES.clubLeague, sport).toBe(false);
      }
    } finally {
      restoreBuild();
      vi.resetModules();
    }
  });

  it('shows the hub’s link and the day page’s block only once something is followed', () => {
    const css = buildClubFollowCss([], { marks: false, yours: true });
    expect(css).toBe(`@layer base{html[${CLUB_FOLLOW_ATTR}] [data-club-yours]{display:block!important}}`);
  });
});
