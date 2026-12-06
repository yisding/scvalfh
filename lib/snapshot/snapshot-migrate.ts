/**
 * Snapshot upgrades, in memory. Pure: no I/O, no clock.
 *
 * v1 → v2 (SPEC §4.3). A v1 file (the SCVAL-only site, no `schemaVersion`) keeps loading until the
 * first v2 run replaces it. Every SCVAL value is recomputed by the same engine the v2 pipeline uses,
 * so the migrated SCVAL standings rows are byte-identical to the v1 rows (golden-gated); the other
 * leagues are present as registry teams with no results and a `degraded` health row that says why.
 *
 * "League added" (v2 → v2). A v2 file written before a configured league existed (the four-league
 * snapshot before the EAL; the five-league NorCal snapshot before the Sunset and the three San Diego
 * leagues, whose two sections arrive with them) gains those leagues' sections, season entries, teams,
 * empty standings rows and a `degraded` health row each; every existing league's rows stay
 * byte-identical. No schemaVersion bump: the upgrade is keyed on the league list, and a region is never
 * stored (it is derived from each section's config), so there is no new field to fill.
 *
 * "Rules changed" (v2 → v2, DESIGN §24.11). A v2 file whose games no longer classify as written — a
 * league's classification rule changed (the Sunset: MaxPreps' flag → every game between two of the eight),
 * or a team moved between divisions (Bonita and Chaminade: Sunset → the LA independents) after the file was
 * written — is reclassified under the current config: `leagueDivision` from the registry, `countsFor` from
 * the pipeline's classifier, and the affected divisions' standings rows, cross-check rows, health counts,
 * season windows and counts recomputed by the same engine. Without it the pipeline's `readPrevious` would
 * reject the file on its `countsFor` check and run with NO previous snapshot: no carry-forward, no finals
 * regression guard, and a meta file that reports every existing final as newly added.
 *
 * "Bracket games" (v2 → v2, 2026-10-29). `playoffs.games` is derived from `games` (lib/postseason/ccs-bracket.ts
 * ccsBracketGames: the 'ccs'-tagged games on or after the quarterfinals or marked published by MaxPreps' feed).
 * A file whose `playoffs.games` is not that derivation — written before it existed, or before a tag changed
 * (reclassified above) — gets it rebuilt on load (`needsPlayoffGames` / `rebuildPlayoffGames`), so the
 * committed file heals itself the way stale tags do. Today's file has no bracket game: a no-op.
 *
 * "Recorded results" (v2 → v2, 2026-11-13). Every final carries its recorded result (`Game.result`), decided by
 * lib/results/result.ts from the game alone, and the same module applies cited corrections, counts a level final
 * that must have a winner for the marked side and reads a shootout tally out of a second source's score. A file
 * written before any of that (or before a rule or a correction was added) is brought up to the current rules on
 * load by `needsRecordedResults` / `recordStoredResults`, with the standings rows of the teams whose score,
 * winner or tally moved recomputed: Saint Francis 1, Archbishop Mitty 1 (the CCS semifinal of Nov 11, 2026) was
 * stored as a tie with a result conflict; Tamalpais 3, Marin Catholic 1 was 0-0 and a 3-1 shootout. Runs after
 * `reclassify`, so it reads the current tags.
 *
 * "Championship flag renamed" (v2 → v2, 2026-12-06). `season.sections[].holdsChampionship` was written as
 * `holdsFieldHockeyChampionship` by every build, soccer's and basketball's included. A file written under the old
 * name gets the key renamed on load (`hasLegacyChampionshipFlag` / `renameChampionshipFlag`); nothing else moves,
 * and the next refresh writes the new name. No schemaVersion bump, as with the steps above: the upgrade is keyed
 * on the old key being there.
 *
 * All of them return v2 JSON, NOT yet parsed: the caller (`loadSnapshot`) runs it through `parseSnapshot`.
 */

import { ccsBracketGames, playoffGamesStale } from '../postseason/ccs-bracket';
import { classifyGame, classifyGames, postseasonTag } from '../classify';
import { flagConflictSentence, mustHaveWinner } from '../postseason/level-final';
import type { BoxEvidence } from '../results/box-evidence';
import { applyHostCorrection } from '../results/host-correction';
import { excessOver, finalizeResult, withAddedGames } from '../results/result';
import { stableStringify } from '../stable-json';
import { EXCLUSIONS } from '../fixtures/ledger';
import { CCS, requireCcs } from '../league-config/sections';
import { LEAGUES, LEAGUE_IDS, findDivision, leagueOfDivision } from '../leagues';
import { buildSeason, leagueWindowOf } from './season-build';
import { buildCrossCheck } from '../standings/cross-check';
import { assertFullTable, computeStandings, divisionGames } from '../standings/engine';
import { TEAMS, getTeamById, getTeamBySlug, teamOfSide, teamsInLeague } from '../teams';
import type {
  CcsPlayoffs,
  CifssConflictRow,
  DivisionHealth,
  DivisionId,
  Game,
  GameSide,
  LeagueHealth,
  LeagueId,
  OfficialFixture,
  OfficialStamp,
  ReportedRecord,
  Snapshot,
  Standing,
  Team,
  TeamId,
} from '../types';

