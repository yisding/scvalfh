/**
 * The Zod contract for an NCVA event file, `data/volleyball/ncva-<key>-<season>.json` (src/domain/club-season/ncva-events.ts): one
 * event of one season as TM2Sign publishes it (DATA-SOURCES §1.18), written by scripts/refresh/fetch-ncva.ts and read at
 * build time by src/store/club-season/ncva.ts. The plan is docs/MULTI-SPORT.md, "Club volleyball on the volleyball build".
 *
 * What it holds. The event (TM2Sign's id, name, days and public flag as read; the read's time is `fetchedAt`), the
 * kept age groups (the registry's `ages`: the 13s to 18s for the archived 2026 Power League, "18 Championship",
 * "17 Championship" and "18/17 League" among them), their rounds (order, each round's own public flag, whether it is a league
 * standings round), groups, pools and brackets, the courts the matches use with their sites, the teams, the matches
 * and each age group's league standings. Never: an official, a staff member, a player, a match's `is_published`, a
 * team's `club_team_id`.
 *
 * The chain. A match names its pool or bracket only; the pool names its group, the group its round, the round its
 * age group, so a match's round and age group are one lookup each (`indexNcvaEvent` in src/domain/club-season/ncva-event-index.ts) and can never
 * disagree with its pool's. A match names its teams by TM2Sign's row id (`teams[].rows[].id`), as the feed does.
 *
 * A team. A team is its USAV code within the event (`code`, its `slug` the code in lower case): every row id the
 * code is entered under is on it, a 17s or 18s team's row in a Championship division and in "18/17 League", and an
 * 18s team entered twice in its own division (an early row with no `club_team_id` beside a later one with it). The
 * one exception: a code whose rows in one age group carry two different `club_team_id`s (TuoCo Elite 13/14 and 14s,
 * `G14TUCVBNC`) is not one team, so each of its rows is a team of its own, by row id, as a row with no code is
 * (`slug` `<key>-<row id>`, `byRow` true, the code still given). One team under two codes (Danville 13 Mikey, one `club_team_id`) is
 * two teams here until a person joins them. scripts/refresh/fetch-ncva.ts reports every such shape. `formerSlugs` are slugs a
 * team had earlier in the season (a code-less row given a code), so a stored follow entry still finds it.
 *
 * Flags. `event.resultsPublic` and each round's `resultsPublic` are the source's flags as read. Where one is off, no
 * result is in the file: a match of that round (every match, for the event) has no sets, sets won, winner or loser,
 * and its age group has no standings; the schedule and the teams stay.
 *
 * Invariants (one file-level `superRefine`, every failure a named issue with a path), so a page needs no defensive
 * code:
 *   1. ids are unique in every table, team slugs and former slugs are unique, a row id is on one team; every table is
 *      in id order (teams in slug order, standings by age group, then place, then row id)
 *   2. every reference resolves: a round's age group, a group's round, a pool's group, a court's site, a team row's
 *      age group, a match's pool and court, a seat's, the winner's and the loser's row (not the work team's, which
 *      may be of an age group the file does not keep), a standing's
 *      age group, row, round and group; a standing's row is of its age group, its rounds of that age group, each
 *      group of its round; every site has a court and every court a match
 *   3. a team by code has a slug that is its code in lower case and no row-team shares its code; a team by row has
 *      one row and the slug `<key>-<row id>`, and its code (if any) is on no team by code
 *   4. a match: its two seats name two different rows (or none); its winner and loser are its two seats' teams, both
 *      or neither; a scored match has its sets, both seats' sets won, and the sets won agree with the set points
 *      (a set is won by the side with more points; no set is level); a match with a winner is not split and its
 *      winner won more sets; a split match has no winner and level sets won
 *   5. a flag off leaves no result (above)
 *   6. a match's start is on one of the event's days (Pacific; not its age group's `dates`, which leave out the days
 *      of 993 of 2136's matches), and the file's key and season have the registry's shape (`key` a slug, never
 *      `day`; `season` YYYY-YY)
 */

import { z } from 'zod';

import { contentKey, normalizeKeys } from '../../core/stable-json';
import { calendarDateKey, httpsUrl, slugId } from '../../core/schema-primitives';
import { NCVA_RESERVED_KEYS } from './ncva-events';
import { validateData } from '../../core/schema-primitives';

