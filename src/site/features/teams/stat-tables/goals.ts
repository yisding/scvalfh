/**
 * The team page's player stats of a sport that counts goals (`Sport.stats.model` 'goals'). Three blocks, each shown
 * only when the team has something for it:
 *   - Scoring: games, goals, assists, points, the columns every stat-keeping coach fills in;
 *   - More: shots, shots on goal, game-winning goals, steals, for the players with at least one of them;
 *   - Goalkeeping: one card per goalkeeper, since a team can track up to ten goalie stats and a table that wide cannot
 *     reflow at 320px (DESIGN §10.8).
 *
 * A column the team does not track never appears (src/domain/players/player-stats-schema.ts: untracked is null for
 * everyone). A tracked stat a player has no entry for prints as a dash, never as 0.
 *
 * Goalkeeping is printed as entered, with one figure worked out here: Save %, saves over saves plus goals against. It
 * is the only number the coach did not type, so the section says so, and a card whose entered figures cannot all be
 * true ("opponent shots on goal" below saves plus goals against) says the figures disagree in its place.
 */

import { plural } from '../../../../core/words';
import type { NoteCredit } from '../../../../domain/players/note-stats';
import type {
  FieldStatKey,
  GoalieStatKey,
  PlayerStatLine,
  TeamPlayerStats,
} from '../../../../domain/players/player-stats-schema';
import { shownNameOf } from '../../../../store/players/rosters';
import { savePercent, statText, type StatColumn, type StatTable } from '../../../shared/players/stat-table';
import type { PlayerLink } from './line-tables';
import { isNoted, notedGames, notedKeys, type NotedGame } from './noted-games';

export interface GoalieCard {
  key: string;
  name: string;
  /** As StatRow's. */
  href?: string;
  facts?: string[];
  jersey: string | null;
  /** In GOALIE order; `text` null prints as a dash with "not recorded" for a screen reader. */
  stats: Array<{ label: string; text: string | null }>;
  /** Why no Save % is shown although saves and goals against are tracked, or null. */
  flag: string | null;
  /** Some of these numbers come from a game note, not the stats sheet. */
  noted: boolean;
}

const SCORING: Array<{ key: FieldStatKey } & Omit<StatColumn, 'key'>> = [
  { key: 'gamesPlayed', label: 'GP', title: 'Games played' },
  { key: 'goals', label: 'G', title: 'Goals' },
  { key: 'assists', label: 'A', title: 'Assists' },
  { key: 'points', label: 'Pts', title: 'Points' },
];

const MORE: Array<{ key: FieldStatKey } & Omit<StatColumn, 'key'>> = [
  { key: 'shots', label: 'Sh', title: 'Shots' },
  { key: 'shotsOnGoal', label: 'SOG', title: 'Shots on goal' },
  { key: 'gameWinningGoals', label: 'GWG', title: 'Game-winning goals' },
  { key: 'steals', label: 'Stl', title: 'Steals' },
  // Field minutes stay in the data but are not shown: a team that tracks them enters them for a single player, so every
  // other row would read as a real "0 minutes".
];

const GOALIE: Array<{ key: GoalieStatKey; label: string }> = [
  { key: 'gamesPlayed', label: 'Games' },
  { key: 'minutes', label: 'Minutes' },
  { key: 'overtimeMinutes', label: 'OT minutes' },
  // MaxPreps' OpponentShotsOnGoal, as the coach typed it: not a count of what this keeper faced,
  // and on some teams far below the saves entered beside it.
  { key: 'opponentShotsOnGoal', label: 'Opp. shots on goal' },
  { key: 'saves', label: 'Saves' },
  { key: 'goalsAgainst', label: 'Goals against' },
  { key: 'shutouts', label: 'Shutouts' },
  { key: 'wins', label: 'Wins' },
  { key: 'losses', label: 'Losses' },
  { key: 'ties', label: 'Ties' },
];

