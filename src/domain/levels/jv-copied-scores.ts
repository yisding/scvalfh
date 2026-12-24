/**
 * JV scores that may be the varsity game's: a MaxPreps JV final whose score is exactly the score of the varsity final
 * of the same two schools on the same day.
 *
 * Some coaches enter the varsity result on the JV row: MaxPreps had Los Gatos at Santa Clara, Sep 15, as the varsity
 * 7-2 where Santa Clara's own JV results have 12-0, and Canyon Hills' JV win over Great Oak as the varsity 9-0 where
 * the JV team's own box score and si.com have 5 goals. But two games a day often end alike by chance. Measured
 * 2026-12-24 over field hockey and soccer, 39 of the 451 JV finals beside a varsity final had its score, and chance
 * alone gives about 25; the rest, 3-4% of the rows, is about what copying accounts for. So a match is a copy only as
 * far as the score is a rare one:
 *
 *   - the row loses its score before the other sources are merged (src/store/levels/jv.ts), so si.com's JV page
 *     (src/domain/levels/jv-merge.ts, rule 2) or a school's own site (src/domain/levels/jv-school-sites.ts) fills it
 *     where it has the game: the score shown is that source's, whether it agrees with MaxPreps or not;
 *   - where no other source has the game, MaxPreps' score comes back (`restoreCommonScores`) if at least
 *     `COMMON_SCORE_SHARE` of MaxPreps' other JV finals ended with it, and otherwise it reads "score not reported" and
 *     counts in no JV table. si.com bears the line out: of the matches it could check, 17 of 19 common scores were the
 *     JV game's, and 3 of 7 rare ones;
 *   - either way `jvCopiedScoreNote` says what MaxPreps had and what is shown.
 *
 * Never withheld: a forfeit (a double forfeit is 0-0 at both levels, and says who forfeited, not who scored), and a
 * score one side's own JV box score adds up to (entered apart from the score, and the JV team's: 101 of 104 add up).
 * Only MaxPreps' own JV scores are tested (`provenance.scores` 'maxpreps-api'): a score already from si.com, a
 * school's site or a hand correction (src/domain/levels/jv-corrections.ts scoreFixes) is another source's. Pure: no
 * I/O.
 */

import { getTeamBySlug } from '../../catalog/teams/teams';
import type { ContestId } from '../../model/ids';
import type { Game, GameSide } from '../../model/game';
import type { BoxEvidence } from '../results/box-evidence';

/**
 * The share of the other JV finals a score needs for a match with the varsity game to be likelier chance than a copy:
 * about the share of rows that are copies.
 */
export const COMMON_SCORE_SHARE = 0.03;

export interface JvCopiedScore {
  /** The varsity final whose score the JV row has. */
  varsityContestId: ContestId;
  /** MaxPreps' JV row, with the score withheld from it. */
  row: Game;
  /** Whether JV games end with this score often enough (`COMMON_SCORE_SHARE`) for the match to be chance. */
  common: boolean;
}

const pairKey = (g: Pick<Game, 'dateKey' | 'home' | 'away'>): string | null =>
  g.home.teamId && g.away.teamId ? `${g.dateKey}|${[g.home.teamId, g.away.teamId].sort().join('|')}` : null;

/** A side's score by team id, for comparing two games whose home and away may be swapped. */
function scoresById(g: Game): Map<string | null, number | null> {
  return new Map([
    [g.home.teamId, g.home.score],
    [g.away.teamId, g.away.score],
  ]);
}

/** Whether a game is a final whose score MaxPreps gives and a game made: not a forfeit's. */
function isMaxprepsScore(g: Game): boolean {
  return (
    g.status === 'final' &&
    g.provenance.scores === 'maxpreps-api' &&
    !g.isForfeit &&
    g.decider !== 'FORFEIT' &&
    g.home.score !== null &&
    g.away.score !== null
  );
}

/** A score whoever won it: "3-0" for 3-0 and 0-3. */
const scoreline = (g: Game): string => {
  const [a, b] = [g.home.score as number, g.away.score as number];
  return `${Math.max(a, b)}-${Math.min(a, b)}`;
};

