/**
 * One player on a squad, as the pages read the row: a line of data/<sport>/team-rosters.json
 * (src/domain/players/team-rosters-schema.ts) with each value tagged with where it was read, the sources that disagree
 * with it, and the player's recruiting pages. src/store/players/rosters.ts builds every squad's rows from the file.
 */

import { nicknameInQuotes } from '../names/nickname-quotes';
import { GRADE_CLASSES } from './class-years';
import type { PlayerProfile } from './player-profile';
import { CONFLICT_KINDS } from './roster-overlay-schema';
import type { Cite, LineConflict, RosterLine, RosterListSource, SquadLevel } from './team-rosters-schema';
import type { Squad, SquadList } from './team-rosters-schema';

/**
 * The kinds of page a value or a disagreement cites: the overlay's kinds, and MaxPreps' own roster pages as the other
 * list (its varsity page, and its freshman page on a freshman row; its JV page is the overlay's `maxpreps-jv`).
 * `placement`: on a list put together here (`assembledHere`), the page that places a player on the team and spells
 * her so (a game story, last season's roster). It backs a name only.
 */
export type RowSourceKind = (typeof CONFLICT_KINDS)[number] | 'maxpreps-roster' | 'maxpreps-freshman' | 'placement';

/** A page other than the squad's list of record that a row's value was read from. */
export interface RowSource {
  kind: RowSourceKind;
  /** The page; null for a school's list no public page carries. */
  source: string | null;
  /** true for a grade worked out from a class year on another season. */
  derived: boolean;
  /** true for a value shown in place of the list of record's own (a grade the list is a season behind on). */
  preferred: boolean;
}

/** Where a row's value came from: the squad's list of record, another page, or nowhere (a blank). */
export type FieldProvenance = 'list' | RowSource | null;

/** A source that says something else than the row shows. */
export interface RowConflict {
  field: 'jersey' | 'grade' | 'position' | 'height';
  /** What the row shows, as text; null when it shows nothing for the field. */
  kept: string | null;
  other: string;
  kind: RowSourceKind;
  source: string | null;
  /**
   * Grade only: `other` is the list of record's own grade, a season behind, and the row shows the grade a person
   * marked as the right one from the page its provenance names.
   */
  listBehind: boolean;
  /**
   * Any field: `other` is the list of record's own value, and the row shows the one a person marked as right
   * from the page its provenance names (the overlay's `preferred`).
   */
  listOverruled: boolean;
  /**
   * The list of record names the player twice, and `other` is what its other row says: a disagreement of the list
   * with itself (Milpitas basketball's MaxPreps roster has one player as #12 and as #20).
   */
  listTwice: boolean;
}

/** One player on a squad, as the pages read the row. */
export interface MergedPlayer {
  /**
   * The row's key within its squad: the person's registry id, or `row:…` for a row that is nobody the registry knows.
   */
  key: string;
  /**
   * The person (data/players.json `id`); null for MaxPreps' unnamed stand-in and a name two players of a list share.
   */
  playerId: string | null;
  /** The MaxPreps roster rows that are this player: what a stat line joins by. [] for a row no MaxPreps row backs. */
  athleteIds: readonly string[];
  /** The first of them, or null. */
  athleteId: string | null;
  careerId: string | null;
  careerProfileId: string | null;
  careerUrl: string | null;
  firstName: string | null;
  lastName: string | null;
  fullName: string;
  /**
   * The name the site shows: `fullName` with her nickname in quotes before her last name
   * (src/domain/names/name-parts.ts), else `fullName` with any nickname it carries in quotes
   * (src/domain/names/nickname-quotes.ts). For display only: every join goes by `fullName`.
   */
  shownName: string;
  /** A string on purpose: "00" and "21/88" occur. */
  jersey: string | null;
  grade: number | null;
  /** "Sr." / "Jr." / "So." / "Fr.", in step with `grade`. */
  gradeClass: (typeof GRADE_CLASSES)[number] | null;
  /** MaxPreps' codes, or a school's own words (`positionsInWords`). */
  positions: string[];
  /** `positions` joined with ", "; null when blank. */
  position: string | null;
  /** true when `positions` are a school list's own words ("Midfield", "Winger/Striker"), not MaxPreps' codes. */
  positionsInWords: boolean;
  height: string | null;
  heightInches: number | null;
  isCaptain: boolean;
  /** As another source spells the name, when a person recorded it. */
  sourceName: string | null;
  /**
   * The list of record's own name for the row where the row shows another: a spelling other than the official
   * name, or MaxPreps' stand-in ("Player #11") where a source named the player; null otherwise.
   */
  listedAs: string | null;
  /** The squad the row is on. */
  level: SquadLevel;
  /**
   * A freshman row only: the school's name for the freshman team the player is on, where it fields two ("Freshman A").
   */
  squadName: string | null;
  provenance: {
    /**
     * null on MaxPreps' "Player #11" stand-in until a source names it, and on an official name no page of the
     * season spells so (decided across seasons, or by a person).
     */
    name: FieldProvenance;
    grade: FieldProvenance;
    positions: FieldProvenance;
    jersey: FieldProvenance;
    height: FieldProvenance;
  };
  /** Sources that disagree with the value shown. */
  conflicts: RowConflict[];
  /** The player's own recruiting pages (NCSA and the like), in data/player-accounts.json's order. */
  profiles: PlayerProfile[];
}

