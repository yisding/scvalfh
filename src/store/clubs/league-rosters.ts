/**
 * The NCVA league rosters a club team's season page lists (DESIGN §43; owner decision, 2026-12-13: "list the full
 * roster, not just the players that are associated with high schools we cover"): the kept copy of the league's public
 * team rosters, data/volleyball/club-rosters.json (scripts/refresh/fetch-club-rosters-ncva.mjs writes it; src/ingest/club-rosters/club-rosters.ts
 * is its whole contract and the comparison built on it), as the pages read it.
 *
 * WHAT THE PAGES TAKE. A player's two names, as the roster spells them, and her jersey number (since 2026-12-13,
 * the owner's second decision of that day: "add the high school position and the jersey number too"; DESIGN §43.5),
 * under her team; when the copy was read; and whether a team's players are carried from an earlier read
 * (`carriedForward`). Nothing else of the file reaches a page: no club map, no stale citation, no class. The copy
 * keeps no staff member and no birth date, so none can be shown.
 *
 * THE KEY is the one src/domain/clubs/club-teams.ts joins a tie by: a kept team is a team row of the event's feed (its
 * `teamId` is the row id in its roster's address), and a team of an event file keeps every row id it is entered under.
 * `ofRow(season, rowId)` finds the kept roster of a row, in the club season its league is for (`leagues[].clubSeason`):
 * by the row that was read, or by a row the fetch left unread because it is the same registered team under another
 * code (`sameRoster`). Row ids are TM2Sign's own table ids, so one is on one event.
 *
 * READ AT BUILD TIME, NEVER IMPORTED, as the event files are and for the same reasons (src/store/club-season/ncva.ts): the copy is
 * 1.8 MB and every page that shows it is prerendered, so it is read with node:fs from the project folder on the
 * first call and no byte of it is in the Worker. `leagueRosters()` is empty in every build but volleyball's and on the
 * Worker. Call it inside a render, `generateStaticParams` or `generateMetadata`, never at a module's top level.
 *
 * Pure apart from the read: `indexLeagueRosters` and `rosterOfRows` take their inputs as arguments. Import-light: the
 * comparison's module (src/ingest/club-rosters/club-rosters.ts) is not loaded; this module parses only the fields it reads, and
 * tests/data/club-rosters-file.test.ts holds the whole file to its contract.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { z } from 'zod';

import { validateData } from '../../core/schema-primitives';
import { onWorker } from '../../core/on-worker';
import { nameKey } from '../../domain/names/name-compare';
import { rosterTeamId } from '../../domain/clubs/tm2-roster-address';

/** data/volleyball/club-rosters.json, from the project folder. */
export const LEAGUE_ROSTERS_PATH = 'data/volleyball/club-rosters.json';

const CopySchema = z.object({
  fetchedAt: z.string().datetime(),
  leagues: z.array(z.object({ id: z.string(), clubSeason: z.string().optional() })),
  teams: z.array(
    z.object({
      league: z.string(),
      url: z.string(),
      sameRoster: z.array(z.number().int()).optional(),
      players: z.array(z.object({ firstName: z.string(), lastName: z.string(), number: z.number().int().optional() })),
      carriedForward: z.object({ lastListed: z.string() }).optional(),
    }),
  ),
});

/** What the reader takes of the kept copy: a subset of `ClubRostersFile` (src/ingest/club-rosters/club-rosters.ts). */
export type LeagueRostersCopy = z.infer<typeof CopySchema>;

/** One player of a league roster: her two names as the roster spells them, spaces collapsed, and her number. */
export interface LeagueRosterPlayer {
  firstName: string;
  lastName: string;
  /** The two names as one: "Ava Sandoval". */
  name: string;
  /** Her jersey number on the roster; null where the copy has none for her. */
  number: number | null;
}

/** One kept team's roster. */
export interface LeagueRosterTeam {
  /** The roster's address: what a tie made from it cites. */
  url: string;
  /** Its players in the roster's order, each name (by `nameKey` and spelling) once. */
  players: readonly LeagueRosterPlayer[];
  /** The day (YYYY-MM-DD) the source last listed these players, when it lists none now; null for a roster as read. */
  lastListed: string | null;
}

export interface LeagueRosters {
  /** When the copy was read (ISO); null when there is no copy (another build, or the Worker). */
  fetchedAt: string | null;
  /** The kept roster of a team row in a club season ('2025-26'), or undefined when the copy has none for it. */
  ofRow(season: string, rowId: number): LeagueRosterTeam | undefined;
}

const NO_ROSTERS: LeagueRosters = { fetchedAt: null, ofRow: () => undefined };

const tidy = (s: string): string => s.replace(/\s+/g, ' ').trim();