const text = z.string().min(1);
const id = z.number().int().positive();
const count = z.number().int().min(0);

/** A UTC instant: '2026-01-31T16:00:00Z' (fetchedAt may carry milliseconds); a real one, which prints back as itself. */
const utcTime = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/, 'expected an ISO UTC time')
  .refine((v) => {
    const t = Date.parse(v);
    return Number.isFinite(t) && new Date(t).toISOString().slice(0, 19) === v.slice(0, 19);
  }, 'not a real UTC time');

/** The Pacific day of an instant, as TM2Sign's `filter[date]` and an age group's days count it. */
export function pacificDay(instant: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' }).format(
    new Date(instant),
  );
}

export const NcvaEventSchema = z.strictObject({
  /** TM2Sign's event id. */
  id,
  /** The source's name ("2026 Girls Power League"). */
  name: text,
  /** Its days as listed (`event_dates`, Pacific). */
  dates: z.array(calendarDateKey),
  /** `schedulerEventProfile.is_result_lookup_public_view_enabled` as read: no result is in the file while false. */
  resultsPublic: z.boolean(),
});

export const NcvaAgeGroupSchema = z.strictObject({
  /** TM2Sign's `event_division_id`. */
  id,
  /** The source's name ("16", "18 Championship", "18/17 League"). */
  name: text,
  /** Its short name ("16"). */
  abbreviation: z.string(),
  /** The ages its name gives (src/domain/club-season/ncva-events.ts agesOfDivision): [18, 17] for "18/17 League". */
  ages: z.array(z.number().int().min(1).max(99)).min(1),
  /**
   * The source's `division_dates` as read (Pacific). Not the days it plays: on event 2136 they leave out the days of
   * 993 matches of the 13s to 16s. An age group's days of play are its matches' starts (`pacificDay`).
   */
  dates: z.array(calendarDateKey),
  /** `view_order`, the source's order of its age groups. */
  order: z.number().int(),
});

export const NcvaRoundSchema = z.strictObject({
  id,
  ageGroupId: id,
  /** "Qualifier Round 1", "League 2", "Region Championships Round 1". */
  name: text,
  /** "R1": the `R1` of a friendly label. */
  abbreviation: z.string(),
  /** `round_order`. */
  order: z.number().int(),
  /** The round's own `is_result_lookup_public_view_enabled` as read: no result of the round is in the file while false. */
  resultsPublic: z.boolean(),
  /** `is_league_standings_round`: the round's finishes earn league points. */
  standingsRound: z.boolean(),
});

export const NcvaGroupSchema = z.strictObject({
  id,
  roundId: id,
  /** "Group 1", "Seeds 1-18". */
  name: text,
  abbreviation: z.string(),
  order: z.number().int(),
});

export const NcvaPoolSchema = z.strictObject({
  id,
  groupId: id,
  kind: z.enum(['pool', 'bracket']),
  /** "Pool 1", "Crossover Bracket 1". */
  name: text,
  abbreviation: z.string(),
  /** Its friendly label ("16R1G1P1"): what a seat's tracking label points at. */
  label: text,
  order: z.number().int(),
  /** `number_of_teams`. */
  teams: count,
  /** `is_all_pool_style_matches_completed` as read: no rank is shown before it. */
  complete: z.boolean(),
  /** Where its winner finishes (`winner_finishes_position_number`), or null. */
  winnerFinishes: z.number().int().nullable(),
});

export const NcvaSiteSchema = z.strictObject({
  /** `schedulerCourtLocation.id`. */
  id,
  /** The site's name as the feed gives it ("San Mateo Event Center"); the feed gives no city. */
  name: text,
});

export const NcvaCourtSchema = z.strictObject({
  id,
  siteId: id,
  /** "SMEC 16". */
  name: text,
  /** "CT 25". */
  abbreviation: z.string(),
});

export const NcvaTeamRowSchema = z.strictObject({
  /** TM2Sign's team row id: the id in its matches and in its roster's address. */
  id,
  ageGroupId: id,
  /** The row's name as the source gives it. */
  name: text,
  /** The row's club name as the source gives it, or null: a team's rows can name it two ways ("All Set Juniors"). */
  club: text.nullable(),
});

