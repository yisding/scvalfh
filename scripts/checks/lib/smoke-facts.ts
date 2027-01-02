/**
 * What scripts/checks/smoke-server.sh holds a server to, read from the files this tree holds (what the server was built
 * from), never from the server. Run from the repository's root:
 *
 *   node_modules/.bin/tsx scripts/checks/lib/smoke-facts.ts
 *
 * Line 1: COUNT_FIELDS, space-separated, in that order. Line 2: the ids of the leagues with a league tournament. Line
 * 3: every league's id. Then `<old segment> <slug>` for each old address of a game. The script reads the lines by
 * number and line 1 by position, so tests/scripts/smoke-facts.test.ts holds its `read` to COUNT_FIELDS.
 */
import { readFileSync } from 'node:fs';

import { DATA_DIR } from '../../../src/catalog/sports/current';
import { HAS_CLUB_HUB, HAS_CLUB_RANKINGS, HAS_COLLEGE_RANKINGS, HAS_RECRUITING } from '../../../src/catalog/sports/features';
import { HOME_PAGE_PATH } from '../../../src/catalog/sports/home';
import { gameIdToParam } from '../../../src/domain/games/game-id';
import { getSnapshot } from '../../../src/store/season/snapshot';
import { archiveDivisionParams } from '../../../src/store/tournaments/archive';
import { festivalDivisionSlugs, festivalTeamSlugs } from '../../../src/store/tournaments/live-event-files';
import { builtEditions, builtSeries, liveEditions } from '../../../src/store/tournaments/tournaments';
import { runCliIfMain } from '../../lib/cli';
import { nationalClubFamily } from './prerender/expected-families';

/** Line 1's fields, by the name smoke-server.sh reads each into. */
export const COUNT_FIELDS = [
  'n_games',
  'n_dates',
  'n_teams',
  'n_leagues',
  'n_tournaments',
  'n_clubs',
  'n_tournament_pages',
  'live_edition',
  'nitq_edition',
  'home_page',
  'has_hub',
  'n_national',
  'has_rankings',
  'has_college',
  'has_recruiting',
] as const;

type Counts = Record<(typeof COUNT_FIELDS)[number], number | string>;

/**
 * The pages under /tournaments (DESIGN §57, §58): the index, each series and edition; for each live edition its
 * schedule, club index, divisions and teams; and the divisions of each archived edition with two or more. None in a
 * build without them.
 */
function tournamentPages(): number {
  if (builtEditions().length === 0) return 0;
  const live = liveEditions().map(
    ({ festivalKey }) => 2 + festivalDivisionSlugs(festivalKey).length + festivalTeamSlugs(festivalKey).length,
  );
  return 1 + builtSeries().length + builtEditions().length + live.reduce((n, pages) => n + pages, 0) + archiveDivisionParams().length;
}

function counts(): Counts {
  // The snapshot as the site loads it: src/store/season/snapshot.ts adds a game for each official fixture and each
  // configured game the feeds lack, and every one of them has a page.
  const { games, teams, season } = getSnapshot();
  const { clubs } = JSON.parse(readFileSync(`${DATA_DIR}/clubs.json`, 'utf8')) as { clubs: unknown[] };
  return {
    n_games: games.length,
    n_dates: new Set(games.map((g) => g.dateKey)).size,
    n_teams: teams.length,
    n_leagues: season.leagues.length,
    n_tournaments: season.leagues.filter((l) => l.postseasonKind === 'league-tournament').length,
    // Every club has a page, one with no tied player included.
    n_clubs: clubs.length,
    n_tournament_pages: tournamentPages(),
    live_edition: liveEditions()[0]?.path ?? 'none',
    nitq_edition: liveEditions().find((e) => e.festivalKey.startsWith('nitq/'))?.path ?? 'none',
    home_page: HOME_PAGE_PATH,
    has_hub: HAS_CLUB_HUB ? 1 : 0,
    // One page per registry club with a tied team that has no page at /clubs (DESIGN §59, §75.1).
    n_national: nationalClubFamily().length,
    has_rankings: HAS_CLUB_RANKINGS ? 1 : 0,
    has_college: HAS_COLLEGE_RANKINGS ? 1 : 0,
    has_recruiting: HAS_RECRUITING ? 1 : 0,
  };
}

/**
 * Each old URL segment of a game, and the slug it redirects to: every alias (src/domain/games/game-urls.ts: a slug the
 * game had, or the id it was published at before slugs), and, for a schedule-only game whose slug is its `official-` id
 * without the prefix, that id: such a game is not stored, so nothing lists an alias for it (proxy.ts redirects it).
 */
function oldGameSegments(): Map<string, string> {
  const { games } = getSnapshot();
  const old = new Map<string, string>();
  for (const game of games) {
    if (game.contestId === `official:${game.slug}`) old.set(gameIdToParam(game.contestId), game.slug!);
    for (const alias of game.aliases ?? []) old.set(alias, game.slug!);
  }
  for (const game of games) old.delete(game.slug!);
  return old;
}

export function smokeFactLines(): string[] {
  const { leagues } = getSnapshot().season;
  const line1 = counts();
  return [
    COUNT_FIELDS.map((field) => line1[field]).join(' '),
    leagues.filter((l) => l.postseasonKind === 'league-tournament').map((l) => l.id).join(' '),
    leagues.map((l) => l.id).join(' '),
    ...[...oldGameSegments()].map(([segment, slug]) => `${segment} ${slug}`),
  ];
}

runCliIfMain(import.meta.url, () => {
  for (const line of smokeFactLines()) console.log(line);
  return 0;
});
