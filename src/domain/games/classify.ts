/**
 * Classification: which division's table a game belongs to (`Game.countsFor`), and which postseason event it is part of
 * (`Game.postseason`). Decided in one place, by the pipeline and by `loadSnapshot` when it reads an older file, and
 * stored. Pure: no I/O, no clock.
 *
 * Two members of one division (`Game.leagueDivision`) is always necessary and never sufficient. The rest of the test is
 * the league's `rules.classification` (DATA-SOURCES §3.1 says why each league has the one it has):
 *  - 'contest-type': MaxPreps' league flag decides;
 *  - 'official-fixtures': a fixture of the league's own published schedule decides;
 *  - 'membership': the dates decide, because MaxPreps flags only some of the division's league games.
 */

import { CCS, ccsFirstDay } from '../../catalog/leagues/config/sections';
import type { LeagueConfig, OutsideTournamentConfig } from '../../catalog/leagues/config/shape';
import { LEAGUES, outsideTournamentOf } from '../../catalog/leagues/leagues';
import { inPairingWindow } from '../../catalog/leagues/league-rules';
import { teamOfSide } from '../../catalog/teams/teams';
import type { DivisionId, LeagueId } from '../../model/ids';
import type { Game, PostseasonTag } from '../../model/game';
import type { Team } from '../../model/team';

export interface ClassifyOptions {
  /**
   * Divisions whose official fixture file is missing/invalid this run: classified by contest-type, never by membership
   * alone.
   */
  degradedDivisions?: ReadonlySet<DivisionId>;
}

/** Read the config at call time (tests override leagues through vi.mock). */
function leagueById(id: LeagueId): LeagueConfig | undefined {
  return LEAGUES.find((l) => l.id === id);
}

function leagueOfDivisionId(id: DivisionId): LeagueConfig | undefined {
  return LEAGUES.find((l) => l.divisions.some((d) => d.id === id));
}

/** Leagues of the registry sides (0, 1 or 2 distinct), home side first. */
export function leaguesOf(game: Pick<Game, 'home' | 'away'>): LeagueId[] {
  const out: LeagueId[] = [];
  for (const side of [game.home, game.away]) {
    const team = teamOfSide(side);
    if (team && !out.includes(team.league)) out.push(team.league);
  }
  return out;
}

/** The one league both sides are registry members of, or null. */
function sharedLeague(game: Pick<Game, 'home' | 'away'>): LeagueConfig | null {
  const home = teamOfSide(game.home);
  const away = teamOfSide(game.away);
  if (!home || !away || home.league !== away.league) return null;
  return leagueById(home.league) ?? null;
}

/**
 * The section both sides are registry teams of when every league they play in has the section's own playoffs
 * (postseason.kind 'section-playoffs': the San Diego Section's City, North County and Metro), else null. Two
 * teams of one section can be in two leagues (a City–Metro playoff game), so this never asks for a shared league.
 */
function sectionPlayoffsPair(
  home: Team | undefined,
  away: Team | undefined,
): { home: LeagueConfig; away: LeagueConfig } | null {
  if (!home || !away || home.section !== away.section) return null;
  const h = leagueById(home.league);
  const a = leagueById(away.league);
  if (!h || !a || h.postseason.kind !== 'section-playoffs' || a.postseason.kind !== 'section-playoffs') return null;
  return { home: h, away: a };
}

/**
 * The section's outside tournament (SectionConfig.outsideTournament) when both sides are registry teams of one
 * section and entrants of the tournament, both their leagues have no postseason of their own ('no-postseason':
 * the Sunset, the LA independents) and the game is dated inside the event's window; else null.
 */
function outsideTournamentPair(home: Team | undefined, away: Team | undefined, dateKey: string): OutsideTournamentConfig | null {
  if (!home || !away || home.section !== away.section) return null;
  const event = outsideTournamentOf(home.section);
  if (!event || dateKey < event.window.first || dateKey > event.window.last) return null;
  // Both sides must be entrants: a game in the window involving a team not in the tournament is not one of its
  // games (the /playoffs cards and the team pages say which teams are not in it).
  if (!event.entrants.includes(home.slug) || !event.entrants.includes(away.slug)) return null;
  const h = leagueById(home.league);
  const a = leagueById(away.league);
  if (!h || !a || h.postseason.kind !== 'no-postseason' || a.postseason.kind !== 'no-postseason') return null;
  return event;
}