export const NcvaTeamSchema = z.strictObject({
  /** The team's address word for the season: its code in lower case, or `<key>-<row id>` (byRow). Never changes. */
  slug: slugId,
  /** True for a team of this event alone, by its one row id: a row with no code, or one of a code's split rows. */
  byRow: z.boolean(),
  /** The USAV code ("G16RROCK2NC"), or null for a row with none. */
  code: z.string().regex(/^[A-Z0-9]+$/, 'expected a USAV code').nullable(),
  /** The name of its first row (by id). */
  name: text,
  /** The club's name as its first row gives it, or null where it gives none. */
  club: text.nullable(),
  /** The club's record in data/volleyball/clubs.json, through club-rosters.json's `clubSlugs` from any of its rows; null for none. */
  clubSlug: slugId.nullable(),
  /** Every row the team is entered under, by id. */
  rows: z.array(NcvaTeamRowSchema).min(1),
  /** Slugs the team had earlier in the season, kept so an old address or follow entry finds it. */
  formerSlugs: z.array(slugId).optional(),
});

export const NcvaSeatSchema = z.strictObject({
  /** The team row in the seat, or null while it is not filled. */
  team: id.nullable(),
  /** `_seed_number`. */
  seed: z.number().int().nullable(),
  /** `_seed_root_number`: the seat's seed within its pool. */
  poolSeed: z.number().int().nullable(),
  /** Where the seat's team comes from ("16R3G1P1-1st", "16R3G1B1M1*W"), or null. */
  from: text.nullable(),
  /** Sets won, or null before a result. */
  sets: count.nullable(),
});

export const NcvaMatchSchema = z.strictObject({
  id,
  /** Its pool or bracket. */
  poolId: id,
  courtId: id,
  /** Its start, an instant (UTC). */
  start: utcTime,
  /** Its friendly label ("16R1G1P1M1"). */
  label: text,
  /** Position one and position two, the source's order: a club match has no host. */
  one: NcvaSeatSchema,
  two: NcvaSeatSchema,
  /** Each set played, in order, [position one's points, position two's]; [] before a result. */
  points: z.array(z.tuple([count, count])).max(5),
  /** The winner's and the loser's row, or null. */
  winner: id.nullable(),
  loser: id.nullable(),
  /** `is_split` and `is_tiebreaker`, as read; written only when true (no match of 2136 is either), read as false when absent. */
  split: z.boolean().default(false),
  tiebreaker: z.boolean().default(false),
  /**
   * The team row that works (officiates) the match, as read: kept, shown by no page (MULTI-SPORT, "Decided"). The one
   * id the schema does not hold to a team of the file: a team of an age group the file does not keep can work a
   * match (2136: a 13s team works one 14s match, outside a file of the 14s to 18s).
   */
  workTeam: id.nullable(),
});

export const NcvaStandingRoundSchema = z.strictObject({
  roundId: id,
  groupId: id,
  /** The team's finish in the round, as given. */
  finish: z.number().int().nullable(),
  /** The league points it earned in the round, as given (not always whole: 441.75); null outside a standings round. */
  score: z.number().nullable(),
});

export const NcvaStandingSchema = z.strictObject({
  ageGroupId: id,
  /** The team row the line is of. */
  team: id,
  /** Its place, as given, or null. */
  place: z.number().int().positive().nullable(),
  /** Its total league score, as given (1341.75), or null. */
  score: z.number().nullable(),
  /** Its finish in each round it played, by round id. */
  rounds: z.array(NcvaStandingRoundSchema),
});

const NcvaEventFileShape = z.strictObject({
  /** When the event was read: the one key the content key ignores. */
  fetchedAt: utcTime,
  /** The registry's key ('power-league'). */
  key: slugId,
  /** The season's years ('2025-26'). */
  season: z.string().regex(/^\d{4}-\d{2}$/, 'expected YYYY-YY'),
  /** The event's public address on TM2Sign's API (`events/<id>`). */
  source: httpsUrl,
  event: NcvaEventSchema,
  ageGroups: z.array(NcvaAgeGroupSchema).min(1),
  rounds: z.array(NcvaRoundSchema),
  groups: z.array(NcvaGroupSchema),
  pools: z.array(NcvaPoolSchema),
  sites: z.array(NcvaSiteSchema),
  courts: z.array(NcvaCourtSchema),
  teams: z.array(NcvaTeamSchema),
  matches: z.array(NcvaMatchSchema),
  standings: z.array(NcvaStandingSchema),
});

