/**
 * MaxPreps schedule rows → `Game`s. One contest arrives twice, once in each team's feed; the more complete copy is
 * kept. In order: rows with an unnamed side and deleted rows leave, copies fold into one, each row becomes a game
 * (`toGame`), and the corrections ledger's day and host are applied before anything reads a side.
 *
 * Rules it holds: home and away come from `homeAwayType` alone; a missing score stays null and is never a 0; a final
 * without two numbers is a pending score; a level final marked W/L is a shootout win only between two teams of a
 * section whose rules have one, and never in a JV game. Which contests are then left out of the season is
 * src/ingest/claims/{exclusions,phantom-pairs}.ts. Held by tests/ingest/sources/maxpreps/games.test.ts and
 * tests/domain/standings/golden-pipeline.test.ts.
 */

import { resolveTeam } from '../../../catalog/teams/resolve-team';
import type { SectionConfig } from '../../../catalog/leagues/config/shape';
import { getLeague, getSection } from '../../../catalog/leagues/leagues';
import { shootoutPhrases } from '../../../catalog/leagues/shootout-phrases';
import { SPORT } from '../../../catalog/sports/current';
import { applyDateCorrection } from '../../../domain/corrections/date-correction';
import { applyHostCorrection } from '../../../domain/corrections/host-correction';
import { LEDGER_VIEW } from '../../../domain/corrections/ledger';
import type { DateCorrections, HostCorrections } from '../../../domain/corrections/ledger';
import { byDateThenId } from '../../../domain/games/game-order';
import { isLevelWithWinner } from '../../../domain/postseason/tied-final';
import type { Decider, Game, GameSide, GameStatus, Outcome } from '../../../model/game';
import type { ContestId, DivisionId, SourceId } from '../../../model/ids';
import type { DroppedContest } from '../../../model/run-report';
import { bracketOf, httpUrlOrNull } from './bracket-link';
import { overtimeFromNote, splitLocation } from './coach-note';
import type { ContestTeam, ScheduleRow } from './payload';
import { resultConflictOf } from './result-conflict';
import { splitTbaRows } from './tba-rows';

export interface NormalizeOptions {
  /** ISO UTC stamp written into every Game.provenance.fetchedAt. */
  fetchedAt: string;
  scores?: SourceId;
  schedule?: SourceId;
  /**
   * Which team's games these rows are. Default 'varsity'. 'jv' (scripts/refresh/fetch-jv.ts, MaxPreps' JV
   * schedule feed) turns off the shootout inference below: every section shootout rule this site
   * reads is a VARSITY rule. The San Diego Field Hockey Officials Association's game format says of
   * JV and frosh games "Teams tied at the end of regulation, game over" (and its 2026 Mercy & Overtime
   * Procedures: "JV—No overtime"), so a level San Diego JV final is a tie however MaxPreps flags it;
   * the Northern Section Guidelines' §VII.E.4 (one sudden-victory period, then 1 v 1s) governs a
   * varsity game and says nothing that would decide a level JV game either. Before the rule was keyed
   * on the section, the EAL's JV rows went through the same inference as its varsity rows (no JV final
   * in data/field-hockey/jv.json had that shape on 2026-10-06, so no stored JV game changed); a JV game now never gets
   * decider 'SO', a level JV final flagged W/L keeps the flags as a contradiction
   * (`provenance.resultConflict`) and counts as the tie its score says, and a level JV final with no
   * winner flagged is not worth a warning.
   */
  level?: 'varsity' | 'jv';
  /** The ledger's days for contests MaxPreps dates otherwise (default LEDGER_VIEW.dates); tests pass their own. */
  dates?: DateCorrections;
  /** The ledger's hosts for contests MaxPreps places at the other school (default LEDGER_VIEW.hosts); tests pass their own. */
  hosts?: HostCorrections;
}

export interface NormalizeResult {
  games: Game[];
  /**
   * Contests removed on purpose (DATA-SOURCES §5.1): here only 'tba-opponent', one entry per TBA row, for a
   * contest that no other row published. Deleted and malformed rows are counted in `stats`.
   */
  dropped: DroppedContest[];
  /** Oddities that stop nothing and are worth a log line: a choice made here is said, never made silently. */
  warnings: string[];
  stats: {
    rows: number;
    unique: number;
    dropped: { deleted: number; malformed: number; tba: number };
    finals: number;
    pending: number;
    league: number;
  };
}

