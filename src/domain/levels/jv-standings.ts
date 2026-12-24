/**
 * JV league games and JV standings, computed from the JV games (./jv-merge.ts) and the varsity snapshot's own
 * classification.
 *
 * MaxPreps' JV league flag (`contestType`) is not usable (DATA-SOURCES §1.7), and no league publishes JV standings in
 * season. But every league plays its JV games alongside its varsity fixtures, so a JV game takes the classification the
 * varsity pipeline gave its varsity counterpart (`classifyJvGames`). `computeJvStandings` makes the tables
 * (docs/jv-and-freshman.md, "JV standings").
 *
 * Pure: no I/O, no clock — `today` is an input.
 */

import { byDateThenId } from '../games/game-order';
import { dayDiff } from '../../core/dates';
import { officialJvFixtureId } from './jv-official';
import { jvOutsideTeamByMaxprepsId, jvSlotTeamFor } from './jv-teams';
import { LEAGUES, getLeague } from '../../catalog/leagues/leagues';
import { recordOver } from '../standings/records';
import { compareInOrder, levelInOrder } from '../standings/order';
import { getTeamBySlug, teamsInDivision } from '../../catalog/teams/teams';
import type { ComputedRecord } from '../../model/standings';
import type { ContestId, DivisionId, LeagueId, TeamSlug } from '../../model/ids';
import type { Game, GameSide, OfficialFixture } from '../../model/game';

/** A varsity game or official fixture this many days either side of the JV date can be its counterpart. */
export const JV_COUNTERPART_WINDOW_DAYS = 3;
/**
 * A JV table is shown when at least this share of the division's played JV league games have a score. Coaches enter JV
 * scores far less often than varsity ones, and a table built on a few games would rank teams on whichever coaches do.
 */
export const JV_STANDINGS_MIN_REPORTED_SHARE = 0.6;

export type JvClassification =
  | { kind: 'league'; division: DivisionId; via: 'varsity-game' | 'official-fixture' | 'correction'; ref: string }
  | { kind: 'non-league'; reason: 'varsity-non-league' | 'different-divisions' | 'outside-registry' | 'off-jv-schedule' }
  | { kind: 'uncounted'; reason: 'no-varsity-counterpart' | 'ambiguous' | 'varsity-postseason'; division: DivisionId };

function pairOf(g: { home: { slug: string | null }; away: { slug: string | null } }): string | null {
  return g.home.slug && g.away.slug ? [g.home.slug, g.away.slug].sort().join('~') : null;
}

/**
 * The registry school a JV side plays for: its own slug, or, for a team that plays a school's JV slot
 * (src/domain/levels/jv-teams.ts JV_OUTSIDE_TEAMS: York for Santa Catalina), that school.
 */
function slotSlug(side: Pick<GameSide, 'slug' | 'teamId'>): TeamSlug | null {
  return side.slug ?? jvOutsideTeamByMaxprepsId(side.teamId)?.jvFor ?? null;
}

/** The registry pair of a JV game, by the schools its sides play for (`slotSlug`); null when a side has none. */
function jvPairOf(g: Pick<Game, 'home' | 'away'>): string | null {
  return pairOf({ home: { slug: slotSlug(g.home) }, away: { slug: slotSlug(g.away) } });
}

/** The nearest candidate within the window, `ambiguous` when two are equally near, or null. */
function nearest<T extends { dateKey: string }>(date: string, candidates: readonly T[]): T | 'ambiguous' | null {
  const near = candidates
    .map((c) => ({ c, d: Math.abs(dayDiff(date, c.dateKey)) }))
    .filter(({ d }) => d <= JV_COUNTERPART_WINDOW_DAYS)
    .sort((a, b) => a.d - b.d);
  if (near.length === 0) return null;
  if (near.length > 1 && near[0].d === near[1].d) return 'ambiguous';
  return near[0].c;
}

/** A varsity game and how far a JV date is from it. A lower rank is nearer; any match on a listed day ranks after every match on a game's own day. */
interface NearVarsity {
  game: Game;
  rank: number;
}

/**
 * The varsity game nearest a JV date. Where none is near on its own day, one the fixture ledger moved is read on the
 * day MaxPreps lists it (`provenance.dateCorrection`): a school that entered the wrong day entered it for both levels.
 */
