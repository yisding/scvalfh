/**
 * From a whole read of one NCVA event to its file (src/domain/club-season/ncva-event-schema.ts), and the decision whether to write it: the
 * pure half of scripts/refresh/fetch-ncva.ts, exercised offline by tests/scripts/fetch-ncva.test.ts on canned answers.
 *
 * - `assembleEventFile`: the read normalized (src/ingest/sources/tm2sign/normalize.ts `normalize`), cut to the kept age groups, the
 *   team rows joined into teams (below), each team's club joined to its record through `clubSlugs`, the results of
 *   a round or an event whose public flag is off left out, and a report of what a person should look at.
 * - `rejoinClubs`: a committed file's club slugs rewritten from the current `clubSlugs`, nothing read.
 * - `decideWrite`: whether a file replaces the committed one: never before the event's flag has first been on, never
 *   when it would drop a scored match the committed file holds (unless a flag turned off explains it, or a person
 *   says so), never when it would lose standings lines a flag does not explain or more matches or team rows than a
 *   live season loses (`lossAllowance`), and only when a shown fact changed (the content key, everything but the
 *   read's time).
 *
 * Teams (DATA-SOURCES §1.18, "What identifies a team"; the coordinator's count of 2026-12-12 on event 2136): a
 * team is its USAV code within the event, every row of the code on it, with one exception. Two rows of one code in
 * one age group are two teams only when both carry a `club_team_id` and the two differ (TuoCo Elite 13/14 and 14s,
 * `G14TUCVBNC`); then every row of the code is a team of its own, by row id, as a row with no code is. Otherwise
 * they are one team: an 18s team entered twice in "18 Championship", an early row with no `club_team_id` and a
 * later one with it (five codes), or one `club_team_id` under one code on two rows with two names (Vibe,
 * `G12VVIBE3NC`, a 12s team, outside the archive's 13s to 18s). One `club_team_id` under two codes (Danville 13
 * Mikey, a 13s team) is two teams, one a code, until a person joins them. Each shape is reported, with the rows the
 * matches name. `club_team_id` is read here (`teamClubSlots`) and never written. A code that splits into teams by
 * row after the committed file had it as one team gives its old slug to neither (`contestedFormerSlugs`).
 *
 * Build-only (scripts/ is outside the build).
 */

import {
  codeSlug,
  isScored,
  ncvaContentKey,
  NcvaEventFileSchema,
  rowSlug,
  type NcvaEventFile,
  type NcvaMatch,
  type NcvaStanding,
  type NcvaTeam,
} from '../../domain/club-season/ncva-event-schema';
import { agesOfDivision, type NcvaEventInfo } from '../../domain/club-season/ncva-events';
import { normalize, teamClubSlots } from '../sources/tm2sign/normalize';
import { eventUrl } from '../sources/tm2sign/requests';
import type { Tm2Team } from '../sources/tm2sign/values';
import type { NcvaWholeRead } from './ncva-read';

