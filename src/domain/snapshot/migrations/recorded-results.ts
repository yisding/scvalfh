/**
 * Upgrade "recorded results". Every final carries its recorded result (`Game.result`), decided by ../results/result.ts
 * from the game alone. A file written before that, or before a rule or a correction was added, is brought up to the
 * current rules, with the standings of the divisions whose scores moved: Saint Francis 1, Archbishop Mitty 1 (a CCS
 * semifinal) was stored as a tie with a result conflict; Tamalpais 3, Marin Catholic 1 was 0-0 and a 3-1 shootout.
 *
 * The corrections ledger's other facts of a stored game arrive here too: its host, its day, and a listed game that is a
 * league fixture, which then leaves `officialFixtures`. Runs after ./reclassify.ts, so it reads current tags.
 */

import { CCS } from '../../../catalog/leagues/config/sections';
import { getTeamById } from '../../../catalog/teams/teams';
import { localDateKey } from '../../../core/dates';
import { stableStringify } from '../../../core/stable-json';
import type { Game } from '../../../model/game';
import type { ContestId, DivisionId } from '../../../model/ids';
import type { CifssConflictRow, DivisionHealth, LeagueHealth } from '../../../model/run-report';
import type { Snapshot } from '../../../model/snapshot';
import { applyDateCorrection } from '../../corrections/date-correction';
import { applyHostCorrection } from '../../corrections/host-correction';
import { EXCLUSIONS, LEDGER_VIEW, rejectionOf } from '../../corrections/ledger';
import { byDateThenId } from '../../games/game-order';
import { withDuplicateUrls } from '../../games/game-urls';
import { ccsBracketGames } from '../../postseason/ccs-bracket-games';
import { flagConflictSentence, mustHaveWinner } from '../../postseason/tied-final';
import { stillUnmatched, withAddedGames } from '../../results/added-games';
import type { BoxEvidence } from '../../results/box-evidence';
import { excessOver } from '../../results/other-scores';
import { finalizeResult } from '../../results/result';
import { buildCrossCheck } from '../../standings/cross-check';
import { divisionGames } from '../../standings/records';
import { missingOfficialResults } from '../../standings/missing';
import { countsOf } from '../counts';
import { standingsWithRecounted } from './changed-divisions';
import { isObject, type Json } from './shape';

/**
 * A stored game that rule 4a of DATA-SOURCES §5.2 filled with si.com's score because MaxPreps' level score was marked W
 * and L, where the game must have a winner and si.com's score is that level score with goals added
 * (src/ingest/crosscheck/backfill/level-scores.ts `readsAsSettledLevelScore`, which now keeps the pipeline from making
 * the fill): back to MaxPreps' level score with the winner marked and si.com's score kept as the differing one, as the
 * cross-check would have left it. The same object for every other game.
 */
function unfillSettledLevelScore(g: Game): Game {
  const b = g.provenance.backfill;
  if (!b || b.rule !== 'contradictory-result' || !b.maxpreps || b.maxpreps.home !== b.maxpreps.away) return g;
  if (g.status !== 'final' || g.home.score === null || g.away.score === null || g.home.score === g.away.score) return g;
  const sblive = { home: g.home.score, away: g.away.score };
  const winner = sblive.home > sblive.away ? 'home' : 'away';
  if (!mustHaveWinner(g) || excessOver(b.maxpreps.home, sblive, winner) === null) return g;
  // The side MaxPreps marked, where the stored flag sentence still says (flagConflictSentence): si.com naming the
  // other side is not that level score settled, so the fill stays.
  const flags = g.provenance.resultConflict ?? '';
  const marked = flags.includes(`MaxPreps marks ${g.home.name} W and ${g.away.name} L`) ? 'home' : flags.includes(`MaxPreps marks ${g.home.name} L and ${g.away.name} W`) ? 'away' : null;
  if (marked !== null && marked !== winner) return g;
  const { backfill: _fill, scoreConflict: _was, ...provenance } = g.provenance;
  void _fill;
  void _was;
  const level = b.maxpreps.home;
  const home = { ...g.home, score: level, result: winner === 'home' ? ('W' as const) : ('L' as const) };
  const away = { ...g.away, score: level, result: winner === 'away' ? ('W' as const) : ('L' as const) };
  return {
    ...g,
    home,
    away,
    provenance: {
      ...provenance,
      scores: 'maxpreps-api',
      resultConflict: provenance.resultConflict ?? flagConflictSentence(home, away),
      scoreConflict: {
        sblive,
        note: `Sources disagree: we show MaxPreps’ ${level}-${level} (${g.away.name}–${g.home.name}); si.com reports ${sblive.away}-${sblive.home}. MaxPreps’ score stands.`,
      },
    },
  };
}

/** How a stored host note may end: MaxPreps "is the only source" of a host the league's schedule, quoted before it, states too. */
const ONLY_SOURCE_OF_HOST = 'and MaxPreps is the only source of the two that states home and away.';