/** MaxPreps' name for the state championships' brackets: '2026 CIF State Girls Volleyball Championships'. */
export const CIF_STATE_RE = /\bCIF State\b/i;

/**
 * The postseason event a game belongs to, or null. In order, and the first match wins:
 *
 *   1.  a pairing the league's config names, inside its window                     its tag
 *   1b. two entrants of the section's outside tournament, inside its window        'outside-tournament'
 *   1c. MaxPreps' bracket fields name the CCS championship                         'ccs'
 *   1d. MaxPreps' bracket fields name the state championships                      'other'
 *   2.  MaxPreps types either row as a playoff (contestType 4)                     by the sides' leagues
 *   2b. two CCS teams, from the first day of the CCS bracket                       'ccs'
 *   2c. two teams of a section with its own playoffs, from their first day         'section-playoffs'
 *   3.  two teams of one league, from the first day of its own postseason          'mcal-tournament' (MCAL),
 *                                                                                  'league-postseason' (the EAL)
 *
 * The league's config goes ahead of MaxPreps' flag because the flag is unreliable for these games: it typed one 2026
 * crossover 4 and the other three 5, 1 and 1, and the 2025 play-in 1.
 */
export function postseasonTag(game: Game): PostseasonTag | null {
  const home = teamOfSide(game.home);
  const away = teamOfSide(game.away);
  const league = sharedLeague(game);

  // 1. SCVAL's four crossovers and BVAL's play-in: one side from each of the pairing's divisions, any places.
  if (league && home && away && league.postseason.kind === 'ccs-ladder') {
    for (const pairing of league.postseason.pairings) {
      if (!inPairingWindow(pairing, game.dateKey)) continue;
      const [a, b] = pairing.seats;
      const oneEach =
        (home.division === a.division && away.division === b.division) ||
        (home.division === b.division && away.division === a.division);
      if (oneEach) return { kind: pairing.tag, leagueId: league.id, via: 'config-pairing' };
    }
  }

  // 1b. The Southern Section's Tournament of Champions. MaxPreps marks two of its rows as playoffs and the rest as
  //     non-league.
  const outside = outsideTournamentPair(home, away, game.dateKey);
  if (outside) return { kind: 'outside-tournament', leagueId: league ? league.id : null, via: 'outside-tournament-window' };

  // The sections of the registry sides (0, 1 or 2 entries); a CCS game is between CCS teams.
  const sections = [home, away]
    .filter((t): t is Team => t !== undefined)
    .map((t) => leagueById(t.league)?.sectionId ?? null);
  const ccsPair = sections.length > 0 && sections.every((s) => s === 'ccs');
  // From the bracket's first day: the quarterfinals, or the first round where it opens earlier (basketball).
  // A build with no CCS block (the VAL: no league in a CIF section) has no CCS window and no CCS bracket.
  const inCcsWindow = CCS !== null && game.dateKey >= ccsFirstDay(CCS.keyDates);

  // 1c. The championship's GUID is the exact test, and its name the fallback should MaxPreps re-create it under a new
  //     id. The 2025 Los Gatos rows are the evidence (tests/fixtures/maxpreps/postseason-2025/): every CCS round
  //     carried the championship's id, and every crossover the all-zero one.
  const bracket = game.bracket;
  if (
    bracket &&
    ccsPair &&
    CCS !== null &&
    ((CCS.tournament !== null && bracket.tournamentId === CCS.tournament.id) || /central coast section/i.test(bracket.tournament ?? ''))
  ) {
    return { kind: 'ccs', leagueId: league ? league.id : null, via: 'maxpreps-bracket' };
  }

  // 1d. The state's regional rounds follow the section finals, and this site draws no bracket of them. The flag and
  //     the CCS window below would call one between two CCS teams a CCS game (Homestead v Milpitas, Nov 10, 2026,
  //     a state Division II regional).
  if (bracket && (home || away) && CIF_STATE_RE.test(bracket.tournament ?? '')) {
    return { kind: 'other', leagueId: league ? league.id : null, via: 'maxpreps-bracket' };
  }

  const sectionPlayoffs = sectionPlayoffsPair(home, away);

  // 2. MaxPreps' own playoff flag. 'other' is a team against a school outside the registry, or of another section.
  const types = game.contestTypes ?? { home: null, away: null };
  if (types.home === 4 || types.away === 4) {
    if (sectionPlayoffs) return { kind: 'section-playoffs', leagueId: league ? league.id : null, via: 'contest-type-4' };
    let kind: PostseasonTag['kind'] | null;
    if (league?.postseason.kind === 'league-tournament') kind = 'mcal-tournament';
    else if (league?.postseason.kind === 'unbracketed-tournament') kind = 'league-postseason';
    // Before the bracket opens the flag alone is no CCS game: MaxPreps typed a crossover 4 (Valley Christian v
    // Palo Alto, 2026-10-29). Such a game falls through to the rules below.
    else if (ccsPair) kind = inCcsWindow ? 'ccs' : null;
    else kind = 'other';
    if (kind !== null) return { kind, leagueId: league ? league.id : null, via: 'contest-type-4' };
  }

  // 2b. The same league or not: 2025 had Mitty at Leigh, Monterey at Los Altos and Willow Glen at Carmel.
  if (home && away && ccsPair && inCcsWindow) {
    return { kind: 'ccs', leagueId: league ? league.id : null, via: 'ccs-window' };
  }

  // 2c. The San Diego Section's playoffs, across its conferences. Ahead of rule 3, so that a game between two teams
  //     of one conference carries the same label as the rest of the tournament.
  if (sectionPlayoffs) {
    const from = [sectionPlayoffs.home.rules.postseasonFrom, sectionPlayoffs.away.rules.postseasonFrom];
    const overridden =
      sectionPlayoffs.home.rules.leagueGameOverrides.includes(game.contestId) ||
      sectionPlayoffs.away.rules.leagueGameOverrides.includes(game.contestId);
    if (from.every((d): d is string => d !== null) && from.every((d) => game.dateKey >= d) && !overridden) {
      return { kind: 'section-playoffs', leagueId: league ? league.id : null, via: 'section-postseason-window' };
    }
  }

  // 3. MCAL's tournament and the EAL's Super Regional.
  if (
    league &&
    league.rules.postseasonFrom !== null &&
    game.dateKey >= league.rules.postseasonFrom &&
    !league.rules.leagueGameOverrides.includes(game.contestId)
  ) {
    const kind = league.postseason.kind === 'league-tournament' ? 'mcal-tournament' : 'league-postseason';
    return { kind, leagueId: league.id, via: 'league-postseason-window' };
  }

  return null;
}

