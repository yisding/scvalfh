/**
 * The builder behind data/<sport>/team-rosters.json (src/domain/players/team-rosters-schema.ts): the registry and the
 * lists in, each team's varsity and JV squad out, and its freshman squad where the build covers that level.
 *
 * Pure. It is handed the registry it should place people by, MaxPreps' roster files, the overlay and the
 * schools' JV and freshman lists, each already parsed, and returns the file. It reads nothing itself, so it runs the same on
 * three made-up rows as on the committed data (tests/ingest/player-registry/team-rosters-build.test.ts).
 *
 * WHO IS ON A SQUAD. Each squad has up to two lists: MaxPreps' roster page for the level, and the school's own
 * list. One of them is the list of record, and its rows, in its order, are the squad:
 *
 *   varsity   MaxPreps' page when it lists anyone at the level, else the school's list
 *   JV        whichever list names more players once those on the varsity squad are taken out, and the
 *             school's on a tie (neither source is reliably the fuller one; src/store/levels/jv-rosters.ts)
 *   freshman  the JV rule, once those on the varsity and JV squads are taken out. A school that fields two
 *             freshman teams has one list per team (Mitty's "Freshman A" and "Freshman B"): they are read as
 *             one list, each line naming its team (`squadName`). A build with neither freshman file (the fall
 *             sports) has no freshman squad.
 *
 * unless a person has said which list is the better one for that team (the overlay's `listOfRecord`), which
 * decides when that list names anybody. A row of MaxPreps' varsity page that a school source says is JV (the
 * overlay's `level`) is not a varsity row: such a page carries the whole program. A JV row whose player is on
 * the varsity squad is left off the JV squad, and counted: such a JV page carries the whole program too, and a
 * player on both lists may be a swing player or a copy, which nothing published tells apart.
 *
 * WHO A ROW IS. The registry says (data/players.json): a MaxPreps row by its athlete id, a school list's row by
 * its name on that team's lists at that level. Rows of one list that are one person are one line (Hollister's
 * roster, which MaxPreps lists twice). A row the registry knows nobody for is a line of its own, shown as the
 * list gives it: MaxPreps' "Player #11" stand-in, and a name two rows of one school list share under two
 * numbers, which names neither of them.
 *
 * WHAT A LINE SHOWS. The person's official name (data/players.json `name`), as every page of the site shows her;
 * where the list of record spells her otherwise, its spelling is the line's `listedAs`. For each of number,
 * grade, positions and height, the first of these that states it:
 *
 *   1. the list of record's own row (rows, for a player it lists twice)
 *   2. what a person recorded from another public page (the overlay's fills, as the registry holds them)
 *   3. the other list's row for the same player
 *
 * Every later statement that says something else is kept as a conflict, and so is each disagreement a person
 * recorded (the overlay's `conflicts`), unless the line now shows that very value: then it is settled, and gone.
 * One statement decides before all three: a grade a person marked as the right one because the page it is on
 * shows the list of record still carries last season's (the overlay's `rosterBehind`). It is shown, as the
 * overlay's, when the list of record's grade is exactly the one below it, and the list's own grade becomes the
 * conflict (`listBehind`). Where a school's list of record gives no grade, the grade shown is MaxPreps' roster's,
 * and the same holds of it (since 2026-12-16). Once the list catches up it is settled like any other; if the list moves anywhere
 * else it is an ordinary conflict again, since the page no longer explains what the list shows.
 * A captain is a captain where any list marks one.
 */

import { z } from 'zod';

import { nameKey } from '../../domain/names/name-compare';
import { shownName } from '../../domain/names/name-parts';
import { joinOverlay, overlayPeople } from './overlay-join';
import { isPlaceholderName, isPlaceholderRow } from '../../domain/names/placeholder-name';
import {
  FreshmanSchoolListInput,
  JvSchoolListInput,
  VarsitySchoolListInput,
  freshmanSchoolList,
  jvSchoolList,
  varsitySchoolList,
  type SchoolList,
  type SchoolListLevel,
} from './school-lists';
import type { Observation, Player, PlayersFile, Stint } from './registry-schema';
import type { ObservationSource } from '../../domain/names/observation-sources';
import {
  TEAM_ROSTERS_NOTES,
  TeamRostersFileSchema,
  type Cite,
  type LineConflict,
  type LineField,
  type PublishedTeam,
  type RosterLine,
  type RosterListSource,
  type Squad,
  type SquadLevel,
  type SquadList,
  type TeamRostersFile,
} from '../../domain/players/team-rosters-schema';
import type { SportId } from '../../catalog/sports/current';

const text = z.string().min(1);

// ---------------------------------------------------------------- the lists, loosely

const CaptureRow = z.looseObject({
  athleteId: text.nullable(),
  careerProfileId: text.nullable(),
  careerId: text.nullable(),
  careerUrl: text.nullable().optional(),
  firstName: text.nullable(),
  lastName: text.nullable(),
  fullName: text,
  jersey: text.nullable(),
  grade: z.number().int().min(9).max(12).nullable(),
  positions: z.array(text),
  height: z.string().nullable(),
  isCaptain: z.boolean(),
});
type CaptureRow = z.infer<typeof CaptureRow>;

/** MaxPreps' roster file for one level (data/<sport>/rosters.json, jv-rosters.json, freshman-rosters.json), as far as a squad needs it. */
export const RosterCaptureInput = z.looseObject({
  season: text,
  fetchedAt: text,
  teams: z.array(
    z.looseObject({
      slug: text,
      status: z.enum(['ok', 'empty', 'carried-forward', 'error', 'pending']),
      rosterUrl: text.nullable(),
      fetchedAt: text.nullable(),
      players: z.array(CaptureRow),
    }),
  ),
});
export type RosterCapture = z.infer<typeof RosterCaptureInput>;

const LIST_SOURCE = z.enum(['maxpreps', 'school']);