/** Index a copy by club season and team row. Pure. */
export function indexLeagueRosters(copy: LeagueRostersCopy): LeagueRosters {
  const seasonOf = new Map(copy.leagues.map((l) => [l.id, l.clubSeason] as const));
  const rows = new Map<string, LeagueRosterTeam>();
  const key = (season: string, rowId: number) => `${season}\n${rowId}`;
  const also: Array<[string, LeagueRosterTeam]> = [];
  for (const t of copy.teams) {
    const season = seasonOf.get(t.league);
    const rowId = rosterTeamId(t.url);
    if (season === undefined || rowId === null) continue;
    const seen = new Map<string, number>();
    const players: LeagueRosterPlayer[] = [];
    for (const p of t.players) {
      const firstName = tidy(p.firstName);
      const lastName = tidy(p.lastName);
      const name = tidy(`${firstName} ${lastName}`);
      if (name === '') continue;
      const at = seen.get(name);
      if (at === undefined) {
        seen.set(name, players.length);
        players.push({ firstName, lastName, name, number: p.number ?? null });
      } else if (players[at].number === null && p.number !== undefined) {
        // A spelling given twice is one player: the first number given for her, as `rosterOfRows` takes it.
        players[at] = { ...players[at], number: p.number };
      }
    }
    const team: LeagueRosterTeam = { url: t.url, players, lastListed: t.carriedForward?.lastListed ?? null };
    rows.set(key(season, rowId), team);
    for (const id of t.sameRoster ?? []) also.push([key(season, id), team]);
  }
  // A row read in its own right is its own roster; a `sameRoster` row only fills a row with none.
  for (const [k, team] of also) if (!rows.has(k)) rows.set(k, team);
  return { fetchedAt: copy.fetchedAt, ofRow: (season, rowId) => rows.get(key(season, rowId)) };
}

/** A player of a team's roster over its rows, and the kept rosters that list her. */
export interface RowsRosterPlayer extends LeagueRosterPlayer {
  urls: string[];
}

/** A team's roster over the rows it is entered under. */
export interface RowsRoster {
  /** Whether the copy has a roster for any of the rows. */
  kept: boolean;
  /**
   * The players of those rosters, in order, each name once (two spellings of one `nameKey` are one player, the first's,
   * with the first number given for her), with the addresses of the rosters that list her (`urls`): what a club
   * person's rows are filed by (src/store/clubs/club-player-index.ts).
   */
  players: RowsRosterPlayer[];
  /** The latest day the source last listed carried players, when every kept roster with players is carried; else null. */
  lastListed: string | null;
}

/**
 * The roster of a team entered under `rowIds` in a club season: the union of its rows' kept rosters (a 17s team's two
 * rows are read once; a team in two events of a season has a row in each). Pure.
 */
export function rosterOfRows(rosters: LeagueRosters, season: string, rowIds: readonly number[]): RowsRoster {
  const teams = [...new Set(rowIds.flatMap((id) => rosters.ofRow(season, id) ?? []))];
  const seen = new Map<string, number>();
  const players: RowsRosterPlayer[] = [];
  for (const t of teams) {
    for (const p of t.players) {
      const k = nameKey(p.name) || p.name;
      const at = seen.get(k);
      if (at === undefined) {
        seen.set(k, players.length);
        players.push({ ...p, urls: [t.url] });
      } else {
        const had = players[at];
        players[at] = {
          ...had,
          number: had.number === null && p.number !== null ? p.number : had.number,
          urls: had.urls.includes(t.url) ? had.urls : [...had.urls, t.url],
        };
      }
    }
  }
  const listing = teams.filter((t) => t.players.length > 0);
  const carried = listing.length > 0 && listing.every((t) => t.lastListed !== null);
  return {
    kept: teams.length > 0,
    players,
    lastListed: carried ? listing.map((t) => t.lastListed!).sort().at(-1)! : null,
  };
}

/** Read and index the copy under `root` (the project folder). Throws when it cannot be read or is not the contract's. */
export function readLeagueRosters(root: string): LeagueRosters {
  let text: string;
  try {
    text = readFileSync(path.join(root, LEAGUE_ROSTERS_PATH), 'utf8');
  } catch (err) {
    throw new Error(
      `src/store/clubs/league-rosters.ts: cannot read ${LEAGUE_ROSTERS_PATH} (${(err as Error).message}). The league rosters are read at build time only, from the project folder: a page must not be rendered on a request (src/store/club-season/ncva.ts).`,
    );
  }
  return indexLeagueRosters(validateData(LEAGUE_ROSTERS_PATH, CopySchema, JSON.parse(text) as unknown));
}

let cached: LeagueRosters | null = null;

/**
 * The build's league rosters: the kept copy in the volleyball build, nothing in any other and on the Worker (the
 * header). The literal `process.env.SCVAL_SPORT` is replaced by both build configs, so another sport's build folds the
 * read away, as src/store/club-season/ncva.ts's is.
 */
export function leagueRosters(): LeagueRosters {
  if (process.env.SCVAL_SPORT === 'volleyball') {
    if (onWorker()) return NO_ROSTERS;
    cached ??= readLeagueRosters(process.cwd());
    return cached;
  }
  return NO_ROSTERS;
}