/**
 * The division whose table this game belongs to, for ANY status. null unless leagueDivision !== null. Then by the
 * league's `rules.classification`:
 *  - 'membership':
 *        null if game.postseason !== null
 *        null if the contest is in rules.nonLeagueGames (the Sunset pairs' earlier, non-league meetings)
 *        null if contestTypes.home or contestTypes.away ∈ rules.excludeContestTypes ([2, 4]: tournament and
 *          postseason rows), unless rules.leagueGameOverrides names the contest
 *        null unless division.leaguePlay.first <= game.dateKey <= division.leaguePlay.last, or
 *          rules.leagueGameOverrides names the contest
 *        else leagueDivision — whatever MaxPreps' league flag (`isLeague`) says
 *  - 'contest-type' (SCVAL and the EAL, in field hockey): null unless game.isLeague; null for a 'ccs' or
 *        'league-postseason' tag; null if contestTypes.home or contestTypes.away ∈ rules.excludeContestTypes (SCVAL's
 *        is [2]: a game one row flags league and the other tournament does not count; SCVAL never gets a
 *        'league-postseason' tag); else leagueDivision.
 *  - 'official-fixtures':
 *        null if game.postseason !== null
 *        null if contestTypes.home or contestTypes.away ∈ rules.excludeContestTypes
 *        if leagueDivision ∈ opts.degradedDivisions: game.isLeague ? leagueDivision : null    (never membership alone)
 *        else game.official?.division === leagueDivision ? leagueDivision : null
 */