function nearestVarsity(date: string, varsityGames: readonly Game[]): NearVarsity | 'ambiguous' | null {
  const twin = nearest(date, varsityGames);
  if (twin === 'ambiguous') return twin;
  if (twin !== null) return { game: twin, rank: Math.abs(dayDiff(date, twin.dateKey)) };
  const listed = varsityGames.flatMap((game) => {
    const moved = game.provenance.dateCorrection;
    return moved ? [{ dateKey: moved.maxprepsDateLocal.slice(0, 10), game }] : [];
  });
  const was = nearest(date, listed);
  if (was === null || was === 'ambiguous') return was;
  return { game: was.game, rank: JV_COUNTERPART_WINDOW_DAYS + 1 + Math.abs(dayDiff(date, was.dateKey)) };
}

/**
 * Each JV game's varsity counterpart, by the JV game's contest id: the varsity game of the same two schools nearest its
 * date (`nearestVarsity`), or `ambiguous`. A varsity game is the counterpart of its nearest JV game only: a further one
 * (a tournament meeting two days after the league date) has none. Two at the same distance, a JV doubleheader, both
 * keep it.
 */
function counterparts(jvGames: readonly Game[], varsityGames: readonly Game[]): Map<ContestId, Game | 'ambiguous'> {
  const varsityByPair = new Map<string, Game[]>();
  for (const g of varsityGames) {
    const key = pairOf(g);
    if (key) varsityByPair.set(key, [...(varsityByPair.get(key) ?? []), g]);
  }
  const near = new Map<ContestId, NearVarsity | 'ambiguous'>();
  const nearestRank = new Map<ContestId, number>();
  for (const g of jvGames) {
    const key = jvPairOf(g);
    const twin = key === null ? null : nearestVarsity(g.dateKey, varsityByPair.get(key) ?? []);
    if (twin === null) continue;
    near.set(g.contestId, twin);
    if (twin === 'ambiguous') continue;
    const { contestId } = twin.game;
    nearestRank.set(contestId, Math.min(twin.rank, nearestRank.get(contestId) ?? twin.rank));
  }
  const out = new Map<ContestId, Game | 'ambiguous'>();
  for (const [jv, twin] of near) {
    if (twin === 'ambiguous') out.set(jv, twin);
    else if (twin.rank === nearestRank.get(twin.game.contestId)) out.set(jv, twin.game);
  }
  return out;
}

/**
 * Every JV game's classification, by contest id. The first rule that applies:
 *   0. a game ./jv-corrections.ts names (`leagueGames`, each with its evidence) counts for that division. In a division
 *      whose own schedule sets the JV round (./jv-official.ts) that schedule decides: the game each fixture's JV slot
 *      claimed, or the game listed from the slot, is the league game, and any other game between two schools of the
 *      division is non-league;
 *   1. a varsity game between the same two schools within ±3 days (the nearest; two equally near decide nothing): the
 *      JV game counts for that game's division table when the varsity game does (`countsFor`), is non-league when it
 *      is, and is left uncounted when it is a postseason game. Of the JV games rule 0 leaves, a varsity game decides
 *      only the nearest to it (`counterparts`); a further one goes on to the next rules;
 *   2. a fixture on the league's official schedule that no varsity contest matched (`snapshot.officialFixtures`), same
 *      pair, within ±3 days of its date or of the JV date the schedule gives it (OfficialFixture.jv): it counts for
 *      that division;
 *   3. a game between two schools of different divisions or leagues, or against a school outside the registry, is
 *      non-league, exactly as a varsity game would be;
 *   4. a game between two schools of one division with no varsity counterpart is left uncounted and named on the
 *      standings page, never guessed into a table.
 *
 * A JV slot team is classified as the school whose slot it plays: York's games as Santa Catalina's, whose varsity game
 * of the day is their counterpart (`slotSlug`).
 */
