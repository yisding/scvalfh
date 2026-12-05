/**
 * The read API for data/commitments.json — which players on this build's varsity rosters a public page says have
 * committed to play a sport in college (their own sport or any other), and those colleges with the team in each
 * sport a player here committed to (SPEC §1.1j3, DESIGN §21).
 *
 * The file is research, written by hand and checked twice; no script rebuilds it (see lib/players/commits-schema.ts),
 * and `pnpm build-players` only keeps it keyed.
 * It is one file for every build: a commitment is filed under its person's registry id, and this module serves the
 * commitments of the people this build's varsity rows are this season (data/<sport>/player-index.json,
 * lib/players/player-index.ts), named as those rows are. A person on no varsity row of this build (she graduated,
 * or plays another sport) is kept in the file and shown nowhere here. It is imported so the build bundles it, for
 * the reason lib/players/rosters.ts gives: a Worker has no project filesystem. It is validated once at module
 * scope — the schema, then the join to the rosters the schema cannot see — so a bad file fails at import time
 * rather than half-way through a render. There is no env override, for lib/players/clubs.ts' reason: nothing
 * else writes the file, and the tests that need a bad one build it in memory and pass it to `loadCommits`.
 *
 * The join, on team slug + MaxPreps athleteId (a listed row's: listedPlayerKey), is against the MERGED rosters
 * (`getAllEnrichedRosters`), so the checks see the grade and level a reader sees. Every commitment
 * must:
 *   1. join to a row of that team (the person's varsity row: the overlay's `level` keeps JV rows out)
 *   2. agree with every class year a source states: with the row's grade when it has one, else
 *      with each other, and be a class a high school roster of the season can hold (a player with
 *      no grade anywhere still gets one class year, or none)
 * Steps 1-2 for a row with a grade are lib/players/roster-join.ts, shared with lib/players/clubs.ts; only the
 * no-grade half of step 2 is this module's, because /commits groups players by class year (commitClassOf) and a
 * club page shows none.
 *
 * A roster refetch can break a commitment that held when it was written, as it can a club tie: `pnpm
 * fetch-rosters` changes a committed player's grade. That is roster drift (lib/players/roster-drift.ts): the
 * commitment is left out of what this module serves and reported (`pnpm roster-drift`, a warning on the
 * refresh's run page), and the file keeps it. Re-check that commitment's sources, then edit or drop it by hand.
 * Never prune it automatically.
 */
import bundled from '../../data/commitments.json';
import { validateData } from '../data-file';
import {
  COLLEGE_DIVISIONS,
  CommitsFileSchema,
  type College,
  type CollegeProgram,
  type Commitment,
  type CommitsFile,
  type CommitsView,
} from './commits-schema';
import { goneFrom, homeRow } from './player-index';
import { SPORT_ID } from '../sports/current';
import { reportDrift } from './roster-drift';
import { joinToRoster, playerKey } from './roster-join';
import {
  classOf,
  effectiveClassOf,
  getAllEnrichedRosters,
  getRosters,
  listedPlayerKey,
  withListedRows,
  type MergedPlayer,
  type MergedTeamRoster,
} from './rosters';
import { getTeamBySlug } from '../teams';
import type { TeamSlug } from '../types';


export type {
  College,
  CollegeDivision,
  CollegeProgram,
  CollegeSource,
  CommitConfidence,
  CommitSource,
  CommitSourceKind,
  CommitSport,
  CommitStatus,
  Commitment,
  CommitRound,
  CommitsFile,
  CommitsView,
  PersonCommitment,
} from './commits-schema';

/**
 * Parse `raw` against the contract, then check the join the schema cannot see (see the header).
 * Throws on the first failure: a schema failure lists the first ten issues with their paths, a
 * join failure reads `commits: <team> / <player> (<college>): <what>`. Runs once at module scope on
 * the bundled file; the tests call it on files built in memory.
 */
export function loadCommits(
  raw: unknown,
  teams: readonly MergedTeamRoster[] = getAllEnrichedRosters(),
  season: string = getRosters().season,
): CommitsView {
  return loadAndJoin(raw, teams, season).file;
}

/**
 * The file as this build's pages read it: its round's record, the commitments of the people on its varsity rows
 * (named as their rows are), and the colleges those name, each with only the programs they name.
 */