/** The overlay (data/<sport>/rosters-enrichment.json), as far as a squad needs it: the school's varsity list and a person's choice of list. */
export const RosterOverlayInput = z.looseObject({
  season: text,
  capturedAt: text.optional(),
  teams: z.array(
    z.looseObject({
      slug: text,
      otherRosters: VarsitySchoolListInput.optional(),
      listOfRecord: z.looseObject({ varsity: LIST_SOURCE.optional(), jv: LIST_SOURCE.optional(), basis: text }).optional(),
      players: z.array(
        z.looseObject({
          athleteId: text,
          playerId: text.optional(),
          fullName: text,
          level: z.enum(['varsity', 'jv']).nullable(),
          name: z.looseObject({ value: z.string() }).nullable().optional(),
          conflicts: z
            .array(z.looseObject({ field: z.string().optional(), kept: z.string().nullable().optional(), other: z.string().optional(), rosterBehind: z.boolean().optional(), preferred: z.boolean().optional() }))
            .optional(),
        }),
      ),
    }),
  ),
});
export type RosterOverlay = z.infer<typeof RosterOverlayInput>;

/** The schools' own JV lists (data/<sport>/jv-rosters-school-sites.json), as far as a squad needs them. */
export const SchoolJvListsInput = z.looseObject({ teams: z.array(JvSchoolListInput) });
export type SchoolJvLists = z.infer<typeof SchoolJvListsInput>;

/** The schools' own freshman lists (data/<sport>/freshman-rosters-school-sites.json), as far as a squad needs them. */
export const SchoolFreshmanListsInput = z.looseObject({ teams: z.array(FreshmanSchoolListInput) });
export type SchoolFreshmanLists = z.infer<typeof SchoolFreshmanListsInput>;

export interface TeamRostersInput {
  sport: SportId;
  builtBy: string;
  registry: PlayersFile | null;
  rosters: RosterCapture;
  jvRosters: RosterCapture | null;
  overlay: RosterOverlay | null;
  schoolJvLists: SchoolJvLists | null;
  /** MaxPreps' freshman roster pages; absent or null in a build that reads none. */
  freshmanRosters?: RosterCapture | null;
  /** The schools' own freshman lists; absent or null in a build that has none. */
  schoolFreshmanLists?: SchoolFreshmanLists | null;
}

export interface TeamRostersBuildOptions {
  /** Told of what the build could not honour: a `listOfRecord` naming a list that names nobody. */
  onWarning?: (line: string) => void;
}

// ---------------------------------------------------------------- rows

const HEIGHT = /^\d'\d{1,2}"$/;

const PAGE_SRC: Record<RosterListSource, Record<SquadLevel, ObservationSource>> = {
  maxpreps: { varsity: 'maxpreps-roster', jv: 'maxpreps-jv-roster', freshman: 'maxpreps-freshman-roster' },
  school: { varsity: 'school-roster', jv: 'school-jv-roster', freshman: 'school-freshman-roster' },
};

/** The registry's player and stint a row belongs to. */
interface Placed {
  player: Player;
  stint: Stint;
}

/** One row of one list, in the one shape the lines are built from. */
interface ListRow {
  source: RosterListSource;
  /** `row:` and this is the key of a row that is nobody's: the list, the level and the row's own id or place. */
  rowKey: string;
  name: string;
  firstName: string | null;
  lastName: string | null;
  jersey: string | null;
  grade: number | null;
  positions: string[];
  height: string | null;
  captain: boolean;
  /** MaxPreps' ids for the row; null for a school list's row. */
  maxpreps: { athleteId: string | null; careerId: string | null; careerProfileId: string | null; careerUrl: string | null } | null;
  /** MaxPreps' stand-in for a bare number ("Player #11"), which names nobody. */
  placeholder: boolean;
  placed: Placed | null;
  /** A school's freshman list only: the name of the team it is of, where the school fields more than one. */
  squadName?: string;
  /** A list put together here only: the page that places this player (src/ingest/player-registry/school-lists.ts SchoolListRow `url`). */
  url?: string | null;
}

function fromCapture(row: CaptureRow, level: SquadLevel, placed: Placed | null): ListRow {
  return {
    source: 'maxpreps',
    rowKey: `maxpreps:${level}:${row.athleteId ?? nameKey(row.fullName)}`,
    name: row.fullName,
    firstName: row.firstName,
    lastName: row.lastName,
    jersey: row.jersey,
    grade: row.grade,
    positions: [...row.positions],
    height: row.height !== null && HEIGHT.test(row.height) ? row.height : null,
    captain: row.isCaptain,
    maxpreps: { athleteId: row.athleteId, careerId: row.careerId, careerProfileId: row.careerProfileId, careerUrl: row.careerUrl ?? null },
    placeholder: isPlaceholderRow(row) || isPlaceholderName(row.fullName.replace(/^null\s+/, '')),
    placed,
  };
}

/** The last word of a name, for a list that gives no last name; null for a one-word name. */
function lastWord(name: string): string | null {
  const words = name.trim().split(/\s+/);
  return words.length > 1 ? words[words.length - 1] : null;
}

/**
 * A name's first and last names: the list's last name where the name ends in it ("Jingyi" / "Wang" for
 * "Jingyi Wang"), else the first word and the rest ("Jimena" / "Casarrubias Diaz").
 */
function splitName(name: string, listLast: string | null): { firstName: string | null; lastName: string | null } {
  const words = name.trim().split(/\s+/);
  const n = listLast === null ? 0 : listLast.trim().split(/\s+/).length;
  if (listLast !== null && n > 0 && n < words.length && nameKey(words.slice(-n).join(' ')) === nameKey(listLast)) {
    return { firstName: words.slice(0, -n).join(' '), lastName: words.slice(-n).join(' ') };
  }
  return { firstName: words[0], lastName: words.length > 1 ? words.slice(1).join(' ') : null };
}

// ---------------------------------------------------------------- who a row is