export function classifyGame(game: Game, opts: ClassifyOptions = {}): DivisionId | null {
  const division = game.leagueDivision;
  if (division === null) return null;
  const league = leagueOfDivisionId(division);
  if (!league) return null;
  const { rules } = league;

  const types = game.contestTypes ?? { home: null, away: null };
  if (rules.classification === 'membership') {
    if (game.postseason !== null && game.postseason !== undefined) return null;
    // A contest the config names a league game (rules.leagueGameOverrides) counts whatever MaxPreps types it (Granite
    // Hills at Southwest, Oct 16, is on the conference's schedule and typed a tournament game) and whatever its day: a
    // game the two schools moved out of leaguePlay is still their league game.
    const named = rules.leagueGameOverrides.includes(game.contestId);
    // A game between two members that the config names a non-league game (rules.nonLeagueGames): the Sunset
    // pairs' earlier meetings, which the schools themselves list as non-league.
    if (rules.nonLeagueGames && game.contestId in rules.nonLeagueGames) return null;
    for (const t of [types.home, types.away]) {
      if (!named && t !== null && rules.excludeContestTypes.includes(t)) return null;
    }
    const config = league.divisions.find((d) => d.id === division);
    if (!config) return null;
    return named || (game.dateKey >= config.leaguePlay.first && game.dateKey <= config.leaguePlay.last) ? division : null;
  }
  if (rules.classification === 'contest-type') {
    if (!game.isLeague) return null;
    if (game.postseason?.kind === 'ccs') return null; // SCVAL's rule (golden)
    if (game.postseason?.kind === 'league-postseason') return null; // never produced for SCVAL
    // A tournament row never counts, in any league (every excludeContestTypes holds 2: assertLeagues).
    for (const t of [types.home, types.away]) if (t !== null && rules.excludeContestTypes.includes(t)) return null;
    return division;
  }

  if (game.postseason !== null && game.postseason !== undefined) return null;
  for (const t of [types.home, types.away]) {
    if (t !== null && rules.excludeContestTypes.includes(t)) return null;
  }
  if (opts.degradedDivisions?.has(division)) return game.isLeague ? division : null;
  return game.official?.division === division ? division : null;
}

/**
 * The note on a game MaxPreps flags as a league game (`isLeague`) between two DIVISIONS of one league, when the
 * league is classified by contest type or by membership and neither division publishes a schedule (the San
 * Diego Section: Mission Bay, City Western, played five City Eastern teams that MaxPreps marks as league games,
 * which is why MaxPreps shows it 3-5-0). It counts in neither table (`leagueDivision` is null, so classifyGame
 * already returns null); the note says so on the game page. A fixture-backed league is left alone: its schedule
 * decides and the official match writes its own notes (SCVAL's cross-division games are golden-gated), and a
 * postseason game is explained by its tag. null otherwise.
 */
export function crossDivisionNote(game: Game): string | null {
  if (!game.isLeague || game.postseason) return null;
  const home = teamOfSide(game.home);
  const away = teamOfSide(game.away);
  if (!home || !away || home.league !== away.league || home.division === away.division) return null;
  const league = leagueById(home.league);
  if (!league || (league.rules.classification !== 'contest-type' && league.rules.classification !== 'membership')) {
    return null;
  }
  const divisions = league.divisions.filter((d) => d.id === home.division || d.id === away.division);
  if (divisions.length !== 2 || divisions.some((d) => d.official.mode !== 'none')) return null;
  return `MaxPreps marks this as a league game; it is between two divisions of the ${league.name}, so it counts in neither table.`;
}

/**
 * The config's sentence for a game between two members that it names a non-league game (rules.nonLeagueGames), or null.
 */
export function nonLeagueGameNote(game: Pick<Game, 'contestId' | 'leagueDivision'>): string | null {
  if (game.leagueDivision === null) return null;
  return leagueOfDivisionId(game.leagueDivision)?.rules.nonLeagueGames?.[game.contestId] ?? null;
}

/**
 * Sets postseason (if not already set), then countsFor, on a copy of every game; a game that `nonLeagueGameNote`
 * or `crossDivisionNote` explains also gets that note as `provenance.classificationNote`, unless a note is
 * already there (the official match's own).
 */
export function classifyGames(games: readonly Game[], opts: ClassifyOptions = {}): Game[] {
  return games.map((g) => {
    const tagged: Game = { ...g, postseason: g.postseason ?? postseasonTag(g) };
    const counted: Game = { ...tagged, countsFor: classifyGame(tagged, opts) };
    const note = counted.provenance.classificationNote ? null : (nonLeagueGameNote(counted) ?? crossDivisionNote(counted));
    return note ? { ...counted, provenance: { ...counted.provenance, classificationNote: note } } : counted;
  });
}

/** The UI's league / non-league tag: game.countsFor !== null. */
export function isLeagueGame(game: Pick<Game, 'countsFor'>): boolean {
  return game.countsFor !== null;
}
