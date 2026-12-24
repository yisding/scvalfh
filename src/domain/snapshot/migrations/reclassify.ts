/**
 * Upgrade "rules changed". A file whose games no longer classify as written, because a league's classification rule
 * changed (the Sunset: MaxPreps' flag, then every game between two of the eight) or a team moved division (Bonita and
 * Chaminade, from the Sunset to the LA independents), is classified again under the current config: `leagueDivision`
 * from the registry, `countsFor` from the pipeline's classifier, and the tables, cross-checks, health counts and season
 * windows after them.
 *
 * Without it the pipeline would reject its previous file on the `countsFor` check and run with none: nothing carried
 * forward, no guard against finals disappearing, and every existing final reported as newly added.
 */

import { leagueOfDivision } from '../../../catalog/leagues/leagues';
import { getTeamById, teamOfSide } from '../../../catalog/teams/teams';
import type { Game } from '../../../model/game';
import type { DivisionId, LeagueId } from '../../../model/ids';
import type { DivisionHealth, LeagueHealth } from '../../../model/run-report';
import type { Snapshot } from '../../../model/snapshot';
import { classifyGame, classifyGames, postseasonTag } from '../../games/classify';
import { buildCrossCheck } from '../../standings/cross-check';
import { divisionGames } from '../../standings/records';
import { countsOf } from '../counts';
import { leagueWindowOf } from '../season-build';
import { standingsWithRecounted } from './changed-divisions';
import { isObject, upgradeSide } from './shape';

/**
 * The registry's `leagueDivision` of a game: set only when BOTH sides are members of one division
 * (src/ingest/sources/maxpreps/games).
 */
function registryDivision(g: Game): DivisionId | null {
  const home = teamOfSide(g.home);
  const away = teamOfSide(g.away);
  return home && away && home.division === away.division ? home.division : null;
}

/** The divisions a file's health rows say fell back to MaxPreps' flag (the classifier's `degradedDivisions`). */
function degradedDivisionsOf(leagueHealth: readonly LeagueHealth[]): Set<DivisionId> {
  const out = new Set<DivisionId>();
  for (const h of leagueHealth) {
    for (const d of h.divisions) if (d.classification === 'fallback-contest-type') out.add(d.divisionId);
  }
  return out;
}

/**
 * A game with its sides re-resolved and `leagueDivision` from the registry; classification runs over the list
 * afterwards.
 */
function reassign(g: Game): Game {
  const home = upgradeSide(g.home);
  const away = upgradeSide(g.away);
  return { ...g, home, away, leagueDivision: registryDivision({ ...g, home, away }) };
}

/** Two postseason tags (or nulls) that say the same thing. */
function sameTag(a: Game['postseason'], b: Game['postseason']): boolean {
  if (!a || !b) return !a && !b;
  return a.kind === b.kind && a.leagueId === b.leagueId && a.via === b.via;
}

/**
 * A v2 object with at least one game that no longer classifies as written: its `leagueDivision` is not what
 * the registry says now, its `postseason` tag is not what `postseasonTag` gives under the current config (a
 * pairing window widened, a postseason date moved), or its `countsFor` is not what `classifyGame` returns under
 * the current rules (with the file's own degraded set). False for anything else, including a file
 * `parseSnapshot` would reject for another reason: that error is the caller's to report.
 */
export function needsReclassification(raw: unknown): boolean {
  if (!isObject(raw) || raw.schemaVersion !== 2 || !Array.isArray(raw.games) || !Array.isArray(raw.leagueHealth)) return false;
  try {
    const degraded = degradedDivisionsOf(raw.leagueHealth as LeagueHealth[]);
    return (raw.games as Game[]).some((g) => {
      const division = registryDivision(g);
      if (division !== g.leagueDivision) return true;
      const tag = postseasonTag({ ...g, leagueDivision: division });
      if (!sameTag(tag, g.postseason)) return true;
      return classifyGame({ ...g, leagueDivision: division, postseason: tag }, { degradedDivisions: degraded }) !== g.countsFor;
    });
  } catch {
    return false;
  }
}

