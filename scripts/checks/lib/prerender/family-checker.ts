/**
 * Holds one build's prerendered files to the expected families (expected-families.ts).
 */

import { ARCHIVE_SEASON } from '../../../../src/catalog/sports/current-season';
import type { ExpectedFamilies } from './expected-families';
import { ALL_FIXED_PAGES } from './fixed-pages';
import { diff, sample } from './name-lists';

/**
 * The per-family check over one build's prerendered files (forward-slash paths relative to the
 * prerender directory). Pages are `<family>/X.html`; an OG card is `<family>/X<cardSuffix>`, which
 * is `/opengraph-image.body` under `.next` and `/opengraph-image.route` under vinext.
 */
export function makeFamilyChecker(
  files: readonly string[],
  opts: { cardSuffix: string; fail: (msg: string) => void },
) {
  const { cardSuffix, fail } = opts;
  /** `<family> got/expected` for each family checked, in order, for the summary line. */
  const counts: string[] = [];

  /** The `.html` pages directly inside `<family>/`, by name (no extension). */
  function pagesIn(family: string): string[] {
    const prefix = `${family}/`;
    return files
      .filter((f) => f.startsWith(prefix) && f.endsWith('.html') && !f.slice(prefix.length).includes('/'))
      .map((f) => f.slice(prefix.length, -'.html'.length));
  }

  /** The names `X` with a prerendered `<family>/X` card. */
  function cardsIn(family: string): string[] {
    const prefix = `${family}/`;
    return files
      .filter((f) => f.startsWith(prefix) && f.endsWith(cardSuffix))
      .map((f) => f.slice(prefix.length, -cardSuffix.length))
      .filter((name) => name !== '' && !name.includes('/') && !name.startsWith('['));
  }

  /**
   * The family's members among the pages directly inside `<family>/`: every one but a fixed page living in the same
   * folder (another sport's build writes a fixed page as a 404 page there too), unless the family expects that name
   * itself (history/2025-26).
   */
  function membersOf(family: string, expected: readonly string[]): string[] {
    return pagesIn(family).filter((x) => expected.includes(x) || !(ALL_FIXED_PAGES as readonly string[]).includes(`${family}/${x}`));
  }

  /** Exact page set for a family, then OG/page parity BY NAME (never by count). */
  function family(name: string, expected: readonly string[], { og }: { og: boolean }): void {
    const got = membersOf(name, expected);
    counts.push(`${name} ${got.length}/${expected.length}`);
    const missing = diff(expected, got);
    const extra = diff(got, expected);
    if (missing.length) fail(`${name}/: ${missing.length} expected page(s) not prerendered: ${sample(missing)}`);
    if (extra.length) fail(`${name}/: ${extra.length} unexpected page(s) prerendered: ${sample(extra)}`);
    if (new Set(expected).size !== expected.length) fail(`${name}/: the expected params contain duplicates`);
    if (!og) return;
    const cards = cardsIn(name);
    const noCard = diff(got, cards);
    const noPage = diff(cards, got);
    if (noCard.length) fail(`${name}/: page without its opengraph-image: ${sample(noCard.map((x) => `${name}/${x}.html`))}`);
    if (noPage.length) fail(`${name}/: opengraph-image without its page: ${sample(noPage.map((x) => `${name}/${x}/opengraph-image`))}`);
  }

  /** Every family both builds prerender, each against its expected params. */
  function allFamilies(expected: ExpectedFamilies): void {
    family('standings', expected.leagueIds, { og: true });
    family('schedule', expected.leagueIds, { og: true });
    family('playoffs', expected.tournament, { og: true });
    family('game', expected.gameParams, { og: true });
    family('scores', expected.dates, { og: true });
    family('teams', expected.slugs, { og: true });
    // One JV calendar per league (app/jv/[league]); it takes the root OG card.
    family('jv', expected.leagueIds, { og: false });
    // One page per listed JV game (app/jv/game/[id]), each with its OG card.
    family('jv/game', expected.jvGameParams, { og: true });
    // The freshman level (girls soccer and boys basketball): one calendar per league and one page per listed game,
    // each taking the root OG card; none at all in a build without the level.
    family('freshman', expected.freshmanLeagueIds, { og: false });
    family('freshman/game', expected.freshmanGameParams, { og: false });
    family('history', [ARCHIVE_SEASON], { og: false });
    // One page per club of data/field-hockey/clubs.json, a club with no tied player included; no OG card (the
    // clubs pages take the root one), so no parity check either.
    family('clubs', expected.clubSlugs, { og: false });
    // The tournaments (DESIGN §57, §58), all on the root OG card: nested families, checked by full path. An edition's
    // `schedule` and `clubs` are no division's slug (FESTIVAL_RESERVED_SLUGS;
    // tests/store/tournaments/tournaments-archive.test.ts for an archived edition's), so `…/<edition>/<page>` holds
    // them and the divisions alone, live and archived, and `teams/<team>` is one level deeper. An event has no page for a
    // club (DESIGN §74.1): nothing is under `clubs/`.
    nested('tournament series', /^tournaments\/[^/]+$/, expected.tournamentSeries);
    nested('tournament editions', /^tournaments\/[^/]+\/[^/]+$/, expected.tournamentEditions);
    nested('tournament pages', /^tournaments\/[^/]+\/[^/]+\/[^/]+$/, expected.tournamentPages);
    nested('tournament club pages', /^tournaments\/[^/]+\/[^/]+\/clubs\/[^/]+$/, []);
    nested('tournament teams', /^tournaments\/[^/]+\/[^/]+\/teams\/[^/]+$/, expected.tournamentTeams);
    // National clubs (DESIGN §59), on the root OG card: one page per club.
    family('national-clubs', expected.nationalClubs, { og: false });
    // The NCVA league's pages (DESIGN §41), all on the root OG card: nested families, checked by full path.
    // `day` is no event's key (src/domain/club-season/ncva-events.ts), so `club-season/<season>/day/<date>` is the day
    // pages' alone.
    nested('club-season age groups', /^club-season\/[^/]+\/(?!day\/)[^/]+\/[^/]+$/, expected.leagueAgeGroups);
    nested('club-season days', /^club-season\/[^/]+\/day\/[^/]+$/, expected.leagueDays);
    nested('club-season rounds', /^club-season\/[^/]+\/[^/]+\/[^/]+\/[^/]+$/, expected.leagueRounds);
    nested('club team seasons', /^clubs\/[^/]+\/[^/]+\/[^/]+$/, expected.leagueTeams);
  }

  /** Exact page set for a family nested deeper than one folder: the `.html` pages whose path (no extension) matches. */
  function nested(name: string, pattern: RegExp, expected: readonly string[]): void {
    const got = files.filter((f) => f.endsWith('.html')).map((f) => f.slice(0, -'.html'.length)).filter((f) => pattern.test(f));
    counts.push(`${name} ${got.length}/${expected.length}`);
    const missing = diff(expected, got);
    const extra = diff(got, expected);
    if (missing.length) fail(`${name}: ${missing.length} expected page(s) not prerendered: ${sample(missing)}`);
    if (extra.length) fail(`${name}: ${extra.length} unexpected page(s) prerendered: ${sample(extra)}`);
    if (new Set(expected).size !== expected.length) fail(`${name}: the expected params contain duplicates`);
  }

  return { pagesIn, membersOf, cardsIn, family, nested, allFamilies, counts };
}
