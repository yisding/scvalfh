/**
 * USA Field Hockey's National Indoor Tournament Qualifier result sheets (DESIGN §53, DATA-SOURCES §1.16g): the
 * 2025-26 qualifiers were not run on TourneyMachine, and USA Field Hockey posted each site's results as a one-page PDF
 * per age group, "National Indoor Tournament Qualifier Game-By-Game Results". This reads such a sheet's text, as
 * `pdftotext -layout` prints it, into its games, and assembles a site's sheets into an archive edition of the shape
 * TourneyMachine's give (lib/past-results/schema.ts), so the rating reads them like any other.
 *
 * A sheet prints one row per game: time, court, game number, team 1, its goals, "vs", the other's goals, team 2, and
 * beside the rows the pools' rosters, which are not read. Crossover games often print a team shorter than its pool
 * games do ("NL Blue" for "Next Level u16 Blue"), some after its pool place ("A4 - MID-JERSEY KNIGHTS WHITE", read
 * without the place): a team's name is the one it plays under at least twice, a name in
 * another letter case is the same team, and any other name printed once must be named in the sheet's `aliases`, or the
 * sheet is refused. The game keeps the name as printed (its side's label) and the team's key.
 *
 * Region 5's 2025 U-19 Regional Club Championship was posted on the same kind of sheet (DESIGN §71): two days on one
 * page, parted by a "DAY TWO BEGINS" line, and fields for courts.
 */

import type { PastDivision, PastEdition, PastGame } from '../../lib/past-results/schema';
import { pastDivisionSlug } from './past-results-tm';

export interface SheetGame {
  /** 2 for a game below the sheet's "DAY TWO BEGINS" line; absent on the first day. */
  day?: 2;
  /** HH:MM, 24-hour. */
  time: string;
  court: string;
  number: string;
  teams: [string, string];
  score: [number, number];
}

const ROW = /^\s*(\d{1,2}):(\d{2})\s*([AP]M)\s+(\S+)\s+(\d+)\s+(\S.*?)\s+(\d+)\s+vs\.?\s+(\d+)\s+(\S.*?)(?:\s{2,}.*)?$/i;

const EMPTY = /^\s*\d{1,2}:\d{2}\s*[AP]M\s+\S+\s+\d+\s+\d*\s*vs\.?\s*\d*\s*(?:Pool \S+)?\s*$/i;

/** A crossover's team without the pool place some sheets print before it: 'A4 - MID-JERSEY KNIGHTS WHITE'. */
const crossoverName = (name: string) => name.trim().replace(/^[A-H]\d{1,2}\s+-\s+/, '');

/** The game rows of a sheet's text. Throws on a line that starts like a game row and does not read as one. */
export function parseSheet(text: string): SheetGame[] {
  const games: SheetGame[] = [];
  let dayTwo = false;
  for (const line of text.split('\n')) {
    if (/^\s*DAY TWO BEGINS\b/i.test(line)) dayTwo = true;
    if (!/^\s*\d{1,2}:\d{2}\s*[AP]M\b/i.test(line)) continue;
    // A row the sheet leaves unfilled: no team on either side (a pool's last round that some 2024-25 sheets print empty).
    if (EMPTY.test(line)) continue;
    const m = ROW.exec(line);
    if (!m) throw new Error(`nitq sheet: cannot read the game row "${line.trim()}"`);
    const teams = [crossoverName(m[6]!), crossoverName(m[9]!)] as [string, string];
    // A side the sheet names only by its pool place ('A4' v 'F4': who finished there is printed nowhere) or as '0' (an
    // empty pool slot, its games recorded 3-0) is no team: the game is not read.
    if (teams.some((t) => /^(?:[A-H]\d{1,2}|\d+)$/.test(t))) continue;
    let hour = Number(m[1]) % 12;
    if (m[3]!.toUpperCase() === 'PM') hour += 12;
    games.push({
      ...(dayTwo ? { day: 2 as const } : {}),
      time: `${String(hour).padStart(2, '0')}:${m[2]}`,
      court: m[4]!,
      number: m[5]!,
      teams,
      score: [Number(m[7]), Number(m[8])],
    });
  }
  if (games.length === 0) throw new Error('nitq sheet: no game rows');
  return games;
}

/**
 * Each printed name → the team's name. A name printed at least twice names a team; spellings that differ only in letter
 * case are one team, under its most printed spelling. A name printed once is an alias's, or another case of a team's. Throws on a name it cannot settle, or an alias the sheet does not use.
 */
