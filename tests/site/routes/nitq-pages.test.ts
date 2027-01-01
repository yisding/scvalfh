/**
 * The NITQ pages (app/tournaments/**, DESIGN §49, §49.8, §57, §74), rendered on the committed data: the season's page
 * (/tournaments/nitq/2026-27), which tracks the qualifiers weekend by weekend, and each site's pages
 * (/tournaments/nitq-<site>/2027/…), the festival family's (src/site/features/tournaments/event/pages/*) with the
 * site's own params, metadata, links, follow hooks and copy. Both print every 1st v 1st result, winner first; a division
 * page has its crossovers by what they decide; a club's name leads to its one page (DESIGN §75.1).
 *
 * What a page must print is read here from the files (`resultOf`, `recordOf`), not from the views. The refresh
 * (.github/workflows/update-data-nitq.yml) runs this file as its non-blocking copy check, so a test here may depend on
 * what the committed sites hold, never on how far the season has got.
 */

import type { Metadata } from 'next';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { generateStaticParams as editionParams } from '../../../app/tournaments/[series]/[edition]/page';
import { generateStaticParams as divisionParamsRoute } from '../../../app/tournaments/[series]/[edition]/[division]/page';
import { generateStaticParams as clubsParamsRoute } from '../../../app/tournaments/[series]/[edition]/clubs/page';
import { generateStaticParams as scheduleParamsRoute } from '../../../app/tournaments/[series]/[edition]/schedule/page';
import { generateStaticParams as teamParamsRoute } from '../../../app/tournaments/[series]/[edition]/teams/[team]/page';
import NitqQualified, { placesRule } from '../../../src/site/features/tournaments/event/NitqQualified';
import { ageBeside } from '../../../src/site/features/tournaments/event/team-row';
import { CROSSOVERS_SUMMARY } from '../../../src/site/features/tournaments/event/division-view';
import { buildEventModel } from '../../../src/site/features/tournaments/event/model/build-model';
import { buildNitqSeasonView } from '../../../src/site/features/tournaments/event/nitq-season-view';
import { qualifiedByDivision, qualifyStates, readsTwelve } from '../../../src/site/features/tournaments/event/qualify-view';
import {
  festivalClubOfTeam,
  festivalClubs,
  festivalDivisionSlugs,
  festivalInfo,
  festivalTeamSlugs,
  getFestival,
  getNitqOfficial,
  nitqSites,
  nitqTeamSlugs,
} from '../../../src/store/tournaments/live-event-files';
import type { FestivalDivision, FestivalFile, FestivalGame } from '../../../src/domain/tournaments/event-file-schema';
import { tournamentDataDay } from '../../../src/store/tournaments/data-day';
import { NITQ_SEASON, nitqWeekends } from '../../../src/domain/tournaments/nitq-season';
import { FESTIVAL_EVENTS } from '../../../src/domain/tournaments/live-events';
import { NITQ_SINGLE_SITE_SEGMENTS, clubPageRedirects, nitqLegacyRedirects, tournamentRedirects } from '../../../src/domain/tournaments/redirects';
import { getNationalClubPages } from '../../../src/store/tournaments/national-club-directory';
import { clubLinks, clubOfPath, isClubPath, renderClubPage } from '../../support/club-paths';
import { textOf } from '../../support/html-text';
import { festivalRoutes, nitqSeasonRoutes, params } from '../../support/tournament-routes';

const KEY = 'nitq/brighton' as const;
const FILE = getFestival(KEY);
const EVENT = festivalInfo(KEY);
const render = (node: React.ReactElement) => renderToStaticMarkup(node);
/** A page's words without the hidden " Following " each team's name carries for a follower's star. */
const words = (html: string) => textOf(html).replaceAll(' Following ', ' ').trim();
/** Brighton's routes (/tournaments/nitq-brighton/2027/…) and the season's (/tournaments/nitq/2026-27). */
const R = festivalRoutes(KEY);
const SEASON = nitqSeasonRoutes();
const BASE = R.base;
const SEASON_BASE = FESTIVAL_EVENTS.nitq.base;
/** A site's pages' base, from its slug. */
const siteBase = (slug: string) => festivalInfo(`nitq/${slug}`).base;

const SITES = nitqSites().map((s) => ({ ...s, base: festivalInfo(s.key).base }));

/** Every page of the season and its posted sites, by address. */
const PAGES = new Map<string, string>([[SEASON_BASE, render(await SEASON.Hub())]]);
for (const { key, base } of SITES) {
  const routes = festivalRoutes(key);
  PAGES.set(base, render(await routes.Hub()));
  PAGES.set(`${base}/schedule`, render(await routes.Schedule()));
  PAGES.set(`${base}/clubs`, render(await routes.Clubs()));
  for (const division of festivalDivisionSlugs(key)) PAGES.set(`${base}/${division}`, render(await routes.Division(params({ division }))));
  for (const team of festivalTeamSlugs(key)) PAGES.set(`${base}/teams/${team}`, render(await routes.Team(params({ team }))));
}
const page = (path: string) => PAGES.get(path)!;

const season = page(SEASON_BASE);
const hub = page(BASE);
const schedule = page(`${BASE}/schedule`);
const clubs = page(`${BASE}/clubs`);
const division = page(`${BASE}/u16`);
const team = page(`${BASE}/teams/u16-sf-hawks`);
const BRIGHTON = { hub, schedule, clubs, division, team };
const collegeville = page(siteBase('collegeville'));

/** A page's sections by the id of their headings, in order. */
const sections = (html: string) => new Map(html.split('<section aria-labelledby="').slice(1).map((s) => [s.slice(0, s.indexOf('"')), `<section aria-labelledby="${s}`]));
const sectionOf = (html: string, id: string) => sections(html).get(id) ?? '';
/** The parts of a page inside a fold (`<details>`), and the page without them. */
const folded = (html: string) => html.split('<details').slice(1).map((part) => `<details${part.split('</details>')[0]!}`).join('');
const unfolded = (html: string) => html.split('<details').map((part, i) => (i === 0 ? part : part.slice(part.indexOf('</details>')))).join('');

/** A list's rows: each one's words, and the name it prints in bold. */
interface Row {
  words: string;
  bold: string | null;
}
function rowsOf(html: string): Row[] {
  return html.split('<li').slice(1).map((part) => {
    const row = part.slice(part.indexOf('>') + 1).split('</li>')[0]!;
    const bold = row.split('<strong')[1];
    return { words: words(row), bold: bold === undefined ? null : words(`<strong${bold.split('</strong>')[0]!}`) };
  });
}
/** The rows with a score in them. */
const results = (html: string) => rowsOf(html).filter((r) => /\d–\d/.test(r.words));

/** The pool places a crossover pairs, the higher first: '1 v 1', '2 v 3', '4 v 4'. */
const placesOf = (g: FestivalGame) => g.sides.map((s) => s.source!.place).sort((a, b) => a - b).join(' v ');
const crossoversOf = (file: FestivalFile, d: Pick<FestivalDivision, 'key'>, places?: string) =>
  file.games.filter((g) => g.kind === 'placement' && g.divisionKey === d.key && (places === undefined || placesOf(g) === places));
