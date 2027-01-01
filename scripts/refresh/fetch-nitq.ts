#!/usr/bin/env tsx
/**
 * Read the National Indoor Tournament Qualifier season (DESIGN §49.8; DATA-SOURCES §1.16d, §1.16j) into
 * data/field-hockey/nitq.json, every site of src/domain/tournaments/nitq-season.ts read so far, and, with `--official`, USA Field
 * Hockey's own lists of the qualified teams into data/field-hockey/nitq-qualified.json. Field hockey's alone.
 *
 *   pnpm fetch-nitq                    the sites in their refresh window today, Eastern (nitqSiteActive)
 *   pnpm fetch-nitq --playing          the sites that play today or played yesterday (the runs of a game day)
 *   pnpm fetch-nitq --site brighton    one site (repeatable), whatever the date
 *   pnpm fetch-nitq --all              every site of the season
 *   pnpm fetch-nitq --official         also read USA Field Hockey's "NIT Qualified Teams" page, while there are sites to read
 *   pnpm fetch-nitq --force            read a site's pages even when its version is the committed one
 *   pnpm fetch-nitq --dry-run          fetch and report, write nothing
 *   pnpm fetch-nitq --today <date>     take this Eastern date as today (tests)
 *   pnpm fetch-nitq --fetched-at <iso> stamp what is read with this time (tests)
 *   pnpm fetch-nitq --out <path> --official-out <path>   write somewhere else
 *
 * A site's TourneyMachine tournament is the committed file's once read. Until then the run looks it up in
 * TourneyMachine's search (one request: `Tournaments/Search?query=NITQ`), as the tournament whose customer is USA
 * Field Hockey, whose first day is the site's and whose town is one of the site's (DATA-SOURCES §1.16d). A site not posted
 * yet is skipped and said so, in a warning from two days before it plays. From its first day on the workflow is given its
 * name too (`unlisted`), and unlisted-qualifiers.ts opens an issue.
 *
 * For each site with a tournament, the run is scripts/refresh/fetch-festival.ts's for a pages event: the ~30-byte version
 * stamp first, and only when it moved (or with --force) the tournament page and one page per division, normalized by
 * src/ingest/sources/tourneymachine/pages-event.ts. The venue is the host table's when it names one, else the tournament
 * title's ("2026 Ithaca College NITQ" → Ithaca College, in the site's town).
 *
 * A site that cannot be read or normalized, or whose days or age groups are not the host table's, keeps its committed
 * entry and makes the run exit 1, after the others are written: one qualifier must not stop a weekend's other sites.
 * Each file is written only when its content (everything but `fetchedAt`) changed, so a quiet run leaves nothing to
 * commit.
 *
 * Field hockey's alone. Node's built-in fetch ignores HTTPS_PROXY; behind a proxy run it with NODE_USE_ENV_PROXY=1.
 */

import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { parseFetchedAtFlag } from '../../src/ingest/pipeline/cli-flags';
import { FESTIVAL_EVENTS } from '../../src/domain/tournaments/live-events';
import { festivalContentKey } from '../../src/domain/tournaments/event-file-schema';
import type { FestivalFile } from '../../src/domain/tournaments/event-file-schema';
import { NITQ_SEASON, nitqSite, nitqSiteActive, nitqVenueFromTitle } from '../../src/domain/tournaments/nitq-season';
import type { NitqSite } from '../../src/domain/tournaments/nitq-season';
import { NitqOfficialFileSchema, NitqSeasonFileSchema } from '../../src/domain/tournaments/nitq-schema';
import type { NitqOfficialFile, NitqSeasonFile } from '../../src/domain/tournaments/nitq-schema';
import { dayDiff } from '../../src/core/dates';
import { validateData } from '../../src/core/schema-primitives';
import { contentKey } from '../../src/core/stable-json';
import { HttpClient } from '../../src/ingest/sources/http';
import { IS_FIELD_HOCKEY, SPORT_ID } from '../../src/catalog/sports/current';
import { parseNitQualified } from '../../src/ingest/sources/usafh-nit-qualified';
import { unclaimedTeams } from '../../src/domain/tournaments/national-club-registry';
import { getNationalClubs } from '../../src/store/tournaments/national-clubs';
import { runCliIfMain } from '../lib/cli';
import { asPath, readFlags } from '../lib/flags';
import type { FlagTable } from '../lib/flags';
import { validateAssembled, writeIfChanged } from '../../src/ingest/team-files/team-file';
import { festivalCounts } from '../../src/ingest/sources/tourneymachine/feed-event';
import {
  lastUpdatedUrl,
  tmDivisionPageUrl,
  tmTournamentPageUrl,
} from '../../src/ingest/sources/tourneymachine/requests';
import { parseLastUpdated } from '../../src/ingest/sources/tourneymachine/feed-version';
import { parseTmTournamentPage } from '../../src/ingest/sources/tourneymachine/pages';
import { normalizeFestivalPages } from '../../src/ingest/sources/tourneymachine/pages-event';
import { isOn } from './tournament-versions';