function viewOf(file: CommitsFile, teams: readonly MergedTeamRoster[], season: string): CommitsView {
  const named = new Map(teams.flatMap((t) => t.players.flatMap((p) => (p.athleteId === null ? [] : [[playerKey(t.slug, p.athleteId), p.fullName] as const]))));
  const commitments: Commitment[] = file.commitments.flatMap(({ name, playerId, ...c }) => {
    const home = homeRow(playerId);
    // Her varsity row: a MaxPreps one, or her row of a school's own varsity list (otherRosters `listed`), keyed as
    // that row is (listedPlayerKey) while the team page shows the list.
    const row = home !== null && home.level === 'varsity' ? home : null;
    if (!row) {
      // On a row this season that no source lists any more (a coach dropped it): roster drift, kept and reported.
      const team = home === null ? goneFrom(playerId) : null;
      if (team !== null) {
        reportDrift({ file: 'commitments', teamSlug: team, who: `${name} (${c.college})`, key: playerId, what: 'no roster row lists this player any more', leftOut: 'record' });
      }
      return [];
    }
    if (row.athleteId === null) return [{ teamSlug: row.team, athleteId: listedPlayerKey(row.name), playerId, fullName: row.name, ...c }];
    return [{ teamSlug: row.team, athleteId: row.athleteId, playerId, fullName: named.get(playerKey(row.team, row.athleteId)) ?? name, ...c }];
  });
  const programs = new Set(commitments.map((c) => `${c.college} ${c.sport}`));
  const colleges = file.colleges
    .filter((c) => commitments.some((x) => x.college === c.slug))
    .map((c) => ({ ...c, programs: c.programs.filter((p) => programs.has(`${c.slug} ${p.sport}`)) }));
  const round = file.rounds[SPORT_ID] ?? { builtBy: 'Nothing: no round has looked for this build\'s players\' commitments.', capturedAt: file.capturedAt, notes: [] };
  return { ...round, season, colleges, commitments };
}

/** loadCommits, plus the merged row each committed player joined to, by `playerKey`. */
function loadAndJoin(
  raw: unknown,
  teams: readonly MergedTeamRoster[],
  season: string,
): { file: CommitsView; rows: Map<string, MergedPlayer> } {
  const file = viewOf(validateData('commitments', CommitsFileSchema, raw), teams, season);
  // A commitment the roster no longer supports is left out of the file this module serves (lib/players/roster-drift.ts).
  // A listed player's commitment joins her listed row: once MaxPreps lists the team, that row is gone, her home row
  // is her MaxPreps one, and the commitment follows it.
  const { rows, joined } = joinToRoster(file.commitments, withListedRows(teams), season, {
    label: 'commitments',
    noun: 'commitments',
    subject: (c) => c.college,
  });
  // Step 3 for a row with no grade (lib/players/roster-join.ts checked the rest): the sources must settle
  // on one class year a high school roster of the season can hold, which commitClassOf shows. It reads the
  // row's grade, which a refresh can take away (or a rosterBehind correction with it), so a commitment that
  // fails it is roster drift too: left out and reported, not thrown.
  file.commitments = joined.filter((c) => {
    if (rows.get(playerKey(c.teamSlug, c.athleteId))!.grade !== null) return true;
    const stated = [...new Set(c.sources.flatMap((s) => (s.statedClassYear === null ? [] : [s.statedClassYear])))];
    const why =
      stated.length > 1 ? `sources disagree on the class year (${stated.join(', ')}) and the roster has no grade`
      // A roster row is a 9th- to 12th-grader: any other class year is a graduate, or someone else.
      : stated.length === 1 && (stated[0] < classOf(season, 12) || stated[0] > classOf(season, 9)) ? `a source says class of ${stated[0]}, not a class on a ${season} high school roster`
      : null;
    if (why === null) return true;
    reportDrift({ file: 'commitments', teamSlug: c.teamSlug, who: `${c.fullName} (${c.college})`, key: c.playerId ?? c.athleteId, what: why, leftOut: 'record' });
    rows.delete(playerKey(c.teamSlug, c.athleteId));
    return false;
  });
  return { file, rows };
}

const SEASON = getRosters().season;
/** The file, and the merged roster row each committed player joined to at load time, by `playerKey`. */
const { file, rows: ROW_BY_PLAYER } = loadAndJoin(bundled, getAllEnrichedRosters(), SEASON);

/**
 * The merged roster row a commitment joined to at load time: the name, grade and level the team
 * page shows. Every commitment has one (loadCommits checked), so this throws only for a team and
 * athleteId no commitment names.
 */
export function getCommittedPlayer(c: Pick<Commitment, 'teamSlug' | 'athleteId'>): MergedPlayer {
  const row = ROW_BY_PLAYER.get(playerKey(c.teamSlug, c.athleteId));
  if (!row) throw new Error(`lib/players/commits.ts: no roster row for ${c.teamSlug} / ${c.athleteId}`);
  return row;
}

/**
 * The class a committed player graduates with: the roster grade's (MaxPreps', else the overlay's, or
 * the corrected grade where the overlay records MaxPreps' roster shows last season's — lib/players/rosters.ts
 * effectiveClassOf), else the one class year the sources state (loadCommits checked they agree), else null.
 * `row` is the merged row the commitment joined to; the tests pass one built in memory.
 */