export function teamNames(games: readonly SheetGame[], aliases: Readonly<Record<string, string>> = {}): Map<string, string> {
  const count = new Map<string, number>();
  for (const g of games) for (const t of g.teams) count.set(t, (count.get(t) ?? 0) + 1);
  const canonical = [...count].filter(([name, n]) => n >= 2 && !(name in aliases)).map(([name]) => name);
  // One spelling per case-folded name: the most printed, then the first in code-point order.
  const representative = new Map<string, string>();
  for (const c of canonical) {
    const folded = c.toLowerCase();
    const best = representative.get(folded);
    if (best === undefined || count.get(c)! > count.get(best)! || (count.get(c) === count.get(best) && c < best)) representative.set(folded, c);
  }
  const out = new Map<string, string>();
  for (const name of count.keys()) {
    if (name in aliases) {
      const target = aliases[name]!;
      if (!canonical.includes(target)) throw new Error(`nitq sheet: alias ${name} → ${target}, which is no team of the sheet`);
      out.set(name, representative.get(target.toLowerCase())!);
      continue;
    }
    const team = representative.get(name.toLowerCase());
    if (team === undefined) throw new Error(`nitq sheet: "${name}" is printed once and no alias names its team`);
    out.set(name, team);
  }
  const unused = Object.keys(aliases).filter((a) => !count.has(a));
  if (unused.length > 0) throw new Error(`nitq sheet: aliases the sheet does not print: ${unused.join(', ')}`);
  return out;
}

// The capture config's types moved to lib/club-rating/capture-config.ts with the rated editions (DESIGN §59.3).
import type { NitqSheet, NitqSheetSite } from '../../lib/club-rating/capture-config';
export type { NitqSheet, NitqSheetSite };

const keyOf = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** A site's sheets, each read from its text, as one archive edition. */
export function assembleSheetEdition(site: NitqSheetSite, texts: ReadonlyMap<string, string>, capturedOn: string): PastEdition {
  const divisions: PastDivision[] = site.sheets.map((sheet) => {
    const text = texts.get(sheet.url);
    if (text === undefined) throw new Error(`${site.id}: no text for ${sheet.url}`);
    const games = parseSheet(text);
    if (games.some((g) => g.day === 2) !== (sheet.dayTwo !== undefined)) throw new Error(`${site.id}: a second day on the sheet or in its entry, not both`);
    const names = teamNames(games, sheet.aliases);
    const teamKeys = new Map<string, string>();
    for (const team of new Set(names.values())) {
      let key = keyOf(team) || 'team';
      while ([...teamKeys.values()].includes(key)) key = `${key}-2`;
      teamKeys.set(team, key);
    }
    const pastGames: PastGame[] = games.map((g) => ({
      number: g.number,
      date: g.day === 2 ? sheet.dayTwo! : sheet.date,
      time: g.time,
      field: `${site.outdoor ? 'Field' : 'Court'} ${g.court}`,
      stage: 'other',
      label: null,
      pool: null,
      sides: g.teams.map((t) => ({ team: teamKeys.get(names.get(t)!)!, label: t, seed: null })) as PastGame['sides'],
      score: g.score,
      winner: g.score[0] === g.score[1] ? null : g.score[0] > g.score[1] ? 0 : 1,
    }));
    return {
      slug: pastDivisionSlug(sheet.division),
      name: sheet.division,
      format: site.outdoor ? null : 'indoor',
      teams: [...teamKeys]
        .map(([name, key]) => ({ key, name, club: null }))
        .sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' })),
      pools: [],
      games: pastGames,
      placements: [],
      note: null,
    };
  });
  return {
    id: site.id,
    series: site.series,
    name: site.name,
    organizer: 'USA Field Hockey',
    kind: 'national-event',
    region: 'national',
    start: site.start,
    end: site.end,
    venue: site.venue,
    place: site.place,
    calendarId: null,
    next: { calendarId: null, href: null },
    resultsUrl: site.sheets[0]!.url,
    capturedOn,
    clubNote: null,
    notes: site.notes,
    sources: [
      ...site.sheets.map((s) => ({
        url: s.url,
        what: `USA Field Hockey’s ${s.division} game-by-game results sheet for ${site.outdoor?.event ?? 'the qualifier'} (PDF)`,
        quote: site.outdoor?.heading ?? 'National Indoor Tournament Qualifier Game-By-Game Results',
      })),
      ...site.sources,
    ],
    divisions,
  };
}
