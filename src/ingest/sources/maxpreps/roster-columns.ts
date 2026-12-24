/**
 * The positional layout of a MaxPreps roster row. `athleteData` is a list of arrays with no names on the columns, so a
 * column added upstream shifts every index after it, and a shifted grade would print the wrong year beside a player's
 * name. The names are MaxPreps' own list from its page script (docs/DATA-SOURCES.md §1.1j says where to find the next
 * one). A row is read by the layout of its own length; any other length throws (./roster.ts).
 */

/**
 * MaxPreps' `GSSP_ROSTER_SERIALIZE_KEYS`, verbatim and in order (build 9db88398-95010d6e, read 2026-11-13).
 * Index i of an athleteData row is the value of key i. The first 33 are the roster record's own fields;
 * 33–37 are server-computed display strings the table renders directly.
 */
export const ROSTER_KEYS = [
  'linkedAthlete', // 0
  'linkedParents', // 1
  'canStartChat', // 2
  'accountInformation', // 3
  'athleteId', // 4   per-SEASON athlete GUID (a player gets a new one each season)
  'firstName', // 5
  'lastName', // 6
  'classYear', // 7   grade: 9–12 (5–8 exist for middle school), null when blank
  'jersey', // 8   string: "00" and "21/88" occur
  'heightInches', // 9
  'heightFeet', // 10
  'weight', // 11
  'position1', // 12  F / M / D / G observed
  'position2', // 13
  'position3', // 14
  'hasStats', // 15
  'isCaptain', // 16  renders the Captain badge on the player's mugshot
  'isDeleted', // 17  soft-deleted: hidden from the public table, excluded from athleteCount
  'photoUrl', // 18
  'secondaryPhotoUrl', // 19
  'weightClass', // 20
  'isPlayerOfTheGame', // 21
  'isFemale', // 22  false even on girls' rosters — carries no meaning
  'bio', // 23
  'hasPhoto', // 24
  'rosterId', // 25  per-season roster-membership GUID
  'schoolId', // 26  == countData.teamId (MaxPreps keys a team by its school GUID)
  'sportSeasonId', // 27  == src/catalog/sports/current-season SPORT_SEASON_ID
  'sportSeasonName', // 28
  'careerProfileId', // 29  the STABLE person id; `?careerid=` in the URL is its short form
  'isClaimed', // 30  boolean; new in build 9db88398 (read 2026-11-13). Not read: asserted a boolean, to pin the shift
  'createdOn', // 31  when the roster row was created (naive local time) — not a modified stamp
  'canonicalUrl', // 32  absolute career URL
  'formattedPositions', // 33  position1..3 joined with ", " — exactly what the table prints
  'formattedName', // 34  `${firstName} ${lastName}`
  'formattedHeight', // 35  `5' 7"` (with a space) or ""
  'calculatedHeight', // 36  total inches, or null
  'formattedClassYear', // 37  "Fr." / "So." / "Jr." / "Sr." / ""
] as const;

export const ROSTER_ROW_LENGTH = ROSTER_KEYS.length;

 // 38

type RosterKey = (typeof ROSTER_KEYS)[number];

/**
 * The list before `isClaimed` (build 77480dfe, recovered 2026-10-02): the other 37 keys in the same order. Every
 * capture in tests/fixtures/maxpreps was taken in it, so it stays readable; MaxPreps no longer serves it.
 */
export const ROSTER_KEYS_2026_10: readonly RosterKey[] = ROSTER_KEYS.filter((k) => k !== 'isClaimed');

type Columns = Readonly<Record<RosterKey, number>>;

const columnsOf = (keys: readonly RosterKey[]): Columns =>
  Object.fromEntries(keys.map((k, i) => [k, i])) as Record<RosterKey, number>;

/** Named indices of the current list, derived from it so the two can never disagree. */
export const COL: Columns = columnsOf(ROSTER_KEYS);

/**
 * The two layouts a row may be in, by its length: the current one and the 2026-10 one. `isClaimed` has no
 * index in the 2026-10 layout (its entry there is never read). Any other length is drift.
 */
export const ROSTER_LAYOUTS: ReadonlyMap<number, Columns> = new Map([
  [ROSTER_KEYS.length, COL],
  [ROSTER_KEYS_2026_10.length, columnsOf(ROSTER_KEYS_2026_10)],
]);