export function commitClassOf(
  c: Commitment,
  row: Pick<MergedPlayer, 'grade' | 'conflicts'> = getCommittedPlayer(c),
): number | null {
  const cls = effectiveClassOf(SEASON, row);
  if (cls !== null) return cls;
  return c.sources.find((s) => s.statedClassYear !== null)?.statedClassYear ?? null;
}

/** The name a college goes by on this site: its short name when it has one ("Stanford"), else its name. */
export function collegeDisplayName(college: Pick<College, 'name' | 'shortName'>): string {
  return college.shortName ?? college.name;
}

const BY_SLUG = new Map<string, College>(file.colleges.map((c) => [c.slug, c]));
const BY_COLLEGE = new Map<string, Commitment[]>(file.colleges.map((c) => [c.slug, []]));
const BY_PLAYER = new Map<string, Commitment>();
for (const c of file.commitments) {
  BY_COLLEGE.get(c.college)!.push(c);
  BY_PLAYER.set(playerKey(c.teamSlug, c.athleteId), c);
}

const schoolName = (slug: string) => getTeamBySlug(slug)?.name ?? slug;
const sortName = (p: MergedPlayer) => p.lastName ?? p.fullName;

/**
 * Display order (DESIGN §21.1): the earliest class first (class year unknown last), then school,
 * then the roster's own name order (lib/players/rosters.ts sortedPlayers' byName). /commits, and the order
 * a college's players are named in.
 */
const ORDERED: readonly Commitment[] = [...file.commitments]
  .map((c) => ({ c, cls: commitClassOf(c), school: schoolName(c.teamSlug), p: getCommittedPlayer(c) }))
  .sort(
    (x, y) =>
      (x.cls ?? Number.POSITIVE_INFINITY) - (y.cls ?? Number.POSITIVE_INFINITY) ||
      x.school.localeCompare(y.school) ||
      sortName(x.p).localeCompare(sortName(y.p)) ||
      x.p.fullName.localeCompare(y.p.fullName),
  )
  .map(({ c }) => c);

/** A college's highest level across its programs: the index in COLLEGE_DIVISIONS (0 = Division I). */
const topLevel = (college: College) => Math.min(...college.programs.map((p) => COLLEGE_DIVISIONS.indexOf(p.division)));

/**
 * Colleges in display order: the most committed players first, then the highest level of any of its
 * programs here (Division I first), then display name.
 */
const COLLEGES_ORDERED: readonly College[] = [...file.colleges].sort(
  (a, b) =>
    BY_COLLEGE.get(b.slug)!.length - BY_COLLEGE.get(a.slug)!.length ||
    topLevel(a) - topLevel(b) ||
    collegeDisplayName(a).localeCompare(collegeDisplayName(b)),
);

/** The file as this build's pages read it: its round's capturedAt, notes and builtBy, and its players' records. */
export function getCommitsFile(): CommitsView {
  return file;
}

/**
 * The last day anything /commits shows was checked: the research date (`capturedAt`) or, when later,
 * a college record's `checkedOn` (the college facts were read after the commitments). YYYY-MM-DD.
 * The sitemap's `lastModified` for /commits, so the page never claims to predate what it shows.
 */
export function getCommitsLastChecked(): string {
  return [file.capturedAt, ...file.colleges.map((c) => c.checkedOn)].sort().at(-1)!;
}

/** Every commitment, in display order (DESIGN §21.1). */
export function getCommitments(): readonly Commitment[] {
  return ORDERED;
}

/** Every college, in display order: most players, then division, then name. */
export function getColleges(): readonly College[] {
  return COLLEGES_ORDERED;
}

export function getCollege(slug: string): College | undefined {
  return BY_SLUG.get(slug);
}

/**
 * The college team a commitment is to: its college's program in the commitment's sport, which
 * carries the level and conference of that sport. Every commitment has one (the schema checked).
 */
export function commitProgram(c: Pick<Commitment, 'college' | 'sport'>): { college: College; program: CollegeProgram } {
  const college = BY_SLUG.get(c.college);
  const program = college?.programs.find((p) => p.sport === c.sport);
  if (!college || !program) throw new Error(`lib/players/commits.ts: no ${c.sport} program at ${c.college}`);
  return { college, program };
}

/** The commitments to one college, in display order; [] for an unknown slug. */
export function getCollegeCommitments(slug: string): readonly Commitment[] {
  return ORDERED.filter((c) => c.college === slug);
}

/** Every commitment of one team's players, in display order. */
export function getTeamCommitments(teamSlug: TeamSlug): readonly Commitment[] {
  return ORDERED.filter((c) => c.teamSlug === teamSlug);
}

/** One player's commitment, or null for a player no source says has committed — most rows. */
export function getPlayerCommitment(teamSlug: TeamSlug, athleteId: string): Commitment | null {
  return BY_PLAYER.get(playerKey(teamSlug, athleteId)) ?? null;
}