/** What the fetch reports for a person (the run log): each shape a team's rows take that is not one row a team. */
export interface NcvaReport {
  counts: {
    ageGroups: number;
    rounds: number;
    groups: number;
    pools: number;
    brackets: number;
    sites: number;
    courts: number;
    teams: number;
    teamRows: number;
    teamsWithClubSlug: number;
    teamsWithoutCode: number;
    matches: number;
    scoredMatches: number;
    standings: number;
  };
  /** A code whose rows in one age group carry two different `club_team_id`s: each row a team by row id. */
  splitCodes: Array<{ code: string; rows: Array<{ id: number; ageGroupId: number; name: string; clubTeamId: number | null; matches: number }> }>;
  /** A code on two rows of one age group kept as one team (re-entered, or one `club_team_id` twice). */
  reentered: Array<{ code: string; ageGroupId: number; rows: Array<{ id: number; name: string; clubTeamId: number | null; matches: number }> }>;
  /** One `club_team_id` under two or more codes: two teams until a person joins them. */
  oneSlotTwoCodes: Array<{ clubTeamId: number; rows: Array<{ id: number; code: string | null; name: string; ageGroupId: number }> }>;
  /** A team whose rows carry two names, or name its club two ways. */
  renamedRows: Array<{ slug: string; names: string[]; clubs: string[] }>;
  /** Clubs a kept row names that `clubSlugs` does not map, with how many kept rows name each, for a person to look at. */
  unmappedClubs: Array<{ club: string; rows: number }>;
  /** Each public flag that is off, as read: the event's, or a round's. */
  flagsOff: string[];
  /** Matches with a result that its round or event flag leaves out. */
  resultsLeftOut: number;
  /** Work teams of an age group the file does not keep (a 13s row working a 14s match, where the 13s are not kept): kept as an id that names no team of the file. */
  outsideRows: number[];
  /**
   * A slug of the committed file that two or more of the read's teams would each keep as a former slug (a code that
   * split into teams by row): it goes to none of them, so an old address finds no team, and a person decides.
   */
  contestedFormerSlugs: Array<{ slug: string; teams: string[] }>;
}

const fail = (message: string): never => {
  throw new Error(`fetch-ncva: ${message}`);
};

/** The `tm2-<club name>` key `clubSlugs` maps a TM2Sign club by (src/ingest/club-rosters/club-rosters.ts clubKey). */
export const clubSlugKey = (club: string): string => `tm2-${club}`;

/**
 * A team's club record from its rows' clubs: the record any row's club maps to through `clubSlugs`, or null. A team's
 * rows can name its club two ways ("All Set" and "All Set Juniors", G17ALLST1NC), so every row counts, not only the
 * first; rows that map to two records fail. The one rule of the fetch and of `--rejoin` (`rejoinClubs`).
 */
export function teamClubSlug(slug: string, rows: ReadonlyArray<{ club: string | null }>, clubSlugs: Readonly<Record<string, string>>): string | null {
  const found = new Set(rows.flatMap((r) => (r.club === null || clubSlugs[clubSlugKey(r.club)] === undefined ? [] : [clubSlugs[clubSlugKey(r.club)]])));
  if (found.size > 1) fail(`team ${slug}'s rows map to two club records: ${[...found].sort().join(', ')}`);
  return [...found][0] ?? null;
}

export interface AssembleInput {
  read: NcvaWholeRead;
  info: Pick<NcvaEventInfo, 'key' | 'eventId'>;
  /** The season's years ('2025-26'). */
  season: string;
  /** club-rosters.json's `clubSlugs`. */
  clubSlugs: Readonly<Record<string, string>>;
  fetchedAt: string;
  /** The committed file, whose team slugs a team keeps as former slugs when its slug changes. */
  previous: NcvaEventFile | null;
}