export function classifyJvGames(
  jvGames: readonly Game[],
  varsityGames: readonly Game[],
  officialFixtures: readonly OfficialFixture[],
  /**
   * Rule 0: a JV league game a source shows that no rule below can (src/domain/levels/jv-corrections.ts leagueGames).
   */
  leagueGames: Readonly<Record<ContestId, { division: DivisionId; source: string }>> = {},
  /**
   * The league's own JV schedule (src/domain/levels/jv-official.ts): the listed games its slots claimed, and the
   * divisions that have slots. In such a division the schedule decides: a claimed game is that fixture's league game,
   * and any other game between two of its schools is non-league, whatever varsity game is near it.
   */
  jvSchedule: {
    claims: ReadonlyMap<ContestId, { division: DivisionId; fixtureId: string }>;
    divisions: ReadonlySet<DivisionId>;
  } = { claims: new Map(), divisions: new Set() },
): Map<ContestId, JvClassification> {
  // A fixture is a candidate on its own date and on the JV date its schedule gives it, when that is another day.
  const fixturesByPair = new Map<string, Array<{ dateKey: string; fixture: OfficialFixture }>>();
  for (const f of officialFixtures) {
    const key = f.homeSlug && f.awaySlug ? [f.homeSlug, f.awaySlug].sort().join('~') : null;
    if (!key) continue;
    const dates = f.jv && f.jv.dateKey !== f.dateKey ? [f.dateKey, f.jv.dateKey] : [f.dateKey];
    fixturesByPair.set(key, [...(fixturesByPair.get(key) ?? []), ...dates.map((dateKey) => ({ dateKey, fixture: f }))]);
  }

  const out = new Map<ContestId, JvClassification>();
  /** The games rule 0 leaves to rules 1 to 4: both schools' division, and the pair. */
  const undecided: Array<{ g: Game; key: string; division: DivisionId; sameDivision: boolean }> = [];
  for (const g of jvGames) {
    const named = leagueGames[g.contestId];
    if (named) {
      out.set(g.contestId, { kind: 'league', division: named.division, via: 'correction', ref: named.source });
      continue;
    }
    // A game listed from the league's JV schedule is that fixture's JV game (its division is the fixture's).
    const slotFixtureId = officialJvFixtureId(g.contestId);
    if (slotFixtureId !== null && g.leagueDivision !== null) {
      out.set(g.contestId, { kind: 'league', division: g.leagueDivision, via: 'official-fixture', ref: slotFixtureId });
      continue;
    }
    const homeSlug = slotSlug(g.home);
    const awaySlug = slotSlug(g.away);
    const key = jvPairOf(g);
    const home = homeSlug ? getTeamBySlug(homeSlug) : undefined;
    const away = awaySlug ? getTeamBySlug(awaySlug) : undefined;
    if (!key || !home || !away) {
      out.set(g.contestId, { kind: 'non-league', reason: 'outside-registry' });
      continue;
    }
    const sameDivision = home.division === away.division;
    const claimedBy = jvSchedule.claims.get(g.contestId);
    if (claimedBy) {
      out.set(g.contestId, { kind: 'league', division: claimedBy.division, via: 'official-fixture', ref: claimedBy.fixtureId });
      continue;
    }
    if (sameDivision && jvSchedule.divisions.has(home.division)) {
      out.set(g.contestId, { kind: 'non-league', reason: 'off-jv-schedule' });
      continue;
    }
    undecided.push({ g, key, division: home.division, sameDivision });
  }

  const varsityOf = counterparts(undecided.map((u) => u.g), varsityGames);
  for (const { g, key, division, sameDivision } of undecided) {
    const twin = varsityOf.get(g.contestId);
    if (twin === 'ambiguous') {
      out.set(
        g.contestId,
        sameDivision
          ? { kind: 'uncounted', reason: 'ambiguous', division }
          : { kind: 'non-league', reason: 'different-divisions' },
      );
      continue;
    }
    if (twin) {
      if (twin.countsFor !== null) {
        out.set(g.contestId, { kind: 'league', division: twin.countsFor, via: 'varsity-game', ref: twin.contestId });
      } else if (twin.postseason !== null && sameDivision) {
        out.set(g.contestId, { kind: 'uncounted', reason: 'varsity-postseason', division });
      } else {
        out.set(g.contestId, { kind: 'non-league', reason: sameDivision ? 'varsity-non-league' : 'different-divisions' });
      }
      continue;
    }
    const candidates = fixturesByPair.get(key) ?? [];
    let fixture = nearest(g.dateKey, candidates);
    // One fixture near on both of its dates (the varsity day and the JV day) is one candidate, not two.
    if (fixture === 'ambiguous') {
      const near = candidates.filter((c) => Math.abs(dayDiff(g.dateKey, c.dateKey)) <= JV_COUNTERPART_WINDOW_DAYS);
      if (new Set(near.map((c) => c.fixture.id)).size === 1) fixture = near[0];
    }
    if (fixture && fixture !== 'ambiguous') {
      out.set(g.contestId, { kind: 'league', division: fixture.fixture.division, via: 'official-fixture', ref: fixture.fixture.id });
      continue;
    }
    out.set(
      g.contestId,
      sameDivision
        ? { kind: 'uncounted', reason: fixture === 'ambiguous' ? 'ambiguous' : 'no-varsity-counterpart', division }
        : { kind: 'non-league', reason: 'different-divisions' },
    );
  }
  return out;
}