type Json = Record<string, unknown>;

const isObject = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);

/** No schemaVersion and `season.leagues` is an object (the v1 two-key record). */
export function isSnapshotV1(raw: unknown): boolean {
  if (!isObject(raw) || 'schemaVersion' in raw) return false;
  const season = raw.season;
  return isObject(season) && isObject(season.leagues);
}

/**
 * A side re-resolved by teamId through the registry (a now-registry opponent gains its slug and name: the
 * San Diego teams NorCal teams have already played become registry sides when their leagues are added).
 */
function upgradeSide(side: GameSide): GameSide {
  const team: Team | undefined = side.teamId ? getTeamById(side.teamId) : undefined;
  if (!team) return { ...side };
  return { ...side, slug: team.slug, name: team.name };
}

/**
 * The health reason of a league a snapshot predates: 'No Sunset data in this snapshot yet: it was written
 * before Sunset was added.' A group of independents (the LA independents, DESIGN §24.9) is named
 * in full, since its short name ('LA') alone names a place.
 */
function addedLeagueReason(league: (typeof LEAGUES)[number]): string {
  if (league.independents) {
    return `No data for the ${league.name} in this snapshot yet: it was written before they were added.`;
  }
  return `No ${league.shortName} data in this snapshot yet: it was written before ${league.shortName} was added.`;
}

/** One v1 game → a v2 game with placeholders (classification runs over the whole list afterwards). */
function upgradeGame(raw: Json): Game {
  const v1 = raw as unknown as Game & { official?: { scheduledDate: string; source: string } };
  const home = upgradeSide(v1.home);
  const away = upgradeSide(v1.away);
  const homeTeam = home.slug ? getTeamBySlug(home.slug) : undefined;
  const awayTeam = away.slug ? getTeamBySlug(away.slug) : undefined;
  const leagueDivision =
    homeTeam && awayTeam && homeTeam.division === awayTeam.division ? homeTeam.division : null;

  const { official: v1Official, ...rest } = v1;
  let stamp: OfficialStamp | undefined;
  if (v1Official && leagueDivision !== null) {
    // v1 stamps exist only on SCVAL same-division games.
    const division = leagueDivision;
    const official = findDivision(division)?.official;
    const source = !official || official.mode === 'none' ? 'scval-pdf' : official.source;
    stamp = {
      scheduledDate: v1Official.scheduledDate,
      division,
      source,
      fixtureId: `${division}:${v1Official.scheduledDate}:${away.slug}@${home.slug}`,
      pass: v1Official.scheduledDate === v1.dateKey ? 'same-date' : 'rescheduled',
    };
  }

  return {
    ...rest,
    home,
    away,
    leagueDivision,
    contestTypes: { home: null, away: null },
    postseason: null,
    countsFor: null,
    ...(stamp ? { official: stamp } : {}),
  };
}

/** v1 fixtures gain `id`, `league` and `time`. */
function upgradeFixture(raw: Json): OfficialFixture {
  const f = raw as unknown as Omit<OfficialFixture, 'id' | 'league' | 'time'>;
  const league = findDivision(f.division)?.leagueId ?? 'scval';
  return {
    id: `${f.division}:${f.dateKey}:${f.awaySlug ?? f.awayName}@${f.homeSlug ?? f.homeName}`,
    league,
    division: f.division,
    dateKey: f.dateKey,
    time: null,
    awayName: f.awayName,
    homeName: f.homeName,
    awaySlug: f.awaySlug,
    homeSlug: f.homeSlug,
    source: f.source,
  };
}