/** Whether a side's own JV box score adds up to the goals the row gives it (a side shut out has none to add up). */
function hasOwnBoxScore(g: Game, boxes: BoxEvidence): boolean {
  const box = boxes.get(g.contestId);
  return [g.home, g.away].some((side) => side.slug !== null && (side.score ?? 0) > 0 && box?.get(side.slug)?.goals === side.score);
}

/**
 * The JV games with every MaxPreps JV final that has its varsity game's score turned back into a played game with no
 * score, and those games by contest id. `boxes` are the JV teams' own box scores.
 */
export function withholdCopiedScores(
  jvGames: readonly Game[],
  varsityGames: readonly Game[],
  boxes: BoxEvidence = new Map(),
): { games: Game[]; withheld: Map<ContestId, JvCopiedScore> } {
  const varsity = new Map<string, Game[]>();
  for (const v of varsityGames) {
    if (v.status !== 'final' || v.home.score === null || v.away.score === null) continue;
    const key = pairKey(v);
    if (key) varsity.set(key, [...(varsity.get(key) ?? []), v]);
  }
  const scored = jvGames.filter(isMaxprepsScore);
  const ended = new Map<string, number>();
  for (const g of scored) ended.set(scoreline(g), (ended.get(scoreline(g)) ?? 0) + 1);

  const withheld = new Map<ContestId, JvCopiedScore>();
  const games = jvGames.map((g) => {
    if (!isMaxprepsScore(g)) return g;
    const key = pairKey(g);
    const mine = scoresById(g);
    const twin = (key ? varsity.get(key) : undefined)?.find((v) => {
      const theirs = scoresById(v);
      return [...mine].every(([id, score]) => theirs.get(id) === score);
    });
    if (!twin || hasOwnBoxScore(g, boxes)) return g;
    const others = (ended.get(scoreline(g)) as number) - 1;
    const common = others > 0 && others >= COMMON_SCORE_SHARE * (scored.length - 1);
    withheld.set(g.contestId, { varsityContestId: twin.contestId, row: g, common });
    return {
      ...g,
      status: 'score-pending' as const,
      home: { ...g.home, score: null, result: null },
      away: { ...g.away, score: null, result: null },
      decider: null,
    };
  });
  return { games, withheld };
}

/** The games, after the other sources were merged, with MaxPreps' score back on a common one no source has filled. */
export function restoreCommonScores(games: readonly Game[], withheld: ReadonlyMap<ContestId, JvCopiedScore>): Game[] {
  return games.map((g) => {
    const entry = withheld.get(g.contestId);
    if (!entry?.common || g.status !== 'score-pending') return g;
    const { row } = entry;
    return {
      ...g,
      status: row.status,
      home: { ...g.home, score: row.home.score, result: row.home.result },
      away: { ...g.away, score: row.away.score, result: row.away.result },
      decider: row.decider,
    };
  });
}

function shortName(side: GameSide): string {
  return (side.slug ? getTeamBySlug(side.slug)?.shortName : undefined) ?? side.name;
}

/**
 * The sentence beside a JV game whose MaxPreps score is the varsity game's: what MaxPreps had, and what is shown.
 * `game` is the game as the site lists it, after the other sources were merged.
 */
export function jvCopiedScoreNote(game: Game, copied: JvCopiedScore): string {
  const { row } = copied;
  const had = `${shortName(row.away)} ${row.away.score}, ${shortName(row.home)} ${row.home.score}`;
  if (game.status !== 'final' || game.home.score === null || game.away.score === null) {
    return `MaxPreps’ JV score (${had}) is the varsity game’s score that day, few JV games end with it, and no other source has this JV game, so it is not shown.`;
  }
  if (game.provenance.scores === 'maxpreps-api') {
    return 'MaxPreps’ JV score is the varsity game’s score that day too, and no other source has this JV game. Many JV games end with this score, so it is shown.';
  }
  const source = game.provenance.scores === 'school-site' ? 'the school’s own JV results have' : 'si.com’s JV page has';
  const same = game.home.score === row.home.score && game.away.score === row.away.score;
  return same
    ? `MaxPreps’ JV score is the varsity game’s score that day; ${source} the same score, which is shown.`
    : `MaxPreps’ JV score (${had}) is the varsity game’s score that day; ${source} ${shortName(game.away)} ${game.away.score}, ${shortName(game.home)} ${game.home.score}, which is shown.`;
}