/** Whether a match holds a result: sets, sets won or a winner. */
export function isScored(m: Pick<NcvaMatch, 'points' | 'winner' | 'loser' | 'one' | 'two'>): boolean {
  return m.points.length > 0 || m.winner !== null || m.loser !== null || m.one.sets !== null || m.two.sets !== null;
}

/**
 * Whether a set's points can be printed: true unless either side is over 99. No real set reaches 99 (the highest
 * real score in the 2026 file is 37); a three-digit side is a typing error at the source ("252" for 25 and a stray
 * digit; 18 sets of 2136, DATA-SOURCES §1.18). The file keeps the source's value as stated, so a later fetch never
 * "restores" anything; a page prints no points for such a set.
 */
export function setPointsLegible(set: readonly [number, number]): boolean {
  return set[0] <= 99 && set[1] <= 99;
}

/** The slug of a team by code: the code in lower case. */
export const codeSlug = (code: string): string => code.toLowerCase();
/** The slug of a team by row: the event's key and the row id. */
export const rowSlug = (key: string, rowId: number): string => `${key}-${rowId}`;

type Ctx = z.RefinementCtx;

function uniqueSorted<T>(ctx: Ctx, table: string, rows: readonly T[], keyOf: (r: T) => number | string): Set<number | string> {
  const seen = new Set<number | string>();
  rows.forEach((r, i) => {
    const k = keyOf(r);
    if (seen.has(k)) ctx.addIssue({ code: 'custom', path: [table, i], message: `${table}: ${k} is listed twice` });
    seen.add(k);
    if (i > 0) {
      const prev = keyOf(rows[i - 1]);
      if (prev > k) ctx.addIssue({ code: 'custom', path: [table, i], message: `${table}: ${k} after ${prev}, out of order` });
    }
  });
  return seen;
}

