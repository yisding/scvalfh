/**
 * Whether a refetched kept copy of the club rosters (data/<sport>/club-rosters.json) says anything the committed one
 * does not, for the weekly roster check (.github/workflows/update-club-rosters-volleyball.yml). The fetch
 * (scripts/refresh/fetch-club-rosters-ncva.mjs) stamps the file with the time of the read (`fetchedAt`) and each league's note
 * with its date ("588 teams read on 2026-11-27"), so a week in which no roster changed still writes different bytes.
 * The content key leaves those two out (src/core/stable-json.ts `contentKey`, as the festival fetch's does) and compares
 * everything else: a note's counts come from the teams, so they change only when the teams do.
 *
 * Also the one sanity check on a refetch before it is committed, on what the source answered this run: a league in which
 * more than a tenth of the teams it listed in the committed copy (those not already carried there) are newly not listed (the
 * new copy has no team at that address, or carries it forward as `gone`, scripts/lib/club-rosters-carry.mjs) is a feed that
 * answered short, not a league that shrank (the 2026 league's finished roster set does not). Counting the teams of the new
 * copy would not do: the fetch carries a dropped team that had players forward as `gone`, so the count hardly moves. A team
 * that listed nobody is never carried, so a feed that drops it leaves it absent, and it counts the same way. A team the
 * source still lists with nobody on it (carried as `emptied`) is NOT counted: clubs empty their rosters before a new season,
 * the case the carry rule was made for (owner decision, 2026-12-12), so a wave of them is committed, and the change line
 * says how many were newly carried and why.
 *
 * Pure: it reads nothing and writes nothing. Never imported by the site's build.
 */

import { contentKey, normalizeKeys } from '../../core/stable-json';
import { clubKey } from './club-rosters';

/** The parts of the file this module reads (the schema, src/ingest/club-rosters/club-rosters.ts, holds the rest). */
export interface CopyShape {
  fetchedAt: string;
  notes: readonly string[];
  /** The citations the copy does not back (src/ingest/club-rosters/moved-ties.ts): part of the content key like everything else. */
  staleCitations?: readonly unknown[] | undefined;
  clubSlugs?: Readonly<Record<string, string>> | undefined;
  teams: ReadonlyArray<{ league: string; url: string; clubId?: string | number | undefined; players: readonly unknown[]; carriedForward?: { reason: 'emptied' | 'gone' } | undefined }>;
}

/** A league in which more than this share of the teams it listed are newly not listed is not committed. */
export const SHRINK_LIMIT = 0.1;

/** `notes` with each "read on 2026-11-27" date left out: the one place the file dates a read besides `fetchedAt`. */
const undated = (notes: readonly string[]): string[] => notes.map((n) => n.replace(/\bread on \d{4}-\d{2}-\d{2}\b/g, 'read'));

/** The file as the weekly check compares it: everything but the read's time and its notes' dates. */
export function clubRostersContentKey(file: CopyShape): string {
  return contentKey({ ...file, notes: undated(file.notes) }, ['fetchedAt']);
}

export interface CopyChange {
  /** The content keys differ. */
  changed: boolean;
  teams: { before: number; after: number };
  players: { before: number; after: number };
  /** Citations the copy stores as not backed. */
  stale: { before: number; after: number };
  /** Rosters (by address) added, dropped, or differing in any way (their players, name, age group or classes). */
  rosters: { added: number; dropped: number; changed: number };
  /** Teams carried forward in the new copy that were not carried in the committed one, by why (emptied at the source, or no longer listed). */
  newlyCarried: { emptied: number; gone: number };
  /**
   * Club names: `gone`, the mapped names the new copy no longer maps (no team of it names them now: the source renamed the
   * club, or it left; the fetch drops such an entry); `unmapped`, the names no team of the committed copy had that no
   * record is mapped to (a new club, or a club's new name: a person adds it to clubSlugs in the copy by hand).
   */
  clubs: { gone: string[]; unmapped: string[] };
  /** A league the source answered short for, as "ncva-power-2026: 520 of the 588 teams it listed are not listed now"; empty for a refetch fit to commit. */
  shrunk: string[];
}

/** A team as the file holds it (its name, age group and classes as well as its players). */
const teamKey = (t: CopyShape['teams'][number]): string => JSON.stringify(normalizeKeys(t));