/**
 * Each JV game's varsity game: the varsity game of the same two schools nearest its date within
 * JV_COUNTERPART_WINDOW_DAYS (of the day MaxPreps lists, for a game the ledger moved), by the rule classifyJvGames
 * reads a twin by (`counterparts`: a JV slot team plays for its school; two equally near decide nothing; a varsity game
 * goes with its nearest JV game). Both lists read it: the JV
 * game page names its varsity game, and the varsity game page its JV game, so the link is kept only where it is
 * one-to-one: a varsity game two JV games point at (a JV doubleheader beside one varsity game) links neither of them
 * back.
 */
export function jvVarsityTwins(
  jvGames: readonly Game[],
  varsityGames: readonly Game[],
): { varsityOf: Map<ContestId, Game>; jvOf: Map<ContestId, ContestId> } {
  const varsityOf = new Map<ContestId, Game>();
  const claims = new Map<ContestId, ContestId[]>();
  for (const [jv, twin] of counterparts(jvGames, varsityGames)) {
    if (twin === 'ambiguous') continue;
    varsityOf.set(jv, twin);
    claims.set(twin.contestId, [...(claims.get(twin.contestId) ?? []), jv]);
  }
  const jvOf = new Map<ContestId, ContestId>();
  for (const [varsity, jv] of claims) if (jv.length === 1) jvOf.set(varsity, jv[0]);
  return { varsityOf, jvOf };
}

/** JV games with `countsFor` set from their classification (postseason stays null). */
export function withJvClassification(games: readonly Game[], classes: ReadonlyMap<ContestId, JvClassification>): Game[] {
  return games.map((g) => {
    const c = classes.get(g.contestId);
    return c?.kind === 'league' ? { ...g, countsFor: c.division, postseason: null } : { ...g, countsFor: null, postseason: null };
  });
}

export interface JvStandingRow {
  /** null for a JV slot team (York), which has no registry page. */
  slug: TeamSlug | null;
  teamId: string;
  name: string;
  /** For a JV slot team: the registry school whose slot it plays. */
  jvFor?: TeamSlug;
  record: ComputedRecord;
  /** Level on points with another team: the two share `record.place`. */
  shared: boolean;
}

export interface JvDivisionTable {
  division: DivisionId;
  league: LeagueId;
  /**
   * shown       enough of the played league games have a score: the table is published
   * too-few     some played league games, but under the threshold have a score
   * none-played no JV league game of this division has been played yet
   */
  status: 'shown' | 'too-few' | 'none-played';
  /** Schools with at least one JV league game, in table order. */
  rows: JvStandingRow[];
  /** Schools of the division with no JV league game at all. */
  absent: TeamSlug[];
  /** JV league games played: final, or dated before today and not postponed. */
  played: number;
  /** Of those, the finals. */
  reported: number;
  /** Counted finals whose score is si.com's (src/domain/levels/jv-merge.ts). */
  sbliveScores: number;
  /** Counted finals whose score is a school athletics site's (src/domain/levels/jv-school-sites.ts). */
  schoolSiteScores: number;
  /** League games still to come (not final, dated today or later). */
  toCome: number;
  /** Of every listed league game, those listed from the league's own JV schedule (src/domain/levels/jv-official.ts). */
  fromSchedule: number;
  /**
   * The league games each JV team plays, where the league's schedule schedules the JV round itself (every
   * fixture of the division carries a JV slot); null where no document says how many.
   */
  gamesPerTeam: number | null;
  /** Same-division JV games with no varsity counterpart, which no table counts. */
  uncounted: Game[];
  /** The latest counted final's date, or null. */
  throughDate: string | null;
}