function healthRows(
  fetchedAt: string,
  games: readonly Game[],
  v1Standings: readonly Standing[],
): LeagueHealth[] {
  return LEAGUES.map((league) => {
    const isScval = league.id === 'scval';
    const divisions: DivisionHealth[] = league.divisions.map((d) =>
      isScval
        ? {
            divisionId: d.id,
            meta: 'ok',
            reportedTable: 'ok',
            reportedRows: v1Standings.filter((s) => s.division === d.id && s.reported !== null).length,
            classification: 'contest-type',
            official: null,
            countedFinals: divisionGames(games, d.id).length,
            previousCountedFinals: null,
            backfilled: 0,
          }
        : {
            divisionId: d.id,
            meta: 'skipped',
            reportedTable: 'skipped',
            reportedRows: null,
            classification: league.rules.classification,
            official: null,
            countedFinals: 0,
            previousCountedFinals: null,
            backfilled: 0,
          },
    );
    const total = teamsInLeague(league.id).length;
    return isScval
      ? {
          leagueId: league.id,
          state: 'fresh',
          lastFreshAt: fetchedAt,
          reasons: [],
          divisions,
          teamFeeds: { total, ok: total, carried: 0, failed: 0 },
        }
      : {
          leagueId: league.id,
          state: 'degraded',
          lastFreshAt: null,
          reasons: [addedLeagueReason(league)],
          divisions,
          teamFeeds: { total, ok: 0, carried: 0, failed: 0 },
        };
  });
}

/** `counts`, recomputed (incl. byLeague; `leagueGames` = games with countsFor !== null). */
export function countsOf(games: readonly Game[], standings: readonly Standing[]): Snapshot['counts'] {
  const byLeague: Snapshot['counts']['byLeague'] = {};
  for (const league of LEAGUES) {
    const divisions = new Set<string>(league.divisions.map((d) => d.id));
    const members = new Set<TeamId>(teamsInLeague(league.id).map((t) => t.id));
    const inLeague = games.filter(
      (g) => (g.home.teamId !== null && members.has(g.home.teamId)) || (g.away.teamId !== null && members.has(g.away.teamId)),
    );
    byLeague[league.id] = {
      teams: members.size,
      games: inLeague.length,
      finals: inLeague.filter((g) => g.status === 'final').length,
      leagueGames: games.filter((g) => g.countsFor !== null && divisions.has(g.countsFor)).length,
      backfilled: inLeague.filter((g) => g.provenance.scores === 'sblive').length,
    };
  }
  return {
    teams: TEAMS.length,
    games: games.length,
    finals: games.filter((g) => g.status === 'final').length,
    pending: games.filter((g) => g.status === 'score-pending').length,
    leagueGames: games.filter((g) => g.countsFor !== null).length,
    mismatches: standings.filter((s) => s.mismatch).length,
    byLeague,
  };
}

/** Returns v2 JSON, not yet parsed. Throws on input that is not a v1 snapshot. */
export function migrateV1ToV2(raw: unknown): unknown {
  if (!isSnapshotV1(raw)) throw new Error('lib/snapshot/snapshot-migrate.ts: not a v1 snapshot');
  const v1 = raw as Json;
  const fetchedAt = String(v1.fetchedAt);

  // 3. games: re-resolved sides, membership from the registry, then the pipeline's classification.
  const games = classifyGames(((v1.games as Json[]) ?? []).map(upgradeGame));

  // 4. standings, from the same engine, with MaxPreps' reported rows carried over.
  const v1Standings = (v1.standings as Standing[]) ?? [];
  const reported = new Map<TeamId, ReportedRecord>();
  for (const row of v1Standings) if (row.reported) reported.set(row.teamId, row.reported);
  const standings = computeStandings(games, { reported });
  assertFullTable(standings);

  // 7. CCS playoffs: section config copies, v1's observed fields kept.
  // A v1 file is field hockey's (the only build that wrote one), so the CCS block is there.
  const p = (v1.playoffs as Json) ?? {};
  const block = requireCcs();
  const playoffs: CcsPlayoffs = {
    keyDates: { ...block.keyDates },
    ...(p.ccsCalendar !== undefined ? { ccsCalendar: p.ccsCalendar as CcsPlayoffs['ccsCalendar'] } : {}),
    ...(p.keyDatesConfirmed !== undefined ? { keyDatesConfirmed: p.keyDatesConfirmed as boolean } : {}),
    format: {
      elimination: 'single',
      ccsDivisions: block.ccsDivisions.map((d) => ({ name: d.name, seeds: [d.seeds[0], d.seeds[1]] as [number, number] })),
      autoQualifiers: { ...block.autoQualifiers },
      highSeedHostsThrough: block.highSeedHostsThrough,
    },
    bracketPublished: Boolean(p.bracketPublished),
    bracketUrl: typeof p.bracketUrl === 'string' ? p.bracketUrl : block.bracketUrl,
    games: classifyGames(((p.games as Json[]) ?? []).map(upgradeGame)),
  };

  const sblive = v1.sbliveCrossCheck as Json | undefined;
  const fixtures = v1.officialFixtures as Json[] | undefined;

  const out: Snapshot = {
    schemaVersion: 2,
    fetchedAt,
    season: buildSeason(games),
    teams: TEAMS.map((t) => ({ ...t })),
    games,
    standings,
    playoffs,
    sources: (v1.sources as Snapshot['sources']) ?? [],
    leagueHealth: healthRows(fetchedAt, games, v1Standings),
    dropped: [],
    crossCheck: buildCrossCheck(standings),
    ...(sblive ? { sbliveCrossCheck: { ...(sblive as unknown as Snapshot['sbliveCrossCheck'] & object), backfilled: [] } } : {}),
    ...(fixtures ? { officialFixtures: fixtures.map(upgradeFixture) } : {}),
    supersededGames: {},
    ...(v1.officialStandingsPdfUrl !== undefined
      ? { officialStandingsPdfUrl: v1.officialStandingsPdfUrl as string | null }
      : {}),
    counts: countsOf(games, standings),
  };
  return out;
}

