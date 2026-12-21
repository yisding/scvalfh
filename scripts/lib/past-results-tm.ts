/**
 * A finished TourneyMachine tournament, as its public pages print it (lib/sources/tourneymachine-html.ts), assembled
 * into one archived edition (lib/past-results/schema.ts; DESIGN §44). Pure: scripts/fetch-past-results.ts reads the
 * pages and hands them here, and tests/past-results-tm.test.ts hands it captured ones.
 *
 * What is decided here, and nowhere else:
 *   - **Divisions** in age order (the first number in the name; a name with none last), then A–Z: TourneyMachine
 *     lists them in the order they were set up ("U-10", "U-14 Co-Ed", "U-12" …). A slug is the name with "U-14"
 *     read as "u14" ("U-14 Girls 11v11" → `u14-girls-11v11`).
 *   - **Teams** are every team a pool row or a game names, keyed by the slug of the printed name (made unique in
 *     the division). A team is tied to a club only through the edition's hand-checked `clubs` map, never by name
 *     alone here, and a joint squad to its clubs only through the `joint` map (DESIGN §51.3); a name in either map
 *     the pages do not print, or in both, fails the capture, so a renamed team is noticed.
 *   - **A game's stage**: a seeded side or a "B" number is a bracket game; two teams of one pool, a pool game; two
 *     teams of different pools, a crossover (TourneyMachine counts it in neither table); anything else, "other".
 *   - **The champion** is TourneyMachine's own "Champion" line, matched to the division's team by name.
 */

import type { PastDivision, PastEdition, PastGame, PastSource, PastTeam } from '../../lib/past-results/schema';
import { slugify, uniqueSlug } from '../../lib/festival/festival-names';
import type { TmPageDivision, TmPageTournament } from '../../lib/sources/tourneymachine-html';

export interface TmEditionConfig {
  id: string;
  series: string;
  tournamentId: string;
  organizer: string;
  kind: PastEdition['kind'];
  region: PastEdition['region'];
  /** The first and last game days, as the organizer states them; checked against the page's printed dates. */
  start: string;
  end: string;
  venue: string | null;
  place: string | null;
  calendarId?: string;
  next: PastEdition['next'];
  /** The name the pages use for the edition when TourneyMachine's needs restyling; TourneyMachine's otherwise. */
  name?: string;
  /** Pages beyond TourneyMachine's own, each with its quote; TourneyMachine's page is added first. */
  sources: PastSource[];
  notes: string[];
  /** Each division's format when its name does not give one: by TourneyMachine's division name. */
  formats?: Readonly<Record<string, string>>;
  /** A sentence per division on how it was decided, from a source: by TourneyMachine's division name. */
  divisionNotes?: Readonly<Record<string, string>>;
  /** Team name as TourneyMachine prints it → club slug in data/field-hockey/clubs.json, each checked by hand. */
  clubs: Readonly<Record<string, string>>;
  /**
   * Team name as TourneyMachine prints it → the clubs of data/field-hockey/clubs.json whose joint squad it is (two or
   * more; DESIGN §51.3), each checked by hand. The team's `club` stays null.
   */
  joint?: Readonly<Record<string, readonly string[]>>;
  clubNote: string | null;
  /**
   * Final places a source beyond TourneyMachine prints, by TourneyMachine's division name: team names as TourneyMachine
   * prints them, first place first; null for a place the source leaves unclear. Each must agree with TourneyMachine's
   * champion when it names one.
   */
  placements?: Readonly<Record<string, ReadonlyArray<string | null>>>;
  /** TourneyMachine "divisions" that are not a competition (a skills station, a showcase), by name: not read or kept. */
  skipDivisions?: readonly string[];
}

/** The divisions of the tournament page the edition keeps (`skipDivisions` left out). Throws on a skip it does not print. */
export function keptTmDivisions<T extends { name: string }>(config: Pick<TmEditionConfig, 'id' | 'skipDivisions'>, divisions: readonly T[]): T[] {
  const skip = new Set(config.skipDivisions ?? []);
  const missing = [...skip].filter((n) => !divisions.some((d) => d.name === n));
  if (missing.length > 0) throw new Error(`${config.id}: skipDivisions names divisions the page does not print: ${missing.join(', ')}`);
  return divisions.filter((d) => !skip.has(d.name));
}

