/**
 * The params each dynamic route must prerender, exactly. The two prerender gates share them, so they agree page for
 * page: scripts/checks/assert-prerender.ts (`next build`) and assert-vinext-prerender.ts (the vinext builds, Node and
 * Worker).
 *
 * They come from the build's INPUT, never from its output: the snapshot as the build loads it, the league and team
 * configs, the clubs file and the events' files. Three other lists of routes are apart on purpose: app/sitemap.ts is
 * what a gate checks, never its oracle; a11y-axe.mjs loads one page a family; smoke-server.sh is a contract plain bash
 * reads.
 */

import path from 'node:path';
import { LEAGUE_IDS, TOURNAMENT_LEAGUE_IDS } from '../../../../src/catalog/leagues/leagues';
import {
  HAS_CLUB_LEAGUE,
  HAS_CLUB_RESULTS,
  HAS_FESTIVAL,
  HAS_NATIONAL_CLUBS,
} from '../../../../src/catalog/sports/features';
import type { ArchiveEdition } from '../../../../src/domain/tournaments/archive-editions';
import { archiveEditionsOf } from '../../../../src/domain/tournaments/archive-editions';
import { siteClubOfClubs } from '../../../../src/domain/club-rating/national-club-teams';
import { TEAMS } from '../../../../src/catalog/teams/teams';
import { gameSlug } from '../../../../src/domain/games/game-slug';
import { gameAliasTable } from '../../../../src/domain/games/game-urls';
import { seriesPath } from '../../../../src/domain/tournaments/editions';
import type { Snapshot } from '../../../../src/model/snapshot';
import { ncvaEvents } from '../../../../src/store/club-season/ncva';
import { getClubSlugs } from '../../../../src/store/clubs/clubs';
import { getFreshmanGameSlugs, getFreshmanGames, hasFreshmanLevel } from '../../../../src/store/levels/freshman';
import { getJvGameSlugs } from '../../../../src/store/levels/jv';
import { archiveDivisionParams } from '../../../../src/store/tournaments/archive';
import {
  festivalDivisionSlugs,
  festivalTeamSlugs,
} from '../../../../src/store/tournaments/live-event-files';
import { readNationalArchive } from '../../../../src/store/tournaments/national-club-archive';
import { nationalTeamsAndPages, pagesAtNational } from '../../../../src/store/tournaments/national-club-directory';
import { getNationalClubs } from '../../../../src/store/tournaments/national-clubs';
import { readPastEditions } from '../../../../src/store/tournaments/past-results';
import { readRankingEditions } from '../../../../src/store/tournaments/ranking-results';
import { builtEditions, builtSeries, liveEditions } from '../../../../src/store/tournaments/tournaments';
import { leagueFamilies } from './club-season-pages';
import { diff, sample } from './name-lists';

/**
 * The repository, not the working directory: tests/scripts/assert-prerender.test.ts runs the gate from a scratch
 * folder.
 */
const REPOSITORY = path.resolve(import.meta.dirname, '..', '..', '..', '..');