// ---------------------------------------------------------------- "championship flag renamed" (v2 → v2)

const LEGACY_CHAMPIONSHIP_FLAG = 'holdsFieldHockeyChampionship';

/** A v2 snapshot with a section still under the flag's old name (written before 2026-12-06). */
export function hasLegacyChampionshipFlag(raw: unknown): boolean {
  if (!isObject(raw) || raw.schemaVersion !== 2) return false;
  const season = raw.season;
  if (!isObject(season) || !Array.isArray(season.sections)) return false;
  return season.sections.some((s) => isObject(s) && LEGACY_CHAMPIONSHIP_FLAG in s);
}

/**
 * The same file with each section's `holdsFieldHockeyChampionship` as `holdsChampionship`, in the key's own place
 * (so the file's key order changes in the name alone). A section that somehow holds both keeps the new one.
 */
export function renameChampionshipFlag(raw: unknown): unknown {
  if (!hasLegacyChampionshipFlag(raw)) throw new Error('lib/snapshot/snapshot-migrate.ts: no section under the old championship flag');
  const doc = raw as Json;
  const season = doc.season as Json;
  const sections = (season.sections as unknown[]).map((s) => {
    if (!isObject(s) || !(LEGACY_CHAMPIONSHIP_FLAG in s)) return s;
    if ('holdsChampionship' in s) return Object.fromEntries(Object.entries(s).filter(([k]) => k !== LEGACY_CHAMPIONSHIP_FLAG));
    return Object.fromEntries(Object.entries(s).map(([k, v]) => [k === LEGACY_CHAMPIONSHIP_FLAG ? 'holdsChampionship' : k, v]));
  });
  return { ...doc, season: { ...season, sections } };
}

// ---------------------------------------------------------------- "league added" (v2 → v2)

/**
 * A v2 object whose `season.leagues` ids are a proper, in-order subsequence of LEAGUE_IDS: a file
 * written before one or more configured leagues existed.
 */
export function lacksConfiguredLeagues(raw: unknown): boolean {
  if (!isObject(raw) || raw.schemaVersion !== 2) return false;
  const season = raw.season;
  if (!isObject(season) || !Array.isArray(season.leagues)) return false;
  const ids = season.leagues.map((l) => (isObject(l) ? l.id : undefined));
  if (ids.length >= LEAGUE_IDS.length) return false;
  let at = 0;
  for (const id of ids) {
    if (typeof id !== 'string') return false;
    const next = LEAGUE_IDS.indexOf(id, at);
    if (next < 0) return false;
    at = next + 1;
  }
  return true;
}

/** `present` (a subset of `all`, in `all`'s order) with the missing entries of `all` inserted where config puts them. */
function mergeInConfigOrder<T extends { id: string }>(present: readonly T[], all: readonly T[]): T[] {
  const have = new Map(present.map((x) => [x.id, x]));
  return all.map((x) => have.get(x.id) ?? x);
}

/**
 * Adds the configured leagues a v2 file predates (D15). In order: (1) every game side in `games` and
 * `playoffs.games` re-resolved by teamId (a now-registry opponent gains its slug and name; teamId,
 * leagueDivision, countsFor and postseason are untouched, since a pre-league file holds no game
 * between two members of a new league: the NorCal snapshot's games all have a NorCal side, and a
 * NorCal–San Diego game is in no table); (2) `teams` = the registry; (3) the missing season sections
 * and leagues from `buildSeason`, inserted where config puts them; (4) the missing divisions' standings
 * rows (no results) and their cross-check rows; (5) one `degraded` health row per missing league;
 * (6) `counts` recomputed. Throws on input that `lacksConfiguredLeagues` rejects.
 */