const nameOf = (file: FestivalFile, id: string | null) => {
  const named = file.teams.find((t) => t.id === id);
  return named ? words(named.name) : null;
};

/** Whether a division has the format whose 12 qualified teams are read from its results: six pools, six 2nd v 3rd games. */
const countKnown = (file: FestivalFile, d: FestivalDivision) => d.pools.length === 6 && crossoversOf(file, d, '2 v 3').length === 6;

/** What a row says after the score of a crossover that was not won in play. A forfeit can have any score. */
function settledWords({ settledBy, score }: FestivalGame): string {
  if (settledBy === 'forfeit') return ' Forfeit';
  if (score![0] === score![1]) return ' Shoot-out, result not posted';
  return settledBy === 'shoot-out' ? ' Won on a shoot-out' : '';
}

/** A crossover's result as a list of who qualified prints it; null while it is to come or the file names no team for a side. */
function resultOf(file: FestivalFile, g: FestivalGame): Row | null {
  const [a, b] = g.sides.map((s) => nameOf(file, s.teamId));
  if (g.status !== 'final' || g.score === null || !a || !b) return null;
  const [x, y] = g.score;
  const settled = settledWords(g);
  if (x === y) return { words: `${a} ${x}–${y} ${b}${settled}`, bold: null };
  return x > y ? { words: `${a} ${x}–${y} ${b}${settled}`, bold: a } : { words: `${b} ${y}–${x} ${a}${settled}`, bold: b };
}
const played = (file: FestivalFile, games: readonly FestivalGame[]): Row[] => games.flatMap((g) => resultOf(file, g) ?? []);

/** A team's record over every final game, a level one a tie (DESIGN §74.5); null before one. */
function recordOf(file: FestivalFile, id: string): string | null {
  const r = [0, 0, 0];
  for (const g of file.games) {
    const i = g.sides.findIndex((s) => s.teamId === id);
    if (i < 0 || g.status !== 'final' || g.score === null) continue;
    const by = g.score[i]! - g.score[1 - i]!;
    r[by > 0 ? 0 : by < 0 ? 1 : 2]! += 1;
  }
  return r.some((n) => n > 0) ? r.join('-') : null;
}
/** Whether the file names both teams of every game played, so a record can be read from it. */
const named = (file: FestivalFile) => file.games.every((g) => g.status !== 'final' || g.sides.every((s) => s.teamId !== null));

/** How far a site has got, by its file: a site with none has no schedule posted. */
function stateOf(slug: string): 'unposted' | 'scheduled' | 'playing' | 'final' {
  const games = SITES.find((s) => s.site.slug === slug)?.file.games;
  if (!games) return 'unposted';
  if (games.every((g) => g.status === 'final')) return 'final';
  return games.some((g) => g.status !== 'scheduled') ? 'playing' : 'scheduled';
}

/**
 * The route params of the NITQ sites' live editions, each as its site's slug and the page's own params. A site's
 * earlier qualifiers are archived editions of the same series (2025, 2026: DESIGN §58), with pages of their own.
 */
const sitesOf = <T extends { series: string; edition: string }>(all: T[]) =>
  all
    .filter((p) => p.series.startsWith('nitq-') && p.edition === '2027')
    .map((p) => {
      const { series, ...rest } = p;
      delete (rest as Partial<T>).edition;
      return { site: series.slice('nitq-'.length), ...(rest as Omit<T, 'series' | 'edition'>) };
    });
const hubParams = () => sitesOf(editionParams());
const scheduleParams = () => sitesOf(scheduleParamsRoute());
const clubsParams = () => sitesOf(clubsParamsRoute());
const divisionParams = () => sitesOf(divisionParamsRoute());
const teamParams = () => sitesOf(teamParamsRoute());
/** The clubs with a page of their tournaments, at /clubs or /national-clubs. */
const CLUB_PAGES = new Set(getNationalClubPages().map((p) => p.club.slug));

describe('params', () => {
  const slugs = nitqSites().map((s) => s.site.slug);

  it('prerenders each site with a posted schedule, and no other', () => {
    expect(hubParams().map((p) => p.site)).toEqual(slugs);
    expect(scheduleParams().map((p) => p.site)).toEqual(slugs);
    expect(clubsParams().map((p) => p.site)).toEqual(slugs);
    expect(slugs).toContain('brighton');
    expect(slugs.length).toBeLessThanOrEqual(NITQ_SEASON.sites.length);
  });

  it('prerenders every division and team of each site, under that site, and each club’s one page outside it', () => {
    for (const { site, key } of nitqSites()) {
      const of = <T extends { site: string }>(all: T[]) => all.filter((p) => p.site === site.slug);
      expect(of(divisionParams()).map((p) => p.division), site.slug).toEqual(festivalDivisionSlugs(key));
      expect(of(teamParams()).map((p) => p.team), site.slug).toEqual(festivalTeamSlugs(key));
      for (const c of festivalClubs(key)) if (c.page !== null) expect(CLUB_PAGES, `${site.slug} ${c.slug}`).toContain(c.page);
    }
    expect(teamParams().length).toBe(nitqTeamSlugs().length);
    expect(CLUB_PAGES).toContain('sf-hawks');
  });

  it('sends each of the old single-site URLs to Brighton’s, permanently, in field hockey’s build alone', () => {
    const redirects = [...nitqLegacyRedirects(), ...clubPageRedirects([]).filter((r) => r.source === '/nitq/clubs/:club')];
    expect(redirects.map((r) => [r.source, r.destination])).toEqual([
      ['/nitq/schedule', `${BASE}/schedule`],
      ['/nitq/clubs', `${BASE}/clubs`],
      ['/nitq/teams/:team', `${BASE}/teams/:team`],
      ['/nitq/u16', `${BASE}/u16`],
      ['/nitq/u19', `${BASE}/u19`],
      ['/nitq/clubs/:club', '/national-clubs/:club#nitq-brighton-2027'],
    ]);
    expect(BASE).toBe('/tournaments/nitq-brighton/2027');
    expect(redirects.every((r) => r.permanent)).toBe(true);
    expect(tournamentRedirects(false)).toEqual([]);
    // No site may take a slug an old URL holds.
    for (const s of NITQ_SEASON.sites) expect(NITQ_SINGLE_SITE_SEGMENTS).not.toContain(s.slug);
  });
});