const OUTCOMES = new Set(['W', 'L', 'T']);

function toOutcome(value: string | null | undefined): Outcome | null {
  return value && OUTCOMES.has(value) ? (value as Outcome) : null;
}

/** contestState → our status (DATA-SOURCES §1.1g). State 1 never reaches here. */
function statusFromContestState(state: number, isLive: boolean): GameStatus {
  switch (state) {
    case 4:
      return 'final';
    case 5:
      return 'score-pending';
    case 3:
      return 'live';
    case 2:
      return isLive ? 'live' : 'scheduled';
    default:
      // 0 = Unknown, never observed. Treat as scheduled; never as a result.
      return isLive ? 'live' : 'scheduled';
  }
}

/** YYYY-MM-DD from a naive local timestamp — no Date involved, so no zone can shift it. */
export function dateKeyOf(dateLocal: string): string {
  return dateLocal.slice(0, 10);
}

/** `calculatedFields.contestDateInGMT` is UTC but unsuffixed; make it explicit. */
export function toUtcIso(gmt: string): string {
  if (/[Zz]$/.test(gmt)) return gmt.slice(0, -1) + 'Z';
  if (/[+-]\d{2}:?\d{2}$/.test(gmt)) return gmt;
  return `${gmt}Z`;
}

function sideOf(team: ContestTeam, name: string, score: number | null): GameSide {
  const known = resolveTeam(team.teamId);
  return {
    teamId: known ? known.id : team.teamId || null,
    slug: known ? known.slug : null,
    name: known ? known.name : name,
    ...(team.city ? { city: team.city } : {}),
    score,
    result: toOutcome(team.result),
  };
}

/** Prefer the more complete of two rows for the same contest (scores can land in one feed first). */
function completeness(row: ScheduleRow): number {
  const cf = row.calculatedFields;
  const scored = row.contest.teams.filter((t) => t.score !== null).length;
  const stateRank = cf.contestState === 4 ? 4 : cf.contestState === 5 ? 3 : cf.contestState === 3 ? 2 : 1;
  return scored * 10 + stateRank + (cf.canonicalUrl ? 1 : 0);
}

export function normalizeGames(
  rows: readonly ScheduleRow[],
  opts: NormalizeOptions,
): NormalizeResult {
  const warnings: string[] = [];
  const stats = {
    rows: rows.length,
    unique: 0,
    dropped: { deleted: 0, malformed: 0, tba: 0 },
    finals: 0,
    pending: 0,
    league: 0,
  };

  // --- First: rows with an unnamed (TBA) side never become games. A no-op when the caller already split them
  // off feed by feed.
  const split = splitTbaRows(rows);
  stats.dropped.tba = split.dropped.length;

  // --- 1 + 2: dedupe on contestId, dropping Deleted rows first.
  const best = new Map<ContestId, ScheduleRow>();
  const copies = new Map<ContestId, ScheduleRow[]>();
  for (const row of split.rows) {
    if (row.calculatedFields.contestState === 1) {
      stats.dropped.deleted += 1;
      continue;
    }
    const id = row.contest.contestId;
    const prior = best.get(id);
    if (!prior || completeness(row) > completeness(prior)) best.set(id, row);
    const list = copies.get(id);
    if (list) list.push(row);
    else copies.set(id, [row]);
  }

  const games: Game[] = [];
  const dates = opts.dates ?? LEDGER_VIEW.dates;
  const hosts = opts.hosts ?? LEDGER_VIEW.hosts;
  for (const [id, row] of best) {
    const game = toGame(row, copies.get(id) ?? [row], opts, warnings);
    if (!game) {
      stats.dropped.malformed += 1;
      continue;
    }
    // The fixture's day before the sort, so it orders schedules, last-5 and streaks; and the fixture's host
    // before anything reads a side.
    games.push(applyHostCorrection(applyDateCorrection(game, dates[id]), hosts));
  }

  // Stable order: by local date, then by contestId so the JSON diff is small.
  games.sort(byDateThenId);

  // A TBA row whose contest another feed published with both sides named is not a dropped contest.
  const published = new Set(games.map((g) => g.contestId));
  const dropped = split.dropped.filter((d) => {
    if (!published.has(d.contestId)) return true;
    warnings.push(`contest ${d.contestId}: a TBA copy was ignored; another feed names both sides`);
    return false;
  });

  stats.unique = games.length;
  stats.finals = games.filter((g) => g.status === 'final').length;
  stats.pending = games.filter((g) => g.status === 'score-pending').length;
  stats.league = games.filter((g) => g.isLeague).length;

  return { games, dropped, warnings, stats };
}