function table(
  team: TeamPlayerStats,
  spec: typeof SCORING,
  players: PlayerStatLine[],
  keep: (values: Array<number | null>) => boolean,
  noted: Set<string>,
  link: PlayerLink,
): StatTable | null {
  const tracked = new Set<string>(team.tracked.field);
  const columns = spec.filter((c) => tracked.has(c.key));
  if (columns.length === 0) return null;
  const rows = players
    .map((p, i) => ({
      key: p.careerId ?? `${p.shortName}-${i}`,
      name: shownNameOf(p.fullName, team.slug),
      ...link(p),
      jersey: p.jersey,
      values: columns.map((c) => p.field?.[c.key] ?? null),
      noted: isNoted(noted, p),
    }))
    .filter((r) => keep(r.values));
  return rows.length ? { columns: columns.map(({ key, label, title }) => ({ key, label, title })), rows } : null;
}

/** Points, then goals, then assists, then games — and the name to break what is left. */
function byScoring(a: PlayerStatLine, b: PlayerStatLine): number {
  const v = (p: PlayerStatLine, k: FieldStatKey) => p.field?.[k] ?? -1;
  return (
    v(b, 'points') - v(a, 'points') ||
    v(b, 'goals') - v(a, 'goals') ||
    v(b, 'assists') - v(a, 'assists') ||
    v(b, 'gamesPlayed') - v(a, 'gamesPlayed') ||
    a.fullName.localeCompare(b.fullName)
  );
}

/**
 * The entered figures cannot all be true: every shot on goal is either saved or a goal, so the
 * opponent's shots on goal can never be fewer than saves plus goals against.
 */
export function goalieFiguresDisagree(g: NonNullable<PlayerStatLine['goalkeeping']>): boolean {
  if (g.opponentShotsOnGoal === null || (g.saves === null && g.goalsAgainst === null)) return false;
  return (g.saves ?? 0) + (g.goalsAgainst ?? 0) > g.opponentShotsOnGoal;
}

function goalieCard(team: TeamPlayerStats, p: PlayerStatLine, i: number, noted: Set<string>, link: PlayerLink): GoalieCard {
  const tracked = new Set<string>(team.tracked.goalkeeping);
  const g = p.goalkeeping!;
  // Saves that include a game note's cover games the entered goals against and shots on goal do
  // not: nothing is worked out from the two together.
  const mixed = isNoted(noted, p);
  const disagree = !mixed && goalieFiguresDisagree(g);
  const stats: GoalieCard['stats'] = [];
  let flag: string | null = null;
  for (const s of GOALIE) {
    if (!tracked.has(s.key)) continue;
    stats.push({ label: s.label, text: statText(g[s.key]) });
    // Save % sits right after goals against, only where both halves are tracked and entered, and
    // never beside figures that contradict each other.
    if (s.key === 'goalsAgainst' && tracked.has('saves') && g.saves !== null && g.goalsAgainst !== null) {
      const pct = savePercent(g.saves, g.goalsAgainst);
      if (pct && !disagree && !mixed) stats.push({ label: 'Save %', text: pct });
    }
  }
  if (mixed && g.saves !== null && g.goalsAgainst !== null && tracked.has('goalsAgainst')) {
    flag = 'No save % is worked out: some of these saves come from a game note, and the goals against do not cover the same games.';
  }
  if (disagree && g.opponentShotsOnGoal !== null) {
    // Whole counts with real plurals ("1 save", never "1 saves"), rounded as `statText` rounds.
    const count = (n: number, one: string, many: string) => plural(Math.round(n), one, many);
    const accounted =
      g.saves !== null && g.goalsAgainst !== null
        ? count(g.saves + g.goalsAgainst, 'save or goal against', 'saves plus goals against')
        : g.saves !== null
          ? count(g.saves, 'save', 'saves')
          : count(g.goalsAgainst ?? 0, 'goal against', 'goals against');
    const hidesPercent = g.saves !== null && g.goalsAgainst !== null && savePercent(g.saves, g.goalsAgainst) !== null;
    flag =
      `As entered, these cannot all be right: ${count(g.opponentShotsOnGoal, 'opponent shot on goal', 'opponent shots on goal')}, ` +
      `but ${accounted}.${hidesPercent ? ' No save % is worked out.' : ''}`;
  }
  return {
    key: p.careerId ?? `${p.shortName}-${i}`,
    name: shownNameOf(p.fullName, team.slug),
    ...link(p),
    jersey: p.jersey,
    stats,
    flag,
    noted: isNoted(noted, p),
  };
}

