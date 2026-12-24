/**
 * The live resource table (DATA-SOURCES §5.0): for every ResourceKey kind, its upstream URL, which request
 * budget it counts against, its recorded file extension, whether its body is a hash, and how
 * LiveTransport fetches it. src/ingest/pipeline/transport.ts reads every per-kind fact from here, so a new
 * kind is one entry below (plus its key and corpus path in src/ingest/pipeline/contract.ts), and a kind
 * without an entry is a compile error.
 *
 * The corpus path stays in contract.ts (resourcePath), which must not load src/ingest/sources at runtime.
 */

import { requireCcs, sdsBracketSheetCsvUrl } from '../../catalog/leagues/config/sections';
import { getDivision, getLeague } from '../../catalog/leagues/leagues';
import { BOOTSTRAP_URL } from '../../catalog/sports/current-season';
import { getTeamBySlug } from '../../catalog/teams/teams';
import type { DivisionId, TeamSlug } from '../../model/ids';
import { googleDocTextUrl } from '../official/bval-live';
import { officialChangesCellText, sha256Hex } from '../official/validate';
import { CCS_ICAL_URL } from '../sources/ccs';
import { CIFSS_SEASON_FROM, cifssListingUrl } from '../sources/cifss';
import type { HttpClient, RawResponse } from '../sources/http';
import { maxprepsLeagueMetaUrl, maxprepsScheduleUrl, maxprepsStandingsUrl, type MaxPrepsClient } from '../sources/maxpreps/requests';
import { isTournamentPageUrl, tournamentDivisionsUrl } from '../sources/maxpreps/tournament';
import { sbliveLeagueScoresUrl, sbliveScoresUrl } from '../sources/sblive/requests';
import { SCVAL_STANDINGS_INDEX, scvalScheduleUrl } from '../sources/scval/requests';
import { teamsidelineLevelUrl } from '../sources/teamsideline/requests';
import { VNN_SITE_IDS, vnnIcsUrl } from '../sources/vnn-ics';
import { TransportError, type ResourceKey } from './contract';
import type { RequestHost } from './contract';

/**
 * The prefix of the misconfiguration errors thrown while resolving a key. It keeps the module name
 * these messages carried before the table moved out of transport.ts, since LiveTransport copies them
 * into a SourceStatus `error` that is committed with the snapshot.
 */
/** The prefix of a failed read's message. It is copied into the snapshot's committed source notes, so it keeps the name it was first written with. */
const ERR = 'lib/pipeline/transport.ts';

export type ResourceKind = ResourceKey['kind'];
export type KeyOf<K extends ResourceKind> = Extract<ResourceKey, { kind: K }>;

export type TextClient = Pick<HttpClient, 'text' | 'bytes'>;

/** What a live fetch may use: LiveTransport's clients. */
export interface LiveClients {
  maxpreps: Pick<MaxPrepsClient, 'raw'>;
  http: TextClient;
  sblive: TextClient;
  /** pdftotext over the SCVAL grid PDF bytes. */
  toText(bytes: Uint8Array): string;
}

export interface ResourceSpec<Key extends ResourceKey> {
  /** Which budget the resource counts against (the summary line's `requests maxpreps:<n> sblive:<n> official:<n>`). */
  host: RequestHost;
  /** File extension of a recorded resource. */
  ext: '.json' | '.html' | '.ics' | '.txt' | '.csv';
  /** The body is a hash by contract (§7.2): served and recorded as one bare hex line. */
  hashBody?: true;
  /** The upstream URL. Pure; throws only for a key the configuration cannot address. */
  url(key: Key): string;
  /** One live read of `url`. HTTP and network failures throw; LiveTransport turns them into TransportError. */
  fetch(c: LiveClients, url: string, key: Key): Promise<RawResponse>;
}

function teamOrThrow(slug: TeamSlug) {
  const team = getTeamBySlug(slug);
  if (!team) throw new Error(`${ERR}: unknown team slug ${slug}`);
  return team;
}

/**
 * A division's MaxPreps league id, or a throw for a division MaxPreps publishes no table for (the
 * San Diego Section's Valley division: src/catalog/leagues/config/field-hockey/north-county.ts sets maxprepsLeagueId null, DESIGN §24.5).
 * Steps 03 and 04 never build a key for such a division (league-meta-step.ts and reported-step.ts skip it with
 * no request), so reaching this throw is a pipeline bug, and it surfaces before any request instead
 * of as a GET of `/leagues/null/v1`.
 */