export function addConfiguredLeagues(raw: unknown): unknown {
  if (!lacksConfiguredLeagues(raw)) throw new Error('lib/snapshot/snapshot-migrate.ts: not a v2 snapshot that lacks a configured league');
  const v2 = raw as unknown as Snapshot;
  const presentIds = new Set(v2.season.leagues.map((l) => l.id));
  const missing = LEAGUES.filter((l) => !presentIds.has(l.id));
  const missingDivisions = new Set<string>(missing.flatMap((l) => l.divisions.map((d) => d.id)));

  // 1. game sides
  const upgradeSides = (g: Game): Game => ({ ...g, home: upgradeSide(g.home), away: upgradeSide(g.away) });
  const games = v2.games.map(upgradeSides);
  // The CCS berth table is the section config's copy, keyed by league: a league added to the config adds its key
  // (the PAL and the SCCAL to both winter builds, 2026-11-21), so the copy is taken afresh, as migrateV1ToV2 does.
  // A build with no CCS block (the VAL) writes none.
  const playoffs: Snapshot['playoffs'] = v2.playoffs === null || CCS === null ? null : {
    ...v2.playoffs,
    format: { ...v2.playoffs.format, autoQualifiers: { ...CCS.autoQualifiers } },
    games: v2.playoffs.games.map(upgradeSides),
  };

  // 3. season: sections and leagues from config, existing entries kept as written
  const built = buildSeason(games);
  const season: Snapshot['season'] = {
    ...v2.season,
    sections: mergeInConfigOrder(v2.season.sections, built.sections),
    leagues: mergeInConfigOrder(v2.season.leagues, built.leagues),
  };

  // 4. standings rows (and their cross-check rows) for the missing divisions, in config order
  const added = computeStandings(games, { reported: new Map() }).filter((r) => missingDivisions.has(r.division));
  const standings: Standing[] = [];
  for (const league of LEAGUES) {
    const divisions = new Set<string>(league.divisions.map((d) => d.id));
    const source = presentIds.has(league.id) ? v2.standings : added;
    standings.push(...source.filter((r) => divisions.has(r.division)));
  }
  const crossCheck = [...v2.crossCheck, ...buildCrossCheck(added)];

  // 5. one degraded health row per missing league, in config order
  const leagueHealth: LeagueHealth[] = LEAGUES.flatMap((league): LeagueHealth[] => {
    if (presentIds.has(league.id)) return v2.leagueHealth.filter((h) => h.leagueId === league.id);
    return [{
      leagueId: league.id,
      state: 'degraded',
      lastFreshAt: null,
      reasons: [addedLeagueReason(league)],
      divisions: league.divisions.map((d) => ({
        divisionId: d.id,
        meta: 'skipped',
        reportedTable: 'skipped',
        reportedRows: null,
        classification: league.rules.classification,
        official: null,
        countedFinals: 0,
        previousCountedFinals: null,
        backfilled: 0,
      })),
      teamFeeds: { total: teamsInLeague(league.id).length, ok: 0, carried: 0, failed: 0 },
    }];
  });

  const out: Snapshot = {
    ...v2,
    season,
    // 2. the registry
    teams: TEAMS.map((t) => ({ ...t })),
    games,
    standings,
    playoffs,
    leagueHealth,
    crossCheck,
    // 6. counts
    counts: countsOf(games, standings),
  };
  return out;
}

// ---------------------------------------------------------------- "rules changed" (v2 → v2)

/** The registry's `leagueDivision` of a game: set only when BOTH sides are members of one division (lib/pipeline/normalize). */
function registryDivision(g: Game): DivisionId | null {
  const home = teamOfSide(g.home);
  const away = teamOfSide(g.away);
  return home && away && home.division === away.division ? home.division : null;
}

/** The divisions a file's health rows say fell back to MaxPreps' flag (the classifier's `degradedDivisions`). */
function degradedDivisionsOf(leagueHealth: readonly LeagueHealth[]): Set<DivisionId> {
  const out = new Set<DivisionId>();
  for (const h of leagueHealth) {
    for (const d of h.divisions) if (d.classification === 'fallback-contest-type') out.add(d.divisionId);
  }
  return out;
}

/** A game with its sides re-resolved and `leagueDivision` from the registry; classification runs over the list afterwards. */
function reassign(g: Game): Game {
  const home = upgradeSide(g.home);
  const away = upgradeSide(g.away);
  return { ...g, home, away, leagueDivision: registryDivision({ ...g, home, away }) };
}

/** Two postseason tags (or nulls) that say the same thing. */
function sameTag(a: Game['postseason'], b: Game['postseason']): boolean {
  if (!a || !b) return !a && !b;
  return a.kind === b.kind && a.leagueId === b.leagueId && a.via === b.via;
}

