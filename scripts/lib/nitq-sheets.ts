/**
 * USA Field Hockey's National Indoor Tournament Qualifier result sheets (DESIGN §53, DATA-SOURCES §1.16g): the
 * 2025-26 qualifiers were not run on TourneyMachine, and USA Field Hockey posted each site's results as a one-page PDF
 * per age group, "National Indoor Tournament Qualifier Game-By-Game Results". This reads such a sheet's text, as
 * `pdftotext -layout` prints it, into its games, and assembles a site's sheets into an archive edition of the shape
 * TourneyMachine's give (lib/past-results/schema.ts), so the rating reads them like any other.
 *
 * A sheet prints one row per game: time, court, game number, team 1, its goals, "vs", the other's goals, team 2, and
 * beside the rows the pools' rosters, which are not read. Crossover games often print a team shorter than its pool
 * games do ("NL Blue" for "Next Level u16 Blue"): a team's name is the one it plays under at least twice, a name in
 * another letter case is the same team, and any other name printed once must be named in the sheet's `aliases`, or the
 * sheet is refused. The game keeps the name as printed (its side's label) and the team's key.
 */

import type { PastDivision, PastEdition, PastGame, PastSource } from '../../lib/past-results/schema';
import { pastDivisionSlug } from './past-results-tm';

export interface SheetGame {
  /** HH:MM, 24-hour. */
  time: string;
  court: string;
  number: string;
  teams: [string, string];
  score: [number, number];
}

const ROW = /^\s*(\d{1,2}):(\d{2})\s*([AP]M)\s+(\S+)\s+(\d+)\s+(\S.*?)\s+(\d+)\s+vs\.?\s+(\d+)\s+(\S.*?)(?:\s{2,}.*)?$/i;

/** The game rows of a sheet's text. Throws on a line that starts like a game row and does not read as one. */
export function parseSheet(text: string): SheetGame[] {
  const games: SheetGame[] = [];
  for (const line of text.split('\n')) {
    if (!/^\s*\d{1,2}:\d{2}\s*[AP]M\b/i.test(line)) continue;
    const m = ROW.exec(line);
    if (!m) throw new Error(`nitq sheet: cannot read the game row "${line.trim()}"`);
    let hour = Number(m[1]) % 12;
    if (m[3]!.toUpperCase() === 'PM') hour += 12;
    games.push({
      time: `${String(hour).padStart(2, '0')}:${m[2]}`,
      court: m[4]!,
      number: m[5]!,
      teams: [m[6]!.trim(), m[9]!.trim()],
      score: [Number(m[7]), Number(m[8])],
    });
  }
  if (games.length === 0) throw new Error('nitq sheet: no game rows');
  return games;
}

/**
 * Each printed name → the team's name: the name itself for a team that plays under it at least twice, the alias's
 * target, or the one name in another letter case. Throws on a name it cannot settle, or an alias the sheet does not use.
 */
export function teamNames(games: readonly SheetGame[], aliases: Readonly<Record<string, string>> = {}): Map<string, string> {
  const count = new Map<string, number>();
  for (const g of games) for (const t of g.teams) count.set(t, (count.get(t) ?? 0) + 1);
  const canonical = [...count].filter(([name, n]) => n >= 2 && !(name in aliases)).map(([name]) => name);
  const out = new Map<string, string>();
  for (const name of count.keys()) {
    if (name in aliases) {
      const target = aliases[name]!;
      if (!canonical.includes(target)) throw new Error(`nitq sheet: alias ${name} → ${target}, which is no team of the sheet`);
      out.set(name, target);
      continue;
    }
    if (canonical.includes(name)) {
      const same = canonical.filter((c) => c !== name && c.toLowerCase() === name.toLowerCase());
      // Two spellings each printed twice or more: the more frequent is the team's.
      const better = same.find((c) => count.get(c)! > count.get(name)! || (count.get(c) === count.get(name) && c < name));
      out.set(name, better ?? name);
      continue;
    }
    const same = canonical.filter((c) => c.toLowerCase() === name.toLowerCase());
    if (same.length !== 1) throw new Error(`nitq sheet: "${name}" is printed once and no alias names its team`);
    out.set(name, same[0]!);
  }
  const unused = Object.keys(aliases).filter((a) => !count.has(a));
  if (unused.length > 0) throw new Error(`nitq sheet: aliases the sheet does not print: ${unused.join(', ')}`);
  return out;
}

export interface NitqSheet {
  url: string;
  /** The division's name in the edition: 'U-16 Girls' or 'U-19 Girls'. */
  division: 'U-16 Girls' | 'U-19 Girls';
  /** The day the sheet's games were played (USA Field Hockey's host page gives each site's days). */
  date: string;
  /** Printed name → the team's name as its pool games print it, for names a crossover shortens. */
  aliases?: Readonly<Record<string, string>>;
}

export interface NitqSheetSite {
  /** `nitq-<site>-<year>`. */
  id: string;
  series: string;
  name: string;
  start: string;
  end: string;
  venue: string | null;
  place: string;
  sources: PastSource[];
  notes: string[];
  sheets: readonly NitqSheet[];
}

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
    const names = teamNames(games, sheet.aliases);
    const teamKeys = new Map<string, string>();
    for (const team of new Set(names.values())) {
      let key = keyOf(team) || 'team';
      while ([...teamKeys.values()].includes(key)) key = `${key}-2`;
      teamKeys.set(team, key);
    }
    const pastGames: PastGame[] = games.map((g) => ({
      number: g.number,
      date: sheet.date,
      time: g.time,
      field: `Court ${g.court}`,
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
      format: 'indoor',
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
        what: `USA Field Hockey’s ${s.division} game-by-game results sheet for the qualifier (PDF)`,
        quote: 'National Indoor Tournament Qualifier Game-By-Game Results',
      })),
      ...site.sources,
    ],
    divisions,
  };
}