export const NcvaEventFileSchema = NcvaEventFileShape.superRefine((f, ctx) => {
  const issue = (path: PropertyKey[], message: string) => ctx.addIssue({ code: 'custom', path, message });

  if ((NCVA_RESERVED_KEYS as readonly string[]).includes(f.key)) issue(['key'], `${f.key} is a reserved address word, not an event key`);
  const [y1, y2] = f.season.split('-').map(Number);
  if ((y1 + 1) % 100 !== y2) issue(['season'], `${f.season} is not two consecutive years`);

  // 1 and 2: ids, order, references.
  const ageGroups = new Map(f.ageGroups.map((a) => [a.id, a]));
  uniqueSorted(ctx, 'ageGroups', f.ageGroups, (a) => a.id);
  uniqueSorted(ctx, 'rounds', f.rounds, (r) => r.id);
  uniqueSorted(ctx, 'groups', f.groups, (g) => g.id);
  uniqueSorted(ctx, 'pools', f.pools, (p) => p.id);
  uniqueSorted(ctx, 'sites', f.sites, (s) => s.id);
  uniqueSorted(ctx, 'courts', f.courts, (c) => c.id);
  uniqueSorted(ctx, 'teams', f.teams, (t) => t.slug);
  uniqueSorted(ctx, 'matches', f.matches, (m) => m.id);

  const rounds = new Map(f.rounds.map((r) => [r.id, r]));
  f.rounds.forEach((r, i) => {
    if (!ageGroups.has(r.ageGroupId)) issue(['rounds', i, 'ageGroupId'], `round ${r.id}: no age group ${r.ageGroupId}`);
  });
  const groups = new Map(f.groups.map((g) => [g.id, g]));
  f.groups.forEach((g, i) => {
    if (!rounds.has(g.roundId)) issue(['groups', i, 'roundId'], `group ${g.id}: no round ${g.roundId}`);
  });
  const pools = new Map(f.pools.map((p) => [p.id, p]));
  f.pools.forEach((p, i) => {
    if (!groups.has(p.groupId)) issue(['pools', i, 'groupId'], `pool ${p.id}: no group ${p.groupId}`);
  });
  const sites = new Set(f.sites.map((s) => s.id));
  const courts = new Map(f.courts.map((c) => [c.id, c]));
  f.courts.forEach((c, i) => {
    if (!sites.has(c.siteId)) issue(['courts', i, 'siteId'], `court ${c.id}: no site ${c.siteId}`);
  });
  const sitesUsed = new Set(f.courts.map((c) => c.siteId));
  f.sites.forEach((s, i) => {
    if (!sitesUsed.has(s.id)) issue(['sites', i], `site ${s.id} has no court`);
  });

  // 3: teams.
  const rowAgeGroup = new Map<number, number>();
  const slugs = new Set(f.teams.map((t) => t.slug));
  const codeTeams = new Set<string>();
  const rowTeamCodes = new Map<string, number>();
  f.teams.forEach((t, i) => {
    t.rows.forEach((r, j) => {
      if (rowAgeGroup.has(r.id)) issue(['teams', i, 'rows', j], `team row ${r.id} is on two teams`);
      rowAgeGroup.set(r.id, r.ageGroupId);
      if (!ageGroups.has(r.ageGroupId)) issue(['teams', i, 'rows', j, 'ageGroupId'], `team row ${r.id}: no age group ${r.ageGroupId}`);
      if (j > 0 && t.rows[j - 1].id >= r.id) issue(['teams', i, 'rows', j], `${t.slug}: its rows are not in id order`);
    });
    // A team with no rows has its min-length issue already; the checks of its first row are skipped, not thrown.
    const first = t.rows.length > 0 ? t.rows[0] : null;
    if (first && (t.name !== first.name || t.club !== first.club)) issue(['teams', i, 'name'], `${t.slug}: its name and club are not its first row's`);
    if (t.byRow) {
      if (t.rows.length !== 1) issue(['teams', i, 'rows'], `${t.slug}: a team by row has one row`);
      if (first && t.slug !== rowSlug(f.key, first.id)) issue(['teams', i, 'slug'], `${t.slug}: a team by row is ${rowSlug(f.key, first.id)}`);
      if (t.code !== null) rowTeamCodes.set(t.code, (rowTeamCodes.get(t.code) ?? 0) + 1);
    } else {
      if (t.code === null) issue(['teams', i, 'code'], `${t.slug}: a team with no code is a team by row`);
      else {
        if (t.slug !== codeSlug(t.code)) issue(['teams', i, 'slug'], `${t.slug}: a team by code is ${codeSlug(t.code)}`);
        if (codeTeams.has(t.code)) issue(['teams', i, 'code'], `${t.code} is on two teams by code`);
        codeTeams.add(t.code);
      }
    }
    for (const [j, s] of (t.formerSlugs ?? []).entries()) {
      if (slugs.has(s)) issue(['teams', i, 'formerSlugs', j], `${t.slug}: former slug ${s} is a team's slug`);
      if ((t.formerSlugs ?? []).indexOf(s) !== j) issue(['teams', i, 'formerSlugs', j], `${t.slug}: former slug ${s} twice`);
    }
  });
  const formers = f.teams.flatMap((t) => t.formerSlugs ?? []);
  if (new Set(formers).size !== formers.length) issue(['teams'], 'a former slug is on two teams');
  for (const [code, n] of rowTeamCodes) {
    if (codeTeams.has(code)) issue(['teams'], `${code} is on a team by code and on ${n} team(s) by row`);
    else if (n < 2) issue(['teams'], `${code} is on one team by row alone: a code on one team is a team by code`);
  }

  // 4 and 5: matches.
  const hiddenRound = (roundId: number | undefined) => !f.event.resultsPublic || (roundId !== undefined && rounds.get(roundId)?.resultsPublic === false);
  const ageGroupOfPool = (poolId: number) => {
    const round = rounds.get(groups.get(pools.get(poolId)?.groupId ?? -1)?.roundId ?? -1);
    return { round, ageGroup: round ? ageGroups.get(round.ageGroupId) : undefined };
  };
  const courtsUsed = new Set<number>();
  f.matches.forEach((m, i) => {
    const at = (...p: PropertyKey[]) => ['matches', i, ...p];
    if (!pools.has(m.poolId)) issue(at('poolId'), `match ${m.id}: no pool ${m.poolId}`);
    if (!courts.has(m.courtId)) issue(at('courtId'), `match ${m.id}: no court ${m.courtId}`);
    courtsUsed.add(m.courtId);
    const { round, ageGroup } = ageGroupOfPool(m.poolId);
    // A start that is not a real UTC time has its own issue already; it has no Pacific day to check.
    if (ageGroup && utcTime.safeParse(m.start).success && !f.event.dates.includes(pacificDay(m.start))) {
      issue(at('start'), `match ${m.id}: ${m.start} is on ${pacificDay(m.start)}, not one of the event's days`);
    }
    for (const [name, rowId] of [['one', m.one.team], ['two', m.two.team], ['winner', m.winner], ['loser', m.loser]] as const) {
      if (rowId !== null && !rowAgeGroup.has(rowId)) issue(at(name), `match ${m.id}: no team row ${rowId}`);
    }
    if (m.one.team !== null && m.one.team === m.two.team) issue(at('two', 'team'), `match ${m.id}: one team in both seats`);
    if ((m.winner === null) !== (m.loser === null)) issue(at('winner'), `match ${m.id}: a winner without a loser, or the other way`);
    if (m.winner !== null) {
      const seats = [m.one.team, m.two.team];
      if (!seats.includes(m.winner) || !seats.includes(m.loser) || m.winner === m.loser) {
        issue(at('winner'), `match ${m.id}: its winner and loser are not its two seats' teams`);
      }
    }
    const scored = isScored(m);
    if (scored && hiddenRound(round?.id)) issue(at(), `match ${m.id}: a result in a round whose results are not public`);
    if (!scored) return;
    if (m.one.sets === null || m.two.sets === null) {
      issue(at(), `match ${m.id}: a result without both seats' sets won`);
      return;
    }
    if (m.points.length === 0) issue(at('points'), `match ${m.id}: sets won without the sets' points`);
    let one = 0;
    let two = 0;
    m.points.forEach(([a, b], j) => {
      if (a === b) issue(at('points', j), `match ${m.id}: set ${j + 1} is level (${a}-${b})`);
      else if (a > b) one += 1;
      else two += 1;
    });
    if (m.points.length > 0 && (one !== m.one.sets || two !== m.two.sets)) {
      issue(at('points'), `match ${m.id}: sets won ${m.one.sets}-${m.two.sets}, the points give ${one}-${two}`);
    }
    if (m.split) {
      if (m.winner !== null || m.one.sets !== m.two.sets) issue(at('split'), `match ${m.id}: a split match has no winner and level sets won`);
    } else {
      if (m.winner === null) issue(at('winner'), `match ${m.id}: a result with no winner, and not split`);
      else {
        const winnerSets = m.winner === m.one.team ? m.one.sets : m.two.sets;
        const loserSets = m.winner === m.one.team ? m.two.sets : m.one.sets;
        if (winnerSets <= loserSets) issue(at('winner'), `match ${m.id}: its winner won ${winnerSets} sets to ${loserSets}`);
      }
    }
  });
  f.courts.forEach((c, i) => {
    if (!courtsUsed.has(c.id)) issue(['courts', i], `court ${c.id} has no match`);
  });

  // Standings: 1, 2 and 5.
  const hiddenAgeGroups = new Set(f.rounds.filter((r) => hiddenRound(r.id)).map((r) => r.ageGroupId));
  if (!f.event.resultsPublic) for (const a of f.ageGroups) hiddenAgeGroups.add(a.id);
  const standingKey = (s: z.infer<typeof NcvaStandingSchema>) => [s.ageGroupId, s.place ?? Number.MAX_SAFE_INTEGER, s.team] as const;
  const seenStanding = new Set<number>();
  f.standings.forEach((s, i) => {
    const at = (...p: PropertyKey[]) => ['standings', i, ...p];
    if (!ageGroups.has(s.ageGroupId)) issue(at('ageGroupId'), `standing: no age group ${s.ageGroupId}`);
    if (hiddenAgeGroups.has(s.ageGroupId)) issue(at(), `standing of row ${s.team}: age group ${s.ageGroupId} has a round whose results are not public`);
    if (rowAgeGroup.get(s.team) !== s.ageGroupId) issue(at('team'), `standing: row ${s.team} is not a team row of age group ${s.ageGroupId}`);
    if (seenStanding.has(s.team)) issue(at('team'), `standing: row ${s.team} twice`);
    seenStanding.add(s.team);
    if (i > 0) {
      const [a, b] = [standingKey(f.standings[i - 1]), standingKey(s)];
      if (a[0] > b[0] || (a[0] === b[0] && (a[1] > b[1] || (a[1] === b[1] && a[2] > b[2])))) issue(at(), 'standings out of order (age group, place, row)');
    }
    s.rounds.forEach((r, j) => {
      const round = rounds.get(r.roundId);
      if (!round || round.ageGroupId !== s.ageGroupId) issue(at('rounds', j, 'roundId'), `standing of row ${s.team}: no round ${r.roundId} in its age group`);
      if (groups.get(r.groupId)?.roundId !== r.roundId) issue(at('rounds', j, 'groupId'), `standing of row ${s.team}: no group ${r.groupId} in round ${r.roundId}`);
      if (j > 0 && s.rounds[j - 1].roundId >= r.roundId) issue(at('rounds', j), `standing of row ${s.team}: rounds out of order`);
    });
  });
});