const LIST_SRC: Record<RosterListSource, Record<SquadLevel, Cite['src']>> = {
  maxpreps: { varsity: 'maxpreps-roster', jv: 'maxpreps-jv-roster', freshman: 'maxpreps-freshman-roster' },
  school: { varsity: 'school-roster', jv: 'school-jv-roster', freshman: 'school-freshman-roster' },
};

const KINDS: ReadonlySet<string> = new Set(CONFLICT_KINDS);

/** The kind of page a cite is, as the pages name kinds. */
function kindOf(c: { src: Cite['src']; kind?: string }, where: string): RowSourceKind {
  if (c.src === 'enrichment') {
    if (c.kind === undefined || !KINDS.has(c.kind)) throw new Error(`team-rosters: ${where}: an overlay statement of kind "${c.kind}"`);
    return c.kind as RowSourceKind;
  }
  if (c.src === 'maxpreps-roster') return 'maxpreps-roster';
  if (c.src === 'assembled-roster') return 'placement';
  if (c.src === 'maxpreps-jv-roster') return 'maxpreps-jv';
  if (c.src === 'maxpreps-freshman-roster') return 'maxpreps-freshman';
  if (c.src === 'school-roster' || c.src === 'school-jv-roster' || c.src === 'school-freshman-roster') return 'school-site';
  throw new Error(`team-rosters: ${where}: a value read from ${c.src}`);
}

function inches(height: string | null): number | null {
  const m = height === null ? null : /^(\d)'(\d{1,2})"$/.exec(height);
  return m ? Number(m[1]) * 12 + Number(m[2]) : null;
}

