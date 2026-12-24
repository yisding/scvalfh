/**
 * The hub's league blocks and the day page's view on files built in memory (src/site/features/club-season/league/hub-view.ts,
 * your-teams-view.ts, day-view.ts; DESIGN §41.7, §41.9): the three states the plan asks for ("no public results yet", between days, a day in
 * progress), a finished league, two events on one day, a team followed by a former slug, a withheld round wherever its
 * matches fall, two seasons whose teams share a code, and a team whose club slug has no record. Structural only.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { restoreBuild, stubBuild } from '../../../support/home-build';
import { stripTags } from '../../../support/render-async';
import { buildDayFile, entryOf } from '../../../support/ncva-day-file';

type Hub = typeof import('../../../../src/site/features/club-season/league/hub-view');
type Yours = typeof import('../../../../src/site/features/club-season/league/your-teams-view');
type Day = typeof import('../../../../src/site/features/club-season/league/day-view');

describe('the hub and the day page, from files built in memory', () => {
  let hub: Hub;
  let yours: Yours;
  let day: Day;

  beforeAll(async () => {
    stubBuild('volleyball');
    hub = await import('../../../../src/site/features/club-season/league/hub-view');
    yours = await import('../../../../src/site/features/club-season/league/your-teams-view');
    day = await import('../../../../src/site/features/club-season/league/day-view');
  });
  afterAll(restoreBuild);

  const matches = [
    { start: '2027-01-09T17:00:00Z', one: 11, two: 12, scored: true },
    { start: '2027-01-23T17:00:00Z', one: 11, two: 13, scored: true },
  ];
  const read = (fetchedAt: string, over: Record<string, unknown> = {}) => entryOf(buildDayFile({ matches, fetchedAt, ...over }));

  it('says "no public results yet" and shows no day link when the NCVA has published nothing', () => {
    const block = hub.hubLeague(entryOf(buildDayFile({ matches, resultsPublic: false, fetchedAt: '2027-01-05T20:00:00Z' })));
    expect(block.state).toBe('no-results');
    expect(block.status).toContain('the NCVA had not made this league’s results public');
    expect(block.days).toEqual([]);
    expect(block.ageGroups.every((a) => a.top.length === 0)).toBe(true);
  });

  it('between days: names the day just played and the next, and marks nothing live', () => {
    const block = hub.hubLeague(read('2027-01-15T20:00:00Z'));
    expect(block.state).toBe('between');
    expect(block.focus.map((f) => f.day.day)).toEqual(expect.arrayContaining(['2027-01-09', '2027-01-23']));
    expect(JSON.stringify(block)).not.toMatch(/\blive\b/i);
  });

  it('on a day of play: says so without a "Live" mark, and links the day', () => {
    const block = hub.hubLeague(read('2027-01-09T22:00:00Z'));
    expect(block.state).toBe('day-of-play');
    expect(block.focus.some((f) => f.day.day === '2027-01-09' && f.day.href !== null)).toBe(true);
    expect(JSON.stringify(block)).not.toMatch(/\blive\b/i);
  });

  it('finished: links every day with a page and offers no next day', () => {
    const block = hub.hubLeague(read('2027-02-02T20:00:00Z'));
    expect(block.state).toBe('finished');
    expect(block.days.map((d) => d.day)).toEqual(['2027-01-09', '2027-01-23']);
    expect(block.days.every((d) => d.href !== null)).toBe(true);
    expect(block.focus.every((f) => !/next/i.test(f.label))).toBe(true);
  });

  it('gives a team the next day as of the file’s read, else its last', () => {
    expect(yours.teamDayFor(['2027-01-09', '2027-01-23'], '2027-01-15')).toEqual({ label: 'Next day of play when read', day: '2027-01-23' });
    // The read day itself: the read may be in the middle of it, so it is the day of play when read, not the next one.
    expect(yours.teamDayFor(['2027-01-09', '2027-01-23'], '2027-01-23')).toEqual({ label: 'Day of play when read', day: '2027-01-23' });
    expect(yours.teamDayFor(['2027-01-09', '2027-01-23'], '2027-01-09')).toEqual({ label: 'Day of play when read', day: '2027-01-09' });
    expect(yours.teamDayFor(['2027-01-09'], '2027-02-01')).toEqual({ label: 'Most recent day of play when read', day: '2027-01-09' });
    expect(yours.teamDayFor([], '2027-02-01')).toBeNull();
  });

  it('gives a card on the read day "Day of play when read"', () => {
    const card = yours.hubFollow([read('2027-01-23T19:00:00Z')]).cards.find((c) => c.slug === 'g16aaa1nc')!;
    expect(card.day).toMatchObject({ label: 'Day of play when read', link: { day: '2027-01-23' } });
  });

  it('holds a hidden card for each team with a page and the entries a team is followed by, former ones included', () => {
    const follow = yours.hubFollow([read('2027-01-15T20:00:00Z')]);
    expect(follow.cards.map((c) => c.slug)).toEqual(['g16aaa1nc', 'g16bbb1nc']);
    expect(follow.cards.map((c) => c.entry)).toEqual(['2026-27/g16aaa1nc', '2026-27/g16bbb1nc']);
    expect(follow.teams.find((t) => t.entry === '2026-27/g16bbb1nc')!.aliases).toEqual(['2026-27/g16bbb1nc', '2026-27/power-league-12']);
    expect(follow.cards.find((c) => c.slug === 'g16bbb1nc')!.former).toEqual(['2026-27/power-league-12']);
    expect(follow.cards.find((c) => c.slug === 'g16aaa1nc')!.former).toEqual([]);
    expect(follow.cards.every((c) => c.href.startsWith('/clubs/'))).toBe(true);
  });

  it('puts two events played on one day on one page, each in its own section, with a team once', () => {
    const a = entryOf(buildDayFile({ matches: [{ start: '2027-01-09T17:00:00Z', one: 11, two: 13 }] }));
    const b = entryOf(buildDayFile({ key: 'premier-league', matches: [{ start: '2027-01-09T18:00:00Z', one: 11, two: 12 }], fetchedAt: '2027-01-09T19:00:00Z' }), { title: 'Boys Premier League' });
    const view = day.dayViewOf([a, b], '2026-27', '2027-01-09')!;
    expect(view).not.toBeNull();
    expect(view.events).toHaveLength(2);
    expect(view.matchCount).toBe(2);
    expect(view.teams.filter((t) => t.slug === 'g16aaa1nc')).toHaveLength(1);
    // The stamp is the older read: 19:00Z on the 9th (11:00 AM PT), not the default 20:00Z on the 14th.
    expect(view.stamp).toContain('Jan 9, 2027, 11:00 AM PT');
    expect(day.playDaysOf([a, b])).toEqual(['2027-01-09']);
  });

  it('gives one hub card a team and season when two events hold it, and a day only of a shown match', () => {
    const a = entryOf(buildDayFile({ matches: [{ start: '2027-01-09T17:00:00Z', one: 11, two: 12, scored: true }] }));
    const b = entryOf(buildDayFile({ key: 'premier-league', matches: [{ start: '2027-01-23T18:00:00Z', one: 11, two: 13 }] }), { title: 'Boys Premier League' });
    const follow = yours.hubFollow([a, b]);
    expect(follow.cards.map((c) => c.slug)).toEqual(['g16aaa1nc', 'g16bbb1nc']);
    const alpha = follow.cards[0];
    expect(alpha.day?.link.href).toBe('/club-season/2026-27/day/2027-01-23');
    expect(alpha.href).toBe('/clubs/mountain-view-volleyball-club/2026-27/g16aaa1nc');
    expect(JSON.stringify(follow)).not.toMatch(/Place \d/);
    // A team whose only match is in a hidden round has no day on its card.
    const hidden = entryOf(buildDayFile({ hideRound2: true, matches: [{ start: '2027-01-09T17:00:00Z', one: 13, two: 12, pool: 302 }] }));
    expect(yours.hubFollow([hidden]).cards.every((c) => c.day === null)).toBe(true);
  });

  it('prints a set with a side over 99 as mistyped at the source on a day page', () => {
    const entry = entryOf(buildDayFile({ matches: [{ start: '2027-01-09T17:00:00Z', one: 11, two: 12, scored: true, points: [[200, 25], [25, 18]] }] }));
    const row = day.dayViewOf([entry], '2026-27', '2027-01-09')!.events[0].ageGroups[0].sites[0].matches[0];
    expect(row.points).toMatch(/mistyped at the source/);
    expect(row.points).toContain('25-18');
  });

  it('has no page for a day with no match, or for a day of another season', () => {
    const entry = read('2027-01-15T20:00:00Z');
    expect(day.dayViewOf([entry], '2026-27', '2027-01-10')).toBeNull();
    expect(day.dayViewOf([entry], '2026-27', '2027-01-09')).not.toBeNull();
  });

  // ---- review findings: what the hub says is true whenever it is read, and names nothing withheld

  const TIME_RELATIVE = /\b(now|yet|ahead|today|tomorrow|soon|upcoming|currently|live)\b/i;
  const everyWord = (b: ReturnType<Hub['hubLeague']>) =>
    [b.status, b.emptyNote ?? '', ...b.focus.map((f) => f.label)].join(' | ');

  it('S7: says nothing that depends on the reader’s clock, in any state', () => {
    const reads = { before: '2027-01-02T20:00:00Z', 'day-of-play': '2027-01-09T22:00:00Z', between: '2027-01-15T20:00:00Z', finished: '2027-02-02T20:00:00Z' };
    for (const [state, at] of Object.entries(reads)) {
      const b = hub.hubLeague(read(at));
      expect(b.state).toBe(state);
      expect(everyWord(b), state).not.toMatch(TIME_RELATIVE);
      expect(b.status, state).toMatch(/when the scores were (last )?read|First day of play|Last day of play/i);
      for (const f of b.focus) expect(f.label, `${state}: ${f.label}`).toMatch(/ when read$|^First day of play$|^Last day of play$/);
    }
    const off = hub.hubLeague(entryOf(buildDayFile({ matches, resultsPublic: false, fetchedAt: '2027-01-05T20:00:00Z' })));
    expect(everyWord(off)).not.toMatch(TIME_RELATIVE);
  });

  it('S2: says no match was posted, not that the NCVA has not made results public, when the flag is on and nothing is posted', () => {
    const none = hub.hubLeague(entryOf(buildDayFile({ matches: [], listed: ['2027-01-09', '2027-01-23'], fetchedAt: '2027-01-05T20:00:00Z' })));
    expect(none.state).toBe('no-results');
    expect(none.status).toContain('no match had been posted');
    expect(none.status).not.toMatch(/not made/i);
    // Every round withheld, the flag on: neither untrue sentence. (The file's first round is public by default; it is
    // withheld here. With it public, the first version said "no round's results were public" of this file: untrue.)
    const all = buildDayFile({ hideRound2: true, matches: [{ start: '2027-01-09T17:00:00Z', one: 11, two: 12, pool: 302 }], fetchedAt: '2027-01-15T20:00:00Z' });
    all.rounds[0].resultsPublic = false;
    const hidden = hub.hubLeague(entryOf(all));
    expect(hidden.state).toBe('no-results');
    expect(hidden.status).toContain('no round’s results were public');
    expect(hidden.status).not.toMatch(/not made|no match had been posted/i);
    // The flag off keeps its own sentence.
    expect(hub.hubLeague(entryOf(buildDayFile({ matches, resultsPublic: false }))).status).toContain('not made this league’s results public');
  });

  it('S1: a league past its shown days with a later day withheld is "partial": not finished, nothing ahead', () => {
    const entry = entryOf(buildDayFile({ hideRound2: true, matches: [{ start: '2027-01-09T17:00:00Z', one: 11, two: 12, scored: true }, { start: '2027-01-23T17:00:00Z', one: 11, two: 12, pool: 302 }], fetchedAt: '2027-02-02T20:00:00Z' }));
    const b = hub.hubLeague(entry);
    expect(b.state).toBe('partial');
    expect(b.status).not.toMatch(/finished/i);
    expect(b.focus.map((f) => f.label)).toEqual(['Most recent day of play when read']);
    expect(b.upcoming).toEqual([]);
    expect(JSON.stringify(b)).not.toMatch(/Final standings|2027-01-23|Jan 23/);
  });

  it('M1: a day of withheld rounds is named nowhere in the block, past or ahead of the read', () => {
    for (const fetchedAt of ['2027-01-12T20:00:00Z', '2027-01-30T20:00:00Z']) {
      const entry = entryOf(buildDayFile({ hideRound2: true, fetchedAt, matches: [{ start: '2027-01-09T17:00:00Z', one: 11, two: 12, scored: true }, { start: '2027-01-23T17:00:00Z', one: 11, two: 12, pool: 302 }] }));
      const b = hub.hubLeague(entry);
      const all = JSON.stringify(b);
      expect(all, fetchedAt).not.toMatch(/2027-01-23|Jan 23|Saturday, January 23/);
      expect(b.emptyNote, fetchedAt).toBeNull();
      expect(b.upcoming, fetchedAt).toEqual([]);
      expect(b.dates, fetchedAt).not.toMatch(/23/);
    }
  });

  it('S5: the follow list holds at most 40 teams', async () => {
    expect((await import('../../../../src/site/features/club-season/follow/follow-script')).CLUB_FOLLOW_MAX).toBe(40);
  });

  it('B1: a day page says nothing of a hidden round, not that it exists nor how many matches it holds', () => {
    const entry = entryOf(buildDayFile({ hideRound2: true, matches: [{ start: '2027-01-09T17:00:00Z', one: 11, two: 12, scored: true }, { start: '2027-01-09T18:00:00Z', one: 11, two: 12, pool: 302 }, { start: '2027-01-09T19:00:00Z', one: 11, two: 13, pool: 302 }] }));
    const view = day.dayViewOf([entry], '2026-27', '2027-01-09')!;
    expect(view.events[0]).not.toHaveProperty('hiddenNote');
    expect(JSON.stringify(view)).not.toMatch(/not shown|not made public|results the NCVA|2 matches/i);
    expect(view.events[0].counts).toBe('1 of 1 match');
  });

  it('S6/S8: the hub’s "Your teams" block holds no card, and the page that has them says nothing a stylesheet could not undo', async () => {
    const { renderToStaticMarkup } = await import('react-dom/server');
    const { createElement } = await import('react');
    const parts = await import('../../../../src/site/features/club-season/league/HubParts');
    const html = renderToStaticMarkup(createElement(parts.HubYourTeams));
    expect(html).not.toContain('data-club-card');
    expect(html).toContain('data-club-yours');
    expect(html).toContain('href="/club-season/your-teams"');
    expect(html).toContain('html[data-club-follow] [data-club-yours]{display:block!important}');
    // Once anything is followed the sentence on how to follow gives way to the link (the first version never hid it).
    expect(html).toContain('<p data-club-empty=""');
    expect(html).toContain('html[data-club-follow] [data-club-empty]{display:none!important}');
    expect(html.length).toBeLessThan(1500);
  });

  // ---- the second review's findings

  it('a withheld round: the same block and the same day pages wherever its matches fall, and never "finished"', () => {
    const shown = [
      { start: '2027-03-13T17:00:00Z', one: 11, two: 12, scored: true },
      { start: '2027-03-14T17:00:00Z', one: 11, two: 13, scored: true },
    ];
    const layouts = {
      // The withheld round's match on a day that also has a shown match (the first version said "finished" here).
      mixed: [...shown, { start: '2027-03-14T19:00:00Z', one: 11, two: 12, pool: 302 as const }],
      later: [...shown, { start: '2027-03-15T19:00:00Z', one: 11, two: 12, pool: 302 as const }],
      earlier: [...shown, { start: '2027-03-12T19:00:00Z', one: 11, two: 12, pool: 302 as const }],
      // The round exists and has no match at all.
      none: shown,
    };
    for (const fetchedAt of ['2027-03-10T20:00:00Z', '2027-03-13T20:00:00Z', '2027-03-20T20:00:00Z']) {
      // The shown matches come first in every layout, so they have the same ids and labels in each.
      const build = (m: typeof layouts.mixed) => entryOf(buildDayFile({ hideRound2: true, fetchedAt, matches: m }));
      const blocks = Object.fromEntries(Object.entries(layouts).map(([k, m]) => [k, hub.hubLeague(build(m))]));
      for (const k of ['later', 'earlier', 'none']) expect(blocks[k], `${k} ${fetchedAt}`).toEqual(blocks.mixed);
      const b = blocks.mixed;
      expect(b.state, fetchedAt).not.toBe('finished');
      expect(b.status, fetchedAt).not.toMatch(/finished/i);
      expect(b.status, fetchedAt).toContain('The NCVA had not made every round’s results public');
      expect(JSON.stringify(b), fetchedAt).not.toMatch(/Final standings|2027-03-12|2027-03-15|Mar 12|Mar 15/);
      for (const date of ['2027-03-13', '2027-03-14']) {
        const views = Object.entries(layouts).map(([k, m]) => [k, day.dayViewOf([build(m)], '2026-27', date)] as const);
        for (const [k, v] of views) expect(v, `${k} ${date}`).toEqual(views[0][1]);
      }
    }
    expect(hub.hubLeague(entryOf(buildDayFile({ hideRound2: true, fetchedAt: '2027-03-20T20:00:00Z', matches: layouts.mixed }))).state).toBe('partial');
    // Before the first shown day, a withheld round may have played already: the block does not call the day the first.
    const before = hub.hubLeague(entryOf(buildDayFile({ hideRound2: true, fetchedAt: '2027-03-10T20:00:00Z', matches: layouts.mixed })));
    expect(before.state).toBe('before');
    expect(before.focus.map((f) => f.label)).toEqual(['First day with public results when read']);
    expect(before.status).not.toMatch(/first day of play/i);
  });

  it('a withheld round with nothing posted in the public ones says neither that no round is public nor that nothing was posted', () => {
    const b = hub.hubLeague(entryOf(buildDayFile({ hideRound2: true, fetchedAt: '2027-03-20T20:00:00Z', matches: [{ start: '2027-03-14T19:00:00Z', one: 11, two: 12, pool: 302 }] })));
    expect(b.state).toBe('no-results');
    expect(b.status).toContain('no match of a round with public results had been posted');
    expect(b.status).not.toMatch(/no round’s results were public|no match had been posted/);
  });

  it('two seasons whose teams share a code: one follow reveals one card and marks one team, and every card key is unique', async () => {
    const { buildClubFollowCss } = await import('../../../../src/site/features/club-season/follow/follow-css');
    const last = entryOf(buildDayFile({ season: '2025-26', fetchedAt: '2026-03-14T20:00:00Z', matches: [{ start: '2026-03-07T17:00:00Z', one: 11, two: 12, scored: true }] }));
    const next = entryOf(buildDayFile({ season: '2026-27', matches: [{ start: '2027-03-13T17:00:00Z', one: 11, two: 12, scored: true }] }));
    const follow = yours.hubFollow([last, next]);
    const entries = follow.cards.map((c) => c.entry);
    expect(new Set(entries).size).toBe(entries.length);
    expect(follow.cards.filter((c) => c.slug === 'g16aaa1nc').map((c) => c.entry).sort()).toEqual(['2025-26/g16aaa1nc', '2026-27/g16aaa1nc']);
    // What a stylesheet reveals for a stamp: the hook values whose selector's `~=` word is in the stamp.
    const revealed = (css: string, hook: string, stamp: string[]) =>
      [...css.matchAll(new RegExp(`\\[data-club-follow~="([^"]+)"\\] \\[${hook}="([^"]+)"\\]`, 'g'))].filter((m) => stamp.includes(m[1])).map((m) => m[2]);
    const cardsCss = buildClubFollowCss(follow.teams, { marks: false, cards: true });
    expect(revealed(cardsCss, 'data-club-card', ['2025-26/g16aaa1nc'])).toEqual(['2025-26/g16aaa1nc']);
    // On this season's day page, last season's follow marks no one; this season's marks its team.
    const today = day.dayViewOf([next], '2026-27', '2027-03-13')!;
    const dayCss = buildClubFollowCss(today.follow, { marks: true, cards: true, yours: true });
    expect(revealed(dayCss, 'data-club-team', ['2025-26/g16aaa1nc'])).toEqual([]);
    expect(revealed(dayCss, 'data-club-card', ['2025-26/g16aaa1nc'])).toEqual([]);
    expect(revealed(dayCss, 'data-club-team', ['2026-27/g16aaa1nc'])).toEqual(['2026-27/g16aaa1nc']);
    const row = today.events[0].ageGroups[0].sites[0].matches[0];
    expect(row.sides.map((x) => x.team?.follow)).toEqual(['2026-27/g16aaa1nc', '2026-27/g16bbb1nc']);
    expect(today.teams.map((t) => t.entry)).toEqual(['2026-27/g16aaa1nc', '2026-27/g16bbb1nc']);
  });

  it('a team whose club slug has no record: no card, not local on a day page, and the prerender gate counts the same', async () => {
    const f = buildDayFile({ matches: [{ start: '2027-03-13T17:00:00Z', one: 11, two: 13, scored: true }, { start: '2027-03-13T18:00:00Z', one: 13, two: 14, scored: true }] });
    (f.teams.find((t) => t.slug === 'g16ccc1nc') as { clubSlug: string | null }).clubSlug = 'no-such-club';
    const e = entryOf(f);
    const cards = yours.hubFollow([e]).cards;
    expect(cards.map((c) => c.slug)).toEqual(['g16aaa1nc', 'g16bbb1nc']);
    expect(cards.every((c) => typeof c.href === 'string' && c.href.startsWith('/clubs/'))).toBe(true);
    const v = day.dayViewOf([e], '2026-27', '2027-03-13')!;
    expect(v.teams.map((t) => t.slug)).toEqual(['g16aaa1nc']);
    expect(v.matchCount).toBe(1);
    expect(v.events[0].counts).toBe('1 of 2 matches');
    // The gate's day check: the page that says one match holds its data; it would have asked for two.
    const { checkLeaguePages } = await import('../../../../scripts/checks/lib/prerender-expectations');
    const { pointsWords } = await import('../../../../src/domain/club-season/club-season');
    const failures: string[] = [];
    const page = 'club-season/2026-27/day/2027-03-13';
    const html = `Scores as of Mar 14 · 1 match of local clubs’ teams · ${pointsWords(f.matches[0].points)}`;
    const checked = checkLeaguePages([e], (p) => (p === page ? html : null), (m) => failures.push(m));
    expect(failures).toEqual([]);
    expect(checked).toBe(1);
  });

  // ---- the pull request's review (2026-12-12)

  it('links the age groups of every shown match of the day, a day with no local match included, and never a withheld round’s', () => {
    // Gamma 16 and Delta 16 have no page: the 9th's one shown match is not local, and its age group is still linked.
    const entry = entryOf(buildDayFile({ hideRound2: true, matches: [{ start: '2027-01-09T17:00:00Z', one: 13, two: 14, scored: true }, { start: '2027-01-09T18:00:00Z', one: 11, two: 12, pool: 302 }, { start: '2027-01-10T17:00:00Z', one: 11, two: 12, scored: true }, { start: '2027-01-11T18:00:00Z', one: 13, two: 14, pool: 302 }] }));
    const e = day.dayViewOf([entry], '2026-27', '2027-01-09')!.events[0];
    // The same age group's link as on a day with a local match, where its heading links the same page.
    const local = day.dayViewOf([entry], '2026-27', '2027-01-10')!.events[0];
    expect(local.ageGroupLinks).toEqual([{ name: local.ageGroups[0].title, href: local.ageGroups[0].href }]);
    expect(e.ageGroups).toEqual([]);
    expect(e.counts).toBe('0 of 1 match');
    expect(e.ageGroupLinks).toEqual(local.ageGroupLinks);
    expect(e.note).toBe('No match of a team with a page on this site. Every match of an age group is on its page and its rounds’ pages.');
    // A day whose only match is of a withheld round has no page, so nothing links from it.
    expect(day.dayViewOf([entry], '2026-27', '2027-01-11')).toBeNull();
    // An age group whose one round is withheld is not linked from a day it plays, beside an age group that is shown.
    const two = (second: 'public' | 'withheld') =>
      day.dayViewOf(
        [entryOf(buildDayFile({ second, matches: [{ start: '2027-01-09T17:00:00Z', one: 13, two: 14, scored: true }, { start: '2027-01-09T18:00:00Z', one: 15, two: 16, pool: 303 }] }))],
        '2026-27',
        '2027-01-09',
      )!.events[0];
    expect(two('public').ageGroupLinks.map((l) => l.name)).toEqual([local.ageGroupLinks[0].name, expect.stringContaining('17')]);
    expect(two('public').counts).toBe('0 of 2 matches');
    expect(two('withheld').ageGroupLinks).toEqual(local.ageGroupLinks);
    expect(two('withheld').counts).toBe('0 of 1 match');
  });

  it('marks a team followed under a former slug of any event of the season on a day page, not only the event it plays that day', async () => {
    const { buildClubFollowCss } = await import('../../../../src/site/features/club-season/follow/follow-css');
    // Beta 16 plays the Power League on the 9th and the Premier League only on the 23rd; each event gave it a former slug.
    const a = entryOf(buildDayFile({ matches: [{ start: '2027-01-09T17:00:00Z', one: 11, two: 12, scored: true }] }));
    const b = entryOf(buildDayFile({ key: 'premier-league', idBase: 2000, matches: [{ start: '2027-01-23T18:00:00Z', one: 12, two: 13 }] }), { title: 'Boys Premier League' });
    const view = day.dayViewOf([a, b], '2026-27', '2027-01-09')!;
    const beta = view.follow.find((t) => t.entry === '2026-27/g16bbb1nc')!;
    expect(beta.aliases).toEqual(['2026-27/g16bbb1nc', '2026-27/power-league-12', '2026-27/premier-league-12']);
    // The team page's and the followed teams' page's aliases are the same.
    expect(yours.hubFollow([a, b]).teams.find((t) => t.entry === '2026-27/g16bbb1nc')!.aliases.slice().sort()).toEqual([...beta.aliases].sort());
    const css = buildClubFollowCss(view.follow, { marks: true, cards: true, yours: true });
    expect(css).toContain('[data-club-follow~="2026-27/premier-league-12"] [data-club-card="2026-27/g16bbb1nc"]');
    expect(css).toContain('[data-club-follow~="2026-27/premier-league-12"] [data-club-team="2026-27/g16bbb1nc"]');
  });

  it('says on a followed team’s card the read its words are anchored to when it is not the stamp’s', () => {
    const last = entryOf(buildDayFile({ season: '2025-26', fetchedAt: '2026-03-14T20:00:00Z', matches: [{ start: '2026-03-07T17:00:00Z', one: 11, two: 12, scored: true }] }));
    const next = entryOf(buildDayFile({ season: '2026-27', fetchedAt: '2027-01-05T20:00:00Z', matches: [{ start: '2027-01-09T17:00:00Z', one: 11, two: 12 }] }));
    const view = yours.yourTeamsView([last, next])!;
    // The stamp is the older read.
    expect(view.stamp).toContain('Mar 14, 2026');
    const card = (entry: string) => view.cards.find((c) => c.entry === entry)!.day!;
    // The cards were read on two days, so each names its own, the stamp's included: no card is left to be read as its neighbour's.
    expect(card('2025-26/g16aaa1nc').label).toBe('Most recent day of play when read on Mar 14, 2026:');
    expect(card('2026-27/g16aaa1nc').label).toBe('Next day of play when read on Jan 5, 2027:');
    expect(card('2026-27/g16aaa1nc').link.day).toBe('2027-01-09');
    // One read: every card's label as before.
    expect(yours.yourTeamsView([next])!.cards.map((c) => c.day?.label)).toEqual(['Next day of play when read', 'Next day of play when read']);
  });

  it('says on /about that following is stored here and that "Your teams" removes what has no page', async () => {
    const { renderToStaticMarkup } = await import('react-dom/server');
    const { createElement } = await import('react');
    const { PrivacySection } = await import('../../../../src/site/features/about/sections/PrivacySection');
    const text = stripTags(renderToStaticMarkup(createElement(PrivacySection))).replace(/\s+/g, ' ');
    expect(text).toContain('This site stores exactly five things, all only in your browser');
    expect(text).toContain('and the club teams you follow (opening “Your teams” removes any that no longer have a page here). None of it is ever sent anywhere');
  });

  it('S8: lists no your-teams entry in the sitemap, and every day, age group and team page', async () => {
    const sitemap = (await import('../../../../app/sitemap')).default;
    const urls = (await sitemap()).map((e) => new URL(e.url).pathname);
    expect(urls).not.toContain('/club-season/your-teams');
    expect(urls.some((u) => /^\/club-season\/[^/]+\/day\//.test(u))).toBe(true);
    expect(urls).toContain('/club-season');
  });
});