/** The registry's people of one sport and season, by the keys a list's row has. */
interface People {
  /** `<team> <athleteId>` → the stint a MaxPreps row was read into. */
  byAthlete: Map<string, Placed>;
  /** `<team> <level> <nameKey>` → the one stint that name is on at that level; null when two people answer to it. */
  byName: Map<string, Placed | null>;
}

/** The pages that list a squad: MaxPreps' roster page and the school's own list, at each level. */
const ROSTER_PAGES: ReadonlySet<ObservationSource> = new Set([
  'maxpreps-roster',
  'maxpreps-jv-roster',
  'maxpreps-freshman-roster',
  'school-roster',
  'school-jv-roster',
  'school-freshman-roster',
  'assembled-roster',
]);

const ROSTER_SOURCES: ReadonlySet<ObservationSource> = new Set([...ROSTER_PAGES, 'enrichment']);

function peopleOf(registry: PlayersFile | null, sport: SportId, season: string): People {
  const byAthlete = new Map<string, Placed>();
  const byName = new Map<string, Placed | null>();
  for (const player of registry?.players ?? []) {
    for (const stint of player.stints) {
      // A stint no source lists any more is a row somebody else's now, or nobody's.
      if (stint.sport !== sport || stint.season !== season || stint.gone || stint.level === 'club') continue;
      const placed = { player, stint };
      for (const o of stint.observations) {
        if (o.athleteId) byAthlete.set(`${stint.team} ${o.athleteId}`, placed);
        if (o.name === undefined || !ROSTER_SOURCES.has(o.src)) continue;
        const key = nameKey(o.name);
        if (key === '') continue;
        const k = `${stint.team} ${stint.level} ${key}`;
        const had = byName.get(k);
        byName.set(k, had === undefined || (had !== null && had.player.id === player.id) ? placed : null);
      }
    }
  }
  return { byAthlete, byName };
}

// ---------------------------------------------------------------- a line

/** What a statement says for one field, as text; undefined when it does not state it. */
function said(o: Observation, field: LineField): string | undefined {
  if (field === 'grade') return o.grade === undefined ? undefined : String(o.grade);
  if (field === 'positions') return o.positions === undefined ? undefined : o.positions.join(', ');
  if (field === 'height') return o.height !== undefined && HEIGHT.test(o.height) ? o.height : undefined;
  return o.jersey;
}

function citeOf(o: Observation): Cite {
  return { src: o.src, ...(o.kind ? { kind: o.kind } : {}), ...(o.url ? { url: o.url } : {}), ...(o.derived ? { derived: true as const } : {}) };
}

interface ListInfo {
  source: RosterListSource;
  url: string | null;
  /** A list this site put together (src/ingest/player-registry/school-lists.ts `assembled`): its rows are `assembled-roster`'s. */
  assembled?: boolean;
}

/** The source a list's rows are read as. */
function srcOf(info: ListInfo, level: SquadLevel): ObservationSource {
  return info.assembled === true ? 'assembled-roster' : PAGE_SRC[info.source][level];
}