describe('metadata', () => {
  const all: Array<[string, Promise<Metadata> | Metadata]> = [
    [SEASON_BASE, SEASON.hubMetadata()],
    [BASE, R.hubMetadata()],
    [`${BASE}/schedule`, R.scheduleMetadata()],
    [`${BASE}/clubs`, R.clubsMetadata()],
    [`${BASE}/u16`, R.divisionMetadata(params({ division: 'u16' }))],
    [`${BASE}/teams/u16-sf-hawks`, R.teamMetadata(params({ team: 'u16-sf-hawks' }))],
  ];

  it('every page: its title, an "Unofficial." description, its own canonical, and the root OG card', async () => {
    for (const [path, pending] of all) {
      const meta = await pending;
      expect(meta.title, path).toBeTruthy();
      expect(String(meta.title), path).not.toMatch(/National Hockey Festival|Shooting Star/);
      expect(String(meta.description), path).toMatch(/Unofficial\.$/);
      expect(String(meta.description), path).not.toMatch(/finals/i);
      expect(meta.alternates?.canonical, path).toBe(path);
      expect(meta.openGraph?.url, path).toBe(path);
      expect(meta.openGraph?.images, path).toBeTruthy();
    }
    expect((await all[0]![1]).title).toBe('National Indoor Tournament Qualifiers 2026–27');
    expect(String((await all[1]![1]).title)).toContain('Brighton');
  });

  it('an unknown param gets a not-found title, not a throw', async () => {
    expect((await R.divisionMetadata(params({ division: 'nope' }))).title).toBe('Division not found');
    expect((await R.teamMetadata(params({ team: 'nope' }))).title).toBe('Team not found');
  });
});

