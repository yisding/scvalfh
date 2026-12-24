/**
 * An age group's page (`/club-season/<season>/<key>/<age group>`) as words and links: its standings, whose order they
 * are in, and its rounds. The counting is src/domain/club-season; every word is chosen here, so
 * tests/site/features/club-season/club-league.test.ts reads them over the real files.
 */
import { plural } from '../../../../core/words';
import type { LeagueAgeGroup, LeagueRound } from '../../../../domain/club-season/league-index';
import { ageGroupTitle } from '../../../../domain/club-season/addresses';
import { leagueOf } from '../../../../domain/club-season/league-index';
import { standingsHavePoints } from '../../../../domain/club-season/standings-order';
import { entryOf, findAgeGroup } from './entries';
import { datesWords, eventWords, noStandingsWords, stampLine, scoreWords } from './league-words';
import type { TeamRef } from './links';
import { roundPath, teamRef } from './links';

export interface StandingColumn {
  roundId: number;
  /** The round's abbreviation for the eye ('R3') and its name for a screen reader ('League 1'). */
  short: string;
  long: string;
}

export interface StandingRowView {
  key: string;
  place: number | null;
  team: TeamRef;
  /** The total league score as given ('1341.75'), or null. */
  score: string | null;
  /** Per column: the finish and the round's league score, as given, or null where the line has none. */
  cells: ({ finish: number | null; score: string | null } | null)[];
}

export interface RoundLinkView {
  key: string;
  name: string;
  /** The round page, or null for a round whose results are not public. */
  href: string | null;
  /** '3 groups · 12 pools · 4 brackets · 96 matches', or why there is nothing. */
  summary: string;
  standingsRound: boolean;
}

export interface AgeGroupView {
  title: string;
  /** 'NCVA Girls Power League 2025-26' */
  event: string;
  stamp: string;
  /** The age group's days, as the source lists them: 'Jan 31, 2026 to May 3, 2026'. */
  dates: string | null;
  columns: StandingColumn[];
  standings: StandingRowView[];
  /** Whether any line gives a total score: the Score column prints only then. */
  hasScore: boolean;
  /** The note over the table: whose order it is and what the columns hold. */
  orderNote: string;
  /** The table's caption. */
  caption: string;
  /** Why there are no standings, or null when there are. */
  noStandings: string | null;
  rounds: RoundLinkView[];
  teamCount: number;
  /** The matches of its public rounds, played or not. */
  matchCount: number;
  /** Of those, the matches with a result. */
  resultCount: number;
}

function roundSummary(round: LeagueRound): string {
  if (!round.shown) return 'Results not public: the NCVA has not published this round’s results.';
  const pools = round.groups.reduce((n, g) => n + g.pools.filter((p) => p.pool.kind === 'pool').length, 0);
  const brackets = round.groups.reduce((n, g) => n + g.pools.filter((p) => p.pool.kind === 'bracket').length, 0);
  return [
    plural(round.groups.length, 'group'),
    pools > 0 ? plural(pools, 'pool') : null,
    brackets > 0 ? plural(brackets, 'bracket') : null,
    plural(round.matchCount, 'match', 'matches'),
  ]
    .filter((p): p is string => p !== null)
    .join(' · ');
}

/**
 * The words over an age group's standings and its caption, by the order of its lines (`LeagueAgeGroup.order`): the
 * NCVA's, by league points; or, where the NCVA gives no points, the site's, by each team's last finish (DESIGN §41.12),
 * naming the round that is for all but the teams that stopped earlier.
 */
export function orderWords(ag: Pick<LeagueAgeGroup, 'order' | 'standings'>, title: string, hasScore: boolean): { orderNote: string; caption: string } {
  const columns = `For each round, the team’s finish${hasScore ? ', then the league points it earned there' : ''}.`;
  if (ag.order.kind === 'points') {
    return {
      orderNote: `The NCVA’s order, with each place, finish and league score as the NCVA gives it. ${columns}`,
      caption: `${title} standings, in the NCVA’s order`,
    };
  }
  const round = ag.order.round;
  const earlier = round === null ? 0 : ag.standings.filter((s) => !s.rounds.some((x) => x.roundId === round.id && x.finish !== null)).length;
  const which =
    round === null ? '' : earlier === 0 ? ` (${round.name} for every team)` : ` (${round.name} for all but ${earlier === 1 ? 'one team' : `${earlier} teams`})`;
  return {
    orderNote:
      `The NCVA gives no league points in this age group, and its own list follows the first round’s pools, so this ` +
      `order is the site’s: by each team’s finish in the last round it played${which}, the best first. Each finish is ` +
      `as the NCVA gives it. ${columns}`,
    caption: `${title} standings, by each team’s finish in the last round it played`,
  };
}

/** An age group's page, or null for an address the build does not have. */
export function buildAgeGroupView(season: string, key: string, slug: string): AgeGroupView | null {
  const entry = entryOf(season, key);
  if (!entry) return null;
  const league = leagueOf(entry.file);
  const ag = findAgeGroup(entry, slug);
  if (!ag) return null;

  const columns: StandingColumn[] = ag.rounds
    .filter((r) => ag.standings.some((s) => s.rounds.some((x) => x.roundId === r.round.id && (x.finish !== null || x.score !== null))))
    .map((r) => ({ roundId: r.round.id, short: r.round.abbreviation || r.round.name, long: r.round.name }));
  const standings = ag.standings.map((s): StandingRowView => {
    const byRound = new Map(s.rounds.map((x) => [x.roundId, x]));
    return {
      key: String(s.team),
      place: s.place,
      team: teamRef(league, season, s.team),
      score: s.score === null ? null : scoreWords(s.score),
      cells: columns.map((c) => {
        const x = byRound.get(c.roundId);
        return x ? { finish: x.finish, score: x.score === null ? null : scoreWords(x.score) } : null;
      }),
    };
  });
  const hidden = ag.rounds.some((r) => !r.shown);
  const hasScore = standingsHavePoints(ag.standings);
  const title = ageGroupTitle(ag.ageGroup);
  const { orderNote, caption } = orderWords(ag, title, hasScore);
  const rows = new Set(entry.file.teams.flatMap((t) => t.rows.filter((r) => r.ageGroupId === ag.ageGroup.id).map((r) => r.id)));
  return {
    title,
    event: eventWords(entry),
    stamp: stampLine(entry.file.fetchedAt),
    dates: datesWords(ag.ageGroup.dates),
    columns,
    standings,
    hasScore,
    orderNote,
    caption,
    noStandings: standings.length > 0 ? null : noStandingsWords(hidden),
    rounds: ag.rounds.map((r) => ({
      key: String(r.round.id),
      name: r.round.name,
      href: r.shown ? roundPath(season, key, ag, r) : null,
      summary: roundSummary(r),
      standingsRound: r.round.standingsRound,
    })),
    teamCount: rows.size,
    matchCount: ag.rounds.filter((r) => r.shown).reduce((n, r) => n + r.matchCount, 0),
    resultCount: ag.rounds
      .filter((r) => r.shown)
      .reduce((n, r) => n + r.groups.reduce((k, g) => k + g.pools.reduce((j, p) => j + p.matches.filter((m) => m.one.sets !== null).length, 0), 0), 0),
  };
}