export type NcvaEventFile = z.infer<typeof NcvaEventFileSchema>;
export type NcvaEventSummary = z.infer<typeof NcvaEventSchema>;
export type NcvaAgeGroup = z.infer<typeof NcvaAgeGroupSchema>;
export type NcvaRound = z.infer<typeof NcvaRoundSchema>;
export type NcvaGroup = z.infer<typeof NcvaGroupSchema>;
export type NcvaPool = z.infer<typeof NcvaPoolSchema>;
export type NcvaSite = z.infer<typeof NcvaSiteSchema>;
export type NcvaCourt = z.infer<typeof NcvaCourtSchema>;
export type NcvaTeam = z.infer<typeof NcvaTeamSchema>;
export type NcvaTeamRow = z.infer<typeof NcvaTeamRowSchema>;
export type NcvaSeat = z.infer<typeof NcvaSeatSchema>;
export type NcvaMatch = z.infer<typeof NcvaMatchSchema>;
export type NcvaStanding = z.infer<typeof NcvaStandingSchema>;

/** Everything but the read's time: two files with the same key show the same facts, so the fetch writes neither. */
export function ncvaContentKey(file: NcvaEventFile): string {
  return contentKey(file, ['fetchedAt']);
}

/** The tables written one record a line, in this order; every other key is written on one line before them. */
const TABLES = ['ageGroups', 'rounds', 'groups', 'pools', 'sites', 'courts', 'teams', 'matches', 'standings'] as const;