/** The event's file from a whole read (see the header), validated, with its report. Throws on a read it cannot place. */
export function assembleEventFile(input: AssembleInput): { file: NcvaEventFile; report: NcvaReport } {
  const { read, info } = input;
  const n = normalize(read.raw);
  if (n.event.id !== info.eventId) fail(`the read is of event ${n.event.id}, not ${info.eventId}`);
  const slots = teamClubSlots(read.raw.teams, info.eventId);
  const keptIds = new Set(read.kept.map((d) => d.id));
  const flagsOff: string[] = [];
  if (!n.event.resultsPublic) flagsOff.push(`event ${n.event.id} (${n.event.name})`);

  const ageGroups = n.divisions
    .filter((d) => keptIds.has(d.id))
    .map((d) => ({ id: d.id, name: d.name, abbreviation: d.abbreviation, ages: agesOfDivision(d.name), dates: d.dates, order: d.order }));
  const rounds = n.rounds.map((r) => {
    if (!keptIds.has(r.divisionId)) fail(`round ${r.id} is of age group ${r.divisionId}, which is not kept`);
    if (!r.resultsPublic) flagsOff.push(`round ${r.id} (${r.name}, age group ${r.divisionId})`);
    return { id: r.id, ageGroupId: r.divisionId, name: r.name, abbreviation: r.abbreviation, order: r.order, resultsPublic: r.resultsPublic, standingsRound: r.isLeagueStandingsRound };
  });
  const roundById = new Map(rounds.map((r) => [r.id, r]));
  const groups = n.groups
    .filter((g) => keptIds.has(g.divisionId))
    .map((g) => {
      if (roundById.get(g.roundId)?.ageGroupId !== g.divisionId) fail(`group ${g.id} names round ${g.roundId}, not one of age group ${g.divisionId}'s`);
      return { id: g.id, roundId: g.roundId, name: g.name, abbreviation: g.abbreviation, order: g.order };
    });
  const groupById = new Map(n.groups.map((g) => [g.id, g]));
  const pools = n.poolBrackets.map((p) => {
    const g = groupById.get(p.groupId);
    if (!g || g.roundId !== p.roundId || g.divisionId !== p.divisionId || !keptIds.has(p.divisionId)) {
      fail(`pool or bracket ${p.id} names group ${p.groupId}, round ${p.roundId} and age group ${p.divisionId}, which do not agree`);
    }
    return { id: p.id, groupId: p.groupId, kind: p.kind, name: p.name, abbreviation: p.abbreviation, label: p.label, order: p.order, teams: p.teams, complete: p.complete, winnerFinishes: p.winnerFinishes };
  });
  const poolById = new Map(n.poolBrackets.map((p) => [p.id, p]));

  // Matches: each one's chain agrees with its pool's. The results of a hidden round or event are left out below, by
  // `withholdResults`, once the file is whole.
  const matches: NcvaMatch[] = n.matches.map((m) => {
    const p = poolById.get(m.poolBracketId);
    if (!p || p.groupId !== m.groupId || p.roundId !== m.roundId || p.divisionId !== m.divisionId || p.kind !== m.kind) {
      fail(`match ${m.id} names pool ${m.poolBracketId}, group ${m.groupId}, round ${m.roundId}, age group ${m.divisionId} and kind ${m.kind}, which its pool does not`);
    }
    const seat = (s: (typeof m.sides)[number]) => ({ team: s.teamId, seed: s.seed, poolSeed: s.poolSeed, from: s.trackingLabel, sets: s.setsWon });
    return {
      id: m.id,
      poolId: m.poolBracketId,
      courtId: m.courtId,
      start: m.start,
      label: m.label,
      one: seat(m.sides[0]),
      two: seat(m.sides[1]),
      points: m.sets,
      winner: m.winnerTeamId,
      loser: m.loserTeamId,
      split: m.isSplit,
      tiebreaker: m.isTiebreaker,
      workTeam: m.workTeamId,
    };
  });

  // Courts and sites: those the matches use.
  const courtIds = new Set(matches.map((m) => m.courtId));
  const courtRows = n.courts.filter((c) => courtIds.has(c.id));
  for (const id of courtIds) if (!courtRows.some((c) => c.id === id)) fail(`a match names court ${id}, which the event does not list`);
  const courts = courtRows.map((c) => ({ id: c.id, siteId: c.site.id, name: c.name, abbreviation: c.abbreviation }));
  const siteMap = new Map<number, string>();
  for (const c of courtRows) {
    const had = siteMap.get(c.site.id);
    if (had !== undefined && had !== c.site.name) fail(`site ${c.site.id} is named both ${had} and ${c.site.name}`);
    siteMap.set(c.site.id, c.site.name);
  }
  const sites = [...siteMap].map(([id, name]) => ({ id, name })).sort((a, b) => a.id - b.id);

  // Team rows: the kept age groups'. A seat, a winner or a loser of another age group fails the read; a work team of
  // another (a 13s team working a 14s match, 2136's 908167) is kept as its id alone and reported.
  const rowById = new Map(n.teams.map((t) => [t.id, t]));
  const seated = new Set(matches.flatMap((m) => [m.one.team, m.two.team, m.winner, m.loser]).filter((x): x is number => x !== null));
  for (const id of [...seated, ...matches.flatMap((m) => (m.workTeam === null ? [] : [m.workTeam]))]) {
    if (!rowById.has(id)) fail(`a match names team row ${id}, which the event does not list`);
  }
  const outside = [...seated].filter((id) => !keptIds.has(rowById.get(id)!.divisionId));
  if (outside.length > 0) fail(`matches of the kept age groups seat team rows of other age groups: ${outside.join(', ')}`);
  const outsideRows = [...new Set(matches.flatMap((m) => (m.workTeam !== null && !keptIds.has(rowById.get(m.workTeam)!.divisionId) ? [m.workTeam] : [])))].sort((a, b) => a - b);
  const keptRows = n.teams.filter((t) => keptIds.has(t.divisionId));
  const matchCount = new Map<number, number>();
  for (const m of matches) for (const t of [m.one.team, m.two.team]) if (t !== null) matchCount.set(t, (matchCount.get(t) ?? 0) + 1);
  const slotOf = (id: number) => slots.get(id) ?? null;

  const report: Omit<NcvaReport, 'counts'> = { splitCodes: [], reentered: [], oneSlotTwoCodes: [], renamedRows: [], unmappedClubs: [], flagsOff, resultsLeftOut: 0, outsideRows, contestedFormerSlugs: [] };

  // One club_team_id under two codes (among every row of the event: the report is the event's).
  const codesBySlot = new Map<number, Tm2Team[]>();
  for (const t of n.teams) {
    const slot = slotOf(t.id);
    if (slot !== null && t.code !== null) codesBySlot.set(slot, [...(codesBySlot.get(slot) ?? []), t]);
  }
  for (const [slot, rows] of [...codesBySlot].sort((a, b) => a[0] - b[0])) {
    if (new Set(rows.map((r) => r.code)).size > 1 && rows.some((r) => keptIds.has(r.divisionId))) {
      report.oneSlotTwoCodes.push({ clubTeamId: slot, rows: rows.map((r) => ({ id: r.id, code: r.code, name: r.name, ageGroupId: r.divisionId })) });
    }
  }

  const byCode = new Map<string, Tm2Team[]>();
  const groupsOfRows: Array<{ byRow: boolean; code: string | null; rows: Tm2Team[] }> = [];
  for (const t of keptRows) {
    if (t.code === null) groupsOfRows.push({ byRow: true, code: null, rows: [t] });
    else byCode.set(t.code, [...(byCode.get(t.code) ?? []), t]);
  }
  for (const [code, rows] of byCode) {
    if (!/^[A-Z0-9]+$/.test(code)) fail(`team row ${rows[0].id} has the code ${JSON.stringify(code)}, not a USAV code`);
    const byDivision = new Map<number, Tm2Team[]>();
    for (const r of rows) byDivision.set(r.divisionId, [...(byDivision.get(r.divisionId) ?? []), r]);
    const split = [...byDivision.values()].some((rs) => new Set(rs.map((r) => slotOf(r.id)).filter((s) => s !== null)).size > 1);
    const detail = (r: Tm2Team) => ({ id: r.id, name: r.name, clubTeamId: slotOf(r.id), matches: matchCount.get(r.id) ?? 0 });
    if (split) {
      report.splitCodes.push({ code, rows: rows.map((r) => ({ ...detail(r), ageGroupId: r.divisionId })) });
      for (const r of rows) groupsOfRows.push({ byRow: true, code, rows: [r] });
      continue;
    }
    for (const [ageGroupId, rs] of byDivision) if (rs.length > 1) report.reentered.push({ code, ageGroupId, rows: rs.map(detail) });
    groupsOfRows.push({ byRow: false, code, rows });
  }

  // Former slugs: a row whose team had another slug in the committed file keeps it, so a stored address finds it; a
  // team keeps its own former slugs from the committed team of its slug too (a code re-entered under new row ids).
  const previousSlugOfRow = new Map<number, NcvaTeam>();
  for (const t of input.previous?.teams ?? []) for (const r of t.rows) previousSlugOfRow.set(r.id, t);
  const previousTeamOfSlug = new Map((input.previous?.teams ?? []).map((t) => [t.slug, t]));

  const unmapped = new Map<string, number>();
  const teams: NcvaTeam[] = groupsOfRows.map(({ byRow, code, rows }) => {
    const sorted = [...rows].sort((a, b) => a.id - b.id);
    const slug = byRow ? rowSlug(info.key, sorted[0].id) : codeSlug(code!);
    // The club's name is its first row's; its record is whichever its rows map to (`teamClubSlug`).
    const clubOf = (r: Tm2Team) => (r.club.trim() === '' ? null : r.club);
    const clubName = clubOf(sorted[0]);
    const clubSlug = teamClubSlug(slug, sorted.map((r) => ({ club: clubOf(r) })), input.clubSlugs);
    for (const r of sorted) {
      const c = clubOf(r);
      if (c !== null && input.clubSlugs[clubSlugKey(c)] === undefined) unmapped.set(c, (unmapped.get(c) ?? 0) + 1);
    }
    const names = [...new Set(sorted.map((r) => r.name))];
    const clubs = [...new Set(sorted.map((r) => r.club))];
    if (names.length > 1 || clubs.length > 1) report.renamedRows.push({ slug, names, clubs });
    const formers = new Set<string>(previousTeamOfSlug.get(slug)?.formerSlugs ?? []);
    for (const r of sorted) {
      const before = previousSlugOfRow.get(r.id);
      if (!before) continue;
      if (before.slug !== slug) formers.add(before.slug);
      for (const s of before.formerSlugs ?? []) if (s !== slug) formers.add(s);
    }
    return {
      slug,
      byRow,
      code,
      name: sorted[0].name,
      club: clubName,
      clubSlug,
      rows: sorted.map((r) => ({ id: r.id, ageGroupId: r.divisionId, name: r.name, club: clubOf(r) })),
      ...(formers.size > 0 ? { formerSlugs: [...formers].sort() } : {}),
    };
  });
  // A former slug is kept only by one team: one that is a team's slug now, or that two teams would each keep (a code
  // split into teams by row), goes to none, and the second case is reported for a person to decide.
  const slugsNow = new Set(teams.map((t) => t.slug));
  const claimants = new Map<string, string[]>();
  for (const t of teams) for (const s of t.formerSlugs ?? []) if (!slugsNow.has(s)) claimants.set(s, [...(claimants.get(s) ?? []), t.slug]);
  for (const [slug, by] of [...claimants].sort((a, b) => (a[0] < b[0] ? -1 : 1))) if (by.length > 1) report.contestedFormerSlugs.push({ slug, teams: by.sort() });
  for (const t of teams) if (t.formerSlugs) t.formerSlugs = t.formerSlugs.filter((s) => (claimants.get(s)?.length ?? 0) === 1);
  for (const t of teams) if (t.formerSlugs?.length === 0) delete t.formerSlugs;
  teams.sort((a, b) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
  report.unmappedClubs = [...unmapped].map(([club, count]) => ({ club, rows: count })).sort((a, b) => b.rows - a.rows || (a.club < b.club ? -1 : 1));

  // Standings: the kept age groups' (`withholdResults` drops those of an age group whose results are not all public);
  // its rows by place, then row id.
  const standings: NcvaStanding[] = n.standings
    .filter((s) => keptIds.has(s.divisionId))
    .flatMap((s) =>
      s.rows.map((r) => ({
        ageGroupId: s.divisionId,
        team: r.teamId,
        place: r.place,
        score: r.leagueScore,
        rounds: r.rounds.map((x) => ({ roundId: x.roundId, groupId: x.groupId, finish: x.finish, score: x.leagueScore })),
      })),
    );

  const whole: NcvaEventFile = {
    fetchedAt: input.fetchedAt,
    key: info.key,
    season: input.season,
    source: eventUrl(info.eventId),
    event: { id: n.event.id, name: n.event.name, dates: n.event.dates, resultsPublic: n.event.resultsPublic },
    ageGroups: ageGroups.sort((a, b) => a.id - b.id),
    rounds: rounds.sort((a, b) => a.id - b.id),
    groups: groups.sort((a, b) => a.id - b.id),
    pools: pools.sort((a, b) => a.id - b.id),
    sites,
    courts: courts.sort((a, b) => a.id - b.id),
    teams,
    matches: matches.sort((a, b) => a.id - b.id),
    standings,
  };
  const { file, leftOut } = withholdResults(whole);
  report.resultsLeftOut = leftOut;
  const parsed = NcvaEventFileSchema.safeParse(file);
  if (!parsed.success) {
    const issues = parsed.error.issues.slice(0, 20).map((i) => `${i.path.join('.')}: ${i.message}`);
    fail(`the assembled file does not hold (${parsed.error.issues.length} issues):\n  ${issues.join('\n  ')}`);
  }
  const done = parsed.data!;
  return {
    file: done,
    report: {
      ...report,
      counts: {
        ageGroups: done.ageGroups.length,
        rounds: done.rounds.length,
        groups: done.groups.length,
        pools: done.pools.filter((p) => p.kind === 'pool').length,
        brackets: done.pools.filter((p) => p.kind === 'bracket').length,
        sites: done.sites.length,
        courts: done.courts.length,
        teams: done.teams.length,
        teamRows: done.teams.reduce((k, t) => k + t.rows.length, 0),
        teamsWithClubSlug: done.teams.filter((t) => t.clubSlug !== null).length,
        teamsWithoutCode: done.teams.filter((t) => t.code === null).length,
        matches: done.matches.length,
        scoredMatches: done.matches.filter(isScored).length,
        standings: done.standings.length,
      },
    },
  };
}

/**
 * A file shaped under its own flags: every result of a round whose flag is off, or of every round when the event's is
 * off, left out (the match stays, with its schedule, seats and work team; its sets, sets won, winner and loser go), and
 * the standings of an age group with any round hidden, or of every age group when the event's flag is off. The one rule
 * of the fetch (`assembleEventFile`) and of a withdrawal (`withdrawalOnly`). `leftOut` counts the matches whose result
 * it took out.
 */
export function withholdResults(file: NcvaEventFile): { file: NcvaEventFile; leftOut: number } {
  const roundOfGroup = new Map(file.groups.map((g) => [g.id, g.roundId]));
  const roundOfPool = new Map(file.pools.map((p) => [p.id, roundOfGroup.get(p.groupId)]));
  const hiddenRounds = new Set(file.rounds.filter((r) => !file.event.resultsPublic || !r.resultsPublic).map((r) => r.id));
  const hidden = (poolId: number) => {
    const roundId = roundOfPool.get(poolId);
    return !file.event.resultsPublic || (roundId !== undefined && hiddenRounds.has(roundId));
  };
  let leftOut = 0;
  const matches = file.matches.map((m) => {
    if (!hidden(m.poolId) || !isScored(m)) return m;
    leftOut += 1;
    return { ...m, one: { ...m.one, sets: null }, two: { ...m.two, sets: null }, points: [], winner: null, loser: null };
  });
  const hiddenAgeGroups = new Set(file.rounds.filter((r) => hiddenRounds.has(r.id)).map((r) => r.ageGroupId));
  if (!file.event.resultsPublic) for (const a of file.ageGroups) hiddenAgeGroups.add(a.id);
  const standings = file.standings.filter((s) => !hiddenAgeGroups.has(s.ageGroupId));
  return { file: { ...file, matches, standings }, leftOut };
}

/**
 * The withdrawal alone (item 8's second review): the committed file with only the flags that turned off in `next`
 * turned off, and `withholdResults` applied, so the results and standings those flags now withhold leave it and nothing
 * else changes: no new score, team, row or club of `next` rides along. A flag that turned ON in `next` stays off here
 * (publishing what it covers waits for the gate, with the rest of the read), and a round `next` no longer lists keeps
 * its flag. The read's time stays the committed file's, since every fact but the flags is the committed file's.
 * Validated. Used by the refresh workflow when the gate fails on the whole read (scripts/refresh/ncva-refresh.sh).
 */
export function withdrawalOnly(previous: NcvaEventFile, next: NcvaEventFile): NcvaEventFile {
  const nextRounds = new Map(next.rounds.map((r) => [r.id, r]));
  const turned: NcvaEventFile = {
    ...previous,
    event: { ...previous.event, resultsPublic: previous.event.resultsPublic && next.event.resultsPublic },
    rounds: previous.rounds.map((r) => ({ ...r, resultsPublic: r.resultsPublic && nextRounds.get(r.id)?.resultsPublic !== false })),
  };
  return NcvaEventFileSchema.parse(withholdResults(turned).file);
}

/** A committed file with each team's club slug rewritten from `clubSlugs` (no read of the source), validated. */
export function rejoinClubs(file: NcvaEventFile, clubSlugs: Readonly<Record<string, string>>): NcvaEventFile {
  const next = { ...file, teams: file.teams.map((t) => ({ ...t, clubSlug: teamClubSlug(t.slug, t.rows, clubSlugs) })) };
  return NcvaEventFileSchema.parse(next);
}

/** What the fetch does with a file it made. */
export type WriteDecision =
  /** The file replaces the committed one (or is the first); `losses` are what it no longer holds, written and reported. */
  | { action: 'write'; flagsTurnedOff: string[]; droppedScored: number[]; losses: NcvaLosses }
  /** No shown fact changed: nothing is written. */
  | { action: 'unchanged'; flagsTurnedOff: string[] }
  /** The write would lose what no flag explains (`reasons`, one line each): nothing is written. */
  | { action: 'refuse'; droppedScored: number[]; losses: NcvaLosses; reasons: string[] };

/** What the committed file holds that the new one does not, by id. */
export interface NcvaLosses {
  /** Matches gone from the file (a cancelled match), by id. */
  matches: number[];
  /** Team rows gone from the file (a withdrawn team), by row id. */
  teamRows: number[];
  /** Standings lines gone from an age group whose results the new file still shows: `<age group>:<row>`. */
  standings: string[];
}

/**
 * The most matches, or team rows, a write may lose without a person: a cancelled match or a withdrawn team happens in
 * a live season (2136 has 9 kept rows with no match), a lost age group or a list read short does not. Up to 1 % of
 * what the committed file holds, and never fewer than 5: 76 of 2136's 7,695 matches, 7 of its 787 rows.
 */
export const lossAllowance = (held: number): number => Math.max(5, Math.floor(held / 100));

/**
 * Whether `next` replaces `previous` (null: nothing committed yet). A file whose event flag is off is never the
 * first (the fetch stops that before the read). Refused, unless a person has looked:
 *   - a match scored in `previous` that `next` holds with no result, unless its round's or the event's flag is off in
 *     `next` (the flag left its result out on purpose), or that `next` no longer holds at all (a flag hides a result,
 *     never a match): `allowDroppedScores`;
 *   - a standings line of an age group whose results `next` still shows (none of its rounds' flags off, nor the
 *     event's) that `next` lacks, or more matches or team rows gone than `lossAllowance` allows (a flag never
 *     explains those: the schedule and the teams stay while results are hidden): `allowLosses`.
 * Fewer losses than that are written and reported. `flagsTurnedOff` names each flag on in `previous` and off in
 * `next`: the workflow opens an issue for it.
 */
export function decideWrite(
  previous: NcvaEventFile | null,
  next: NcvaEventFile,
  opts: { allowDroppedScores?: boolean; allowLosses?: boolean } = {},
): WriteDecision {
  const noLosses: NcvaLosses = { matches: [], teamRows: [], standings: [] };
  if (previous === null) {
    if (!next.event.resultsPublic) fail('the event\'s public flag has never been on: nothing is written');
    return { action: 'write', flagsTurnedOff: [], droppedScored: [], losses: noLosses };
  }
  const flagsTurnedOff: string[] = [];
  if (previous.event.resultsPublic && !next.event.resultsPublic) flagsTurnedOff.push(`event ${next.event.id} (${next.event.name})`);
  const nextRounds = new Map(next.rounds.map((r) => [r.id, r]));
  for (const r of previous.rounds) {
    if (r.resultsPublic && nextRounds.get(r.id)?.resultsPublic === false) flagsTurnedOff.push(`round ${r.id} (${r.name}, age group ${r.ageGroupId})`);
  }
  const roundOfPool = new Map(next.pools.map((p) => [p.id, next.groups.find((g) => g.id === p.groupId)?.roundId]));
  const nextMatches = new Map(next.matches.map((m) => [m.id, m]));
  const droppedScored = previous.matches
    .filter(isScored)
    .filter((m) => {
      const now = nextMatches.get(m.id);
      if (!now) return true;
      if (isScored(now)) return false;
      const roundId = roundOfPool.get(now.poolId);
      const leftOutOnPurpose = !next.event.resultsPublic || (roundId !== undefined && nextRounds.get(roundId)?.resultsPublic === false);
      return !leftOutOnPurpose;
    })
    .map((m) => m.id);

  const nextRows = new Set(next.teams.flatMap((t) => t.rows.map((r) => r.id)));
  const previousRows = previous.teams.flatMap((t) => t.rows.map((r) => r.id));
  const hiddenAgeGroups = new Set(next.rounds.filter((r) => !r.resultsPublic).map((r) => r.ageGroupId));
  if (!next.event.resultsPublic) for (const a of next.ageGroups) hiddenAgeGroups.add(a.id);
  const nextStandings = new Set(next.standings.map((s) => `${s.ageGroupId}:${s.team}`));
  const losses: NcvaLosses = {
    matches: previous.matches.filter((m) => !nextMatches.has(m.id)).map((m) => m.id),
    teamRows: previousRows.filter((id) => !nextRows.has(id)).sort((a, b) => a - b),
    standings: previous.standings
      .filter((s) => !hiddenAgeGroups.has(s.ageGroupId) && !nextStandings.has(`${s.ageGroupId}:${s.team}`))
      .map((s) => `${s.ageGroupId}:${s.team}`),
  };

  const reasons: string[] = [];
  const list = (ids: ReadonlyArray<number | string>) => `${ids.slice(0, 20).join(', ')}${ids.length > 20 ? ', …' : ''}`;
  if (droppedScored.length > 0 && !opts.allowDroppedScores) {
    reasons.push(`${droppedScored.length} scored matches the committed file holds lose their result or are gone, with no flag off to explain it (${list(droppedScored)}): --allow-dropped-scores once a person has looked`);
  }
  if (!opts.allowLosses) {
    if (losses.standings.length > 0) {
      reasons.push(`${losses.standings.length} standings lines (age group:row) are gone from age groups whose results are still public (${list(losses.standings)}): --allow-losses once a person has looked`);
    }
    if (losses.matches.length > lossAllowance(previous.matches.length)) {
      reasons.push(`${losses.matches.length} matches are gone, more than the ${lossAllowance(previous.matches.length)} a live season loses (${list(losses.matches)}): --allow-losses once a person has looked`);
    }
    if (losses.teamRows.length > lossAllowance(previousRows.length)) {
      reasons.push(`${losses.teamRows.length} team rows are gone, more than the ${lossAllowance(previousRows.length)} a live season loses (${list(losses.teamRows)}): --allow-losses once a person has looked`);
    }
  }
  if (reasons.length > 0) return { action: 'refuse', droppedScored, losses, reasons };
  if (ncvaContentKey(previous) === ncvaContentKey(next)) return { action: 'unchanged', flagsTurnedOff };
  return { action: 'write', flagsTurnedOff, droppedScored, losses };
}