/**
 * A v2 object with at least one game that no longer classifies as written: its `leagueDivision` is not what
 * the registry says now, its `postseason` tag is not what `postseasonTag` gives under the current config (a
 * pairing window widened, a postseason date moved), or its `countsFor` is not what `classifyGame` returns under
 * the current rules (with the file's own degraded set). False for anything else, including a file
 * `parseSnapshot` would reject for another reason: that error is the caller's to report.
 */
export function needsReclassification(raw: unknown): boolean {
  if (!isObject(raw) || raw.schemaVersion !== 2 || !Array.isArray(raw.games) || !Array.isArray(raw.leagueHealth)) return false;
  try {
    const degraded = degradedDivisionsOf(raw.leagueHealth as LeagueHealth[]);
    return (raw.games as Game[]).some((g) => {
      const division = registryDivision(g);
      if (division !== g.leagueDivision) return true;
      const tag = postseasonTag({ ...g, leagueDivision: division });
      if (!sameTag(tag, g.postseason)) return true;
      return classifyGame({ ...g, leagueDivision: division, postseason: tag }, { degradedDivisions: degraded }) !== g.countsFor;
    });
  } catch {
    return false;
  }
}

/**
 * Reclassifies a v2 file under the current config (DESIGN §24.11). In order: (1) every game side in `games`
 * re-resolved by teamId, `leagueDivision` from the registry, then `postseason` and `countsFor` from the
 * pipeline's `classifyGames` with the file's own degraded set; (2) the standings rows of every division whose
 * classified games changed, recomputed by the same engine with MaxPreps' reported rows carried over (the other
 * divisions' rows stay byte-identical); (3) the cross-check from the merged rows; (4) those divisions' health
 * `countedFinals`, `backfilled` and `classification` (a rule that needs no document never falls back; the
 * other counts need a clock or a feed and stay as written); (5) those leagues' season windows; (6) `counts`.
 * Throws on input that `needsReclassification` rejects.
 */
export function reclassify(raw: unknown): unknown {
  if (!needsReclassification(raw)) throw new Error('lib/snapshot/snapshot-migrate.ts: not a v2 snapshot whose games need reclassifying');
  const v2 = raw as unknown as Snapshot;
  const degraded = degradedDivisionsOf(v2.leagueHealth);

  // 1. games — tags cleared first, so `classifyGames` re-derives `postseason` as well as `countsFor` (it keeps a
  //    tag that is already set, which is right for the pipeline's own pass and wrong for a file whose tags are stale).
  const games = classifyGames(v2.games.map((g) => ({ ...reassign(g), postseason: null })), { degradedDivisions: degraded });
  const changed = new Set<DivisionId>();
  // A tag that changed moves no table, but it moves the league's season window (a postseason game never
  // extends it, lib/snapshot/season-build.ts leagueWindowOf), so its league's window is recomputed in step 5.
  const retaggedLeagues = new Set<LeagueId>();
  v2.games.forEach((before, i) => {
    const after = games[i];
    if (!sameTag(before.postseason, after.postseason)) {
      for (const side of [after.home, after.away]) {
        const team = side.teamId ? getTeamById(side.teamId) : undefined;
        if (team) retaggedLeagues.add(team.league);
      }
    }
    if (before.leagueDivision === after.leagueDivision && before.countsFor === after.countsFor) return;
    for (const d of [before.leagueDivision, after.leagueDivision, before.countsFor, after.countsFor]) if (d !== null) changed.add(d);
  });
  const changedLeagues = new Set([...[...changed].map((d) => leagueOfDivision(d).id), ...retaggedLeagues]);

  // 2. standings: the changed divisions' rows from the engine, the rest as written, in config order
  const reported = new Map<TeamId, ReportedRecord>();
  for (const row of v2.standings) if (row.reported) reported.set(row.teamId, row.reported);
  const recomputed = computeStandings(games, { reported });
  const standings: Standing[] = [];
  for (const league of LEAGUES) {
    for (const d of league.divisions) {
      standings.push(...(changed.has(d.id) ? recomputed : v2.standings).filter((r) => r.division === d.id));
    }
  }
  assertFullTable(standings);

  // 4. health counts of the changed divisions
  const leagueHealth: LeagueHealth[] = v2.leagueHealth.map((h) => ({
    ...h,
    divisions: h.divisions.map((d): DivisionHealth => {
      if (!changed.has(d.divisionId)) return d;
      const counted = divisionGames(games, d.divisionId);
      const rule = leagueOfDivision(d.divisionId).rules.classification;
      return {
        ...d,
        classification: rule === 'contest-type' || rule === 'membership' ? rule : d.classification,
        countedFinals: counted.length,
        backfilled: counted.filter((g) => g.provenance.scores === 'sblive').length,
      };
    }),
  }));

  // 5. season windows of the changed leagues (`lastLeagueGame` reads countsFor)
  const season: Snapshot['season'] = {
    ...v2.season,
    leagues: v2.season.leagues.map((l) => (changedLeagues.has(l.id) ? { ...l, window: leagueWindowOf(games, l.id) } : l)),
  };

  const out: Snapshot = {
    ...v2,
    season,
    games,
    standings,
    // 3. cross-check
    crossCheck: buildCrossCheck(standings),
    leagueHealth,
    // 6. counts
    counts: countsOf(games, standings),
  };
  return out;
}