const USAGE =
  'Usage: pnpm fetch-nitq [--playing] [--site <slug>]… [--all] [--official] [--force] [--dry-run] [--today <YYYY-MM-DD>] [--fetched-at <iso>] [--out <path>] [--official-out <path>]';

const DATA = path.resolve(import.meta.dirname, '..', '..', 'data', 'field-hockey');

/** TourneyMachine's tournament search, as its own site calls it: the NITQ sites are the hits for "NITQ". */
export const TM_SEARCH_URL = 'https://api.tourneymachine.com/v2/Tournaments/Search?query=NITQ&per_page=100';

/** How many days before a site plays a run warns that TourneyMachine does not list it. */
const WARN_DAYS = 2;

/** What the workflow is told of the sites being played that TourneyMachine does not list. */
export interface Unlisted {
  /** Their slugs. */
  sites: readonly string[];
  /** USA Field Hockey's tournaments in the search that are no site's: one may be theirs, in another town or on another day. */
  others: readonly string[];
}

interface Args {
  playing: boolean;
  sites: string[];
  all: boolean;
  official: boolean;
  force: boolean;
  dryRun: boolean;
  today: string | null;
  fetchedAt: string | null;
  out: string;
  officialOut: string;
  help: boolean;
}

const FLAGS: FlagTable<Args> = {
  '--playing': { to: 'playing', is: true },
  '--site': { to: 'sites', read: (slug, _flag, args) => [...args.sites, asSite(slug)] },
  '--all': { to: 'all', is: true },
  '--official': { to: 'official', is: true },
  '--force': { to: 'force', is: true },
  '--dry-run': { to: 'dryRun', is: true },
  '--today': { to: 'today', read: asDay },
  '--fetched-at': { to: 'fetchedAt', read: parseFetchedAtFlag },
  '--out': { to: 'out', read: asPath },
  '--official-out': { to: 'officialOut', read: asPath },
  '--help': { to: 'help', is: true },
};

function asSite(slug: string): string {
  if (!nitqSite(slug)) throw new Error(`unknown site ${slug}: expected one of ${NITQ_SEASON.sites.map((s) => s.slug).join(', ')}`);
  return slug;
}

function asDay(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error(`--today: not a date: ${value}`);
  return value;
}

const parseArgs = (argv: readonly string[]): Args =>
  readFlags<Args>(
    argv,
    {
      playing: false,
      sites: [],
      all: false,
      official: false,
      force: false,
      dryRun: false,
      today: null,
      fetchedAt: null,
      out: path.join(DATA, 'nitq.json'),
      officialOut: path.join(DATA, 'nitq-qualified.json'),
      help: false,
    },
    FLAGS,
    USAGE,
  );

/** Today in the Eastern zone every NITQ site plays in. */
function easternToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

/** One hit of TourneyMachine's search, the fields read. */
export interface TmSearchHit {
  customer?: string;
  title?: string;
  orderByDate?: string;
  cityStates?: string[];
  link?: string;
}

const idOf = ({ link }: TmSearchHit): string | undefined => /IDTournament=([A-Za-z0-9]+)/.exec(link ?? '')?.[1];