/** `g` with its host note ending as src/ingest/official/match.ts ends it; the same object when it does, or has none. */
function hostNoteOf(g: Game): Game {
  const note = g.provenance.hostConflict;
  if (!note?.endsWith(ONLY_SOURCE_OF_HOST)) return g;
  return { ...g, provenance: { ...g.provenance, hostConflict: `${note.slice(0, -ONLY_SOURCE_OF_HOST.length)}and this site follows MaxPreps.` } };
}

/** Why the config now drops a stored game, one of the file's (`listed`), or null (the pipeline's applyExclusions rule: a ghost side first). */
function exclusionOf(g: Game, listed: ReadonlySet<ContestId>): { reason: 'ghost-team' | 'excluded-by-config'; note: string } | null {
  for (const id of [g.home.teamId, g.away.teamId]) {
    if (id !== null && id in EXCLUSIONS.ghostTeamIds) return { reason: 'ghost-team', note: EXCLUSIONS.ghostTeamIds[id] };
  }
  const why = rejectionOf(g, listed);
  return why === undefined ? null : { reason: 'excluded-by-config', note: why };
}

/**
 * One stored game as the current rules record it (src/domain/results/result.ts), given the file's cifss conflict rows.
 */
function recorded(g: Game, cifss: ReadonlyMap<string, CifssConflictRow>, box: BoxEvidence | undefined): Game {
  // The day and host its fixture in the ledger names first, as the pipeline's normalize step does.
  return finalizeResult(unfillSettledLevelScore(hostNoteOf(applyHostCorrection(applyDateCorrection(g, LEDGER_VIEW.dates[g.contestId])))), { cifss: cifss.get(g.contestId), box });
}

function cifssRowsOf(raw: Json): Map<string, CifssConflictRow> {
  const rows = isObject(raw.cifssCrossCheck) && Array.isArray(raw.cifssCrossCheck.conflicts) ? (raw.cifssCrossCheck.conflicts as CifssConflictRow[]) : [];
  return new Map(rows.map((r) => [r.contestId, r]));
}

/**
 * A v2 object with at least one game the current rules record differently (src/domain/results/result.ts
 * `finalizeResult`): a file written before `Game.result` existed, or before a rule or a correction was added.
 * False for anything else, including a file `parseSnapshot` would reject for another reason. `box` is the season's
 * box-score evidence (src/domain/results/box-evidence.ts) when the caller has the player-stats file to hand:
 * src/store/season/snapshot.ts does, so the site weighs it; without it each game's stored box evidence is left as it
 * is.
 */
export function needsRecordedResults(raw: unknown, box?: BoxEvidence): boolean {
  if (!isObject(raw) || raw.schemaVersion !== 2 || !Array.isArray(raw.games) || !Array.isArray(raw.standings)) return false;
  try {
    const cifss = cifssRowsOf(raw);
    const games = raw.games as Game[];
    if (withAddedGames(games, String(raw.fetchedAt)) !== games) return true;
    const listed = new Set(games.map((g) => g.contestId));
    return games.some((g) => exclusionOf(g, listed) !== null || recorded(g, cifss, box) !== g);
  } catch {
    return false;
  }
}

/**
 * The same file with every game recorded by the current rules. In order: (0) rows the config now excludes are
 * dropped and listed in `dropped`, a duplicate row's addresses going to the game kept; (1) the games; (2) the standings rows of
 * every division with a team in a game whose score, winner, tally or site moved, recomputed by the engine with
 * MaxPreps' reported rows carried over (the other divisions' rows stay byte-identical; a game that only gained its
 * `result` moves none); (3) the cross-check from the merged rows; (4) the si.com cross-check, where a fill was undone:
 * its `backfilled` row becomes a `conflicts` row; (5) `counts`; (6) `playoffs.games`, rebuilt so it holds the new
 * objects. Throws on input `needsRecordedResults` rejects.
 */
