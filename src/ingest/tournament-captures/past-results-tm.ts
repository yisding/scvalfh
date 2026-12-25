/**
 * A finished TourneyMachine tournament, as its public pages print it (src/ingest/sources/tourneymachine/pages.ts), assembled
 * into one archived edition (src/domain/tournaments/past-results-schema.ts; DESIGN §44). Pure: scripts/by-hand/fetch-past-results.ts reads the
 * pages and hands them here, and tests/ingest/tournament-captures/past-results-tm.test.ts hands it captured ones.
 *
 * What is decided here, and nowhere else:
 *   - **Divisions** in age order (the first number in the name; a name with none last), then A–Z: TourneyMachine
 *     lists them in the order they were set up ("U-10", "U-14 Co-Ed", "U-12" …). A slug is the name with "U-14"
 *     read as "u14" ("U-14 Girls 11v11" → `u14-girls-11v11`). One that holds several age groups is split by its pools
 *     where the config says so (`splitByPool`).
 *   - **Teams** are every team a pool row or a game names, keyed by the slug of the printed name (made unique in
 *     the division). A team is tied to a club only through the edition's hand-checked `clubs` map, never by name
 *     alone here, and a joint squad to its clubs only through the `joint` map (DESIGN §51.3); a name in either map
 *     the pages do not print, or in both, fails the capture, so a renamed team is noticed.
 *   - **A game's stage**: a seeded side or a "B" number is a bracket game; two teams of one pool, a pool game; two
 *     teams of different pools, a crossover (TourneyMachine counts it in neither table); anything else, "other".
 *   - **A shoot-out** is a level game with a winner: TourneyMachine prints the goal it gave (2-1 for a 1-1), and the
 *     scorer's note says so. **A forfeit** has a winner and no score, as Junior Premier Hockey's (./jph-results.ts).
 *   - **The champion** is TourneyMachine's own "Champion" line, matched to the division's team by name.
 */

import type { PastDivision, PastEdition, PastGame, PastTeam } from '../../domain/tournaments/past-results-schema';
import { slugify, uniqueSlug } from '../../domain/tournaments/event-names';
import type { TmPageDivision, TmPageTournament } from '../sources/tourneymachine/pages';

// The capture config's types moved to src/domain/club-rating/capture-config.ts with the rated editions (DESIGN §59.3).
import { wonOf } from '../../domain/tournaments/knockout';
import type { TmEditionConfig } from '../../domain/club-rating/capture-config';
/**
 * The divisions of the tournament page the edition keeps (`skipDivisions` left out). Throws on a skip it does not print. A
 * division `splitByPool` names is kept, as its page has to be read before it is split.
 */
export function keptTmDivisions<T extends { name: string }>(config: Pick<TmEditionConfig, 'id' | 'skipDivisions' | 'splitByPool'>, divisions: readonly T[]): T[] {
  const skip = new Set(config.skipDivisions ?? []);
  const missing = [...skip].filter((n) => !divisions.some((d) => d.name === n || config.splitByPool?.[d.name]?.includes(n)));
  if (missing.length > 0) throw new Error(`${config.id}: skipDivisions names divisions the page does not print: ${missing.join(', ')}`);
  return divisions.filter((d) => !skip.has(d.name));
}

type TmListedDivision = TmPageTournament['divisions'][number];

/**
 * One division as the several `splitByPool` says it is, each with its own pools (the word off their names), their teams' games and
 * no champion. Throws on a pool that begins with none of the words, a word no pool begins with, or a game not between two teams of
 * one.
 */
