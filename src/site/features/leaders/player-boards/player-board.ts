/**
 * One player board from its spec: the ranking, the rows behind "Show N more", and the note that says how many teams the
 * board covers and names the ones it leaves out. A 0 never leads a board, and an untracked stat is never read as a 0.
 */

import { listWords, plural } from '../../../../core/words';
import { shownNameOf } from '../../../../store/players/rosters';
import type { BoardScope } from '../../../words/league-words';
import { UNADJUSTED_NOTE, names, teamRef } from '../board-kit';
import { BOARD_PLACES, EXPANDED_PLACES, byName, rankBoard } from '../ranking';
import type { LeaderBoard, LeaderRow } from '../types';
import { statOf, tracks, type PlayerBoardSpec, type PlayerEntry, type StatTeam } from './board-spec';

export function playerBoard(
  spec: PlayerBoardSpec,
  entries: readonly PlayerEntry[],
  withStats: readonly StatTeam[],
  scope: BoardScope,
  unadjusted: boolean,
): LeaderBoard {
  const tracking = withStats.filter((t) => tracks(t.stats, spec.stat));
  const notTracking = withStats.filter((t) => !tracks(t.stats, spec.stat));
  const value = (e: PlayerEntry) => (spec.value ? spec.value(e) : statOf(e.player, spec.stat)) ?? 0;
  const sorted = entries
    .filter((e) => tracks(e.stats, spec.stat) && value(e) > 0)
    .sort(
      (a, b) =>
        value(b) - value(a) ||
        byName(a.player.fullName, b.player.fullName) ||
        byName(a.team.name, b.team.name),
    );
  // Ranked once to 25th: the board's own rows are the places to 10th, the rest wait behind
  // "Show N more" (rankBoard keeps a tie whole, so a tie never straddles the two).
  const ranked = rankBoard(sorted, (a, b) => value(a) === value(b), EXPANDED_PLACES);
  const listed: LeaderRow[] = ranked.map(({ item: e, rank, tied }, i) => ({
    key: `${e.team.slug}:${e.player.careerId ?? `${e.player.shortName}-${i}`}`,
    rank,
    tied,
    name: shownNameOf(e.player.fullName, e.team.slug),
    facts: e.facts,
    team: teamRef(e.team, e.anchor),
    cells: spec.columns.map((c) => c.cell(e)),
  }));
  const rows = listed.filter((r) => r.rank <= BOARD_PLACES);
  const extra = listed.slice(rows.length);
  const caption = `${spec.title}, players in ${scope.leagues}, this season`;

  // Name whichever list is shorter: the few teams that do enter the stat, or the few with stats
  // that do not.
  const coverage =
    tracking.length === 0
      ? `None of the ${plural(withStats.length, 'team')} with player stats enters ${spec.statWord}.`
      : notTracking.length === 0
        ? `Every team with player stats enters ${spec.statWord}.`
        : tracking.length <= notTracking.length
          ? `Only ${plural(tracking.length, 'team enters', 'teams enter')} ${spec.statWord}: ${listWords(names(tracking.map((t) => t.team)))}.`
          : `Of the ${plural(withStats.length, 'team')} with player stats, ${listWords(names(notTracking.map((t) => t.team)))} ${notTracking.length === 1 ? 'does' : 'do'} not enter ${spec.statWord}.`;

  // An adjusted board names the teams that enter the stat but have no schedule factor yet.
  const unfactored = spec.adjusted ? tracking.filter((t) => t.factor === null).map((t) => t.team) : [];
  const unfactoredNote = unfactored.length
    ? ` ${listWords(names(unfactored))} ${unfactored.length === 1 ? 'has' : 'have'} not played enough counted games for a schedule factor yet.`
    : '';

  const asides = [...new Set(ranked.flatMap(({ item }) => spec.aside?.(item) ?? []))].map((s) => ` ${s}`).join('');

  return {
    id: `${spec.id}${scope.suffix}`,
    kind: 'player',
    title: spec.title,
    // An adjusted board ranks only the teams with a schedule factor, so it counts those.
    meta: `From ${plural(tracking.length - unfactored.length, 'team')}`,
    caption,
    columns: spec.columns.map(({ key, label, title }) => ({ key, label, title })),
    rankedBy: spec.rankedBy,
    rows,
    extra: extra.length
      ? {
          summary: `Show ${plural(extra.length, `more ${spec.who[0]}`, `more ${spec.who[1]}`)}`,
          caption: `${caption}, continued`,
          rows: extra,
        }
      : null,
    note: `${spec.lead} ${coverage}${unfactoredNote}${asides}${spec.adjusted && unadjusted ? UNADJUSTED_NOTE : ''}`,
    method: spec.method ?? null,
    empty:
      tracking.length === 0
        ? `No team enters ${spec.statWord} on MaxPreps yet.`
        : unfactored.length === tracking.length
          ? `No team that enters ${spec.statWord} has played enough counted games for a schedule factor yet.`
          : unfactored.length > 0
            ? `No ${spec.who[0]} on a team with a schedule factor has any ${spec.statWord} entered yet.`
            : `No ${spec.who[0]} has any ${spec.statWord} entered yet.`,
  };
}
