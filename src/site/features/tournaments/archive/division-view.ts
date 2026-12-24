/**
 * An archived division's page: its pool tables, its games by day, its placements and its teams' published rosters
 * (DESIGN §44, §45).
 */
import { shortDate } from '../../../../core/dates';
import type {
  PastDivision,
  PastEdition,
  PastGame,
  PastPoolRow,
} from '../../../../domain/tournaments/past-results-schema';
import { rosterAnchor, teamAnchor } from './archive-links';
import type { LocalTeamRow, TeamTie } from './club-ties';
import { teamTie } from './club-ties';
import type { EditionDivisionRow } from './edition-view';
import { buildEditionView, editionWhen, isForfeit } from './edition-view';
import { finishWords, poolRanks, recordWords, teamRecord } from './team-results';

export interface PoolRowView {
  key: string;
  anchor: string;
  name: string;
  tie: TeamTie | null;
  rank: number;
  tied: boolean;
  row: PastPoolRow;
}

export interface GameSideView {
  key: string | null;
  name: string;
  href: string | null;
  seed: number | null;
  score: number | null;
  result: 'won' | 'lost' | null;
  local: boolean;
}

export interface GameView {
  key: string;
  time: string | null;
  field: string | null;
  sides: [GameSideView, GameSideView];
  note: string;
  local: boolean;
}

export interface DivisionView {
  edition: PastEdition;
  division: PastDivision;
  when: string;
  placements: EditionDivisionRow['placements'];
  pools: Array<{ name: string; rows: PoolRowView[] }>;
  /** Teams in no pool table (a write-up's, or a bracket's alone), each with its anchor. */
  otherTeams: Array<{ key: string; anchor: string; name: string; tie: TeamTie | null; record: string | null; finish: string | null }>;
  days: Array<{ id: string; heading: string; games: GameView[] }>;
  /** Games no source dates. */
  undated: GameView[];
  local: LocalTeamRow[];
  /** The teams' published rosters (DESIGN §45), in team-name order. */
  rosters: RosterView[];
}

export interface RosterView {
  key: string;
  anchor: string;
  name: string;
  /** The team's row on the page. */
  teamHref: string;
  tie: TeamTie | null;
  url: string;
  /** Any player has a shirt number: the list keeps a number column, blank for a player without one. */
  numbered: boolean;
  players: Array<{ key: string; name: string; number: number | null }>;
}

/** '14:30' → '2:30 PM'. */
export function clockWords(time: string): string {
  const [h, m] = time.split(':').map(Number);
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

function stageWords(g: PastGame): string {
  switch (g.stage) {
    case 'pool':
      // The label repeats the pool, but for a forfeit's ("Pool A, forfeit"), which has no score to show it was decided.
      return g.label && isForfeit(g) ? g.label : (g.pool ?? 'Pool game');
    case 'crossover':
      // The label is usually "Crossover" itself ("Crossover 1" too): "Crossover, Crossover: …" said it twice.
      if (!g.label) return 'Crossover';
      return /^crossover\b/i.test(g.label) ? `${g.label}: in neither pool table` : `Crossover, ${g.label}: in neither pool table`;
    case 'bracket':
      return g.label ?? 'Bracket';
    case 'final':
      return g.label ?? 'Final';
    case 'placement':
      return g.label ?? 'Placement game';
    case 'league':
      return g.label ?? 'League game';
    default:
      return g.label ?? 'Game';
  }
}

export function gameNote(g: PastGame): string {
  const parts = [stageWords(g)];
  if (g.number) parts.push(g.number);
  if (g.score && g.score[0] === g.score[1] && g.winner !== null) parts.push(`${g.sides[g.winner].label} went through on a shoot-out`);
  return parts.join(' · ');
}

export function buildDivisionView(e: PastEdition, d: PastDivision): DivisionView {
  const team = new Map(d.teams.map((t) => [t.key, t]));
  const tieOf = (key: string | null) => {
    const t = key ? team.get(key) : undefined;
    return t ? teamTie(t) : null;
  };
  const pooled = new Set(d.pools.flatMap((p) => p.rows.map((r) => r.team)));
  const gameView = (g: PastGame, i: number): GameView => {
    const sides = g.sides.map((s, si) => ({
      key: s.team,
      name: s.team ? team.get(s.team)!.name : s.label,
      href: s.team ? `#${teamAnchor({ key: s.team })}` : null,
      seed: s.seed,
      score: g.score ? g.score[si] : null,
      result: g.winner === null ? null : g.winner === si ? 'won' : 'lost',
      local: tieOf(s.team) !== null,
    })) as [GameSideView, GameSideView];
    return {
      key: `${g.number ?? 'g'}-${i}`,
      time: g.time ? clockWords(g.time) : null,
      field: g.field,
      sides,
      note: gameNote(g),
      local: sides.some((s) => s.local),
    };
  };
  const dated = new Map<string, GameView[]>();
  const undated: GameView[] = [];
  const order = d.games
    .map((g, i) => ({ g, i }))
    .sort((a, b) => (a.g.date ?? '').localeCompare(b.g.date ?? '') || (a.g.time ?? '').localeCompare(b.g.time ?? '') || a.i - b.i);
  for (const { g, i } of order) {
    const v = gameView(g, i);
    if (g.date) dated.set(g.date, [...(dated.get(g.date) ?? []), v]);
    else undated.push(v);
  }
  const ev = buildEditionView(e);
  return {
    edition: e,
    division: d,
    when: editionWhen(e),
    placements: ev.divisions.find((x) => x.slug === d.slug)!.placements,
    pools: d.pools.map((p) => {
      const ranks = poolRanks(p.rows);
      return {
        name: p.name,
        rows: p.rows.map((r, i) => ({
          key: r.team,
          anchor: teamAnchor({ key: r.team }),
          name: team.get(r.team)!.name,
          tie: tieOf(r.team),
          ...ranks[i],
          row: r,
        })),
      };
    }),
    otherTeams: d.teams
      .filter((t) => !pooled.has(t.key))
      .map((t) => {
        const r = teamRecord(d, t.key);
        return {
          key: t.key,
          anchor: teamAnchor(t),
          name: t.name,
          tie: teamTie(t),
          record: r.games > 0 ? recordWords(r) : null,
          finish: finishWords(d, t.key),
        };
      }),
    days: [...dated.entries()].map(([date, games]) => ({ id: `day-${date}`, heading: shortDate(date), games })),
    undated,
    local: ev.local.filter((t) => t.division === d.name),
    rosters: (d.rosters ?? [])
      .map((r) => {
        const t = team.get(r.team)!;
        return {
          key: t.key,
          anchor: rosterAnchor(t),
          name: t.name,
          teamHref: `#${teamAnchor(t)}`,
          tie: teamTie(t),
          url: r.url,
          numbered: r.players.some((p) => p.number !== null),
          players: r.players.map((p, i) => ({ key: `${i}`, name: p.name, number: p.number })),
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name)),
  };
}