/** One line from the rows of the list of record that are one person (or the one row that is nobody's). */
function lineOf(rows: readonly ListRow[], level: SquadLevel, record: ListInfo, other: ListInfo | null, mpRows: ReadonlyMap<string, CaptureRow>, team: string): RosterLine {
  const first = rows[0];
  const placed = first.placed;
  const recordSrc = srcOf(record, level);
  // A list put together here cites, for each player, the page that places her; a school's own list, its one page.
  const recordUrl = record.assembled === true ? (first.url ?? record.url) : record.url;
  const recordCite: Cite = { src: recordSrc, ...(record.source === 'school' && recordUrl ? { url: recordUrl } : {}) };
  const otherSrc = other ? srcOf(other, level) : null;
  const observations = placed?.stint.observations ?? [];

  // ---- the name
  let name = first.name;
  let firstName = first.firstName;
  let lastName = first.lastName;
  let nameFrom: Cite | null = recordCite;
  let listedAs: string | null = null;
  if (first.placeholder) {
    // MaxPreps' stand-in names nobody; the overlay's name for it is the registry's name for the stint.
    const named = placed ? observations.find((o) => o.src === 'enrichment' && o.name !== undefined && o.kind !== undefined && o.rejected !== true) : undefined;
    if (named?.name !== undefined) {
      name = named.name;
      const words = name.trim().split(/\s+/);
      firstName = words[0];
      lastName = words.length > 1 ? words.slice(1).join(' ') : null;
      nameFrom = citeOf(named);
      listedAs = first.name;
    } else {
      nameFrom = null;
    }
  }
  // The person's official name (data/players.json `name`: what data/player-identity.json decides, else the fullest
  // spelling of any source, src/domain/names/official-name.ts), wherever the list spells her otherwise: one person is
  // one name on every page. The list's own spelling stays as `listedAs`, what a stat line filed under it joins by.
  const official = placed?.player.name;
  // A stand-in nobody named takes it too: the registry knows who wears the number.
  if (official !== undefined && (nameFrom !== null || first.placeholder) && official !== name && !isPlaceholderName(official)) {
    if (listedAs === null) listedAs = first.name;
    // Where a page of this season spells it so, the name is read from there; a name decided across seasons or by
    // a person, which no page of the season gives, is the registry's own, and so is a spelling the overlay
    // records with no page (its sourceName).
    // Any roster page of the season counts, not only this squad's other list: a row the overlay moves to JV keeps
    // the varsity page it was read from…
    // A list put together here is no page of its own: its spelling is copied from the page that places the player,
    // a page of no kind the pages can name, so where it is not the list of record it cites nothing (Codex on #383:
    // the day MaxPreps lists the team, its line would otherwise cite `assembled-roster` beside a MaxPreps record).
    const page = (o: Observation) =>
      o.src === 'enrichment' ? o.kind !== undefined : ROSTER_PAGES.has(o.src) && o.src !== recordSrc && o.src !== 'assembled-roster';
    // …and any of the season's squads: a varsity row the list writes "Piper M" reads her name off the JV page
    // that writes it whole.
    const here = placed?.stint;
    const season = (placed?.player.stints ?? []).filter((s) => s !== here && s.sport === here?.sport && s.team === here.team && s.season === here.season);
    const spelledSo = [observations, ...season.map((s) => s.observations)]
      .flat()
      .find((o) => o.name === official && o.rejected !== true && page(o));
    nameFrom = spelledSo === undefined ? null : { ...citeOf(spelledSo), ...(spelledSo.src === otherSrc && other?.url ? { url: other.url } : {}) };
    ({ firstName, lastName } = splitName(official, lastName));
    name = official;
  }
  // The person's name is the site's own, part by part (src/domain/names/name-parts.ts): its first and last names are hers.
  if (placed && name === placed.player.name && placed.player.nameParts.last !== null) {
    const parts = placed.player.nameParts;
    firstName = [parts.first, parts.middle].filter((w) => w !== null).join(' ');
    lastName = parts.last;
  }
  if (lastName === null && record.source === 'school') lastName = lastWord(name);
  // Another source's spelling, as a person recorded it (the overlay's sourceName: a statement of a name and nothing else).
  const alsoSpelled = observations.find((o) => o.src === 'enrichment' && o.kind === undefined && o.name !== undefined && o.name !== name)?.name ?? null;

  // ---- the values: the list of record, the overlay, the other list
  const shown: Record<LineField, string | null> = { jersey: null, grade: null, positions: null, height: null };
  const from: Record<LineField, Cite | null> = { jersey: null, grade: null, positions: null, height: null };
  const positionsOf: { value: string[] } = { value: [] };
  const take = (field: LineField, value: string, cite: Cite, positions?: readonly string[]) => {
    shown[field] = value;
    from[field] = cite;
    if (field === 'positions') positionsOf.value = [...(positions ?? value.split(', '))];
  };
  // A list that names the player twice (Milpitas basketball's MaxPreps roster has one player as #12 and as #20) is
  // one line, with the first row's value for each field; what a later row says differently is a disagreement of
  // the list with itself, kept below like any other, never dropped.
  const laterRows: Array<{ field: LineField; value: string; positions?: readonly string[] }> = [];
  for (const row of rows) {
    const values: Array<{ field: LineField; value: string | null; positions?: readonly string[] }> = [
      { field: 'jersey', value: row.jersey },
      { field: 'grade', value: row.grade === null ? null : String(row.grade) },
      { field: 'positions', value: row.positions.length > 0 ? row.positions.join(', ') : null, positions: row.positions },
      { field: 'height', value: row.height },
    ];
    for (const { field, value, positions } of values) {
      if (value === null) continue;
      if (shown[field] === null) take(field, value, recordCite, positions);
      else if (value !== shown[field]) laterRows.push({ field, value, ...(positions ? { positions } : {}) });
    }
  }
  const fills = observations.filter((o) => o.src === 'enrichment' && o.rejected !== true);
  const otherList = otherSrc === null ? [] : observations.filter((o) => o.src === otherSrc);
  const FIELDS: readonly LineField[] = ['jersey', 'grade', 'positions', 'height'];
  for (const o of [...fills, ...otherList]) {
    for (const field of FIELDS) {
      const value = said(o, field);
      if (value === undefined || shown[field] !== null) continue;
      take(field, value, { ...citeOf(o), ...(o.src !== 'enrichment' && other?.url ? { url: other.url } : {}) }, o.positions);
    }
  }

  // ---- a value a person marked as the right one, shown in place of the list of record's own
  const conflicts: LineConflict[] = [];
  /** The statements shown that way, each with the fields it decided: not disagreements with the line, below. */
  const preferred = new Map<Observation, Set<LineField>>();
  const prefer = (field: LineField, o: Observation, value: string, how: 'listBehind' | 'listOverruled') => {
    const listValue = shown[field] as string;
    const was = from[field];
    take(field, value, { ...citeOf(o), preferred: true }, o.positions);
    preferred.set(o, (preferred.get(o) ?? new Set()).add(field));
    // The list the replaced value came from: the list of record's, or (a grade only) MaxPreps' under a school's list.
    const listCite = was && was.src !== recordSrc ? { src: was.src, ...(was.url ? { url: was.url } : {}) } : { src: recordSrc, ...(recordUrl ? { url: recordUrl } : {}) };
    conflicts.push({ field, kept: value, other: listValue, ...listCite, [how]: true });
  };
  // A grade: the list it came from still shows last season's (the overlay's `rosterBehind`). That is the list of
  // record's, or MaxPreps' own roster of this level where a school's list of record gives no grade (owner,
  // 2026-12-16: Scotts Valley's list names its players without grades, so the grade shown is MaxPreps').
  const behind = observations.find((o) => o.src === 'enrichment' && o.behind === true && o.grade !== undefined);
  const gradeSrc = from.grade?.src;
  const listGrade = gradeSrc === recordSrc || gradeSrc === PAGE_SRC.maxpreps[level] ? Number(shown.grade) : null;
  if (behind?.grade !== undefined && listGrade !== null && behind.grade === listGrade + 1) prefer('grade', behind, String(behind.grade), 'listBehind');
  // Any field: the page is right and the list is not (the overlay's `preferred`), while the list shows a value of its own.
  for (const o of observations) {
    if (o.src !== 'enrichment' || o.preferred !== true) continue;
    for (const field of FIELDS) {
      const value = said(o, field);
      if (value === undefined || value === shown[field] || from[field]?.src !== recordSrc || from[field]?.preferred === true) continue;
      prefer(field, o, value, 'listOverruled');
    }
  }

  // ---- what says something else
  const seen = new Set<string>();
  const disagree = (field: LineField, other: string, cite: Cite) => {
    if (other === shown[field]) return;
    // The list's own value a person's statement replaced (above) is that conflict already, not a second one.
    if (conflicts.some((x) => x.field === field && x.other === other && x.src === cite.src && (x.listBehind === true || x.listOverruled === true))) return;
    const c: LineConflict = { field, kept: shown[field], other, src: cite.src, ...(cite.kind ? { kind: cite.kind } : {}), ...(cite.url ? { url: cite.url } : {}) };
    const k = JSON.stringify(c);
    if (seen.has(k)) return;
    seen.add(k);
    conflicts.push(c);
  };
  for (const { field, value, positions } of laterRows) {
    if (field === 'positions' && !positionsDisagree(positions ?? [], positionsOf.value)) continue;
    disagree(field, value, { src: recordSrc, ...(recordUrl ? { url: recordUrl } : {}) });
  }
  for (const o of observations) {
    // The overlay's statements, a fill the list of record has since given another value for among them, and the other list's.
    const recorded = o.src === 'enrichment';
    const otherRow = otherSrc !== null && o.src === otherSrc;
    if (!recorded && !otherRow) continue;
    for (const field of FIELDS) {
      const value = said(o, field);
      if (value === undefined || preferred.get(o)?.has(field)) continue;
      // Two sources' position words disagree only when they share nothing ("Midfield" and "M" are one position);
      // a disagreement a person recorded is kept as recorded.
      if (o.rejected !== true && field === 'positions' && !positionsDisagree(o.positions ?? [], positionsOf.value)) continue;
      disagree(field, value, { ...citeOf(o), ...(otherRow && other?.url ? { url: other.url } : {}) });
    }
  }

  // ---- the MaxPreps rows that are this line
  const ownIds = rows.flatMap((r) => (r.maxpreps?.athleteId ? [r.maxpreps.athleteId] : []));
  const viaStint = observations.flatMap((o) => ((o.src === 'maxpreps-roster' || o.src === 'maxpreps-jv-roster' || o.src === 'maxpreps-freshman-roster') && o.athleteId ? [o.athleteId] : []));
  const athleteIds = [...new Set(record.source === 'maxpreps' ? ownIds : viaStint)];
  const link = record.source === 'maxpreps' ? first.maxpreps : (athleteIds.map((id) => mpRows.get(`${team} ${id}`)).find((r) => r !== undefined) ?? null);
  const careerIds = [...new Set([link?.careerId ?? null, ...athleteIds.map((id) => mpRows.get(`${team} ${id}`)?.careerId ?? null)].filter((c): c is string => c !== null))];
  const maxpreps =
    athleteIds.length === 0
      ? null
      : { athleteIds, careerIds, careerId: link?.careerId ?? null, careerProfileId: link?.careerProfileId ?? null, careerUrl: link?.careerUrl ?? null };

  const captain = rows.some((r) => r.captain) || otherList.some((o) => o.captain === true);
  const playerId = placed?.player.id ?? null;
  return {
    key: playerId ?? `row:${first.rowKey}`,
    playerId,
    name,
    shownName: placed !== null && name === placed.player.name && shownName(placed.player.nameParts) !== name ? shownName(placed.player.nameParts) : null,
    firstName,
    lastName,
    alsoSpelled,
    listedAs,
    jersey: shown.jersey,
    grade: shown.grade === null ? null : Number(shown.grade),
    positions: positionsOf.value,
    height: shown.height,
    captain,
    ...(first.squadName !== undefined ? { squadName: first.squadName } : {}),
    from: { name: nameFrom, jersey: from.jersey, grade: from.grade, positions: from.positions, height: from.height },
    conflicts,
    maxpreps,
  };
}