/**
 * Every division's JV table, in config order. `games` are classified (withJvClassification).
 *
 * A table is ordered as the league's varsity table is (LeagueRules.orderBy, LeagueRules.points). No league publishes a
 * JV tiebreak, so teams level on points share a place. A school is in its division's table when it has at least one JV
 * league game (played or not); a school with none is named under the table instead. A JV slot team (York, which has no
 * registry page) holds the row itself, and the school whose slot it plays (Santa Catalina) is then neither a row nor
 * named as absent.
 */
export function computeJvStandings(
  games: readonly Game[],
  classes: ReadonlyMap<ContestId, JvClassification>,
  today: string,
  /** The divisions whose official schedule schedules the JV round (each of their fixtures has a JV slot). */
  jvScheduledDivisions: ReadonlySet<DivisionId> = new Set(),
): JvDivisionTable[] {
  const out: JvDivisionTable[] = [];
  for (const league of LEAGUES) {
    const { rules } = getLeague(league.id);
    const { points } = rules;
    for (const div of league.divisions) {
      const leagueGames = games.filter((g) => g.countsFor === div.id).sort(byDateThenId);
      const finals = leagueGames.filter((g) => g.status === 'final');
      // A game listed only from the league's schedule is not known to have been played: it never counts
      // against the share of played games that have a score.
      const played = leagueGames.filter(
        (g) =>
          g.status === 'final' ||
          (g.dateKey < today && g.status !== 'postponed' && officialJvFixtureId(g.contestId) === null),
      ).length;
      const members = new Set(
        leagueGames.flatMap((g) => [slotSlug(g.home), slotSlug(g.away)]).filter((s): s is string => s !== null),
      );
      const teams = teamsInDivision(div.id);
      const records = teams
        .filter((t) => members.has(t.slug))
        .map((t) => {
          const slot = jvSlotTeamFor(t.slug);
          const team: { slug: TeamSlug | null; id: string; name: string; jvFor?: TeamSlug } = slot
            ? { slug: null, id: slot.maxprepsTeamId, name: slot.name, jvFor: t.slug }
            : { slug: t.slug, id: t.id, name: t.name };
          return { team, record: recordOver(finals, team.id, points, 0) };
        });
      // In the league's own order (points, or the league record: src/domain/standings/order.ts); level teams share
      // a place (no league publishes a JV tiebreak); teams with no result yet go last, by name.
      records.sort(
        (a, b) =>
          Number(b.record.gp > 0) - Number(a.record.gp > 0) ||
          compareInOrder(rules, a.record, b.record) ||
          a.team.name.localeCompare(b.team.name),
      );
      const rows: JvStandingRow[] = [];
      records.forEach(({ team, record }, i) => {
        const prev = rows[i - 1];
        const level = prev !== undefined && record.gp > 0 && prev.record.gp > 0 && levelInOrder(rules, prev.record, record);
        const place = level ? prev.record.place : i + 1;
        if (level) prev.shared = true;
        rows.push({
          slug: team.slug,
          teamId: team.id,
          name: team.name,
          ...(team.jvFor ? { jvFor: team.jvFor } : {}),
          record: { ...record, place },
          shared: level,
        });
      });
      const reported = finals.length;
      out.push({
        division: div.id,
        league: league.id,
        status:
          played === 0 ? 'none-played' : reported / played >= JV_STANDINGS_MIN_REPORTED_SHARE ? 'shown' : 'too-few',
        rows,
        absent: teams.filter((t) => !members.has(t.slug) && !jvSlotTeamFor(t.slug)).map((t) => t.slug),
        played,
        reported,
        sbliveScores: finals.filter((g) => g.provenance.scores === 'sblive').length,
        schoolSiteScores: finals.filter((g) => g.provenance.scores === 'school-site').length,
        toCome: leagueGames.filter((g) => g.status !== 'final' && g.dateKey >= today).length,
        fromSchedule: leagueGames.filter((g) => officialJvFixtureId(g.contestId) !== null).length,
        gamesPerTeam: jvScheduledDivisions.has(div.id) ? div.gamesPerTeam : null,
        uncounted: games
          .filter((g) => {
            const c = classes.get(g.contestId);
            return c?.kind === 'uncounted' && c.division === div.id;
          })
          .sort(byDateThenId),
        throughDate: finals.at(-1)?.dateKey ?? null,
      });
    }
  }
  return out;
}
