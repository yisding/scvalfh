/**
 * A league's own schedule is a source for a game: a fixture it publishes that no other source lists is still on the
 * site's schedule (owner decision, 2026-11-14: "if you have an official league source for a game, but it's not on
 * MaxPreps, still put it on the schedule"), as a San Diego playoff game only the Section's bracket sheet has is
 * (src/ingest/crosscheck/sds-sheet-results.ts, `cifsds:` games), and as src/domain/levels/jv-official.ts lists a JV
 * game from the league's schedule.
 *
 * `fixtureGames` turns each unmatched official fixture (`snapshot.officialFixtures`) whose two schools are registry
 * teams of its division into a game: the schedule's date, start and host, contest id `official:<date>-<away>-at-
 * <home>`, a league game counted for the fixture's division (it IS the league's fixture, and carries its official
 * stamp, with the JV slot the schedule gives), `provenance.schedule` the league document. Before its day it is
 * 'scheduled'; once its day has passed it is 'score-pending': the league scheduled it and no source has a score,
 * which is never shown as 0-0. It has no score, so no table or record moves, and it goes the day a source lists
 * the game, which then matches the fixture. A fixture with a school outside the registry stays a fixture.
 *
 * Applied where the site reads the snapshot (src/store/season/snapshot.ts), not stored: the stored file keeps the
 * fixture in `officialFixtures`, which the pipeline's matcher and the si.com fill (D2 rule 2) read. Pure: no I/O, no
 * clock.
 */

import { byDateThenId } from '../games/game-order';
import { datesAtLocal } from '../../core/dates';
import { officialContestId } from '../games/game-id';
import { assignGameSlugs } from '../games/game-urls';
import { LEDGER_VIEW, type FixtureMoves } from '../corrections/ledger';
import { getTeamBySlug } from '../../catalog/teams/teams';
import type { Game, GameSide, OfficialFixture } from '../../model/game';
import type { Team } from '../../model/team';

const sideOf = (team: Team): GameSide => ({ teamId: team.id, slug: team.slug, name: team.name, score: null, result: null });

/**
 * The game an unmatched fixture lists, or null when a school is outside the registry or the division. `moves` are the
 * ledger's (the site's default); the pipeline passes the editor's (src/ingest/pipeline/steps/assemble-step.ts).
 */
export function fixtureGame(fixture: OfficialFixture, today: string, fetchedAt: string, moves: FixtureMoves = LEDGER_VIEW.moves): Game | null {
  const listedHome = fixture.homeSlug ? getTeamBySlug(fixture.homeSlug) : undefined;
  const listedAway = fixture.awaySlug ? getTeamBySlug(fixture.awaySlug) : undefined;
  if (!listedHome || !listedAway || listedHome.division !== fixture.division || listedAway.division !== fixture.division) return null;
  // A league fixture the ledger links to a fixture of its own (`moves`) is listed on the ledger's day and at its
  // host; its official stamp keeps the league's date and fixture id.
  const move = moves[fixture.id];
  const dateKey = move?.dateKey ?? fixture.dateKey;
  const [home, away] = move && move.home === listedAway.slug ? [listedAway, listedHome] : [listedHome, listedAway];
  return {
    contestId: officialContestId(dateKey, away.slug, home.slug),
    ...datesAtLocal(dateKey, fixture.time),
    isDateTba: false,
    home: sideOf(home),
    away: sideOf(away),
    site: 'home',
    status: dateKey < today ? 'score-pending' : 'scheduled',
    isLeague: true,
    leagueDivision: fixture.division,
    contestTypes: { home: null, away: null },
    countsFor: fixture.division,
    postseason: null,
    otPeriods: 0,
    isOt: false,
    isForfeit: false,
    forfeitBy: null,
    decider: null,
    shootout: null,
    official: {
      scheduledDate: fixture.dateKey,
      division: fixture.division,
      source: fixture.source,
      fixtureId: fixture.id,
      pass: 'same-date',
      ...(fixture.jv ? { jv: fixture.jv } : {}),
    },
    venue: { text: null },
    urls: { maxpreps: null, nfhsStream: null, goFan: null },
    provenance: { scores: fixture.source, schedule: fixture.source, fetchedAt },
  };
}

/**
 * `games` with a game for every unmatched fixture that can be one (in `byDateThenId` order), and the fixtures that
 * cannot (`rest`). A fixture whose id a game already carries, or whose contest id is already taken, adds nothing.
 *
 * Each listed game gets its slug here (src/domain/games/game-slug.ts: its date and sides, which is its contest id without the
 * `official:` prefix), clear of the slugs `games` hold, so the site and the pipeline (src/ingest/pipeline/steps/assemble-step.ts
 * gameUrlsOf) name it alike without storing it. `/game/official-<date>-<away>-at-<home>`, its URL before slugs,
 * is redirected to that slug by proxy.ts. The pipeline keeps new stored games off it; only where a stored game
 * of the same day and pair already had the slug does the listed game take `-2`, and it was never at an
 * `official-` URL then.
 */
export function withFixtureGames(
  games: readonly Game[],
  unmatched: readonly OfficialFixture[],
  today: string,
  fetchedAt: string,
  moves?: FixtureMoves,
): { games: Game[]; listed: Game[]; rest: OfficialFixture[] } {
  const stamped = new Set(games.map((g) => g.official?.fixtureId).filter((id): id is string => id !== undefined));
  const ids = new Set(games.map((g) => g.contestId));
  const listed: Game[] = [];
  const rest: OfficialFixture[] = [];
  for (const f of unmatched) {
    if (stamped.has(f.id)) continue;
    const g = fixtureGame(f, today, fetchedAt, moves);
    if (!g || ids.has(g.contestId)) {
      rest.push(f);
      continue;
    }
    ids.add(g.contestId);
    listed.push(g);
  }
  const taken = games.map((g) => g.slug).filter((slug): slug is string => slug !== undefined);
  const slugs = assignGameSlugs(listed, () => undefined, taken);
  for (const g of listed) g.slug = slugs.get(g.contestId);
  return { games: listed.length > 0 ? [...games, ...listed].sort(byDateThenId) : [...games], listed, rest };
}