/** What a position word means, by what it contains (src/ingest/player-registry/registry-build.ts positionCodes, kept in step by hand). */
const POSITION_RULES: ReadonlyArray<[RegExp, string]> = [
  [/keep|goal|^gk$|^g$|guard|^pg$|^sg$/, 'G'],
  [/mid|^m$|^mf$|^cm$|^dm$|^am$|^cam$|^cdm$/, 'M'],
  [/def|back|sweep|^d$|^cb$|^lb$|^rb$|^fb$/, 'D'],
  [/forw|attack|strik|wing|^f$|^st$|^cf$|^sf$|^pf$|^lw$|^rw$|^w$|^a$/, 'F'],
  [/^cent(er|re)$|^c$/, 'C'],
];

function positionCodes(positions: readonly string[]): Set<string> {
  const out = new Set<string>();
  for (const p of positions) {
    for (const part of p.split(/[/,&]|\bor\b|\band\b/i)) {
      const w = part.trim().toLowerCase();
      if (!w) continue;
      out.add(POSITION_RULES.find(([rule]) => rule.test(w))?.[1] ?? w.toUpperCase());
    }
  }
  return out;
}

function positionsDisagree(a: readonly string[], b: readonly string[]): boolean {
  const x = positionCodes(a);
  const y = positionCodes(b);
  if (x.size === 0 || y.size === 0) return false;
  return ![...x].some((c) => y.has(c));
}

// ---------------------------------------------------------------- a squad

/**
 * A list's rows grouped into its entries: the rows of one person together, in the order each is first met. Of a
 * person's rows the one the line is named and numbered by comes first: the one under her official name (as she
 * spells it, then as it folds), a row that gives a number before one that does not (MaxPreps' copy of a row has
 * none), else the first.
 */
function entriesOf(rows: readonly ListRow[]): ListRow[][] {
  return grouped(rows).map((entry) => {
    if (entry.length < 2) return entry;
    const official = entry[0].placed?.player.name ?? '';
    const rank = (r: ListRow) => (r.name === official ? 0 : nameKey(r.name) === nameKey(official) ? 2 : 4) + (r.jersey !== null ? 0 : 1);
    return entry.map((r, i) => ({ r, i })).sort((a, b) => rank(a.r) - rank(b.r) || a.i - b.i).map((x) => x.r);
  });
}