// ---------------------------------------------------------------- "recorded results" (v2 → v2)

/**
 * A stored game D2 rule 4a filled with si.com's score because MaxPreps' level score was marked W and L, where the
 * game must have a winner and si.com's score is that level score with goals added (lib/crosscheck/backfill.ts
 * `readsAsSettledLevelScore`, which now keeps the pipeline from making the fill): back to MaxPreps' level score with
 * the winner marked and si.com's score kept as the differing one, as the cross-check would have left it. The
 * same object for every other game.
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

/** Why the config now drops a stored game (the pipeline's applyExclusions rule: a ghost side first), or null. */
function exclusionOf(g: Game): { reason: 'ghost-team' | 'excluded-by-config'; note: string } | null {
  for (const id of [g.home.teamId, g.away.teamId]) {
    if (id !== null && id in EXCLUSIONS.ghostTeamIds) return { reason: 'ghost-team', note: EXCLUSIONS.ghostTeamIds[id] };
  }
  const why = EXCLUSIONS.rejected[g.contestId];
  return why === undefined ? null : { reason: 'excluded-by-config', note: why };
}

/** One stored game as the current rules record it (lib/results/result.ts), given the file's cifss conflict rows. */
function recorded(g: Game, cifss: ReadonlyMap<string, CifssConflictRow>, box: BoxEvidence | undefined): Game {
  // The host its fixture in the ledger names first, as the pipeline's normalize step does.
  return finalizeResult(unfillSettledLevelScore(applyHostCorrection(g)), { cifss: cifss.get(g.contestId), box });
}

function cifssRowsOf(raw: Json): Map<string, CifssConflictRow> {
  const rows = isObject(raw.cifssCrossCheck) && Array.isArray(raw.cifssCrossCheck.conflicts) ? (raw.cifssCrossCheck.conflicts as CifssConflictRow[]) : [];
  return new Map(rows.map((r) => [r.contestId, r]));
}

/**
 * A v2 object with at least one game the current rules record differently (lib/results/result.ts
 * `finalizeResult`): a file written before `Game.result` existed, or before a rule or a correction was added.
 * False for anything else, including a file `parseSnapshot` would reject for another reason. `box` is the season's
 * box-score evidence (lib/results/box-evidence.ts) when the caller has the player-stats file to hand: lib/data.ts
 * does, so the site weighs it; without it each game's stored box evidence is left as it is.
 */
export function needsRecordedResults(raw: unknown, box?: BoxEvidence): boolean {
  if (!isObject(raw) || raw.schemaVersion !== 2 || !Array.isArray(raw.games) || !Array.isArray(raw.standings)) return false;
  try {
    const cifss = cifssRowsOf(raw);
    const games = raw.games as Game[];
    if (withAddedGames(games, String(raw.fetchedAt)) !== games) return true;
    return games.some((g) => exclusionOf(g) !== null || recorded(g, cifss, box) !== g);
  } catch {
    return false;
  }
}

/**
 * The same file with every game recorded by the current rules. In order: (0) rows the config now excludes are
 * dropped and listed in `dropped`; (1) the games; (2) the standings rows of
 * every division with a team in a game whose score, winner or tally moved, recomputed by the engine with MaxPreps'
 * reported rows carried over (the other divisions' rows stay byte-identical; a game that only gained its `result`
 * moves none); (3) the cross-check from the merged rows; (4) the si.com cross-check, where a fill was undone: its
 * `backfilled` row becomes a `conflicts` row; (5) `counts`; (6) `playoffs.games`, rebuilt so it holds the new
 * objects. Throws on input `needsRecordedResults` rejects.
 */