/** The site's tournament among the search hits: USA Field Hockey's, on the site's first day, in one of its towns. */
export function findSiteTournament(site: NitqSite, hits: readonly TmSearchHit[]): { id: string; title: string } | null {
  const day = site.startDate.replace(/-/g, '');
  const towns = site.towns.map((t) => t.toLowerCase());
  const found = hits.filter((h) => h.customer === 'USA Field Hockey' && h.orderByDate === day && (h.cityStates ?? []).some((c) => towns.includes(c.toLowerCase())) && idOf(h));
  if (found.length !== 1) return null;
  return { id: idOf(found[0]!)!, title: found[0]!.title ?? '' };
}

/** USA Field Hockey's tournaments among the hits that `findSiteTournament` gives no site, in a line each. */
export function tournamentsOfNoSite(hits: readonly TmSearchHit[]): string[] {
  const ofSites = new Set(NITQ_SEASON.sites.flatMap((site) => findSiteTournament(site, hits)?.id ?? []));
  return hits
    .filter((h) => h.customer === 'USA Field Hockey' && !ofSites.has(idOf(h) ?? ''))
    .map(({ title, cityStates = [], orderByDate, link }) => [title, ...cityStates, orderByDate, link].filter(Boolean).join(' · '));
}

/** The committed file at `out`, validated; null when there is none. A file that does not validate stops the run. */
function readJson<T>(out: string, parse: (raw: unknown) => T): T | null {
  if (!existsSync(out)) return null;
  return parse(JSON.parse(readFileSync(out, 'utf8')) as unknown);
}