function grouped(rows: readonly ListRow[]): ListRow[][] {
  const byPerson = new Map<string, ListRow[]>();
  const out: ListRow[][] = [];
  for (const row of rows) {
    const id = row.placed?.player.id;
    const had = id === undefined ? undefined : byPerson.get(id);
    if (had) {
      had.push(row);
      continue;
    }
    const entry = [row];
    if (id !== undefined) byPerson.set(id, entry);
    out.push(entry);
  }
  return out;
}

interface Candidate {
  info: ListInfo;
  readAt: string | null;
  status?: SquadList['status'];
  /** The list's entries for this squad, those on another squad already taken out. */
  entries: ListRow[][];
  /** How many entries were taken out as being on another squad. */
  elsewhere: number;
}

/** The keys an entry can be found on another list by: the person, and each spelling of the name. */
function entryKeys(entry: readonly ListRow[]): string[] {
  const id = entry[0].placed?.player.id;
  return [...(id ? [`p:${id}`] : []), ...entry.map((r) => `n:${nameKey(r.name)}`).filter((k) => k !== 'n:')];
}

function squadOf(
  level: SquadLevel,
  candidates: readonly Candidate[],
  curated: RosterListSource | undefined,
  team: string,
  mpRows: ReadonlyMap<string, CaptureRow>,
  warn: (line: string) => void,
): Squad {
  // A list that names anybody can be the list of record, a JV list whose every player is on the varsity squad
  // included (and a freshman list whose every player is on the varsity or JV squad): the squad is then empty and
  // says why (`elsewhere`), which is not the same as nobody listing it.
  const withPlayers = candidates.filter((c) => c.entries.length + (level !== 'varsity' ? c.elsewhere : 0) > 0);
  const maxpreps = withPlayers.find((c) => c.info.source === 'maxpreps');
  const school = withPlayers.find((c) => c.info.source === 'school');
  const byRule =
    level === 'varsity'
      ? (maxpreps ?? school ?? null)
      : maxpreps && school
        ? school.entries.length >= maxpreps.entries.length
          ? school
          : maxpreps
        : (school ?? maxpreps ?? null);
  const chosen = curated === undefined ? undefined : withPlayers.find((c) => c.info.source === curated);
  if (curated !== undefined && chosen === undefined) warn(`${team}: listOfRecord names the ${curated} list for ${level}, which names nobody: the rule decides`);
  const record = chosen ?? byRule;
  const others = candidates.filter((c) => c !== record);
  const other = others.find((c) => c.entries.length > 0) ?? null;

  const players = record === null ? [] : record.entries.map((rows) => lineOf(rows, level, record.info, other?.info ?? null, mpRows, team));
  const onSquad = new Set(record === null ? [] : record.entries.flatMap(entryKeys));
  const lists: SquadList[] = [...(record ? [record] : []), ...others].map((c) => ({
    source: c.info.source,
    url: c.info.url,
    ...(c.info.assembled === true ? { assembled: true as const } : {}),
    readAt: c.readAt,
    ...(c.status ? { status: c.status } : {}),
    count: c.entries.length,
    unlisted: c === record ? 0 : c.entries.filter((e) => !entryKeys(e).some((k) => onSquad.has(k))).length,
  }));
  return { record: record?.info.source ?? null, chosenBy: chosen ? 'curated' : 'rule', lists, players, elsewhere: record?.elsewhere ?? 0 };
}

// ---------------------------------------------------------------- the file

/** "2026-27" → "26-27". */
function seasonYear(label: string): string | null {
  const m = /^20(\d{2})-(\d{2})$/.exec(label);
  return m ? `${m[1]}-${m[2]}` : null;
}

