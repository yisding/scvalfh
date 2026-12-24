/**
 * The NCVA events the volleyball build follows (docs/MULTI-SPORT.md, "Club volleyball on the volleyball build";
 * DATA-SOURCES §1.18): one entry per event and season, each read by `pnpm fetch-ncva` into one committed file,
 * `data/volleyball/ncva-<key>-<season>.json`.
 *
 * - `key` is one word for the event, the same in its file's name and in every address the pages give it
 *   (`/club-season/<season>/<key>/<age group>`): the Power League's is `power-league`, and the Premier League's will
 *   be `premier-league`. `day` is not a key: `/club-season/<season>/day/<date>` is the day of play's page.
 * - `season` says which of the build's two seasons the entry is, never the years: `current` is the school season
 *   (`seasonSpan`, 2026-27 for the volleyball build) and `archive` the finished one before it (`archiveSeason`,
 *   2025-26). The file's name is computed from it (./ncva-event-files.ts), so rolling the build to
 *   a new season rolls the names: the archived entry leaves and the current one becomes the archive.
 * - The same key may appear once per season: the 2027 league (event 2585) is `power-league` and `current` beside the
 *   2026 league's `archive` entry (docs/MULTI-SPORT.md, "Ready to build", item 8).
 * - A `current` entry may have no file yet: `pnpm fetch-ncva` writes nothing for an event whose public flag has never
 *   been on, so the 2027 league is registered before the NCVA makes its results public, and its first file is the
 *   first refresh after that (.github/workflows/update-data-ncva.yml). The loader skips a current entry with no file
 *   (src/store/club-season/ncva.ts `readNcvaEvents`), and no page names its season until the file exists. An `archive` entry is a
 *   finished event read before it was archived: its file is always committed, and a missing one fails the build.
 * - `ages` is the entry's choice of age groups: an age group is kept when every age its name gives is in the range
 *   ("16" is 16; "18 Championship" is 18; "18/17 League" is 18 and 17). A `current` entry keeps the 14s to the
 *   18s, the groups that can hold a high school player (MULTI-SPORT, "Decided", age groups); an `archive` entry the
 *   13s to the 18s, since last season's 13s are this season's freshmen (`NCVA_SLOT_AGES`; the plan's review, 2026-12-12: 20 ties
 *   in data/volleyball/clubs.json cite a 13s row of event 2136).
 *
 * Pure and import-free, so the loader (src/store/club-season/ncva.ts), src/catalog/sports/all-seasons.ts, the fetch and the pages all read
 * the same facts. tests/data/ncva-file.test.ts ("the registry") holds every entry to these rules.
 */

/** The words an event can be named by: one per event, in its file's name and its addresses. */
export const NCVA_EVENT_KEYS = ['power-league'] as const;
export type NcvaEventKey = (typeof NCVA_EVENT_KEYS)[number];

/** Path segments beside `<key>` under `/club-season/<season>/` that no event may take. */
export const NCVA_RESERVED_KEYS = ['day'] as const;

/** Which of the build's seasons an entry is: `current` (seasonSpan) or `archive` (archiveSeason). */
export type NcvaSeasonSlot = 'current' | 'archive';

export interface NcvaEventInfo {
  /** The event's key: the file's and the addresses' word ('power-league'). */
  key: NcvaEventKey;
  /** Which of the build's two seasons this entry is; the years are computed, never written. */
  season: NcvaSeasonSlot;
  /** TM2Sign's event id (2136: the 2026 Girls Power League). */
  eventId: number;
  /** The event as a page names it ('Girls Power League'); the source's own name is in the file. */
  title: string;
  /** The ages kept, both ends included: an age group is kept when every age its name gives is in the range. */
  ages: { readonly min: number; readonly max: number };
}

/** The ages each season slot keeps (above): the archive one more, its 13s being the current season's freshmen. */
export const NCVA_SLOT_AGES: Readonly<Record<NcvaSeasonSlot, { readonly min: number; readonly max: number }>> = {
  current: { min: 14, max: 18 },
  archive: { min: 13, max: 18 },
};

export const NCVA_EVENTS: readonly NcvaEventInfo[] = [
  // The finished 2026 league (Jan 10 – May 10, 2026), published as the 2025-26 season's record (MULTI-SPORT,
  // "Decided": last season's league is published as a record), with its 13s (the plan's review, 2026-12-12).
  { key: 'power-league', season: 'archive', eventId: 2136, title: 'Girls Power League', ages: NCVA_SLOT_AGES.archive },
  // The 2027 league (Jan 9 – May 23, 2027), read twice a day by .github/workflows/update-data-ncva.yml: no file until
  // the NCVA turns its results on (DATA-SOURCES §1.18, "The switch that says results are public").
  { key: 'power-league', season: 'current', eventId: 2585, title: 'Girls Power League', ages: NCVA_SLOT_AGES.current },
];

/** Whether an entry may have no committed file yet: a `current` one, before its public flag first turns on (above). */
export function ncvaFileMayBeAbsent(info: Pick<NcvaEventInfo, 'season'>): boolean {
  return info.season === 'current';
}

/**
 * The ages an age group's name gives, as the NCVA writes them: "16" → [16], "18 Championship" → [18],
 * "18/17 League" → [18, 17], "12 + 11s" → [12, 11]. Every number of one or two digits in the name, in order; [] when
 * it has none.
 */
export function agesOfDivision(name: string): number[] {
  return [...name.matchAll(/(?<!\d)(\d{1,2})(?!\d)/g)].map((m) => Number(m[1]));
}

/** Whether an event keeps an age group of this name: it names at least one age, and every one is in the range. */
export function keepsDivision(info: Pick<NcvaEventInfo, 'ages'>, name: string): boolean {
  const ages = agesOfDivision(name);
  return ages.length > 0 && ages.every((a) => a >= info.ages.min && a <= info.ages.max);
}

/** The entry for a key and a season slot, or a thrown error: the fetch's --event and --season flags. */
export function ncvaEvent(key: string, season: NcvaSeasonSlot): NcvaEventInfo {
  const info = NCVA_EVENTS.find((e) => e.key === key && e.season === season);
  if (!info) {
    const known = NCVA_EVENTS.map((e) => `${e.key} (${e.season})`).join(', ');
    throw new Error(`no NCVA event ${key} for the ${season} season: the registry holds ${known}`);
  }
  return info;
}

/** `ncva-<key>-<season>.json`: an event file's name for a season's years ('2025-26'). */
export function ncvaFileName(key: NcvaEventKey, seasonYears: string): string {
  return `ncva-${key}-${seasonYears}.json`;
}