export function describeChange(before: CopyShape, after: CopyShape): CopyChange {
  const was = new Map(before.teams.map((t) => [t.url, t]));
  const now = new Map(after.teams.map((t) => [t.url, t]));
  // What the source answered: of the teams a league listed in the committed copy (not carried there), how many the new
  // copy no longer has, or keeps only as carried because the league's list no longer names them.
  const listed = new Map<string, number>();
  const unlisted = new Map<string, number>();
  for (const t of before.teams) {
    if (t.carriedForward) continue;
    listed.set(t.league, (listed.get(t.league) ?? 0) + 1);
    const n = now.get(t.url);
    if (n === undefined || n.carriedForward?.reason === 'gone') unlisted.set(t.league, (unlisted.get(t.league) ?? 0) + 1);
  }
  const shrunk = [...listed]
    .filter(([league, n]) => (unlisted.get(league) ?? 0) > n * SHRINK_LIMIT)
    .map(([league, n]) => `${league}: ${unlisted.get(league)} of the ${n} teams it listed are not listed now`);
  const newly = after.teams.filter((t) => t.carriedForward && !was.get(t.url)?.carriedForward);
  const keysOf = (file: CopyShape) => new Set(file.teams.flatMap((t) => (t.clubId === undefined ? [] : [clubKey({ clubId: t.clubId, url: t.url })])));
  const [clubsBefore, clubsAfter] = [keysOf(before), keysOf(after)];
  const clubs = {
    gone: Object.keys(before.clubSlugs ?? {}).filter((k) => !(k in (after.clubSlugs ?? {})) && !clubsAfter.has(k)).sort(),
    unmapped: [...clubsAfter].filter((k) => !clubsBefore.has(k) && !(k in (after.clubSlugs ?? {}))).sort(),
  };
  const sum = (file: CopyShape) => file.teams.reduce((n, t) => n + t.players.length, 0);
  return {
    changed: clubRostersContentKey(before) !== clubRostersContentKey(after),
    teams: { before: before.teams.length, after: after.teams.length },
    players: { before: sum(before), after: sum(after) },
    stale: { before: before.staleCitations?.length ?? 0, after: after.staleCitations?.length ?? 0 },
    rosters: {
      added: [...now.keys()].filter((u) => !was.has(u)).length,
      dropped: [...was.keys()].filter((u) => !now.has(u)).length,
      changed: [...now].filter(([u, t]) => was.has(u) && teamKey(was.get(u)!) !== teamKey(t)).length,
    },
    clubs,
    newlyCarried: { emptied: newly.filter((t) => t.carriedForward?.reason === 'emptied').length, gone: newly.filter((t) => t.carriedForward?.reason === 'gone').length },
    shrunk,
  };
}

/**
 * Text from the source on one line: control characters dropped and every run of whitespace one space. The verdict line
 * goes to the workflow's outputs and the commit message, where a line break in a club's name would start a record of
 * its own. The copy keeps the name as the source gives it.
 */
export const oneLine = (text: string): string =>
  text
    .replace(/[\u0000-\u0008\u000E-\u001F\u007F-\u009F\u2028\u2029]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Up to five club names as a person reads them ("RAGE VBC"), then how many more. */
const names = (keys: readonly string[]): string => {
  const shown = keys.slice(0, 5).map((k) => oneLine(k.replace(/^tm2-/, '')));
  return keys.length > 5 ? `${shown.join(', ')} and ${keys.length - 5} more` : shown.join(', ');
};

/** One line for the commit message and the run's summary. */
export function changeLine(c: CopyChange): string {
  const r = c.rosters;
  const carried = c.newlyCarried.emptied + c.newlyCarried.gone;
  return (
    `${c.teams.after} teams, ${c.players.after} players (${c.players.before} before); ${r.changed} rosters changed, ${r.added} added, ${r.dropped} dropped` +
    (carried > 0 ? `; ${carried} newly carried forward (${c.newlyCarried.emptied} emptied at the source, ${c.newlyCarried.gone} no longer listed: their last-read players kept, owner decision 2026-12-12)` : '') +
    (c.stale.after > 0 ? `; ${c.stale.after} citations not backed` : '') +
    (c.clubs.gone.length > 0 ? `; ${c.clubs.gone.length} club names no longer in the league: ${names(c.clubs.gone)}` : '') +
    (c.clubs.unmapped.length > 0 ? `; ${c.clubs.unmapped.length} new club names with no record mapped: ${names(c.clubs.unmapped)}` : '')
  );
}

/** What becomes of a refetched copy: `refused` is a league that answered short, which is not committed. */
export interface Verdict {
  kind: 'changed' | 'unchanged' | 'refused';
  /** Why, on one line whatever the source's names hold: it goes in a commit's subject and a workflow's outputs. */
  line: string;
}

export function verdictOn(before: CopyShape, after: CopyShape): Verdict {
  const change = describeChange(before, after);
  if (change.shrunk.length > 0) return { kind: 'refused', line: oneLine(`${change.shrunk.join('; ')} (more than a tenth of a league's listed teams not listed now: a short answer; ${changeLine(change)})`) };
  if (change.changed) return { kind: 'changed', line: oneLine(changeLine(change)) };
  return { kind: 'unchanged', line: 'only the read\'s time and the notes\' dates differ' };
}