export function buildTeamRosters(input: TeamRostersInput, { onWarning = () => {} }: TeamRostersBuildOptions = {}): TeamRostersFile {
  const { sport, rosters } = input;
  const season = rosters.season;
  // A file of another season is left out, as the registry build leaves it out: a rollover moves one file before the others.
  const sameSeason = <T extends { season: string }>(label: string, file: T | null): T | null => {
    if (file !== null && file.season !== season) {
      onWarning(`${sport} ${label} is for season ${file.season}, the rosters for ${season}: left out`);
      return null;
    }
    return file;
  };
  const jvRosters = sameSeason('jv-rosters', input.jvRosters);
  const freshmanRosters = sameSeason('freshman-rosters', input.freshmanRosters ?? null);
  // The build covers the freshman level when it is handed either freshman file (as given: a file of another season
  // still means the level exists, and its squads are then empty).
  const hasFreshman = (input.freshmanRosters ?? null) !== null || (input.schoolFreshmanLists ?? null) !== null;
  const overlay = sameSeason('rosters-enrichment', input.overlay);
  const people = peopleOf(input.registry, sport, season);

  const jvByTeam = new Map((jvRosters?.teams ?? []).map((t) => [t.slug, t]));
  const overlayByTeam = new Map((overlay?.teams ?? []).map((t) => [t.slug, t]));
  const sitesByTeam = new Map((input.schoolJvLists?.teams ?? []).flatMap((t) => (seasonYear(t.season) === season ? [[t.slug, jvSchoolList(t)] as const] : [])));
  const freshmanByTeam = new Map((freshmanRosters?.teams ?? []).map((t) => [t.slug, t]));
  // A school's freshman lists, one per team it fields, in the file's order.
  const freshmanSitesByTeam = new Map<string, Array<{ squad: string | null; list: SchoolList<'freshman'> }>>();
  for (const t of input.schoolFreshmanLists?.teams ?? []) {
    if (seasonYear(t.season) !== season) continue;
    freshmanSitesByTeam.set(t.slug, [...(freshmanSitesByTeam.get(t.slug) ?? []), { squad: t.squad, list: freshmanSchoolList(t) }]);
  }
  const mpRows = new Map<string, CaptureRow>();
  for (const file of [rosters, jvRosters, freshmanRosters]) {
    for (const t of file?.teams ?? []) for (const p of t.players) if (p.athleteId !== null && !mpRows.has(`${t.slug} ${p.athleteId}`)) mpRows.set(`${t.slug} ${p.athleteId}`, p);
  }

  const teams: PublishedTeam[] = rosters.teams.map((team) => {
    const slug = team.slug;
    const over = overlayByTeam.get(slug);
    const byAthlete = (athleteId: string | null) => (athleteId === null ? null : (people.byAthlete.get(`${slug} ${athleteId}`) ?? null));
    const byName = (level: SquadLevel, name: string) => people.byName.get(`${slug} ${level} ${nameKey(name)}`) ?? null;
    /** The keys a squad's lines are found by on another squad's list: the person, and each spelling of the name. */
    const lineKeys = (squad: Squad): string[] =>
      squad.players.flatMap((l) => [
        ...(l.playerId ? [`p:${l.playerId}`] : []),
        `n:${nameKey(l.name)}`,
        // The list's own spelling, where the line shows the official name: a row nobody is known as may give it.
        ...(l.listedAs ? [`n:${nameKey(l.listedAs)}`] : []),
        ...(l.alsoSpelled ? [`n:${nameKey(l.alsoSpelled)}`] : []),
      ]);
    /** A list's entries less those on the squads above, which are counted. */
    const lessThose = (above: ReadonlySet<string>) => (entries: ListRow[][]): { entries: ListRow[][]; elsewhere: number } => {
      const kept = entries.filter((e) => {
        const id = e[0].placed?.player.id;
        return id ? !above.has(`p:${id}`) : !entryKeys(e).some((k) => above.has(k));
      });
      return { entries: kept, elsewhere: entries.length - kept.length };
    };

    // ---- varsity: MaxPreps' page, less the rows a school source says are JV; the school's own list
    const movedToJv = new Set((over?.players ?? []).filter((p) => p.level === 'jv').map((p) => p.athleteId));
    const pageRows = team.players.map((row) => {
      const placed = byAthlete(row.athleteId);
      // The registry files a moved row under JV; a row it knows nobody for is moved by the overlay's own word.
      const level: SquadLevel = placed ? (placed.stint.level === 'jv' ? 'jv' : 'varsity') : row.athleteId !== null && movedToJv.has(row.athleteId) ? 'jv' : 'varsity';
      return { row: fromCapture(row, 'varsity', placed), level };
    });
    const mpVarsity: Candidate = {
      info: { source: 'maxpreps', url: team.rosterUrl },
      readAt: team.fetchedAt,
      status: team.status,
      entries: entriesOf(pageRows.filter((r) => r.level === 'varsity').map((r) => r.row)),
      elsewhere: pageRows.filter((r) => r.level === 'jv').length,
    };
    // The school's own list of a squad, as a list's rows (src/ingest/player-registry/school-lists.ts): a row is whoever the registry
    // knows by its name at that level, and nobody's when the list gives the name to two players.
    const schoolRows = (list: SchoolList<SchoolListLevel>, squadName: string | null = null): ListRow[] =>
      list.rows.map(
        (p): ListRow => ({
          source: 'school',
          rowKey: squadName === null ? `school:${list.level}:${p.index}` : `school:${list.level}:${nameKey(squadName).replace(/ /g, '-')}:${p.index}`,
          name: p.name,
          firstName: p.firstName,
          lastName: p.lastName ?? lastWord(p.name),
          jersey: p.jersey,
          grade: p.grade,
          positions: p.position !== null ? [p.position] : [],
          height: p.height,
          captain: p.captain,
          maxpreps: null,
          placeholder: false,
          placed: p.identifies ? byName(list.level, p.name) : null,
          ...(squadName !== null ? { squadName } : {}),
          ...(list.assembled ? { url: p.url } : {}),
        }),
      );
    const schoolInfo = (list: SchoolList<SchoolListLevel>) => ({ info: { source: 'school' as const, url: list.url, ...(list.assembled ? { assembled: true } : {}) }, readAt: list.checkedOn });
    const listed = varsitySchoolList(slug, over?.otherRosters);
    const schoolVarsity: Candidate | null = listed ? { ...schoolInfo(listed), entries: entriesOf(schoolRows(listed)), elsewhere: 0 } : null;
    const varsity = squadOf('varsity', [mpVarsity, ...(schoolVarsity ? [schoolVarsity] : [])], over?.listOfRecord?.varsity, slug, mpRows, onWarning);

    // ---- JV: MaxPreps' JV page and the school's own list, each less the players on the varsity squad
    // Who a row is is the registry's to say: a JV row of a known person is on varsity when that person is, and
    // only a row that is nobody the registry knows is compared by name. A MaxPreps career id is not compared:
    // MaxPreps has handed one career to two players (Sacred Heart Cathedral volleyball's JV #2 and varsity #2).
    const lessVarsity = lessThose(new Set(lineKeys(varsity)));
    // A JV or freshman page's stand-in ("Player Name", "Player #11") that no source names is nobody: no stat line
    // joins to a row below varsity, so the line would only print MaxPreps' form text (Riordan basketball, 2026-12-15).
    const nameable = (rows: ListRow[]) => rows.filter((r) => !(r.placeholder && r.placed === null));
    const jvPage = jvByTeam.get(slug);
    // MaxPreps' JV page is a list when it was read (this run, or the one a failed run keeps) and names anyone.
    const jvPageRead = jvPage !== undefined && (jvPage.status === 'ok' || jvPage.status === 'carried-forward') && jvPage.rosterUrl !== null && jvPage.fetchedAt !== null;
    const mpJv: Candidate = {
      info: { source: 'maxpreps', url: jvPage?.rosterUrl ?? null },
      readAt: jvPage?.fetchedAt ?? null,
      ...(jvPage ? { status: jvPage.status } : {}),
      ...lessVarsity(entriesOf(jvPageRead ? nameable(jvPage.players.map((row) => fromCapture(row, 'jv', byAthlete(row.athleteId)))) : [])),
    };
    const site = sitesByTeam.get(slug);
    const schoolJv: Candidate | null = site ? { ...schoolInfo(site), ...lessVarsity(entriesOf(schoolRows(site))) } : null;
    const jv = squadOf('jv', [mpJv, ...(schoolJv ? [schoolJv] : [])], over?.listOfRecord?.jv, slug, mpRows, onWarning);
    if (!hasFreshman) return { slug, varsity, jv };

    // ---- freshman: MaxPreps' freshman page and the school's own lists, each less the players on the varsity and JV squads
    const lessAbove = lessThose(new Set([...lineKeys(varsity), ...lineKeys(jv)]));
    const fPage = freshmanByTeam.get(slug);
    const fPageRead = fPage !== undefined && (fPage.status === 'ok' || fPage.status === 'carried-forward') && fPage.rosterUrl !== null && fPage.fetchedAt !== null;
    const mpFreshman: Candidate = {
      info: { source: 'maxpreps', url: fPage?.rosterUrl ?? null },
      readAt: fPage?.fetchedAt ?? null,
      ...(fPage ? { status: fPage.status } : {}),
      ...lessAbove(entriesOf(fPageRead ? nameable(fPage.players.map((row) => fromCapture(row, 'freshman', byAthlete(row.athleteId)))) : [])),
    };
    // A school that fields two freshman teams has a list for each: one list here, each row naming its team. The list
    // is read on the latest day either was, and its page is the first that has one.
    const fSites = freshmanSitesByTeam.get(slug) ?? [];
    const named = fSites.length > 1;
    const schoolFreshman: Candidate | null =
      fSites.length === 0
        ? null
        : {
            info: { source: 'school', url: fSites.find((s) => s.list.url !== null)?.list.url ?? null },
            readAt: fSites.map((s) => s.list.checkedOn).reduce<string | null>((a, b) => (b !== null && (a === null || b > a) ? b : a), null),
            ...lessAbove(entriesOf(fSites.flatMap((s) => schoolRows(s.list, named ? (s.squad ?? null) : null)))),
          };
    const freshman = squadOf('freshman', [mpFreshman, ...(schoolFreshman ? [schoolFreshman] : [])], undefined, slug, mpRows, onWarning);

    return { slug, varsity, jv, freshman };
  });

  // The overlay's records no MaxPreps row answers to, by the record's own row keys or by its person
  // (src/ingest/player-registry/overlay-join.ts): nothing of them is read.
  // (src/ingest/player-registry/registry-sources.ts leaves the same records out of the registry.)
  const unplaced: TeamRostersFile['unplaced'] = [];
  const capture = new Map(rosters.teams.map((t) => [t.slug, t.players]));
  const knownPeople = overlayPeople(input.registry);
  for (const team of overlay?.teams ?? []) {
    const rows = capture.get(team.slug) ?? [];
    const joined = joinOverlay(
      { sport, season, team: team.slug },
      rows.map((row) => ({
        athleteId: row.athleteId,
        careerId: row.careerId,
        fullName: row.fullName,
        placeholder: isPlaceholderRow(row) || isPlaceholderName(row.fullName.replace(/^null\s+/, '')),
      })),
      team.players,
      knownPeople,
    );
    const why = new Map(joined.unplaced.map((u) => [u.record, u.what]));
    for (const e of team.players) {
      const at = joined.placed.get(e);
      if (at === undefined) {
        unplaced.push({ teamSlug: team.slug, name: e.fullName, key: e.athleteId, what: why.get(e) as string });
        continue;
      }
      const row = rows[at.row];
      // A statement of a record that is otherwise read, which no squad shows: said, never silently dropped.
      const part = (said: string) => unplaced.push({ teamSlug: team.slug, name: e.fullName, key: e.athleteId, what: said, field: true });
      // A name is for MaxPreps' "Player #11" stand-in only: a row MaxPreps names keeps its name.
      if (e.name != null && !(isPlaceholderRow(row) || isPlaceholderName(row.fullName.replace(/^null\s+/, '')))) part('name would overwrite a MaxPreps name');
      if (row.grade === null && (e.conflicts ?? []).some((c) => c.rosterBehind === true)) {
        part("rosterBehind says MaxPreps shows last season's grade, but MaxPreps shows no grade");
      }
      // A page preferred over a value MaxPreps no longer shows is an ordinary disagreement again: a person re-reads it.
      // (Not when MaxPreps now shows the page's own value: that is settled, like any disagreement the list catches up on.)
      for (const c of e.conflicts ?? []) {
        if (c.preferred !== true) continue;
        const listShows =
          c.field === 'grade' ? (row.grade === null ? null : String(row.grade))
          : c.field === 'jersey' ? row.jersey
          : c.field === 'position' ? (row.positions.length > 0 ? row.positions.join(', ') : null)
          : c.field === 'height' ? row.height
          : undefined;
        if (listShows !== undefined && listShows !== (c.kept ?? null) && listShows !== c.other) {
          part(`preferred was recorded against MaxPreps' ${c.field} ${c.kept ?? 'none'}, and MaxPreps shows ${listShows ?? 'none'}`);
        }
      }
    }
  }

  const file: TeamRostersFile = {
    builtBy: input.builtBy,
    sport,
    season,
    maxprepsReadAt: rosters.fetchedAt,
    curatedOn: overlay?.capturedAt ?? null,
    notes: TEAM_ROSTERS_NOTES,
    teams,
    unplaced,
  };
  const parsed = TeamRostersFileSchema.safeParse(file);
  if (!parsed.success) {
    throw new Error(
      `team-rosters (${sport}): the build does not hold its own contract:\n${parsed.error.issues.slice(0, 10).map((i) => `  ${i.path.join('.') || '(root)'}: ${i.message}`).join('\n')}`,
    );
  }
  return parsed.data;
}
