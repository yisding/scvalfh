/**
 * What each league's table says of its postseason: berths, pairings and seeds, once the table may speak for them.
 */

import { requireCcs } from '../../catalog/leagues/config/sections';
import { CCS_LEAGUE_IDS, getLeague } from '../../catalog/leagues/leagues';
import { buildLeagueTournament } from '../../domain/postseason/league-tournament';
import { outcomesFor, playoffOutcomeLabel } from '../../domain/standings/ladder';
import { leaguePairings } from '../../domain/standings/pairings';
import { PICTURE_NOT_YET_LABEL, playoffPictureReady } from '../../domain/standings/picture';
import type {
  CcsCalendarEvent,
  CcsPlayoffs,
  LadderRow,
  LeaguePairing,
  LeagueTournamentProjection,
  PlayoffProjection,
} from '../../model/postseason';
import type { DivisionId, LeagueId } from '../../model/ids';
import { getSeasonPhase } from './phase';
import { snapshot } from './snapshot';
import { getStandings } from './standings';

/** The CCS iCal events, once the season gate has opened. */
export function getCcsCalendar(): readonly CcsCalendarEvent[] | undefined {
  return snapshot.playoffs?.ccsCalendar;
}

/** true when the CCS calendar corroborated every published key date. undefined if not yet polled. */
export function areKeyDatesConfirmed(): boolean | undefined {
  return snapshot.playoffs?.keyDatesConfirmed;
}

/**
 * Whether a league's table may speak for its postseason yet (src/domain/standings/picture.ts): every team in the league
 * has played a league game, or the median team has played two. Until then no page draws a qualification line, a
 * projected status, a seed or a crossover opponent from the table: the pairings resolve no seat
 * (getLeaguePairings), a league tournament seeds nobody (getLeagueTournament), and the standings, /playoffs and
 * the team card say it is too early instead. The same rule in every sport's build.
 */
export function isPlayoffPictureReady(leagueId: LeagueId): boolean {
  const cached = pictureReady.get(leagueId);
  if (cached !== undefined) return cached;
  const divisions = new Set<DivisionId>(getLeague(leagueId).divisions.map((d) => d.id));
  const ready = playoffPictureReady(snapshot.standings.filter((s) => divisions.has(s.division)).map((s) => s.computed.gp));
  pictureReady.set(leagueId, ready);
  return ready;
}

const pictureReady = new Map<LeagueId, boolean>();

/** The CCS block. Throws in a build with no CCS block (the VAL), where no CCS page or card is built. */
export function getPlayoffs(): CcsPlayoffs {
  if (snapshot.playoffs === null) throw new Error('src/store/season/postseason.ts: this build has no CCS block (snapshot.playoffs is null)');
  return snapshot.playoffs;
}

/** The CCS block, or null in a build with no CCS block (the VAL). */
export function getPlayoffsOrNull(): CcsPlayoffs | null {
  return snapshot.playoffs;
}

/**
 * A CCS league's ladder projection (docs/LEAGUE-RULES.md): rows per division from the computed table, every
 * status a written word. Throws for any other league: a league-tournament league (see getLeagueTournament) or
 * an unbracketed one (the EAL draws no bracket and gets no projection; DESIGN §22).
 */
export function getPlayoffProjection(leagueId: LeagueId, asOf: string = snapshot.fetchedAt): PlayoffProjection {
  const league = getLeague(leagueId);
  if (league.postseason.kind !== 'ccs-ladder') {
    throw new Error(`src/store/season/postseason.ts: ${leagueId} has no CCS ladder (use getLeagueTournament)`);
  }
  const byDivision: Record<DivisionId, LadderRow[]> = {};
  // Too early (isPlayoffPictureReady): the rows keep their places, but no row reads a ladder rung.
  const ready = isPlayoffPictureReady(leagueId);
  for (const d of league.divisions) {
    byDivision[d.id] = getStandings(d.id).map((s) => {
      // The union, not `s.playoffStatus`: a level place spans more than one finishing slot, so a
      // tie for 3rd holds both the third automatic berth and the 4th-place play-in spot.
      const statuses = outcomesFor(s);
      return {
        teamId: s.teamId,
        slug: s.slug,
        place: s.computed.place,
        status: statuses[0],
        statuses,
        label: !s.hasReportedResults ? 'No league results yet' : ready ? playoffOutcomeLabel(d.id, statuses) : PICTURE_NOT_YET_LABEL,
        shared: s.tiebreak.shared,
      };
    });
  }
  const aq = getPlayoffs().format.autoQualifiers;
  return {
    asOf,
    leagueId,
    berths: { auto: aq[leagueId] ?? league.postseason.autoBerths, total: aq.total },
    byDivision,
    pairings: getLeaguePairings(leagueId),
  };
}

/**
 * SCVAL: the 4 crossover pairings; BVAL: the play-in; PCAL, MCAL and EAL: []. Before the league's picture is ready
 * (isPlayoffPictureReady) no seat holds a team, as before the league's first result: the dates stand, the
 * opponents are not projected.
 */
export function getLeaguePairings(leagueId: LeagueId): LeaguePairing[] {
  if (isPlayoffPictureReady(leagueId)) return leaguePairings(snapshot.standings, snapshot.games, leagueId);
  const divisions = new Set<DivisionId>(getLeague(leagueId).divisions.map((d) => d.id));
  return leaguePairings(snapshot.standings.filter((s) => !divisions.has(s.division)), snapshot.games, leagueId);
}

/** The 16-team CCS field: numbers only. */
export function getCcsField(): {
  byLeague: Array<{ leagueId: LeagueId; shortName: string; auto: number }>;
  /** null, with `total`, where the CCS's own bylaws are the only source (soccer). */
  atLarge: number | null;
  total: number | null;
} {
  const block = requireCcs();
  return {
    byLeague: CCS_LEAGUE_IDS.map((id) => ({
      leagueId: id,
      shortName: getLeague(id).shortName,
      auto: block.autoQualifiers[id] ?? 0,
    })),
    atLarge: block.autoQualifiers.atLarge,
    total: block.autoQualifiers.total,
  };
}

/** A league-tournament league's bracket projection (MCAL). Throws for any other league (CCS, EAL). */
export function getLeagueTournament(leagueId: LeagueId, asOf: string = snapshot.fetchedAt): LeagueTournamentProjection {
  const league = getLeague(leagueId);
  if (league.postseason.kind !== 'league-tournament') {
    throw new Error(`src/store/season/postseason.ts: ${leagueId} runs no league tournament (use getPlayoffProjection)`);
  }
  // Before the league's picture is ready (isPlayoffPictureReady) the tournament seeds nobody, as before its first
  // result: no projected seed, bracket slot or play-in from a game or two.
  const rows = isPlayoffPictureReady(leagueId) ? league.divisions.flatMap((d) => getStandings(d.id)) : [];
  return buildLeagueTournament(league, rows, snapshot.games, getSeasonPhase(leagueId, asOf), asOf);
}