/**
 * The file as committed: one deterministic layout, keys sorted at every level (src/core/stable-json.ts normalizeKeys), a
 * match's false `split` and `tiebreaker` left out,
 * the header's keys one a line (sorted), then each table one record a line in the order above, so a refresh's diff reads one match or one team
 * a line. JSON.parse of it is the file.
 */
export function formatNcvaEventFile(file: NcvaEventFile): string {
  // A match's `split` and `tiebreaker` are written only when true (the schema reads an absent one as false).
  const matches = file.matches.map(({ split, tiebreaker, ...m }) => ({ ...m, ...(split ? { split } : {}), ...(tiebreaker ? { tiebreaker } : {}) }));
  const sorted = normalizeKeys({ ...file, matches }) as Record<string, unknown>;
  const lines: string[] = [];
  for (const key of Object.keys(sorted).filter((k) => !(TABLES as readonly string[]).includes(k))) {
    lines.push(`  ${JSON.stringify(key)}: ${JSON.stringify(sorted[key])}`);
  }
  for (const key of TABLES) {
    const rows = sorted[key] as unknown[];
    lines.push(rows.length === 0 ? `  ${JSON.stringify(key)}: []` : `  ${JSON.stringify(key)}: [\n${rows.map((r) => `    ${JSON.stringify(r)}`).join(',\n')}\n  ]`);
  }
  return `{\n${lines.join(',\n')}\n}\n`;
}

/** Parse `raw` against the event file contract. Tests call it on files built in memory. */
export function loadNcvaEvent(label: string, raw: unknown): NcvaEventFile {
  return validateData(label, NcvaEventFileSchema, raw);
}