/** The params each dynamic family must prerender, exactly. */
export interface ExpectedFamilies {
  leagueIds: readonly string[];
  /** The league-tournament leagues: the /playoffs/[league] family. */
  tournament: readonly string[];
  gameParams: readonly string[];
  /**
   * Every alias of a game (`Game.aliases`: a slug it had, or its id, the URL before slugs): never a page
   * (next.config.ts and proxy.ts redirect it to the game's slug, src/store/redirects/games.ts), so never a
   * prerendered file and never in the sitemap.
   */
  redirectParams: readonly string[];
  /** The distinct game dates, sorted. */
  dates: readonly string[];
  slugs: readonly string[];
  clubSlugs: readonly string[];
  /** Every listed JV game's slug (src/store/levels/jv.ts): the /jv/game/[id] family. */
  jvGameParams: readonly string[];
  /** The /freshman/[league] family: every league in a build with the freshman level, none in any other. */
  freshmanLeagueIds: readonly string[];
  /** Those with no listed freshman game: an empty page each, `noindex` and no sitemap entry. */
  emptyFreshmanLeagueIds: readonly string[];
  /** Every listed freshman game's slug (src/store/levels/freshman.ts): the /freshman/game/[id] family. */
  freshmanGameParams: readonly string[];
  /**
   * The tournaments (DESIGN §57, §58), as paths without `.html`, from src/domain/tournaments/editions.ts, the events'
   * files (through src/store/tournaments/tournaments.ts) and the archive's: each series with pages
   * (`tournaments/<series>`), each edition (`tournaments/<series>/<edition>`), each live-family edition's schedule,
   * club index and divisions, each archived edition's divisions when it has two or more (`…/<edition>/<page>`), and the
   * live editions' teams; none outside field hockey.
   */
  tournamentSeries: readonly string[];
  tournamentEditions: readonly string[];
  tournamentPages: readonly string[];
  tournamentTeams: readonly string[];
  /** /national-clubs (DESIGN §59): every club page there (`national-clubs/<club>`); none outside field hockey. */
  nationalClubs: readonly string[];
  /**
   * The NCVA league's pages (DESIGN §41), as paths without `.html`: each age group's
   * (`club-season/<season>/<key>/<age group>`), each round's with public results (`…/<age group>/<round>`) and each
   * club team's season page (`clubs/<club>/<season>/<team>`, a team with a club record). None outside volleyball.
   */
  leagueAgeGroups: readonly string[];
  leagueRounds: readonly string[];
  leagueTeams: readonly string[];
  /**
   * Each season's days of play (`club-season/<season>/day/<date>`): any event's day with a match whose round shows its
   * results.
   */
  leagueDays: readonly string[];
}

/**
 * Each family's expected params, and the cross-checks that make them trustworthy: the snapshot's
 * leagues and tournament leagues are the config's, its teams are the registry's by name and in
 * order, and no alias is also a game's slug, whose page the redirect would hide. Each disagreement goes to `fail`.
 */
export function expectedFamilies(snapshot: Snapshot, fail: (msg: string) => void): ExpectedFamilies {
  const snapshotLeagues = snapshot.season.leagues.map((l) => l.id);
  if (JSON.stringify(snapshotLeagues) !== JSON.stringify([...LEAGUE_IDS])) {
    fail(`snapshot season.leagues [${snapshotLeagues.join(', ')}] ≠ src/catalog/leagues/leagues.ts LEAGUE_IDS [${LEAGUE_IDS.join(', ')}]`);
  }

  const gameParams = snapshot.games.map((g) => gameSlug(g));
  if (new Set(gameParams).size !== gameParams.length) fail('two games share a slug');
  const unnamed = snapshot.games.filter((g) => g.slug === undefined).map((g) => g.contestId);
  if (unnamed.length) fail(`games with no stored slug: ${sample(unnamed)}`);
  // The table drops an alias that is a slug (src/domain/games/game-urls.ts rule 3), so a listed one that is missing
  // from it is exactly an alias that would hide a page.
  const redirectParams = [...gameAliasTable(snapshot.games).keys()];
  const listed = snapshot.games.flatMap((g) => g.aliases ?? []);
  const overlap = listed.filter((p) => gameParams.includes(p));
  if (overlap.length) fail(`aliases that are also a game's slug: ${sample(overlap)}`);

  const slugs = snapshot.teams.map((t) => t.slug);
  const registry = TEAMS.map((t) => t.slug);
  const missing = diff(registry, slugs);
  const extra = diff(slugs, registry);
  if (missing.length || extra.length || slugs.join('|') !== registry.join('|')) {
    fail(
      `snapshot teams ≠ the ${registry.length}-team registry (missing: ${sample(missing) || 'none'}; ` +
        `extra: ${sample(extra) || 'none'}${missing.length || extra.length ? '' : '; order differs'})`,
    );
  }

  const tournament = [...TOURNAMENT_LEAGUE_IDS];
  const snapshotTournament = snapshot.season.leagues
    .filter((l) => l.postseasonKind === 'league-tournament')
    .map((l) => l.id);
  if (JSON.stringify(snapshotTournament) !== JSON.stringify(tournament)) {
    fail(`snapshot tournament leagues [${snapshotTournament.join(', ')}] ≠ TOURNAMENT_LEAGUE_IDS [${tournament.join(', ')}]`);
  }

  return {
    leagueIds: [...LEAGUE_IDS],
    tournament,
    gameParams,
    redirectParams,
    dates: [...new Set(snapshot.games.map((g) => g.dateKey))].sort(),
    slugs,
    clubSlugs: getClubSlugs(),
    jvGameParams: getJvGameSlugs(),
    freshmanLeagueIds: hasFreshmanLevel() ? [...LEAGUE_IDS] : [],
    emptyFreshmanLeagueIds: emptyFreshmanLeagues(),
    freshmanGameParams: getFreshmanGameSlugs(),
    ...tournamentFamilies(),
    nationalClubs: nationalClubFamily(),
    ...leagueFamilies(HAS_CLUB_LEAGUE ? ncvaEvents() : []),
  };
}