export function recordStoredResults(raw: unknown, box?: BoxEvidence): unknown {
  if (!needsRecordedResults(raw, box)) throw new Error('lib/snapshot/snapshot-migrate.ts: not a v2 snapshot with a result to record');
  const v2 = raw as unknown as Snapshot;
  const cifss = cifssRowsOf(raw as Json);
  const changed = new Set<DivisionId>();
  // (0) rows since excluded (the ledger's rejected and duplicate rows, DATA_QUALITY.ghostTeamIds: a duplicate found after
  //     the file was written) leave the games, as the pipeline's normalize step would drop them, and are recorded.
  const excluded = v2.games.filter((g) => exclusionOf(g) !== null);
  for (const g of excluded) {
    for (const side of [g.home, g.away]) {
      const team = side.teamId ? getTeamById(side.teamId) : undefined;
      if (team) changed.add(team.division);
    }
  }
  // and the ledger's fixtures no feed lists join them.
  const kept = withAddedGames(v2.games.filter((g) => exclusionOf(g) === null), v2.fetchedAt);
  const stored = new Map(v2.games.map((g) => [g.contestId, g]));
  const games = kept.map((g) => recorded(g, cifss, box));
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
      was.countsFor !== g.countsFor;
    if (!moved) return;
    for (const side of [g.home, g.away]) {
      const team = side.teamId ? getTeamById(side.teamId) : undefined;
      if (team) changed.add(team.division);
    }
  });
  let standings = v2.standings;
  if (changed.size > 0) {
    const reported = new Map<TeamId, ReportedRecord>();
    for (const row of v2.standings) if (row.reported) reported.set(row.teamId, row.reported);
    const recomputed = computeStandings(games, { reported });
    standings = [];
    for (const league of LEAGUES) {
      for (const d of league.divisions) {
        standings.push(...(changed.has(d.id) ? recomputed : v2.standings).filter((r) => r.division === d.id));
      }
    }
    assertFullTable(standings);
  }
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
  // The health counts of the changed divisions follow their games, as `reclassify` keeps them.
  const leagueHealth: LeagueHealth[] = v2.leagueHealth.map((h) => ({
    ...h,
    divisions: h.divisions.map((d): DivisionHealth => {
      if (!changed.has(d.divisionId)) return d;
      const counted = divisionGames(games, d.divisionId);
      return { ...d, countedFinals: counted.length, backfilled: counted.filter((g) => g.provenance.scores === 'sblive').length };
    }),
  }));
  const out: Snapshot = {
    ...v2,
    games,
    standings,
    ...(changed.size > 0 ? { leagueHealth } : {}),
    dropped: [
      ...v2.dropped,
      ...excluded
        .filter((g) => !droppedIds.has(g.contestId))
        .map((g) => ({ contestId: g.contestId, ...(exclusionOf(g) as { reason: 'ghost-team' | 'excluded-by-config'; note: string }), dateKey: g.dateKey, teams: [g.home.name, g.away.name] as [string, string] })),
    ],
    ...(changed.size > 0 ? { crossCheck: buildCrossCheck(standings) } : {}),
    ...(sbliveCrossCheck ? { sbliveCrossCheck } : {}),
    counts: countsOf(games, standings),
    playoffs: v2.playoffs === null || CCS === null ? null : { ...v2.playoffs, games: ccsBracketGames(games, CCS.keyDates) },
  };
  return out;
}

// ---------------------------------------------------------------- "bracket games" (v2 → v2)

/**
 * A v2 object whose `playoffs.games` (by contestId, in order) is not what lib/postseason/ccs-bracket.ts `ccsBracketGames`
 * derives from its `games` under the current config: a file written before the derivation existed, or whose
 * tags have just been reclassified. False for anything else, including a file `parseSnapshot` would reject for
 * another reason. Runs AFTER `reclassify`, so it reads the current tags.
 */
export function needsPlayoffGames(raw: unknown): boolean {
  if (!isObject(raw) || raw.schemaVersion !== 2 || !Array.isArray(raw.games) || !isObject(raw.playoffs) || !Array.isArray(raw.playoffs.games)) return false;
  try {
    return playoffGamesStale(raw.games as Game[], raw.playoffs.games as Game[], requireCcs().keyDates);
  } catch {
    return false;
  }
}

/**
 * The same file with `playoffs.games` rebuilt from `games` (the same objects, in `byDateThenId` order). Nothing
 * else moves: a bracket game is already in `games`, its tags and counts are already right. Throws on input that
 * `needsPlayoffGames` rejects.
 */
export function rebuildPlayoffGames(raw: unknown): unknown {
  if (!needsPlayoffGames(raw)) throw new Error('lib/snapshot/snapshot-migrate.ts: not a v2 snapshot whose playoffs.games need rebuilding');
  const v2 = raw as unknown as Snapshot & { playoffs: CcsPlayoffs };
  return { ...v2, playoffs: { ...v2.playoffs, games: ccsBracketGames(v2.games, requireCcs().keyDates) } };
}