/** "U-14 Girls 11v11" → "u14-girls-11v11". */
export function pastDivisionSlug(name: string): string {
  return slugify(name.replace(/\bU-(\d+)/gi, 'U$1'));
}

function ageOf(name: string): number {
  const m = /(\d+)/.exec(name.replace(/\d+v\d+/gi, ''));
  return m ? Number(m[1]) : Number.POSITIVE_INFINITY;
}

/** The format a division name states: "7v7", "11v11", "6v6". */
export function formatFromName(name: string): string | null {
  return /\b(\d+v\d+)\b/i.exec(name)?.[1].toLowerCase() ?? null;
}

const MONTHS: Record<string, string> = {
  jan: '01',
  feb: '02',
  mar: '03',
  apr: '04',
  may: '05',
  jun: '06',
  jul: '07',
  aug: '08',
  sep: '09',
  oct: '10',
  nov: '11',
  dec: '12',
};

/**
 * TourneyMachine's printed dates as first and last days: "Jan 23 - 25, 2026", "Nov 26 - 28, 2025",
 * "Jan 30 - Feb 1, 2026", "Dec 31, 2025 - Jan 2, 2026", "Apr 4, 2026".
 */
export function parseTmDates(text: string): { start: string; end: string } {
  const m = /^([A-Za-z]{3})\w*\s+(\d{1,2})(?:,\s*(\d{4}))?(?:\s*-\s*(?:([A-Za-z]{3})\w*\s+)?(\d{1,2}))?,\s*(\d{4})$/.exec(text.trim());
  if (!m) throw new Error(`TourneyMachine dates not read: ${text}`);
  const [, m1, d1, y1, m2, d2, y2] = m;
  const month = (s: string) => {
    const v = MONTHS[s.toLowerCase()];
    if (!v) throw new Error(`TourneyMachine dates: month ${s}`);
    return v;
  };
  const day = (s: string) => s.padStart(2, '0');
  const start = `${y1 ?? y2}-${month(m1)}-${day(d1)}`;
  const end = d2 ? `${y2}-${month(m2 ?? m1)}-${day(d2)}` : start;
  return { start, end };
}