export async function main(argv: readonly string[], fetchImpl: typeof fetch = globalThis.fetch): Promise<number> {
  const args = parseArgs(argv);
  if (args.help) {
    console.log(USAGE);
    return 0;
  }
  if (!IS_FIELD_HOCKEY) {
    console.log(`fetch-nitq: SCVAL_SPORT=${SPORT_ID} has no NITQ (field hockey's alone), so there is nothing to fetch. Nothing written.`);
    return 0;
  }
  const http = new HttpClient({ onLog: (line) => console.log(line), fetchImpl });
  const fetchedAt = args.fetchedAt ?? new Date().toISOString();
  const today = args.today ?? easternToday();
  const previous = readJson(args.out, (raw) => NitqSeasonFileSchema.parse(raw));
  const sites = NITQ_SEASON.sites.filter((s) => {
    if (args.sites.length > 0) return args.sites.includes(s.slug);
    if (args.playing) return isOn(s, Date.parse(`${today}T17:00:00Z`));
    return args.all || nitqSiteActive(s, today);
  });
  console.log(`fetch-nitq: ${today} Eastern; sites to read: ${sites.map((s) => s.slug).join(', ') || 'none'}`);

  let failed = 0;
  const next: Record<string, FestivalFile> = { ...(previous?.sites ?? {}) };
  let hits: TmSearchHit[] | null = null;
  const unlisted: string[] = [];
  for (const site of sites) {
    try {
      const before = previous?.sites[site.slug] ?? null;
      let id = before?.tournament.id ?? null;
      let title = before?.tournament.name ?? '';
      if (id === null) {
        hits ??= ((JSON.parse((await http.text(TM_SEARCH_URL, 'application/json')).body) as { result?: TmSearchHit[] }).result ?? []);
        const found = findSiteTournament(site, hits);
        if (!found) {
          const said = `fetch-nitq: ${site.slug}: not on TourneyMachine yet (no USA Field Hockey NITQ in ${site.towns.join(' or ')} on ${site.startDate})`;
          console.log(dayDiff(today, site.startDate) <= WARN_DAYS ? `::warning::${said}` : said);
          if (today >= site.startDate) unlisted.push(site.slug);
          continue;
        }
        ({ id, title } = found);
        console.log(`fetch-nitq: ${site.slug}: found ${title} (${id})`);
      }
      const version = parseLastUpdated((await http.text(lastUpdatedUrl(id), 'application/json')).body);
      if (!args.force && before !== null && before.sourceVersion === version) {
        console.log(`fetch-nitq: ${site.slug}: unchanged upstream (${version}); nothing fetched`);
        continue;
      }
      const tournamentHtml = (await http.text(tmTournamentPageUrl(id), 'text/html')).body;
      const divisionHtml: Record<string, string> = {};
      for (const d of parseTmTournamentPage(tournamentHtml).divisions) {
        divisionHtml[d.id] = (await http.text(tmDivisionPageUrl(id, d.id), 'text/html')).body;
      }
      const venueName = site.venue?.name ?? before?.tournament.venue.name ?? nitqVenueFromTitle(title || parseTmTournamentPage(tournamentHtml).name);
      if (!venueName) throw new Error(`no venue: the host table names none and "${title}" is not "<year> <venue> NITQ"`);
      const file = normalizeFestivalPages(
        { tournamentId: id, tournamentHtml, divisionHtml },
        {
          fetchedAt,
          sourceVersion: version,
          infoUrl: NITQ_SEASON.infoUrl,
          venue: site.venue ?? { name: venueName, city: site.city, state: site.state },
          defaultFormat: FESTIVAL_EVENTS.nitq.defaultFormat,
          previous: before,
        },
      );
      // Alone, so that what is wrong with one site is that site's failure and not the whole file's.
      validateData(site.slug, NitqSeasonFileSchema, { sites: { [site.slug]: file } });
      // The previous entry stays whole (its fetchedAt too) when nothing but the read time moved.
      next[site.slug] = before !== null && festivalContentKey(before) === festivalContentKey(file) ? before : file;
      const { games, finals } = festivalCounts(file);
      console.log(`fetch-nitq: ${site.slug}: ${file.divisions.length} divisions, ${file.teams.length} teams, ${finals} of ${games} games final`);
      for (const { team, club } of unclaimedTeams(getNationalClubs(), 'nitq', file.teams.map((t) => t.name))) {
        // An annotation on the run, which a person sees: the team is on no club's page until the club is listed for the season.
        console.log(`::warning::fetch-nitq: ${site.slug}: no club of the season claims "${team}", which starts as ${club}'s teams do (data/field-hockey/national-clubs.json)`);
      }
    } catch (err) {
      failed++;
      console.error(`FAILED: ${site.slug}: ${(err as Error).message}; its committed entry is kept`);
    }
  }

  if (process.env.GITHUB_OUTPUT) {
    const told: Unlisted = { sites: unlisted, others: tournamentsOfNoSite(hits ?? []) };
    appendFileSync(process.env.GITHUB_OUTPUT, `unlisted=${JSON.stringify(told)}\n`);
  }

  // Sites in the host table's order, so the file reads like the season.
  const ordered: NitqSeasonFile = {
    sites: Object.fromEntries(NITQ_SEASON.sites.filter((s) => next[s.slug]).map((s) => [s.slug, next[s.slug]!])),
  };
  const validated = validateAssembled(NitqSeasonFileSchema, ordered);
  if (validated === null) return 1;
  // writeIfChanged wants a fetchedAt to report: the latest site read.
  const stamp = (f: NitqSeasonFile) => ({ ...f, fetchedAt: Object.values(f.sites).map((s) => s.fetchedAt).sort().at(-1) ?? fetchedAt });
  writeIfChanged({
    out: args.out,
    dryRun: args.dryRun,
    whole: previous ? stamp(previous) : null,
    contentKey: (f) => contentKey({ sites: f.sites }, ['fetchedAt']),
    validated: stamp(validated),
    file: validated,
    exitCode: 0,
  });

  if (args.official && sites.length > 0) {
    try {
      const html = (await http.text(NITQ_SEASON.qualifiedUrl, 'text/html')).body;
      const official: NitqOfficialFile = { fetchedAt, url: NITQ_SEASON.qualifiedUrl, lists: parseNitQualified(html) };
      const before = readJson(args.officialOut, (raw) => NitqOfficialFileSchema.parse(raw));
      console.log(`fetch-nitq: USA Field Hockey lists ${official.lists.map((l) => `${l.age} ${l.heading} (${l.teams.length})`).join('; ')}`);
      const valid = validateAssembled(NitqOfficialFileSchema, official);
      if (valid === null) return 1;
      writeIfChanged({
        out: args.officialOut,
        dryRun: args.dryRun,
        whole: before,
        contentKey: (f) => contentKey(f, ['fetchedAt']),
        validated: valid,
        file: valid,
        exitCode: 0,
      });
    } catch (err) {
      failed++;
      console.error(`FAILED: USA Field Hockey's qualified teams page: ${(err as Error).message}; the committed lists are kept`);
    }
  }
  return failed > 0 ? 1 : 0;
}

runCliIfMain(import.meta.url, (argv) => main(argv));