function toGame(
  row: ScheduleRow,
  copies: readonly ScheduleRow[],
  opts: NormalizeOptions,
  warnings: string[],
): Game | null {
  const c = row.contest;
  const cf = row.calculatedFields;

  if (c.teams.length !== 2) {
    warnings.push(`contest ${c.contestId}: ${c.teams.length} team rows, expected 2 — dropped`);
    return null;
  }

  // --- 4: home/away strictly from homeAwayType.
  const byHomeAway = [...c.teams].sort(
    (a, b) => (a.index ?? 0) - (b.index ?? 0),
  );
  const homeRow = byHomeAway.find((t) => t.homeAwayType === 0);
  const awayRow = byHomeAway.find((t) => t.homeAwayType === 1);
  const neutral = byHomeAway.every((t) => t.homeAwayType === 2);

  let first: ContestTeam;
  let second: ContestTeam;
  let site: Game['site'];
  if (homeRow && awayRow && homeRow !== awayRow) {
    first = homeRow;
    second = awayRow;
    site = 'home';
  } else if (neutral) {
    // Neutral site: no host. The slots are only a stable ordering (teams[].index), and the UI
    // renders "vs" rather than "at" because site === 'neutral'.
    [first, second] = byHomeAway;
    site = 'neutral';
  } else {
    warnings.push(
      `contest ${c.contestId}: unusable homeAwayType pair ` +
        `[${c.teams.map((t) => t.homeAwayType).join(',')}] — dropped`,
    );
    return null;
  }

  // splitTbaRows already removed every row with an unnamed side; this only narrows the types.
  if (first.name === null || second.name === null) {
    warnings.push(`contest ${c.contestId}: a side has no name — dropped`);
    return null;
  }

  // --- 3: a missing score stays null, forever.
  const homeScore = first.score ?? null;
  const awayScore = second.score ?? null;

  const isLive = cf.isLiveGameInProgress === true;
  let status = statusFromContestState(cf.contestState, isLive);

  // Defensive: a "final" without two numbers is a pending score, not a 0. Keeps the snapshot
  // invariant true and never invents a scoreline (DATA-SOURCES §5.1, DESIGN §5.3).
  if (status === 'final' && (homeScore === null || awayScore === null)) {
    warnings.push(`contest ${c.contestId}: contestState 4 with a null score — treated as score-pending`);
    status = 'score-pending';
  }
  // A non-final must not carry numbers either: the scores belong to a state the feed has not
  // published yet (or to a row MaxPreps is still editing).
  const keepScores = status === 'final';

  const location = splitLocation(c.location);
  // MaxPreps has no postponed state: the one sign is a note on `location` ("Too be rescheduled", DATA-SOURCES §4).
  if (status !== 'final' && location.text && /reschedul/i.test(location.text)) {
    status = 'postponed';
  }

  // --- 5: league flag from contestType === 0, on either team row.
  const leagueFlags = c.teams.map((t) => t.contestType === 0);
  const isLeague = leagueFlags.some(Boolean);
  const leagueFlagConflict =
    leagueFlags[0] === leagueFlags[1]
      ? undefined
      : `contestType disagrees between team rows (${c.teams
          .map((t) => `${t.name}:${t.contestType}`)
          .join(', ')})`;
  if (leagueFlagConflict) warnings.push(`contest ${c.contestId}: ${leagueFlagConflict}`);

  const home = sideOf(first, first.name, keepScores ? homeScore : null);
  const away = sideOf(second, second.name, keepScores ? awayScore : null);

  // --- 7 + leagueDivision: set only when BOTH sides are registry members of the same division.
  // Resolved before the result check: whether a level W/L final is a shootout win depends on the section.
  const homeTeam = resolveTeam(first.teamId);
  const awayTeam = resolveTeam(second.teamId);
  const leagueDivision: DivisionId | null =
    homeTeam && awayTeam && homeTeam.division === awayTeam.division ? homeTeam.division : null;
  // Both sides teams of one section that ends a level varsity game with a shootout (SectionConfig.shootout):
  // the Northern Section (the EAL's 1 v 1s, NS Guidelines §VII.E.4) and the San Diego Section (SDFHOA 2026
  // Mercy & Overtime Procedures). Keyed on the SECTION, not on one shared league, because the San Diego rule
  // covers every varsity game in the Section: of the eight level W/L finals in the inventory read Mon Oct 5 Pacific,
  // Clairemont–Eastlake and Escondido–El Capitan (both Sep 1) are between two conferences. A Sunset pair
  // (Southern Section, no shootout rule) and a Sunset–San Diego pair (two sections) never qualify, so their
  // level finals stay ties or contradictions. src/domain/snapshot/snapshot-invariants.ts checks the same rule.
  // A JV row never qualifies (NormalizeOptions.level): the sections' shootout rules are varsity rules.
  // Nor does a tournament row (contestType 2 on either side) in a section whose rule does not reach
  // tournaments (SectionConfig.shootout.coversTournaments false: the SDFHOA procedures cover the regular
  // season and the playoffs, not invitational tournaments). Seven games between two San Diego teams at
  // tournaments (Aug 21, Aug 22, Sep 12) are recorded 0-0, T and T: a tie there is a tie, so it raises no
  // "no shootout winner flagged" warning, and a level W/L tournament final is left as a contradiction
  // rather than read as a shootout win the procedures do not provide for.
  const pairSection: SectionConfig | null =
    homeTeam && awayTeam && homeTeam.section === awayTeam.section && getSection(homeTeam.section).shootout !== null
      ? getSection(homeTeam.section)
      : null;
  const isJv = opts.level === 'jv';
  const isTournamentRow = c.teams.some((t) => t.contestType === 2);
  const shootoutSection: SectionConfig | null =
    isJv || (isTournamentRow && pairSection?.shootout?.coversTournaments === false) ? null : pairSection;

  const isForfeit = c.teams.some((t) => t.isForfeit);

  // --- D2 rule 4a evidence, on finals only. A forfeit is never a shootout win (D7.1), so its level
  // score flagged W/L stays a contradiction even in a shootout section.
  const resultConflict =
    status === 'final'
      ? resultConflictOf(home, away, copies, { shootoutSection: shootoutSection !== null && !isForfeit })
      : undefined;
  if (resultConflict) warnings.push(`contest ${c.contestId}: ${resultConflict}`);
  if (status === 'final' && isJv && pairSection !== null && !isForfeit && isLevelWithWinner(home, away)) {
    // The varsity pipeline would read this shape as a shootout win; say why the JV pipeline does not.
    warnings.push(
      `contest ${c.contestId}: a level JV final marked W/L between two ${pairSection.name} teams; ` +
        `the Section's ${shootoutPhrases(pairSection.shootout?.words ?? '').noun} rule is a varsity rule, ` +
        'so the flags are left as a contradiction and the game counts as a tie',
    );
  }

  // MaxPreps' overtime count, unless it records none and the coach's note on a final says the game
  // went to overtime. Where the sport's overtime is sudden victory (field hockey, in every league rule this
  // site reads) only a level score or a one-goal margin can come out of it, so a note on any other score is
  // not believed. Soccer's overtime is two full halves and basketball's full periods until one team leads
  // (Sport.scoring.overtime), so there a note is believed on any score.
  const maxprepsOt = cf.overtimePeriodsPlayed ?? 0;
  const notedOt =
    maxprepsOt === 0 && status === 'final' && !isForfeit && home.score !== null && away.score !== null
      ? overtimeFromNote(location.text)
      : 0;
  const marginFitsOt = SPORT.scoring.overtime !== 'sudden-victory' || Math.abs((home.score ?? 0) - (away.score ?? 0)) <= 1;
  if (notedOt > 0 && !marginFitsOt) {
    warnings.push(
      `contest ${c.contestId}: the note says overtime, but ${home.score}-${away.score} cannot come out of sudden victory; not read as overtime`,
    );
  }
  const otFromNote = notedOt > 0 && marginFitsOt;
  const otPeriods = otFromNote ? notedOt : maxprepsOt;
  const forfeitBy: Game['forfeitBy'] = !isForfeit
    ? null
    : first.isForfeit
      ? 'home'
      : second.isForfeit
        ? 'away'
        : null;

  let decider: Decider | null = null;
  if (status === 'final') {
    // SCVAL By-Laws Article IV: one 7-minute sudden-victory period, then the game ends in a tie.
    // No CCS, NCS or Southern Section game has a shootout (their sections' `shootout` is null), so
    // none of them produces 'SO'. The Northern Section decides a level varsity game on 1 v 1s (NS
    // Guidelines §VII.E.4) and the San Diego Section by a shootout (SDFHOA 2026 procedures): a level
    // final MaxPreps flags W/L between two teams of one of those sections is a shootout win, 'SO'
    // with no tally stored. Otherwise the decider is MaxPreps' overtime count as recorded (never
    // clamped: 3 periods stays '2OT'; the view adds a caveat). A level final marked W/L in a game that must
    // have a winner whatever the section (a playoff game; any basketball game) becomes 'SO' in the classify
    // step, once its postseason tag is known (src/domain/postseason/tied-final.ts).
    if (isForfeit) decider = 'FORFEIT';
    else if (shootoutSection !== null && isLevelWithWinner(home, away)) decider = 'SO';
    else decider = otPeriods >= 2 ? '2OT' : otPeriods === 1 ? 'OT' : 'REG';
    if (!isForfeit && shootoutSection && home.score === away.score && decider !== 'SO') {
      // Named by the league the pair shares (the EAL's warning, as it always read), else by the section:
      // a San Diego pair may span two conferences.
      const where =
        homeTeam && awayTeam && homeTeam.league === awayTeam.league
          ? getLeague(homeTeam.league).shortName
          : shootoutSection.name;
      const { noun } = shootoutPhrases(shootoutSection.shootout?.words ?? '');
      warnings.push(`contest ${c.contestId}: a level ${where} final with no ${noun} winner flagged`);
    }
  }

  const bracket = bracketOf(row, copies, warnings);

  const game: Game = {
    contestId: c.contestId,
    dateLocal: c.date,
    dateUtc: toUtcIso(cf.contestDateInGMT),
    dateKey: dateKeyOf(c.date),
    isDateTba: cf.isDateTba,
    isTimeTba: cf.isTimeTba,
    home,
    away,
    site,
    status,
    isLeague,
    leagueDivision,
    // Raw per-row contestType, in the same home/away slots as the sides.
    contestTypes: { home: first.contestType, away: second.contestType },
    // Placeholders: src/domain/games/classify.ts classifyGames sets both (pipeline step 10).
    countsFor: null,
    postseason: null,
    otPeriods,
    isOt: otPeriods > 0,
    isForfeit,
    forfeitBy,
    decider,
    shootout: null,
    ...(bracket ? { bracket } : {}),
    venue: { text: location.text, ...(location.name ? { name: location.name } : {}) },
    urls: {
      maxpreps: httpUrlOrNull(cf.canonicalUrl, c.contestId, 'canonicalUrl', warnings),
      nfhsStream: httpUrlOrNull(row.nfhsStreamUrl, c.contestId, 'nfhsStreamUrl', warnings),
      goFan: httpUrlOrNull(row.goFanUrl, c.contestId, 'goFanUrl', warnings),
    },
    provenance: {
      scores: opts.scores ?? 'maxpreps-api',
      schedule: opts.schedule ?? 'maxpreps-api',
      fetchedAt: opts.fetchedAt,
      ...(c.modifiedOn ? { maxprepsModifiedOn: c.modifiedOn } : {}),
      ...(leagueFlagConflict ? { leagueFlagConflict } : {}),
      ...(resultConflict ? { resultConflict } : {}),
      ...(otFromNote && location.text ? { overtimeNote: location.text } : {}),
    },
  };
  return game;
}