function maxprepsLeagueIdOrThrow(division: DivisionId): string {
  const id = getDivision(division).maxprepsLeagueId;
  if (id === null) throw new Error(`${ERR}: MaxPreps publishes no table for ${division}`);
  return id;
}

/** MaxPrepsClient.raw: its gate, retries and User-Agent. */
const maxprepsRaw = (c: LiveClients, url: string) => c.maxpreps.raw(url);

async function httpText(client: TextClient, url: string, accept?: string): Promise<RawResponse> {
  // No `accept` argument at all when none is given, so the client's own default applies.
  const res = accept === undefined ? await client.text(url) : await client.text(url, accept);
  return { url: res.url, httpStatus: res.httpStatus, body: res.body };
}

export const RESOURCES: { [K in ResourceKind]: ResourceSpec<KeyOf<K>> } = {
  'maxpreps-bootstrap': {
    host: 'maxpreps',
    ext: '.html', // an HTML page, whatever host it lives on
    url: () => BOOTSTRAP_URL,
    fetch: maxprepsRaw,
  },
  'maxpreps-league-meta': {
    host: 'maxpreps',
    ext: '.json',
    url: (key) => maxprepsLeagueMetaUrl(maxprepsLeagueIdOrThrow(key.division)),
    fetch: maxprepsRaw,
  },
  'maxpreps-standings': {
    host: 'maxpreps',
    ext: '.json',
    url: (key) => maxprepsStandingsUrl(maxprepsLeagueIdOrThrow(key.division)),
    fetch: maxprepsRaw,
  },
  'maxpreps-schedule': {
    host: 'maxpreps',
    ext: '.json',
    url: (key) => maxprepsScheduleUrl(teamOrThrow(key.team).id),
    fetch: maxprepsRaw,
  },
  'scval-pdf-text': {
    host: 'official',
    ext: '.txt',
    url: (key) => scvalScheduleUrl(key.division),
    fetch: async (c, url) => {
      const res = await c.http.bytes(url);
      return { url: res.url, httpStatus: res.httpStatus, body: c.toText(res.body) };
    },
  },
  'scval-standings-index': {
    host: 'official',
    ext: '.html',
    url: () => SCVAL_STANDINGS_INDEX,
    fetch: (c, url) => httpText(c.http, url),
  },
  'official-revision': {
    host: 'official',
    ext: '.txt',
    hashBody: true,
    url: (key) => {
      // Bundled divisions only: a live PDF is read whole and a 'none' division (EAL) has no document.
      const official = getDivision(key.division).official;
      const url = official.mode === 'bundled' ? official.revisionCheckUrl : null;
      if (!url) throw new Error(`${ERR}: ${key.division} has no revision-check URL`);
      return url;
    },
    fetch: async (c, url) => {
      const res = await c.http.bytes(url, '*/*');
      return { url: res.url, httpStatus: res.httpStatus, body: sha256Hex(res.body) };
    },
  },
  'official-text': {
    host: 'official',
    ext: '.txt',
    url: (key) => {
      // Bundled BVAL divisions only: their schedules are Google Docs, whose text export is read when one is revised.
      const division = getDivision(key.division);
      const official = division.official;
      const url = division.leagueId === 'bval' && official.mode === 'bundled' ? googleDocTextUrl(official.scheduleUrl) : null;
      if (!url) throw new Error(`${ERR}: ${key.division} has no live schedule text`);
      return url;
    },
    fetch: (c, url) => httpText(c.http, url),
  },
  'official-changes': {
    host: 'official',
    ext: '.txt',
    hashBody: true,
    url: (key) => {
      const changes = getLeague(key.league).officialChanges;
      if (!changes) throw new Error(`${ERR}: ${key.league} has no officialChanges page`);
      return changes.url;
    },
    fetch: async (c, url, key) => {
      const res = await c.http.text(url);
      const marker = getLeague(key.league).officialChanges?.cellMarker ?? '';
      const cell = officialChangesCellText(res.body, marker);
      if (cell === null) {
        throw new TransportError(`no <td> containing "${marker}" on the page`, url, res.httpStatus);
      }
      return { url: res.url, httpStatus: res.httpStatus, body: sha256Hex(cell) };
    },
  },
  'sblive-scores': {
    host: 'sblive',
    ext: '.html',
    url: (key) => sbliveScoresUrl(key.date),
    fetch: (c, url) => httpText(c.sblive, url),
  },
  'sblive-league-scores': {
    host: 'sblive',
    ext: '.html',
    url: (key) => sbliveLeagueScoresUrl(key.league, key.date),
    fetch: (c, url) => httpText(c.sblive, url),
  },
  'sblive-team-games': {
    host: 'sblive',
    ext: '.html',
    url: (key) => {
      // The registry's si.com page (built from the team's si.com slug; never guessed).
      const url = teamOrThrow(key.team).external.sbliveGamesUrl;
      if (!url) throw new Error(`${ERR}: no si.com team page is recorded for ${key.team}`);
      return url;
    },
    fetch: (c, url) => httpText(c.sblive, url),
  },
  'vnn-ics': {
    host: 'other',
    ext: '.ics',
    url: (key) => {
      const site = VNN_SITE_IDS.find((s) => s.slug === key.team);
      const siteId = site?.siteId ?? teamOrThrow(key.team).external.vnnSiteId;
      if (!siteId) throw new Error(`${ERR}: no VNN calendar is recorded for ${key.team}`);
      return vnnIcsUrl(siteId);
    },
    fetch: (c, url) => httpText(c.http, url, 'text/calendar,text/plain,*/*'),
  },
  'ccs-ical': {
    host: 'other',
    ext: '.ics',
    url: () => CCS_ICAL_URL,
    fetch: (c, url) => httpText(c.http, url, 'text/calendar,text/plain,*/*'),
  },
  'ccs-bracket': {
    host: 'other',
    ext: '.html',
    url: () => {
      const { bracketUrl } = requireCcs();
      if (bracketUrl === null) throw new Error('no MaxPreps CCS tournament page is configured for this season');
      return bracketUrl;
    },
    fetch: (c, url) => httpText(c.http, url),
  },
  'tournament-bracket': {
    host: 'other',
    ext: '.html',
    // The URL is the game feed's own (`Game.bracket.url`), so only a MaxPreps tournament page is ever requested.
    url: (key) => {
      if (!isTournamentPageUrl(key.url)) throw new Error(`${ERR}: ${key.url} is not a MaxPreps tournament page`);
      return key.url;
    },
    fetch: (c, url) => httpText(c.http, url),
  },
  'tournament-divisions': {
    host: 'other',
    ext: '.html',
    // Built from two GUIDs a tournament page of ours links (src/ingest/sources/maxpreps/tournament.ts tournamentDivisionsRef).
    url: (key) => tournamentDivisionsUrl(key),
    fetch: (c, url) => httpText(c.http, url),
  },
  'cifss-scores': {
    host: 'other',
    ext: '.html',
    url: (key) => cifssListingUrl(key.section, { from: CIFSS_SEASON_FROM, to: key.through, page: key.page }),
    fetch: (c, url) => httpText(c.http, url),
  },
  'sds-bracket-sheet': {
    host: 'other',
    ext: '.csv',
    url: (key) => sdsBracketSheetCsvUrl(key.division),
    fetch: (c, url) => httpText(c.http, url, 'text/csv,text/plain,*/*'),
  },
  'teamsideline-schedule': {
    // The league's own site: its schedule pages count against the official (league documents) budget.
    host: 'official',
    ext: '.html',
    url: (key) => teamsidelineLevelUrl(key.level),
    fetch: (c, url) => httpText(c.http, url),
  },
};

/** The table entry for `key`, typed to that key's kind. */
export function specOf<K extends ResourceKind>(key: KeyOf<K>): ResourceSpec<KeyOf<K>> {
  // TypeScript cannot correlate RESOURCES[key.kind] with key's own kind (microsoft/TypeScript#47109),
  // so this one cast states it; the mapped type above already checks every entry against its key.
  return RESOURCES[key.kind as K] as unknown as ResourceSpec<KeyOf<K>>;
}
