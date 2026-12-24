import {
  gamePageInputs,
  latestContentDate,
  removalsForGame,
  removalsOnDay,
  scoreDayInputs,
} from '../../../domain/snapshot/content-dates';
import { gameHref } from '../../../domain/games/game-id';
import { freshmanGameHref, getFreshmanFetchedAt, getFreshmanGames } from '../../../store/levels/freshman';
import { getJvFetchedAt, getJvGames, getJvGamesOn, jvGameHref } from '../../../store/levels/jv';
import { getGameDates, getGames, getOfficialFixtures } from '../../../store/season/games';
import { getFetchedAt } from '../../../store/season/snapshot';
import { getContentRemovals } from '../../../store/season/source-report';
import { entry, type SitemapEntry } from './entry';

/**
 * The season's days and games. A date page and a game page take the latest content stamp of the games they are built from
 * (src/domain/snapshot/content-dates.ts): the pipeline's own `contentChangedAt` where it is set, else MaxPreps' stamp, and
 * the stamps of the contests that left them (`contentRemovals`: a deleted or moved game changes the pages it leaves). So
 * a September final stops "changing" twice a day.
 */

/** Built from the day's varsity and JV games and the games behind an upcoming row's records. */
export function scoreDayEntries(): SitemapEntry[] {
  const games = getGames();
  const removals = getContentRemovals();
  // A day page also lists that day's official fixtures no game matched. They carry no stamp of their own, and the
  // official sources are read on every run, so such a day takes the snapshot's: it can change with any fetch.
  const fixtureDays = new Set(getOfficialFixtures().map((f) => f.dateKey));
  return getGameDates().map((date) =>
    entry(
      `/scores/${date}`,
      fixtureDays.has(date)
        ? new Date(getFetchedAt())
        : latestContentDate([...scoreDayInputs(getGames({ date }), games), ...getJvGamesOn(date)], getFetchedAt(), removalsOnDay(removals, date)),
      'weekly',
      0.5,
    ),
  );
}

/**
 * Built from the game, the sides' games behind the records it prints and the season series. Each is listed at its slug
 * (`gameHref`), the one URL its page answers at; an alias redirects (src/store/redirects/games.ts) and is not listed.
 */
export function gameEntries(): SitemapEntry[] {
  const games = getGames();
  const removals = getContentRemovals();
  return games.map((game) =>
    entry(gameHref(game), latestContentDate(gamePageInputs(game, games), getFetchedAt(), removalsForGame(removals, game)), 'weekly', 0.4),
  );
}

/**
 * When a JV page last changed: the later of the JV file and the snapshot, since src/store/levels/jv.ts classifies the JV
 * games against the varsity snapshot's games and official fixtures, so either can change the page.
 */
export function jvStamp(): Date {
  return new Date(Math.max(Date.parse(getJvFetchedAt()), Date.parse(getFetchedAt())));
}

export function jvGameEntries(): SitemapEntry[] {
  const stamp = jvStamp();
  return getJvGames().map((game) => entry(jvGameHref(game) as string, stamp, 'weekly', 0.3));
}

/** The freshman file's own date, which alone feeds the freshman pages; null in a build with none. */
export function freshmanStamp(): Date | null {
  const fetchedAt = getFreshmanFetchedAt();
  return fetchedAt === null ? null : new Date(fetchedAt);
}

export function freshmanGameEntries(): SitemapEntry[] {
  const stamp = freshmanStamp();
  return stamp === null ? [] : getFreshmanGames().map((game) => entry(freshmanGameHref(game) as string, stamp, 'weekly', 0.2));
}