export function recordStoredResults(raw: unknown, box?: BoxEvidence): unknown {
  if (!needsRecordedResults(raw, box)) throw new Error('src/domain/snapshot/migrations/recorded-results.ts: not a v2 snapshot with a result to record');
  const v2 = raw as unknown as Snapshot;
  const cifss = cifssRowsOf(raw as Json);
  const changed = new Set<DivisionId>();
  // (0) rows since excluded (the ledger's rejected and duplicate rows, DATA_QUALITY.ghostTeamIds: a duplicate found
  //     after the file was written) leave the games, as the pipeline's normalize step would drop them, and are
  //     recorded.
  const listed = new Set(v2.games.map((g) => g.contestId));
  const excluded = v2.games.filter((g) => exclusionOf(g, listed) !== null);
  for (const g of excluded) {
    for (const side of [g.home, g.away]) {
      const team = side.teamId ? getTeamById(side.teamId) : undefined;
      if (team) changed.add(team.division);
    }
  }
  // and the ledger's fixtures no feed lists join them. The page of a duplicate row redirects to the row kept.
  const kept = withAddedGames(withDuplicateUrls(v2.games.filter((g) => exclusionOf(g, listed) === null), excluded, LEDGER_VIEW.duplicates), v2.fetchedAt);
  const stored = new Map(v2.games.map((g) => [g.contestId, g]));
  const games = kept.map((g) => recorded(g, cifss, box));
  // A game the ledger moved to another day, or to another time of its day, takes its place in the file's order.
  if (games.some((g, i) => g.dateLocal !== kept[i].dateLocal)) games.sort(byDateThenId);
  const unfilled: Game[] = [];
  games.forEach((g) => {
    const was = stored.get(g.contestId);
    if (!was) {
      // An added game: its teams' rows are recounted.
      for (const side of [g.home, g.away]) {
        const team = side.teamId ? getTeamById(side.teamId) : undefined;
        if (team) changed.add(team.division);
      }
      return;
    }
    if (was.provenance.backfill && !g.provenance.backfill) unfilled.push(g);
    const moved =
      was.home.score !== g.home.score || was.away.score !== g.away.score || was.decider !== g.decider || was.otPeriods !== g.otPeriods ||
      was.home.result !== g.home.result || was.away.result !== g.away.result || stableStringify(was.shootout) !== stableStringify(g.shootout) ||
      was.countsFor !== g.countsFor || was.dateKey !== g.dateKey ||
      // the ledger's host or neutral site: the home, away and neutral records move with it.
      was.site !== g.site || was.home.teamId !== g.home.teamId;
    if (!moved) return;
    for (const side of [g.home, g.away]) {
      const team = side.teamId ? getTeamById(side.teamId) : undefined;
      if (team) changed.add(team.division);
    }
  });
  const standings = changed.size > 0 ? standingsWithRecounted(v2, games, changed) : v2.standings;
  const unfilledIds = new Set(unfilled.map((g) => g.contestId));
  const sbliveCrossCheck =
    v2.sbliveCrossCheck && unfilled.length > 0
      ? {
          ...v2.sbliveCrossCheck,
          backfilled: v2.sbliveCrossCheck.backfilled.filter((r) => !unfilledIds.has(r.contestId)),
          conflicts: [
            ...v2.sbliveCrossCheck.conflicts,
            ...v2.sbliveCrossCheck.backfilled
              .filter((r) => unfilledIds.has(r.contestId) && r.maxpreps !== null)
              .map((r) => ({
                contestId: r.contestId,
                dateKey: r.dateKey,
                label: r.label,
                maxpreps: r.maxpreps as { home: number; away: number },
                sblive: r.sblive,
                aligned: true,
                maxprepsUrl: r.maxprepsUrl,
                sbliveUrl: r.sbliveUrl,
                note: unfilled.find((g) => g.contestId === r.contestId)?.provenance.scoreConflict?.note ?? r.note,
              })),
          ].sort((x, y) => x.dateKey.localeCompare(y.dateKey)),
        }
      : v2.sbliveCrossCheck;
  const droppedIds = new Set(v2.dropped.map((d) => d.contestId));
  // A league fixture a listed game is leaves the unmatched ones, as the pipeline's results step takes it out.
  const officialFixtures = v2.officialFixtures && stillUnmatched(games, v2.officialFixtures);
  const today = localDateKey(v2.fetchedAt);
  // The health counts of the changed divisions follow their games, as `reclassify` keeps them.
  const leagueHealth: LeagueHealth[] = v2.leagueHealth.map((h) => ({
    ...h,
    divisions: h.divisions.map((d): DivisionHealth => {
      if (!changed.has(d.divisionId)) return d;
      const counted = divisionGames(games, d.divisionId);
      const missing = missingOfficialResults(games, officialFixtures ?? [], d.divisionId, today).filter((r) => r.kind === 'missing').length;
      return {
        ...d,
        countedFinals: counted.length,
        backfilled: counted.filter((g) => g.provenance.scores === 'sblive').length,
        ...(d.official
          ? { official: { ...d.official, matched: d.official.total - (officialFixtures ?? []).filter((f) => f.division === d.divisionId).length, missingPast: missing } }
          : {}),
        ...(d.missingLeaguePast !== undefined ? { missingLeaguePast: missing } : {}),
      };
    }),
  }));
  const out: Snapshot = {
    ...v2,
    games,
    standings,
    ...(officialFixtures ? { officialFixtures } : {}),
    ...(changed.size > 0 ? { leagueHealth } : {}),
    dropped: [
      ...v2.dropped,
      ...excluded
        .filter((g) => !droppedIds.has(g.contestId))
        .map((g) => ({ contestId: g.contestId, ...(exclusionOf(g, listed) as { reason: 'ghost-team' | 'excluded-by-config'; note: string }), dateKey: g.dateKey, teams: [g.home.name, g.away.name] as [string, string] })),
    ],
    ...(changed.size > 0 ? { crossCheck: buildCrossCheck(standings) } : {}),
    ...(sbliveCrossCheck ? { sbliveCrossCheck } : {}),
    counts: countsOf(games, standings),
    playoffs: v2.playoffs === null || CCS === null ? null : { ...v2.playoffs, games: ccsBracketGames(games, CCS.keyDates) },
  };
  return out;
}