describe('the season’s page, /tournaments/nitq/2026-27', () => {
  const t = words(season);
  const view = buildNitqSeasonView();
  const weekends = nitqWeekends();
  const weekendOf = (slug: string) => weekends.findIndex((w) => w.sites.some((s) => s.slug === slug));
  /** The last weekend with a game played or a site's first day past, or -1. */
  const lastBegun = weekends.findLastIndex((w) => w.sites.some((s) => ['playing', 'final'].includes(stateOf(s.slug)) || s.startDate < tournamentDataDay()));
  const qualified = sectionOf(season, 'qualified');
  /** An age group's posted sites in the list of who qualified, each from its heading to the next: [division page, markup]. */
  const listed = (age: string): Array<[string, string]> => {
    const own = qualified.split(' id="qualified-').find((s) => s.startsWith(`${age.toLowerCase()}"`)) ?? '';
    return own.split('<h4').slice(1).flatMap((s) => (s.split('</h4>')[0]!.includes('href="') ? [[/href="([^"]*)"/.exec(s)![1]!, s]] : []));
  };
  const blocks = new Map((['U16', 'U19'] as const).flatMap(listed));

  it('says where the season stands: the weekend, the sites played, the teams qualified', () => {
    expect(words(/<h1[^>]*>.*?<\/h1>/.exec(season)![0])).toBe('National Indoor Tournament Qualifiers 2026–27');
    expect(t).toContain('14 sites · Dec 12–Jan 18');
    expect(t).toMatch(/Weekend \d+ of \d+ · \d+ of 14 sites played · \d+ teams qualified so far/);
  });

  it('gives no number of places for a site no source gives one for, by name (Fitchburg’s twelve pools an age group)', () => {
    const uncounted = SITES.filter((s) => s.file.divisions.some((d) => !countKnown(s.file, d) && !getNitqOfficial().lists.some((l) => l.tournamentId === s.file.tournament.id && l.age === d.short)));
    expect(view.uncounted).toEqual(uncounted.map((s) => s.site.place));
    for (const s of uncounted) expect(t).toMatch(new RegExp(`USA Field Hockey has not said how many go on from .*${s.site.place.replaceAll('.', '\\.')}`));
    expect(t).not.toMatch(/of 324|of 168|of 156/);
  });

  it('runs in order: this weekend, the next, the California teams, who qualified, all sites, About (DESIGN §74.4)', () => {
    const ids = [...sections(season).keys()];
    expect(ids).toEqual(['weekend', 'next', 'california', 'qualified', 'sites', 'about'].filter((id) => ids.includes(id)));
    for (const id of ['qualified', 'sites', 'about']) expect(ids).toContain(id);
    expect(ids.includes('california')).toBe(SITES.some((s) => festivalClubs(s.key).some((c) => c.california)));
    expect(ids.includes('next')).toBe(weekends[lastBegun + 1] !== undefined);
    // A weekend with a site part-played is on, through its last day; one whose every site is over is not said again.
    const states = (weekends[lastBegun]?.sites ?? []).map((s) => stateOf(s.slug));
    if (states.includes('playing') && tournamentDataDay() <= weekends[lastBegun]!.endDate) expect(ids).toContain('weekend');
    if (states.every((s) => s === 'final')) expect(ids).not.toContain('weekend');
    expect(t).not.toContain('Last weekend');
  });

  it('names each site of the weekend that is on and of the next, linked once its schedule is posted', () => {
    for (const [id, weekend] of [['weekend', weekends[lastBegun]], ['next', weekends[lastBegun + 1]]] as const) {
      const section = sectionOf(season, id);
      if (!weekend || section === '') continue;
      const cards = section.split('<h3').slice(1).map((c) => `<h3${c}`);
      expect(cards.map((c) => words(c.split('</h3>')[0]!)), id).toEqual(weekend.sites.map((s) => s.place));
      weekend.sites.forEach((s, i) => {
        const state = stateOf(s.slug);
        expect(cards[i]!.includes(`href="/tournaments/nitq-${s.slug}/2027"`), s.slug).toBe(state !== 'unposted');
        // Only a site with a game played has results to open.
        expect(words(cards[i]!).includes(' Results '), s.slug).toBe(state === 'playing' || state === 'final');
      });
    }
  });

  it('prints every played site’s 1st v 1st games in its age group, unfolded, the winner first and in bold', () => {
    let games = 0;
    for (const { site, file, base } of SITES) {
      for (const d of file.divisions) {
        const between = crossoversOf(file, d, '1 v 1');
        const rows = played(file, between);
        if (rows.length === 0) continue;
        const block = blocks.get(`${base}/${d.slug}`) ?? '';
        const label = `${site.slug} ${d.slug}`;
        if (countKnown(file, d)) expect(words(block), label).toContain('1st v 1st, both already qualified');
        else expect(words(block), label).toContain('1st v 1st');
        for (const row of rows) expect(results(unfolded(block)), label).toContainEqual(row);
        // The one score a site's list has is of these games, each once.
        expect(results(block), label).toHaveLength(between.filter((g) => g.status === 'final').length);
        games += rows.length;
      }
    }
    // Collegeville, Brighton and Ithaca, three a division.
    expect(games).toBeGreaterThanOrEqual(18);
    expect(results(unfolded(blocks.get(`${siteBase('collegeville')}/u16`)!))).toEqual([
      { words: 'Electric Surge 7–0 PA United U16 Silver', bold: 'Electric Surge' },
      { words: 'Next Level (PA) U16 Maize 7–0 MAYHEM Blaze', bold: 'Next Level (PA) U16 Maize' },
      { words: 'New Heights U16 Black 5–4 MAYHEM Blizzard', bold: 'New Heights U16 Black' },
    ]);
  });

  it('names no winner of a level one, whose shoot-out is not posted: Ithaca’s two', () => {
    const level = (['u16', 'u19'] as const).flatMap((d) => results(blocks.get(`${siteBase('ithaca')}/${d}`)!).filter((r) => r.bold === null));
    expect(level.map((r) => r.words)).toEqual([
      'NJ GRIT U16 Ruby 1–1 Spirit of USA 1 Shoot-out, result not posted',
      'NJ GRIT U19 Sapphire 1–1 CT Elite U19 Blue Shoot-out, result not posted',
    ]);
  });

  it('lists every team qualified so far by age group and site, the newest weekend first, each linked to its page', () => {
    for (const age of view.ages) {
      expect(t).toContain(`${age.age} ${age.filled} teams · NIT ${age.nit}`);
      for (const g of age.sites) {
        const block = blocks.get(g.href)!;
        for (const { team: ref } of g.teams) expect(block, g.slug).toContain(`href="${siteBase(g.slug)}/teams/${ref.slug}"`);
        if (g.places === null) continue;
        // Each team once: in a game between pool winners, or among the 2nd v 3rd winners.
        const met = g.winners.flatMap((w) => w.sides.flatMap((side) => (side.state === 'team' || side.state === 'pool-complete' ? [side.team!.id] : [])));
        expect([...met, ...g.others.map((o) => o.team.id)].sort(), g.slug).toEqual(g.teams.map((o) => o.team.id).sort());
      }
      const order = listed(age.age).map(([href]) => weekendOf(SITES.find((s) => href.startsWith(`${s.base}/`))!.site.slug));
      expect(order, age.age).toEqual([...order].sort((a, b) => b - a));
    }
    // A site with a crossover played is in the list.
    for (const { file, base } of SITES)
      for (const d of file.divisions) if (played(file, crossoversOf(file, d)).length > 0) expect([...blocks.keys()]).toContain(`${base}/${d.slug}`);
    expect(t).toContain('SF Hawks U19');
    expect(season).toContain(`href="${NITQ_SEASON.qualifiedUrl}"`);
  });

  it('folds the 2nd v 3rd winners of the sites before the latest weekend, and nothing else', () => {
    for (const age of ['U16', 'U19'] as const) {
      const sites = listed(age);
      const at = sites.map(([href]) => weekendOf(SITES.find((s) => href.startsWith(`${s.base}/`))!.site.slug));
      sites.forEach(([href, block], i) => {
        expect(folded(block) !== '', href).toBe(at[i]! < at[0]! && words(block).includes('Won a 2nd v 3rd crossover'));
        if (folded(block) !== '') expect(words(folded(block)), href).toMatch(/^Won a 2nd v 3rd crossover · \d+ teams?/);
      });
    }
    for (const [id, html] of sections(season)) if (id !== 'qualified') expect(html, id).not.toContain('<details');
  });

  it('marks a site Official once USA Field Hockey lists it, and names its teams as the list does', () => {
    const lists = getNitqOfficial().lists;
    const official = view.ages.flatMap((a) => a.sites).filter((g) => g.official);
    expect(official.length + view.ages.flatMap((a) => a.lists).length).toBe(lists.length);
    for (const g of official) expect(lists.map((l) => l.teams.length), g.slug).toContain(g.teams.length);
    expect(t).toContain('Collegeville, Pa. Dec 12 · Official');
    expect(t).toContain('Brighton, Mich. Dec 19 · Official');
  });

  it('stars a followed team wherever it is listed, keyed off the season’s one follow list', () => {
    expect(season).toContain('[data-nitq-follow~=u19-sf-hawks] [data-fest-team=u19-sf-hawks]');
    expect(season).not.toMatch(/\[data-(fest|star)-follow/);
    expect(season).toMatch(/data-fest-team="u19-sf-hawks"/);
  });

  it('has the California teams as rows under the site they play: name, record, age, and how each did', () => {
    const california = sectionOf(season, 'california');
    for (const { site, key, file, base } of SITES) {
      for (const club of festivalClubs(key).filter((c) => c.california)) {
        for (const id of club.teamIds) {
          const own = file.teams.find((x) => x.id === id)!;
          const short = file.divisions.find((d) => d.key === own.divisionKey)!.short;
          const block = california.split('<h3').find((s) => s.includes(`href="${base}"`)) ?? '';
          const row = block.split('<li').find((r) => r.includes(`href="${base}/teams/${own.slug}"`));
          expect(row, `${site.slug} ${own.slug}`).toBeDefined();
          if (named(file)) expect(words(`<li${row}`), own.slug).toContain([words(own.name), recordOf(file, id), ageBeside(own.name, short)].filter(Boolean).join(' '));
        }
      }
    }
    expect(rowsOf(california).map((r) => r.words)).toEqual(
      expect.arrayContaining([
        'SF Hawks U16 0-2-2 4th in Pool E, level in the 4th v 4th crossover · Did not qualify for the NIT',
        'SF Hawks U19 1-1-1 2nd in Pool C, won the 2nd v 3rd crossover · Qualified for the NIT',
      ]),
    );
    // Rows, not the site page's cards.
    expect(california).not.toContain('<button');
  });

  it('lists all 14 sites in date order, linking only those with a schedule, and says what the qualifiers are', () => {
    const all = sectionOf(season, 'sites');
    const rows = all.split('<li').slice(1);
    expect(rows).toHaveLength(NITQ_SEASON.sites.length);
    NITQ_SEASON.sites.forEach((s, i) => {
      const row = words(`<li${rows[i]!}`);
      expect(row).toContain(s.place);
      expect(rows[i]!.includes('href="'), s.slug).toBe(stateOf(s.slug) !== 'unposted');
      const unposted = s.endDate < tournamentDataDay() ? 'No schedule was posted' : 'Schedule not posted yet';
      expect(row.includes(unposted), s.slug).toBe(stateOf(s.slug) === 'unposted');
    });
    expect(words(rows.at(-1)!)).toContain('U16 only');
    expect(season).toContain(`href="${NITQ_SEASON.infoUrl}"`);
    expect(t).not.toMatch(/\bundefined\b|\bNaN\b|champion/i);
  });
});

describe('the season view, on parts of the season', () => {
  const all = nitqSites();
  const only = (...slugs: string[]) => {
    const sites = all.filter((s) => slugs.includes(s.site.slug));
    const lists = getNitqOfficial().lists.filter((l) => sites.some((s) => s.file.tournament.id === l.tournamentId));
    return buildNitqSeasonView(sites, sites.at(-1)!.site.endDate, lists);
  };

  it('before any site is posted: the first weekend is next, nothing qualified', () => {
    const view = buildNitqSeasonView([], '2026-12-01', []);
    expect(view.weekends.map((w) => [w.id, w.heading, w.dates])).toEqual([['next', 'First weekend', 'Dec 12–13']]);
    expect(view.filled).toBe(0);
    expect(view.ages.flatMap((a) => a.sites)).toEqual([]);
    expect(view.status).toBe('6 weekends, starting Dec 12 · 0 of 14 sites played');
  });

  it('with the first weekend over: only the next one is headed, with its sites unposted', () => {
    const view = only('collegeville');
    expect(view.weekends.map((w) => [w.id, w.heading])).toEqual([['next', 'Next']]);
    expect(view.weekends[0]!.sites.map((s) => [s.slug, s.state])).toEqual(nitqWeekends()[1]!.sites.map((s) => [s.slug, 'unposted']));
    expect(view.sites.find((s) => s.slug === 'collegeville')).toMatchObject({ state: 'final', official: true, status: 'Final results' });
    expect(view.filled).toBe(24);
    expect(view.status).toBe('Weekend 1 of 6 · 1 of 14 sites played · 24 teams qualified so far');
  });

  it('groups each age group’s qualified teams by site, the newest weekend first', () => {
    const view = only('collegeville', 'brighton');
    for (const age of view.ages) expect(age.sites.map((g) => [g.slug, g.latest]), age.age).toEqual([['brighton', true], ['collegeville', false]]);
    expect(view.ages.map((a) => a.filled)).toEqual([24, 24]);
  });

  it('does not keep a weekend on for a site whose schedule was never posted', () => {
    // The second weekend is Brighton's and Ithaca's.
    expect(only('collegeville', 'brighton').weekends.map((w) => w.heading)).toEqual(['Next']);
  });

  it('moves on from a weekend none of whose sites posted a schedule, and says so of each', () => {
    const view = buildNitqSeasonView(all.filter((s) => s.site.slug === 'collegeville'), '2026-12-21', []);
    expect(view.weekends.map((w) => [w.heading, w.dates])).toEqual([['Next', 'Dec 27']]);
    expect(view.status).toContain('Weekend 2 of 6 · 1 of 14 sites played');
    expect(view.sites.filter((s) => s.status === 'No schedule was posted').map((s) => s.slug)).toEqual(['brighton', 'ithaca']);
    expect(buildNitqSeasonView([], '2027-01-20', []).weekends).toEqual([]);
    // From the day after its first day, as the index's line does (season-summary.test.ts).
    expect(buildNitqSeasonView([], '2026-12-19', []).weekends.map((w) => w.dates)).toEqual(['Dec 19–20']);
    expect(buildNitqSeasonView([], '2026-12-20', []).weekends.map((w) => w.dates)).toEqual(['Dec 27']);
  });

  it('has a list of USA Field Hockey’s from a site with no results here under its own heading, and counts its teams', () => {
    const collegeville = all.filter((s) => s.site.slug === 'collegeville');
    const own = getNitqOfficial().lists.filter((l) => l.tournamentId === collegeville[0]!.file.tournament.id);
    const sheet = { age: 'U16' as const, heading: 'Meadowbrook Athletic Complex | January 2', tournamentId: null, teams: ['Freedom Hkey Blue', 'H2O Red'] };
    const view = buildNitqSeasonView(collegeville, '2027-01-04', [...own, sheet]);
    expect(view.ages.map((a) => a.lists)).toEqual([[{ heading: 'Meadowbrook Athletic Complex · January 2', teams: sheet.teams }], []]);
    expect(view.filled).toBe(26);
    // One of a site that is here, its link forgotten, is that site's and not counted again.
    expect(buildNitqSeasonView(collegeville, '2027-01-04', [{ ...own[0]!, tournamentId: null }]).ages.flatMap((a) => a.lists)).toEqual([]);
  });
});

describe('every NITQ page', () => {
  it('links clubs to their one page alone, opened at the site, and prints a club with none as plain text', () => {
    for (const [path, html] of PAGES) {
      expect(html, path).not.toMatch(/href="\/tournaments\/[^"/]+\/[^"/]+\/clubs\//);
    }
    for (const { site, key, file, base } of SITES) {
      const ofTeam = festivalClubOfTeam(key);
      const rows = new Map(page(`${base}/clubs`).split('data-fest-club="').slice(1).map((r) => [r.slice(0, r.indexOf('"')), r]));
      expect(rows.size, site.slug).toBe(festivalClubs(key).length);
      for (const c of festivalClubs(key)) {
        const anchor = `#nitq-${site.slug}-2027`;
        for (const [at, html] of [['clubs', rows.get(c.slug)!], ...file.teams.filter((x) => ofTeam.get(x.id) === c.slug).map((x) => [x.slug, page(`${base}/teams/${x.slug}`)] as const)] as const) {
          expect(words(html), `${site.slug} ${at}`).toContain(words(c.name));
          // A team's page also names its pool's other clubs, so only a club's own row can hold no link.
          if (c.page !== null) expect(clubLinks(html), `${site.slug} ${at}`).toContainEqual({ club: c.page, anchor });
          else if (at === 'clubs') expect(clubLinks(html), `${site.slug} ${c.slug}`).toEqual([]);
        }
      }
    }
  });

  it('links only to pages that exist, and to a place on them that does', () => {
    const editions = new Set(editionParams().map((p) => `/tournaments/${p.series}/${p.edition}`));
    const clubPages = new Map<string, string>();
    /** The markup an address leads to; '' for an edition's page not rendered here, null for no page. */
    const target = (path: string): string | null => {
      if (!isClubPath(path)) return PAGES.get(path) ?? (editions.has(path) ? '' : null);
      const club = clubOfPath(path);
      if (club === null) return null;
      if (!clubPages.has(club)) clubPages.set(club, renderClubPage(club));
      return clubPages.get(club)!;
    };
    const dead = new Set<string>();
    for (const [at, html] of PAGES) {
      for (const [, href] of html.matchAll(/href="([/#][^"]*)"/g)) {
        const [path, anchor] = href!.split('#') as [string, string?];
        const to = target(path === '' ? at : path);
        if (to === null || (anchor !== undefined && !to.includes(`id="${anchor}"`))) dead.add(`${at} -> ${href}`);
      }
    }
    expect([...dead]).toEqual([]);
    expect(clubPages.size).toBeGreaterThan(0);
  });

  it('prints a team’s record over all its games on its own page, a level one a tie (DESIGN §74.5)', () => {
    for (const { file, base } of SITES.filter((s) => named(s.file)))
      for (const x of file.teams) expect(words(page(`${base}/teams/${x.slug}`)), x.slug).toContain(`Record ${recordOf(file, x.id) ?? 'No result yet'}`);
    // SF Hawks' two at Brighton: the same on the site's cards.
    expect(words(hub)).toContain('U16 · Pool E · 0-2-2 · 4th of 4');
    expect(words(hub)).toContain('U19 · Pool C · 1-1-1 · 2nd of 3');
  });

  it('calls no game a final, draws no bracket and names no champion', () => {
    for (const [path, html] of PAGES) {
      // A club's own description, on its teams' pages, may name what it has won.
      if (path.includes('/teams/') && html !== team) continue;
      const t = words(html);
      // "final" is a game's status ("0 of 41 games final") and a pool's "final order"; a placement game is never one.
      expect(t, path).not.toMatch(/\bfinals\b|\bFinal:|\b(?:1st|2nd|3rd|4th) v \S+ final\b/i);
      expect(t, path).not.toMatch(/champion|eliminat/i);
      expect(t.replaceAll('No knockout bracket', '').replaceAll('TourneyMachine’s bracket page', ''), path).not.toMatch(/bracket/i);
      expect(t, path).not.toMatch(/\bundefined\b|\bNaN\b/);
    }
    expect(words(schedule)).toContain('1st v 1st crossover');
  });
});

describe('a site’s pages', () => {
  it('link only within the site and to the season’s page among the event pages', () => {
    for (const [name, html] of Object.entries(BRIGHTON)) {
      expect(html, name).not.toMatch(/href="\/(?:tournaments\/)?(festival|shootingstar)/);
      expect(html, name).toContain(`href="${BASE}/schedule"`);
      expect(html, name).toContain(`href="${SEASON_BASE}"`);
      expect(html, name).not.toMatch(/href="\/nitq\/(schedule|clubs|teams|u16|u19)\b/);
    }
  });

  it('print the venue’s single site nowhere on a game row: "Field 1" alone', () => {
    const statuses = [...schedule.matchAll(/<div class="sx-game-status"><span>([^<]*)<\/span>/g)].map((x) => x[1]);
    expect(statuses.length).toBe(FILE.games.length);
    for (const s of statuses) expect(s).toMatch(/^Field \d+$/);
  });
});

describe('a site’s own page', () => {
  it('runs in order: the reader’s teams first while games are to come, who qualified and California’s first once over', () => {
    for (const { site, key, base } of SITES) {
      const ids = [...sections(page(base)).keys()];
      const order =
        stateOf(site.slug) === 'final'
          ? ['qualified', 'california', 'your-teams', 'divisions', 'about']
          : ['qualified', 'your-teams', 'california', 'latest', 'up-next', 'divisions', 'about'];
      expect(ids, site.slug).toEqual(order.filter((id) => ids.includes(id)));
      for (const id of ['your-teams', 'divisions', 'about']) expect(ids, site.slug).toContain(id);
      expect(ids.includes('california'), site.slug).toBe(festivalClubs(key).some((c) => c.california));
    }
  });

  it('ships a hidden "Your teams" card for every team, each shown by its own slug in the season’s follow list', () => {
    expect(hub.match(/data-fest-card="/g)?.length).toBe(FILE.teams.length);
    expect(hub).toContain('[data-nitq-follow~=u16-sf-hawks] [data-fest-empty]');
    expect(hub).not.toContain('html[data-nitq-follow] [data-fest-empty]');
    expect(hub).not.toMatch(/\[data-(fest|star)-follow/);
  });

  it('has a California section with SF Hawks’ two teams', () => {
    const t = words(sectionOf(hub, 'california'));
    expect(t).toMatch(/^California teams/);
    expect(t).toContain('Northern California');
    expect(t).toContain('SF Hawks U16');
    expect(t).toContain('SF Hawks U19');
  });

  it('says what the qualifier is, where its rules come from, and that it has no live state', () => {
    const t = words(hub);
    expect(t).toContain('one of USA Field Hockey’s fourteen regional National Indoor Tournament Qualifiers');
    expect(t).toContain('two 12.5-minute halves');
    expect(t).toContain('Shoot-out, result not posted');
    expect(t).toContain('only as to come or final');
    expect(hub).toContain(`href="${EVENT.rulesUrl}"`);
    expect(hub).toContain(`href="${EVENT.infoUrl}"`);
    expect(hub).toContain(`href="${SEASON_BASE}#qualified"`);
  });

  it('points the reader to its list of who qualified only when it has one', () => {
    for (const { site, base } of SITES)
      if (words(page(base)).includes('see “Qualified for the NIT”')) expect([...sections(page(base)).keys()], site.slug).toContain('qualified');
  });
});

describe('who has qualified for the NIT, on a site’s own page (DESIGN §49.7, §74.4)', () => {
  /** The rule in words, with the number of teams it says each age group sends. */
  const RULE = /(\d+) teams of each age group go on to the National Indoor Tournament in February: each pool’s winner and the winner of each 2nd v 3rd crossover\./g;

  it('prints its own 1st v 1st games and each 2nd v 3rd winner’s, unfolded, each once, the winner first', () => {
    for (const { site, file, base } of SITES) {
      const list = sectionOf(page(base), 'qualified');
      const rows = results(list);
      const [between, decided] = (['1 v 1', '2 v 3'] as const).map((p) => played(file, file.divisions.flatMap((d) => crossoversOf(file, d, p))));
      const counted = file.divisions.every((d) => countKnown(file, d));
      expect(sections(page(base)).has('qualified') && words(list).startsWith('Crossover results'), site.slug).toBe(!counted && rows.length > 0);
      for (const row of between!) expect(rows, site.slug).toContainEqual(row);
      // A level 2nd v 3rd crossover says nothing of who went on, so it is not a result of this list.
      for (const row of decided!) if (row.bold !== null) expect(rows, site.slug).toContainEqual(row);
      expect(new Set(rows.map((r) => r.words)).size, site.slug).toBe(rows.length);
      expect(list, site.slug).not.toContain('<details');
    }
    const brighton = words(sectionOf(hub, 'qualified'));
    expect(brighton).toContain('Qualified for the NIT 24 teams');
    expect(brighton).toMatch(/U16 Official 1st v 1st, both already qualified Pinnacle Sky 5–3 Texas Pride Red/);
    expect(brighton).toMatch(/Won a 2nd v 3rd crossover .*SF Hawks U19 4–1 FDL U19 White/);
    expect(hub).toContain(`href="${NITQ_SEASON.qualifiedUrl}"`);
  });

  it('has one line on how a team qualifies, and before a site plays nothing more', () => {
    for (const { site, file, base } of SITES) {
      const t = words(page(base));
      const line = file.divisions.every((d) => countKnown(file, d)) ? RULE : /USA Field Hockey has not said how many teams go on from this site to the National Indoor Tournament\./g;
      expect(t.match(line), site.slug).toHaveLength(1);
      if (stateOf(site.slug) !== 'scheduled') continue;
      expect([...sections(page(base)).keys()], site.slug).not.toContain('qualified');
      expect(t, site.slug).not.toMatch(/places decided|None yet/);
      expect(t.search(line), site.slug).toBeLessThan(t.indexOf('Your teams'));
    }
  });

  it('is that line alone at a site with no game played: Brighton’s schedule before its first', () => {
    const file = structuredClone(FILE);
    for (const g of file.games) {
      g.status = 'scheduled';
      g.score = null;
      if (g.kind === 'placement') for (const s of g.sides) s.teamId = null;
    }
    const before = buildEventModel(file, { clubs: festivalClubs(KEY), clubOfTeam: festivalClubOfTeam(KEY) }, EVENT);
    // Asked with no list of USA Field Hockey's: Brighton's has been posted, and a model keeps its first answer.
    qualifyStates(before, []);
    const html = render(createElement(NitqQualified, { divisions: qualifiedByDivision(before), listUrl: NITQ_SEASON.qualifiedUrl, season: `${SEASON_BASE}#qualified` }));
    expect(words(html).match(RULE)).toHaveLength(1);
    expect(words(html)).toMatch(/2nd v 3rd crossover\. Every site’s qualified teams \.$/);
    expect(html).toContain(`href="${SEASON_BASE}#qualified"`);
    expect(html).not.toMatch(/<h2|<h3|<ul/);
  });

  it('sends on as many teams as the line says: each pool’s winner and each 2nd v 3rd crossover’s', () => {
    for (const { site, file, base } of SITES) {
      const stated = [...words(page(base)).matchAll(RULE)][0]?.[1];
      if (stated !== undefined) for (const d of file.divisions) expect(d.pools.length + crossoversOf(file, d, '2 v 3').length, `${site.slug} ${d.slug}`).toBe(Number(stated));
    }
  });

  it('says nothing is Official, and where it is read from, until USA Field Hockey lists the site', () => {
    const lists = getNitqOfficial().lists;
    for (const { site, file, base } of SITES) {
      const t = words(sectionOf(page(base), 'qualified'));
      if (t === '') continue;
      const listed = file.divisions.filter((d) => lists.some((l) => l.tournamentId === file.tournament.id && l.age === d.short));
      expect(t.match(/ Official /g) ?? [], site.slug).toHaveLength(listed.length);
      expect(t.includes('Read from the results until USA Field Hockey posts this site’s list.'), site.slug).toBe(listed.length < file.divisions.length && file.divisions.every((d) => countKnown(file, d)));
    }
    const t = words(collegeville);
    expect(t).toContain('U16 Official');
    for (const name of ['Electric Surge', 'X-Calibur FHC U16 Steel']) expect(t).toContain(name);
  });

  it('every card and team page says whether its team qualified, and how', () => {
    expect(hub.match(/data-nit-qualify="qualified"/g)?.length).toBeGreaterThanOrEqual(24);
    const california = words(sectionOf(hub, 'california'));
    expect(california).toContain('Qualified for the NIT · Won the 2nd v 3rd crossover');
    expect(california).toContain('Did not qualify for the NIT · 4th in Pool E');
    expect(words(team)).toContain('Qualifying Did not qualify for the National Indoor Tournament · 4th in Pool E');
  });

  it('settles nobody at a site no source gives a number for: Fitchburg with its pools and its crossovers played', () => {
    const site = SITES.find((s) => s.file.divisions.some((d) => !countKnown(s.file, d)));
    if (!site) return;
    const file = structuredClone(site.file);
    const d = file.divisions.find((x) => !countKnown(file, x))!;
    for (const g of file.games.filter((x) => x.divisionKey === d.key)) {
      g.status = 'final';
      g.score = [3, 1];
      if (g.kind === 'placement') g.sides.forEach((s) => (s.teamId = d.pools.find((p) => p.id === s.source!.poolId)!.teamIds[s.source!.place - 1]!));
    }
    const m = buildEventModel(file, { clubs: festivalClubs(site.key), clubOfTeam: festivalClubOfTeam(site.key) }, festivalInfo(site.key));
    expect(readsTwelve(m, d.key)).toBe(false);
    expect([...qualifyStates(m, [])]).toEqual([]);
    const own = qualifiedByDivision(m).find((x) => x.slug === d.slug)!;
    expect([own.places, own.teams.length, own.winners.length, own.others.length]).toEqual([null, 0, crossoversOf(file, d, '1 v 1').length, crossoversOf(file, d, '2 v 3').length]);
    const t = words(render(createElement(NitqQualified, { divisions: [own], listUrl: NITQ_SEASON.qualifiedUrl, season: SEASON_BASE })));
    expect(t).toMatch(/^Crossover results .*USA Field Hockey has not said how many teams go on from this site/);
    expect(t).not.toMatch(/already qualified|Qualified for the NIT|undefined|null/);
  });

  it('says how many go on by age group: the rule of 12, USA Field Hockey’s number, or that nobody has said', () => {
    const d = (short: string, over: Partial<Parameters<typeof placesRule>[0][number]> = {}) => ({ short, places: 12, standard: true, morePools: false, ...over });
    const unsaid = { places: null, standard: false, morePools: true };
    expect(placesRule([d('U16'), d('U19')])).toBe('12 teams of each age group go on to the National Indoor Tournament in February: each pool’s winner and the winner of each 2nd v 3rd crossover.');
    expect(placesRule([d('U16', unsaid), d('U19', unsaid)])).toBe(
      'USA Field Hockey has not said how many teams go on from this site to the National Indoor Tournament. It has more pools than the sites that send 12.',
    );
    expect(placesRule([d('U16'), d('U19', { ...unsaid, morePools: false })])).toBe(
      '12 U16 teams go on to the National Indoor Tournament in February: each pool’s winner and the winner of each 2nd v 3rd crossover. USA Field Hockey has not said how many U19 teams go on from this site to the National Indoor Tournament.',
    );
    expect(placesRule([d('U16', { places: 20, standard: false }), d('U19', { places: 18, standard: false })])).toBe(
      'USA Field Hockey’s list has 20 U16 teams and 18 U19 teams from this site going on to the National Indoor Tournament.',
    );
  });

  it('says of no team that it did not qualify while its 2nd v 3rd crossover is to come', () => {
    for (const { site, file, base } of SITES) {
      const cards = new Map(page(base).split('data-fest-card="').slice(1).map((c) => [c.slice(0, c.indexOf('"')), c]));
      for (const g of file.divisions.flatMap((d) => crossoversOf(file, d, '2 v 3')).filter((x) => x.status !== 'final')) {
        for (const x of file.teams.filter((own) => g.sides.some((s) => s.teamId === own.id))) expect(cards.get(x.slug), `${site.slug} ${x.slug}`).not.toContain('data-nit-qualify="out"');
      }
    }
  });
});

describe('a division’s page', () => {
  /** What each pairing of pool places decides, as the page heads it, in its order: the places alone where no source says how many go on. */
  const DECIDES = [
    ['1 v 1', '1st v 1st · both already qualified', '1st v 1st'],
    ['2 v 3', '2nd v 3rd · winner qualifies', '2nd v 3rd'],
    ['4 v 4', '4th v 4th', '4th v 4th'],
  ] as const;
  const ORDINAL = ['', '1st', '2nd', '3rd', '4th'];
  const DIVISIONS = SITES.flatMap((s) => s.file.divisions.map((d) => ({ ...s, d, path: `${s.base}/${d.slug}`, html: page(`${s.base}/${d.slug}`) })));

  it('prints each crossover once among the crossovers, under what it decides', () => {
    for (const { file, d, path, html } of DIVISIONS) {
      const groups = sectionOf(html, 'bracket')
        .split('<h3')
        .slice(1)
        .map((g) => [words(`<h3${g.split('</h3>')[0]!}`), g.split('id="game-').slice(1).map((b) => b.slice(0, b.indexOf('"'))).sort()]);
      const expected = DECIDES.map(([places, title, bare]) => [countKnown(file, d) ? title : bare, crossoversOf(file, d, places).map((g) => g.number.toLowerCase()).sort()] as const).filter(([, games]) => games.length > 0);
      expect(groups, path).toEqual(expected);
      expect(expected.flatMap(([, games]) => games), path).toHaveLength(crossoversOf(file, d).length);
      for (const g of crossoversOf(file, d)) expect(html.split(`id="game-${g.number.toLowerCase()}"`), `${path} ${g.number}`).toHaveLength(2);
    }
  });

  it('gives each side’s pool place and score, marks a 2nd v 3rd’s winner Qualified, and no other game’s', () => {
    for (const { file, d, path, html } of DIVISIONS) {
      const boxes = new Map(sectionOf(html, 'bracket').split('id="game-').slice(1).map((b) => [b.slice(0, b.indexOf('"')), b]));
      for (const g of crossoversOf(file, d)) {
        const own = resultOf(file, g);
        const box = boxes.get(g.number.toLowerCase())!;
        const decides = placesOf(g) === '2 v 3' && countKnown(file, d);
        if (own === null || (placesOf(g) === '2 v 3' && own.bold === null)) continue;
        const sides = g.sides.map((s, i) => {
          const pool = d.pools.find((p) => p.id === s.source!.poolId)!.name;
          const won = g.score![i]! > g.score![1 - i]!;
          return `${pool} ${ORDINAL[s.source!.place]}${decides && won ? ' · Qualified' : ''} ${nameOf(file, s.teamId)} ${g.score![i]}`;
        });
        expect(words(`<div id="${box}`), `${path} ${g.number}`).toContain(`${sides.join(' ')}${own.bold === null ? ' Shoot-out, result not posted' : ''}`);
        expect(box.split(' data-won=""').length - 1, `${path} ${g.number}`).toBe(own.bold === null ? 0 : 1);
      }
    }
  });

  it('has the crossovers first once one is played, the pools first before, and no list of who qualified', () => {
    for (const { file, d, path, html } of DIVISIONS) {
      const begun = crossoversOf(file, d).some((g) => g.status === 'final');
      const ids = [...sections(html).keys()];
      expect(ids, path).toEqual((begun ? ['bracket', 'pools', 'schedule'] : ['pools', 'bracket', 'schedule']).filter((id) => id !== 'bracket' || crossoversOf(file, d).length > 0));
      expect(words(html), path).not.toMatch(/Qualified for the NIT|places decided/);
      expect(html, path).not.toContain('href="#qualified"');
    }
  });

  it('says in words that no bracket follows, and what a level crossover leads to', () => {
    const t = words(division);
    expect(t).toContain(CROSSOVERS_SUMMARY);
    expect(CROSSOVERS_SUMMARY).toMatch(/^No knockout bracket: after pool play, paired pools meet by place\./);
    expect(CROSSOVERS_SUMMARY).toContain('A level crossover goes to a shoot-out, whose winner TourneyMachine does not always post.');
    expect(t).toContain('TourneyMachine’s order among them settles nothing.');
    expect(t).not.toContain('alphabetically');
  });
});

describe('a team’s page', () => {
  it('names the crossover it played', () => {
    const t = words(team);
    const sf = FILE.teams.find((x) => x.slug === 'u16-sf-hawks')!;
    const own = FILE.games.find((g) => g.kind === 'placement' && g.sides.some((x) => x.teamId === sf.id))!;
    expect(own.sides.map((s) => s.source!.place)).toEqual([4, 4]);
    expect(t).toContain('4th v 4th crossover');
    // Its games are all there is once it has no game ahead: no section on where its place could send it.
    expect([...sections(team).keys()]).toEqual(['games', 'pool']);
  });
});

describe('the layouts', () => {
  it('a site’s ships its teams’ follow marks, keyed off data-nitq-follow; the season’s none', async () => {
    const site = render((await R.Layout({ children: createElement('main') })) as React.ReactElement);
    expect(site).toContain('[data-nitq-follow~=u16-sf-hawks]');
    expect(site).not.toMatch(/\[data-(fest|star)-follow/);
    const all = render((await SEASON.Layout({ children: createElement('main') })) as React.ReactElement);
    expect(all).not.toContain('[data-nitq-follow~=');
    // Both lead up to their series and /tournaments (DESIGN §57).
    for (const html of [site, all]) expect(html).toMatch(/<nav aria-label="Breadcrumb"[^>]*>.*href="\/tournaments"/);
    expect(site).toContain('href="/tournaments/nitq-brighton"');
    expect(all).toContain('href="/tournaments/nitq"');
  });
});

/**
 * What the copy says of every site, held against the data here (ci, and the refresh's non-blocking check) and not in
 * tests/data/nitq-file.test.ts (which every refresh runs before it commits): a site played to another format must not
 * stop the scores updating, but should be seen so the copy is fixed.
 */
describe('the event as the copy describes it', () => {
  it('pairs pools for the crossovers by place at every site: 1st v 1st, 2nd v 3rd both ways, 4th v 4th', () => {
    for (const { site, file } of nitqSites()) {
      for (const g of file.games.filter((x) => x.kind === 'placement')) {
        const [a, b] = g.sides.map((s) => s.source!);
        expect(a!.poolId, `${site.slug} ${g.number}`).not.toBe(b!.poolId);
        expect(placesOf(g), `${site.slug} ${g.number}`).toMatch(/^(1 v 1|2 v 3|4 v 4)$/);
      }
    }
  });

  it('has no crossover game between named teams of two pools at any site (all are fed from places)', () => {
    for (const { site, file } of nitqSites()) expect(file.games.every((g) => g.kind !== 'crossover'), site.slug).toBe(true);
  });

  it('gives each site’s age groups U-16 and U-19 girls’ divisions, indoors', () => {
    for (const { site, file } of nitqSites()) {
      for (const d of file.divisions) expect([d.slug, d.name, d.short, d.format], site.slug).toEqual([d.slug, `U-${d.short.slice(1)} Girls`, d.short, 'Indoor']);
      expect(file.divisions.map((d) => d.slug).every((s) => s === 'u16' || s === 'u19'), site.slug).toBe(true);
    }
  });
});

/** The names the pages print (ci only), as TourneyMachine and USA Field Hockey published them on 2026-12-18. */
describe('the event’s names as published on 2026-12-18', () => {
  it('Brighton is the 2026 Legacy Center Sports Complex NITQ, Dec 19–20, at the Legacy Center in Brighton, Mich.', () => {
    const t = FILE.tournament;
    expect([t.id, t.name, t.startDate, t.endDate, t.timeZone, t.utcOffset]).toEqual([
      EVENT.tournamentId,
      '2026 Legacy Center Sports Complex NITQ',
      '2026-12-19',
      '2026-12-20',
      'America/New_York',
      '-05:00',
    ]);
    expect([t.venue.name, t.venue.city, t.venue.state]).toEqual(['Legacy Center', 'Brighton', 'MI']);
    // The page's own name for it is the series' and the season's (DESIGN §74.1).
    expect(words(hub)).toMatch(/^NIT Qualifier, Brighton, 2026–27 Brighton, Mich\. Dec 19–20, 2026/);
  });

  it('lists SF Hawks in both of Brighton’s divisions, under the club’s one name, whose page has both teams there', () => {
    for (const slug of ['u16-sf-hawks', 'u19-sf-hawks'])
      expect(
        FILE.teams.some((t) => t.slug === slug),
        slug,
      ).toBe(true);
    expect(clubs).toContain('href="/clubs/sf-hawks#nitq-brighton-2027">SF Hawks</a>');
    const club = renderClubPage('sf-hawks');
    const there = club.slice(club.indexOf('id="nitq-brighton-2027"'));
    for (const slug of ['u16-sf-hawks', 'u19-sf-hawks']) expect(there, slug).toContain(`href="${BASE}/teams/${slug}"`);
  });
});