/**
 * Reclassifies a v2 file under the current config (DESIGN §24.11). In order: (1) every game side in `games`
 * re-resolved by teamId, `leagueDivision` from the registry, then `postseason` and `countsFor` from the
 * pipeline's `classifyGames` with the file's own degraded set; (2) the standings rows of every division whose
 * classified games changed, recomputed by the same engine with MaxPreps' reported rows carried over (the other
 * divisions' rows stay byte-identical); (3) the cross-check from the merged rows; (4) those divisions' health
 * `countedFinals`, `backfilled` and `classification` (a rule that needs no document never falls back; the
 * other counts need a clock or a feed and stay as written); (5) those leagues' season windows; (6) `counts`.
 * Throws on input that `needsReclassification` rejects.
 */
export function reclassify(raw: unknown): unknown {
  if (!needsReclassification(raw)) throw new Error('src/domain/snapshot/migrations/reclassify.ts: not a v2 snapshot whose games need reclassifying');
  const v2 = raw as unknown as Snapshot;
  const degraded = degradedDivisionsOf(v2.leagueHealth);

  // 1. games — tags cleared first, so `classifyGames` re-derives `postseason` as well as `countsFor` (it keeps a
  //    tag that is already set, which is right for the pipeline's own pass and wrong for a file whose tags are stale).
  const games = classifyGames(v2.games.map((g) => ({ ...reassign(g), postseason: null })), { degradedDivisions: degraded });
  const changed = new Set<DivisionId>();
  // A tag that changed moves no table, but it moves the league's season window (a postseason game never
  // extends it, src/domain/snapshot/season-build.ts leagueWindowOf), so its league's window is recomputed in step 5.
  const retaggedLeagues = new Set<LeagueId>();
  v2.games.forEach((before, i) => {
    const after = games[i];
    if (!sameTag(before.postseason, after.postseason)) {
      for (const side of [after.home, after.away]) {
        const team = side.teamId ? getTeamById(side.teamId) : undefined;
        if (team) retaggedLeagues.add(team.league);
      }
    }
    if (before.leagueDivision === after.leagueDivision && before.countsFor === after.countsFor) return;
    for (const d of [before.leagueDivision, after.leagueDivision, before.countsFor, after.countsFor]) if (d !== null) changed.add(d);
  });
  const changedLeagues = new Set([...[...changed].map((d) => leagueOfDivision(d).id), ...retaggedLeagues]);

  // 2. standings: the changed divisions' rows from the engine, the rest as written, in config order
  const standings = standingsWithRecounted(v2, games, changed);

  // 4. health counts of the changed divisions
  const leagueHealth: LeagueHealth[] = v2.leagueHealth.map((h) => ({
    ...h,
    divisions: h.divisions.map((d): DivisionHealth => {
      if (!changed.has(d.divisionId)) return d;
      const counted = divisionGames(games, d.divisionId);
      const rule = leagueOfDivision(d.divisionId).rules.classification;
      return {
        ...d,
        classification: rule === 'contest-type' || rule === 'membership' ? rule : d.classification,
        countedFinals: counted.length,
        backfilled: counted.filter((g) => g.provenance.scores === 'sblive').length,
      };
    }),
  }));

  // 5. season windows of the changed leagues (`lastLeagueGame` reads countsFor)
  const season: Snapshot['season'] = {
    ...v2.season,
    leagues: v2.season.leagues.map((l) => (changedLeagues.has(l.id) ? { ...l, window: leagueWindowOf(games, l.id) } : l)),
  };

  const out: Snapshot = {
    ...v2,
    season,
    games,
    standings,
    // 3. cross-check
    crossCheck: buildCrossCheck(standings),
    leagueHealth,
    // 6. counts
    counts: countsOf(games, standings),
  };
  return out;
}