function splitTmDivision(id: string, listed: TmListedDivision, page: TmPageDivision, words: readonly string[]): Array<{ listed: TmListedDivision; page: TmPageDivision }> {
  const champion = page.champion ?? listed.champion;
  if (champion) throw new Error(`${id}: ${listed.name} names one champion, ${champion}, and is split by pool`);
  const wordOf = new Map<string, string>();
  for (const pool of page.pools) {
    const word = words.find((w) => pool.name.startsWith(`${w} `));
    if (!word) throw new Error(`${id}: ${listed.name}'s pool ${pool.name} begins with none of ${words.join(', ')}`);
    for (const row of pool.rows) wordOf.set(row.teamId, word);
  }
  const gameWord = (g: TmPageDivision['games'][number]) => {
    const [a, b] = g.sides.map((s) => (s.teamId ? wordOf.get(s.teamId) : undefined));
    if (!a || a !== b) throw new Error(`${id}: ${listed.name} ${g.number} is not between two teams of one of ${words.join(', ')}`);
    return a;
  };
  const games = page.games.map((g) => ({ g, word: gameWord(g) }));
  return words.map((word) => {
    // The word is the division's name now: "U14 Pool A - Witch" is its "Pool A - Witch".
    const pools = page.pools.filter((p) => p.name.startsWith(`${word} `)).map((p) => ({ ...p, name: p.name.slice(word.length + 1).trim() }));
    if (pools.length === 0) throw new Error(`${id}: ${listed.name} has no pool of ${word}`);
    return {
      listed: { id: `${listed.id} ${word}`, name: word, champion: null },
      page: { champion: null, pools, games: games.filter((x) => x.word === word).map((x) => x.g) },
    };
  });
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
  const unsplit = Object.keys(config.splitByPool ?? {}).filter((n) => !tournament.divisions.some((d) => d.name === n));
  if (unsplit.length > 0) throw new Error(`${config.id}: splitByPool names divisions the page does not print: ${unsplit.join(', ')}`);
  const read = keptTmDivisions(config, tournament.divisions).flatMap((listed) => {
    const page = divisions.get(listed.id);
    if (!page) throw new Error(`${config.id}: division ${listed.name} not read`);
    const words = config.splitByPool?.[listed.name];
    return words ? splitTmDivision(config.id, listed, page, words) : [{ listed, page }];
  });
  const skip = new Set(config.skipDivisions ?? []);
  const kept = read.filter((d) => !skip.has(d.listed.name)).sort((a, b) => ageOf(a.listed.name) - ageOf(b.listed.name) || a.listed.name.localeCompare(b.listed.name));
  const divisionSlugs = new Set<string>();

  const out: PastDivision[] = kept.map(({ listed: td, page }) => {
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
    const unplayed = new Set(config.unplayed?.[td.name] ?? []);
    const playedGames = page.games.filter((g) => {
      if (!unplayed.delete(g.number)) return true;
      if (g.score === null || g.score[0] !== 0 || g.score[1] !== 0) throw new Error(`${config.id}: ${td.name} ${g.number} is not printed 0-0, so it was played`);
      return false;
    });
    const games: PastGame[] = playedGames.map((g) => {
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
      // The score alone decides: TourneyMachine marks the first side of EVERY level game as its winner, a pool draw's
      // and a bracket game's alike, whichever went on to play the next round. So a level game names no winner here
      // (docs/data-sources/tournaments.md §1.16c). A shoot-out's goal is printed in the score, so its winner is known.
      const printed = g.score;
      const winner: 0 | 1 | null = printed === null || printed[0] === printed[1] ? null : printed[0] > printed[1] ? 0 : 1;
      let score = printed;
      if (g.settledBy === 'shoot-out' && winner !== null) {
        const level = Math.min(...printed!);
        if (Math.max(...printed!) !== level + 1) throw new Error(`${config.id}: ${td.name} ${g.number} is noted a shoot-out and printed ${printed!.join('-')}`);
        score = [level, level];
      }
      if (g.settledBy === 'forfeit') {
        if (winner === null) throw new Error(`${config.id}: ${td.name} ${g.number} is noted a forfeit and names no winner`);
        score = null;
        label = label === null ? 'Forfeit' : `${label}, forfeit`;
      }
      return {
        number: g.number,
        date: g.date,
        time: g.time,
        field: g.field,
        stage,
        label,
        pool,
        sides,
        score,
        winner,
      };
    });
    if (unplayed.size > 0) throw new Error(`${config.id}: ${td.name} prints no game ${[...unplayed].join(', ')}`);
    const champion = page.champion ?? td.champion;
    const named = (name: string, what: string) => {
      const own = [...byId.values()];
      // The champion's line can leave off the star some organizers end a team's name with: "Wizards" for "Wizards*".
      const team = own.find((t) => t.name === name) ?? own.find((t) => t.name === `${name}*`);
      if (!team) throw new Error(`${config.id}: ${what} ${name} of ${td.name} is not one of its teams`);
      return team;
    };
    const placements: PastDivision['placements'] = [];
    let noChampion: string | null = null;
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
      const { key } = named(champion, 'champion');
      const won = wonOf({ games, pools }, key);
      if (won === 'whole') placements.push({ place: 1, team: key });
      else if (won === 'lower') noChampion = `The teams played several knockouts, split by pool place. ${champion}, the one TourneyMachine names as the winner, won a lower one.`;
      else noChampion = `The division’s pools did not all play for one title. ${champion}, the one TourneyMachine names as the winner, won the games one part of them played.`;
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
      note: config.divisionNotes?.[td.name] ?? noChampion,
    };
  });

  const unplaced = Object.keys(config.placements ?? {}).filter((n) => !usedPlacements.has(n));
  if (unplaced.length > 0) throw new Error(`${config.id}: placements name divisions the edition does not keep: ${unplaced.join(', ')}`);
  const unkept = Object.keys(config.unplayed ?? {}).filter((n) => !kept.some((d) => d.listed.name === n));
  if (unkept.length > 0) throw new Error(`${config.id}: unplayed games are of divisions the edition does not keep: ${unkept.join(', ')}`);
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