export function assembleTmEdition(
  config: TmEditionConfig,
  tournament: TmPageTournament,
  divisions: ReadonlyMap<string, TmPageDivision>,
  capturedOn: string,
  resultsUrl: string,
): PastEdition {
  const printed = parseTmDates(tournament.dates);
  if (printed.start !== config.start || printed.end !== config.end) {
    throw new Error(`${config.id}: TourneyMachine prints ${tournament.dates}, the config says ${config.start} to ${config.end}`);
  }
  const usedClubNames = new Set<string>();
  const usedJointNames = new Set<string>();
  const twice = Object.keys(config.joint ?? {}).filter((n) => n in config.clubs);
  if (twice.length > 0) throw new Error(`${config.id}: the club map and the joint map both name ${twice.join(', ')}`);
  const usedPlacements = new Set<string>();
  const ordered = keptTmDivisions(config, tournament.divisions).sort((a, b) => ageOf(a.name) - ageOf(b.name) || a.name.localeCompare(b.name));
  const divisionSlugs = new Set<string>();

  const out: PastDivision[] = ordered.map((td) => {
    const page = divisions.get(td.id);
    if (!page) throw new Error(`${config.id}: division ${td.name} not read`);
    const keys = new Set<string>();
    const byId = new Map<string, PastTeam>();
    const teamFor = (id: string, name: string): PastTeam => {
      let team = byId.get(id);
      if (!team) {
        const club = config.clubs[name] ?? null;
        const joint = config.joint?.[name];
        if (club) usedClubNames.add(name);
        if (joint) usedJointNames.add(name);
        team = { key: uniqueSlug(slugify(name) || 'team', keys), name, club, ...(joint ? { joint: [...joint] } : {}) };
        byId.set(id, team);
      }
      return team;
    };
    const poolOf = new Map<string, string>();
    // A pool TourneyMachine lists with no team (2025 U-19 NIT's "Pool KK", left over from its setup) holds nothing.
    const pools = page.pools
      .filter((p) => p.rows.length > 0)
      .map((p) => ({
        name: p.name,
        rows: p.rows.map((r) => {
          poolOf.set(r.teamId, p.name);
          return {
            team: teamFor(r.teamId, r.name).key,
            w: r.w,
            l: r.l,
            t: r.t,
            pts: r.pts,
            gd: r.gd,
            gf: r.gf,
            ga: r.ga,
          };
        }),
      }));
    const games: PastGame[] = page.games.map((g) => {
      const sides = g.sides.map((s) => ({
        team: s.teamId ? teamFor(s.teamId, s.name).key : null,
        label: s.name,
        seed: s.seed,
      })) as PastGame['sides'];
      const [a, b] = g.sides;
      const pa = a.teamId ? poolOf.get(a.teamId) : undefined;
      const pb = b.teamId ? poolOf.get(b.teamId) : undefined;
      let stage: PastGame['stage'] = 'other';
      let pool: string | null = null;
      let label: string | null = null;
      if (a.seed !== null || b.seed !== null || /^B/i.test(g.number)) stage = 'bracket';
      else if (pa && pb && pa === pb) {
        stage = 'pool';
        pool = pa;
      } else if (pa && pb) {
        stage = 'crossover';
        label = `${pa} v ${pb}`;
      }
      const winners = g.sides.flatMap((s, i) => (s.winner ? [i as 0 | 1] : []));
      let winner: 0 | 1 | null = winners.length === 1 ? winners[0] : null;
      // A marked winner who scored fewer is a page error, not a result: keep the score, drop the mark.
      if (winner !== null && g.score && g.score[winner] < g.score[1 - winner]) winner = null;
      if (winner === null && g.score && g.score[0] !== g.score[1]) winner = g.score[0] > g.score[1] ? 0 : 1;
      if (g.score === null) winner = null;
      return {
        number: g.number,
        date: g.date,
        time: g.time,
        field: g.field,
        stage,
        label,
        pool,
        sides,
        score: g.score,
        winner,
      };
    });
    const champion = page.champion ?? td.champion;
    const named = (name: string, what: string) => {
      const team = [...byId.values()].find((t) => t.name === name);
      if (!team) throw new Error(`${config.id}: ${what} ${name} of ${td.name} is not one of its teams`);
      return team;
    };
    const placements: PastDivision['placements'] = [];
    const listed = config.placements?.[td.name];
    if (listed) {
      usedPlacements.add(td.name);
      if (champion && listed[0] !== champion)
        throw new Error(`${config.id}: ${td.name} places ${listed[0]} first, TourneyMachine's champion is ${champion}`);
      listed.forEach((name, i) => {
        if (name !== null)
          placements.push({
            place: i + 1,
            team: named(name, 'placed team').key,
          });
      });
    } else if (champion) {
      placements.push({ place: 1, team: named(champion, 'champion').key });
    }
    const teams = [...byId.values()].sort((x, y) => x.name.localeCompare(y.name, 'en', { sensitivity: 'base' }));
    return {
      slug: uniqueSlug(pastDivisionSlug(td.name), divisionSlugs),
      name: td.name,
      format: config.formats?.[td.name] ?? formatFromName(td.name),
      teams,
      pools,
      games,
      placements,
      note: config.divisionNotes?.[td.name] ?? null,
    };
  });

  const unplaced = Object.keys(config.placements ?? {}).filter((n) => !usedPlacements.has(n));
  if (unplaced.length > 0) throw new Error(`${config.id}: placements name divisions the edition does not keep: ${unplaced.join(', ')}`);
  const unused = Object.keys(config.clubs).filter((n) => !usedClubNames.has(n));
  if (unused.length > 0) throw new Error(`${config.id}: club map names teams the pages do not print: ${unused.join(', ')}`);
  const unusedJoint = Object.keys(config.joint ?? {}).filter((n) => !usedJointNames.has(n));
  if (unusedJoint.length > 0) throw new Error(`${config.id}: joint map names teams the pages do not print: ${unusedJoint.join(', ')}`);

  return {
    id: config.id,
    series: config.series,
    name: config.name ?? tournament.name,
    organizer: config.organizer,
    kind: config.kind,
    region: config.region,
    start: config.start,
    end: config.end,
    venue: config.venue,
    place: config.place,
    calendarId: config.calendarId ?? null,
    next: config.next,
    resultsUrl,
    capturedOn,
    clubNote: config.clubNote,
    notes: config.notes,
    sources: [
      {
        url: resultsUrl,
        what: `TourneyMachine’s results for the ${tournament.name}`,
        quote: `${tournament.name} ${tournament.dates} ${tournament.location}`,
      },
      ...config.sources,
    ],
    divisions: out,
  };
}