/** The leagues whose teams are in no listed freshman game; none in a build without the level. */
export function emptyFreshmanLeagues(): string[] {
  if (!hasFreshmanLevel()) return [];
  const playing = new Set(getFreshmanGames().flatMap((g) => [g.home.teamId, g.away.teamId]));
  const leagues = new Set(TEAMS.filter((t) => playing.has(t.id)).map((t) => t.league));
  return LEAGUE_IDS.filter((id) => !leagues.has(id));
}

/**
 * Every national club page (DESIGN §59, §75.1), by club slug: the registry's clubs with a tied team at a live edition (the
 * events' files) or in the archive (read from the repository), but for this site's own, whose page is at /clubs; none
 * outside field hockey.
 */
export function nationalClubFamily(): string[] {
  if (!HAS_NATIONAL_CLUBS) return [];
  const { teams, pages } = nationalTeamsAndPages(readNationalArchive(REPOSITORY));
  return pagesAtNational(pages, siteClubOfClubs(getNationalClubs(), teams)).map((p) => p.club.slug);
}

/**
 * The archive's editions (DESIGN §58), read from the repository, not the working directory: the gate's own test runs
 * it from a scratch folder. None outside field hockey.
 */
export function repositoryArchive(): ArchiveEdition[] {
  if (!HAS_CLUB_RESULTS || !HAS_FESTIVAL) return [];
  return archiveEditionsOf(readPastEditions(REPOSITORY), readRankingEditions(REPOSITORY));
}

/** Every tournament page this build has (DESIGN §57, §58), as paths without `.html`; none outside field hockey. */
export function tournamentFamilies(
  archive: readonly ArchiveEdition[] = repositoryArchive(),
): Pick<ExpectedFamilies, 'tournamentSeries' | 'tournamentEditions' | 'tournamentPages' | 'tournamentTeams'> {
  const at = (path: string) => path.slice(1);
  const live = liveEditions();
  return {
    tournamentSeries: builtSeries(archive).map((s) => at(seriesPath(s.slug))),
    tournamentEditions: builtEditions(archive).map((e) => at(e.path)),
    tournamentPages: [
      ...live.flatMap((e) => [`${at(e.path)}/schedule`, `${at(e.path)}/clubs`, ...festivalDivisionSlugs(e.festivalKey).map((d) => `${at(e.path)}/${d}`)]),
      ...archiveDivisionParams(archive).map((p) => `tournaments/${p.series}/${p.edition}/${p.division}`),
    ],
    tournamentTeams: live.flatMap((e) => festivalTeamSlugs(e.festivalKey).map((t) => `${at(e.path)}/teams/${t}`)),
  };
}