/**
 * The keeper MaxPreps' goalie group is mostly about leads: minutes in goal, then decisions
 * (wins + losses + ties), then saves, then goals against. Games played comes last, because MaxPreps
 * lists field players in the group with the team's full game count: a forward with two saves has as many
 * games as the keeper with ten wins.
 */
function byTimeInGoal(a: PlayerStatLine, b: PlayerStatLine): number {
  const g = (p: PlayerStatLine) => p.goalkeeping!;
  const n = (v: number | null) => v ?? -1;
  const decisions = (p: PlayerStatLine) => {
    const x = g(p);
    return x.wins === null && x.losses === null && x.ties === null ? -1 : (x.wins ?? 0) + (x.losses ?? 0) + (x.ties ?? 0);
  };
  return (
    n(g(b).minutes) - n(g(a).minutes) ||
    decisions(b) - decisions(a) ||
    n(g(b).saves) - n(g(a).saves) ||
    n(g(b).goalsAgainst) - n(g(a).goalsAgainst) ||
    n(g(b).gamesPlayed) - n(g(a).gamesPlayed) ||
    a.fullName.localeCompare(b.fullName)
  );
}

/** The section's tables and cards for one team, and which of the footnotes they call for. */
export interface GoalTables {
  scoring: StatTable | null;
  more: StatTable | null;
  goalies: GoalieCard[];
  /** Points are on the scoring table: the legend explains MaxPreps' 2-per-goal rule. */
  showsPoints: boolean;
  /** Some goalkeeper card shows a Save %, which this site works out: the footnote says how. */
  showsSavePercent: boolean;
  /** The coach enters some goalkeeping on MaxPreps, so the footnote on entered figures applies. */
  goalkeepingEntered: boolean;
  /** The games whose notes added goals or saves, oldest first; empty when none did. */
  notedGames: NotedGame[];
}

/** A team's stats with the credits of its game notes, and what the team would track without them. */
export type NotedTeamStats = TeamPlayerStats & { noteCredits?: readonly NoteCredit[]; noteTracked?: TeamPlayerStats['tracked'] };

export function goalTables(team: NotedTeamStats, link: PlayerLink): GoalTables {
  const credits = team.noteCredits ?? [];
  const notedScoring = notedKeys(credits, ['goals', 'assists']);
  const notedSaves = notedKeys(credits, ['saves']);
  const field = team.players.filter((p) => p.field !== null).sort(byScoring);
  const scoring = table(team, SCORING, field, () => true, notedScoring, link);
  // A game has one winning goal at most: a sheet that gives more of them than the team has played games is not counting
  // them (one coach gives one to every player who appeared), and the column says nothing.
  const winners = team.players.reduce((n, p) => n + (p.field?.gameWinningGoals ?? 0), 0);
  const shownMore = winners > (team.totals.field.gamesPlayed ?? Infinity) ? MORE.filter((c) => c.key !== 'gameWinningGoals') : MORE;
  // The "more" table lists only players with at least one of its numbers above zero. Notes add
  // goals and assists only, which are on the scoring table, so nothing here is marked.
  const more = table(team, shownMore, field, (values) => values.some((v) => v !== null && v > 0), new Set(), link);
  const goalies = team.players
    .filter((p) => p.goalkeeping !== null)
    .sort(byTimeInGoal)
    .map((p, i) => goalieCard(team, p, i, notedSaves, link))
    .filter((c) => c.stats.length > 0);
  return {
    scoring,
    more,
    goalies,
    showsPoints: scoring?.columns.some((c) => c.key === 'points') ?? false,
    showsSavePercent: goalies.some((c) => c.stats.some((x) => x.label === 'Save %')),
    notedGames: notedGames(credits),
    goalkeepingEntered: goalies.length > 0 && team.tracked.goalkeeping.some((k) => !team.noteTracked?.goalkeeping.includes(k)),
  };
}