/** One line of a squad as a row, before its profiles. */
export function rowOf(slug: string, level: SquadLevel, record: RosterListSource, l: RosterLine): MergedPlayer {
  const where = `${slug} / ${l.name}`;
  const own = LIST_SRC[record][level];
  // A list put together here is a school list's stand-in (src/ingest/player-registry/school-lists.ts `assembled`): its
  // rows are the list's.
  const isOwn = (src: Cite['src']) => src === own || (record === 'school' && src === 'assembled-roster');
  // Such a list's row is read from its own page, which the row names and links (the Sources line), like a value read
  // elsewhere.
  const placed = (c: Cite) => c.src === 'assembled-roster' && c.url !== undefined;
  const tag = (c: Cite | null): FieldProvenance =>
    c === null
      ? null
      : isOwn(c.src) && !placed(c)
        ? 'list'
        : { kind: kindOf(c, where), source: c.url ?? null, derived: c.derived === true, preferred: c.preferred === true };
  const conflict = (c: LineConflict): RowConflict => ({
    field: c.field === 'positions' ? 'position' : c.field,
    kept: c.kept,
    other: c.other,
    kind: kindOf(c, where),
    source: c.url ?? null,
    listBehind: c.listBehind === true,
    listOverruled: c.listOverruled === true,
    listTwice: isOwn(c.src) && c.listBehind !== true && c.listOverruled !== true,
  });
  return {
    key: l.key,
    playerId: l.playerId,
    athleteIds: l.maxpreps?.athleteIds ?? [],
    athleteId: l.maxpreps?.athleteIds[0] ?? null,
    careerId: l.maxpreps?.careerId ?? null,
    careerProfileId: l.maxpreps?.careerProfileId ?? null,
    careerUrl: l.maxpreps?.careerUrl ?? null,
    firstName: l.firstName,
    lastName: l.lastName,
    fullName: l.name,
    shownName: l.shownName ?? nicknameInQuotes(l.name),
    jersey: l.jersey,
    grade: l.grade,
    gradeClass: l.grade === null ? null : GRADE_CLASSES[l.grade - 9],
    positions: [...l.positions],
    position: l.positions.length ? l.positions.join(', ') : null,
    positionsInWords: l.from.positions?.src === 'school-roster' || l.from.positions?.src === 'school-jv-roster' || l.from.positions?.src === 'school-freshman-roster',
    height: l.height,
    heightInches: inches(l.height),
    isCaptain: l.captain,
    sourceName: l.alsoSpelled,
    listedAs: l.listedAs,
    level,
    squadName: l.squadName ?? null,
    provenance: { name: tag(l.from.name), grade: tag(l.from.grade), positions: tag(l.from.positions), jersey: tag(l.from.jersey), height: tag(l.from.height) },
    conflicts: l.conflicts.map(conflict),
    profiles: [],
  };
}

/**
 * Each name → the one name its rows show, where that is another; a name two of its rows show two ways is left as it
 * is. `row` says which rows are one: on a team, a player's (`playerId`), so a spelling two players of the team share
 * names neither of them, even where they show it alike; across teams, any rows that show one name.
 */
export function shownByName(rows: Iterable<{ name: string; row: string; shown: string }>): ReadonlyMap<string, string> {
  const seen = new Map<string, Map<string, string>>();
  for (const { name, row, shown } of rows) seen.set(name, (seen.get(name) ?? new Map()).set(row, shown));
  return new Map(
    [...seen].flatMap(([name, byRow]) => {
      const shown = new Set(byRow.values());
      return byRow.size === 1 && !shown.has(name) ? [[name, [...shown][0]] as const] : [];
    }),
  );
}

/**
 * Display order: by jersey number when at least half the roster has one (numeric part first, so
 * "00" < "1" < "21/88", and "#4" is 4; blanks last), otherwise by last name. The file keeps the list of record's own
 * order.
 */
export function sortedPlayers<P extends Pick<MergedPlayer, 'jersey' | 'lastName' | 'fullName'>>(team: { players: readonly P[] }): P[] {
  const players = [...team.players];
  const numbered = players.filter((p) => p.jersey !== null).length;
  const byName = (a: P, b: P) =>
    (a.lastName ?? a.fullName).localeCompare(b.lastName ?? b.fullName) ||
    a.fullName.localeCompare(b.fullName);
  if (numbered * 2 < players.length) return players.sort(byName);
  const num = (j: string | null) => {
    const m = j === null ? null : /^#?\s*(\d+)/.exec(j);
    return m ? Number(m[1]) : Number.POSITIVE_INFINITY;
  };
  return players.sort(
    (a, b) => num(a.jersey) - num(b.jersey) || (a.jersey ?? '').localeCompare(b.jersey ?? '') || byName(a, b),
  );
}

/** One MaxPreps or school list of a squad, as a page names it. */
export type RosterList = SquadList;

/** A team's squad at one level, as the pages read it. */
export interface TeamSquad {
  /** The list that says who is on the squad; null when no list names anybody. */
  record: RosterListSource | null;
  /** 'curated' when a person chose the list (rosters-enrichment.json `listOfRecord`). */
  chosenBy: Squad['chosenBy'];
  /** Every list known for the squad, the list of record first. */
  lists: readonly RosterList[];
  /** The players, in the list of record's own order. */
  players: MergedPlayer[];
  /** Players the list of record names who are left off because they are on the team's other squad. */
  elsewhere: number;
}
