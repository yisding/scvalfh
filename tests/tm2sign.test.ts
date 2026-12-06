/**
 * lib/sources/tm2sign.ts: TM2Sign's public API as the NCVA's events use it (DATA-SOURCES §1.18 and §1.17). The
 * addresses are held to the exact strings the roster fetch has sent and data/volleyball/club-rosters.json cites;
 * paging and the JSON reader run against pages and clients built in the test. The captures (tests/fixtures/tm2sign/,
 * its README) are eighteen answers of the source read once on 2026-12-06, trimmed, the officials' slots removed:
 * their envelopes hold the source's own counts, and every key in them is scanned for a person's details.
 *
 * No test here touches the network or reads the clock.
 */

import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { rosterSource } from '../lib/players/club-rosters';
import { HttpError, type HttpResponse } from '../lib/sources/http';
import {
  MAX_PAGES,
  NCVA_COMPANY_ID,
  courtsUrl,
  divisionsUrl,
  eventUrl,
  eventsUrl,
  groupsUrl,
  leagueStandingsUrl,
  matchesUrl,
  parseListPage,
  poolBracketsUrl,
  readPaged,
  rosterTeamId,
  rosterUrl,
  roundsUrl,
  teamsUrl,
  tm2signJson,
  usavAge,
} from '../lib/sources/tm2sign';
import { REPO } from './helpers';

const API = 'https://tm2sign.com/api/public';

const FIXTURES = path.join(REPO, 'tests', 'fixtures', 'tm2sign');
/** A capture's file: its call and ids, then the minute (UTC) it was read. */
const CAPTURE = /^(.+)-\d{4}-\d{2}-\d{2}T\d{4}Z\.json$/;

/** The capture named `stem`, parsed afresh on each call, so a test may edit its copy. */
function capture(stem: string): unknown {
  const files = readdirSync(FIXTURES).filter((f) => CAPTURE.exec(f)?.[1] === stem);
  if (files.length !== 1) throw new Error(`no single capture ${stem}: ${files.join(', ')}`);
  return JSON.parse(readFileSync(path.join(FIXTURES, files[0]), 'utf8')) as unknown;
}

describe('addresses', () => {
  it('writes every call the plan reads exactly, brackets as they are', () => {
    expect(NCVA_COMPANY_ID).toBe(11);
    expect(eventsUrl(2)).toBe(`${API}/events?filter[company_id]=11&limit=100&page=2`);
    expect(eventsUrl(1, 7)).toBe(`${API}/events?filter[company_id]=7&limit=100&page=1`);
    expect(eventUrl(2136)).toBe(`${API}/events/2136`);
    expect(divisionsUrl(2136)).toBe(`${API}/event-divisions?filter[event_id]=2136`);
    expect(roundsUrl(10252)).toBe(`${API}/scheduler-rounds?filter[event_division_id]=10252`);
    expect(groupsUrl(2136)).toBe(`${API}/scheduler-groups?filter[event_id]=2136`);
    expect(groupsUrl(2136, 1)).toBe(`${API}/scheduler-groups?filter[event_id]=2136&page=1`);
    expect(poolBracketsUrl(2136)).toBe(`${API}/scheduler-pool-brackets?filter[event_id]=2136`);
    expect(poolBracketsUrl(2136, { divisionId: 10258 })).toBe(`${API}/scheduler-pool-brackets?filter[event_id]=2136&filter[event_division_id]=10258`);
    expect(poolBracketsUrl(2136, { page: 1 })).toBe(`${API}/scheduler-pool-brackets?filter[event_id]=2136&page=1`);
    expect(poolBracketsUrl(2136, { page: 1, divisionId: 10258 })).toBe(
      `${API}/scheduler-pool-brackets?filter[event_id]=2136&filter[event_division_id]=10258&page=1`,
    );
    expect(matchesUrl(2136)).toBe(`${API}/scheduler-matches?filter[event_id]=2136`);
    expect(matchesUrl(2136, { page: 1 })).toBe(`${API}/scheduler-matches?filter[event_id]=2136&page=1`);
    expect(matchesUrl(2136, { divisionId: 10252 })).toBe(`${API}/scheduler-matches?filter[event_id]=2136&filter[event_division_id]=10252`);
    expect(matchesUrl(2136, { date: '2026-01-31', page: 5 })).toBe(`${API}/scheduler-matches?filter[event_id]=2136&filter[date]=2026-01-31&page=5`);
    // The option order never changes the query order.
    expect(matchesUrl(2136, { page: 1, date: '2026-01-31', divisionId: 10252 })).toBe(
      `${API}/scheduler-matches?filter[event_id]=2136&filter[event_division_id]=10252&filter[date]=2026-01-31&page=1`,
    );
    expect(courtsUrl(2136)).toBe(`${API}/scheduler-courts?filter[event_id]=2136`);
    expect(courtsUrl(2136, 2)).toBe(`${API}/scheduler-courts?filter[event_id]=2136&page=2`);
    expect(teamsUrl(2136, 1)).toBe(`${API}/scheduler-teams?filter[event_id]=2136&page=1`);
    expect(leagueStandingsUrl(10252)).toBe(`${API}/event-divisions/10252/league-standings`);
    expect(rosterUrl(245850)).toBe(`${API}/scheduler-teams/245850/roster`);
  });

  it('writes the roster fetch\'s team list as it has always sent it', () => {
    expect(teamsUrl(2136)).toBe('https://tm2sign.com/api/public/scheduler-teams?filter[event_id]=2136');
  });

  it('refuses an id or a page that is not a positive integer, and a day that is not YYYY-MM-DD', () => {
    expect(() => eventUrl(0)).toThrow('tm2sign: not an event id: 0');
    expect(() => eventUrl(-3)).toThrow('tm2sign: not a');
    expect(() => eventUrl(1.5)).toThrow('tm2sign: not a');
    expect(() => eventUrl(Number.NaN)).toThrow('tm2sign: not a');
    expect(() => rosterUrl(0)).toThrow('tm2sign: not a team id');
    expect(() => roundsUrl(-1)).toThrow('tm2sign: not a division id');
    expect(() => leagueStandingsUrl(2.5)).toThrow('tm2sign: not a division id');
    expect(() => eventsUrl(0)).toThrow('tm2sign: not a page');
    expect(() => eventsUrl(1, 0)).toThrow('tm2sign: not a company id');
    expect(() => teamsUrl(2136, 0)).toThrow('tm2sign: not a page');
    expect(() => groupsUrl(2136, 1.5)).toThrow('tm2sign: not a page');
    expect(() => courtsUrl(2136, -2)).toThrow('tm2sign: not a page');
    expect(() => poolBracketsUrl(2136, { divisionId: 0 })).toThrow('tm2sign: not a division id');
    expect(() => matchesUrl(2136, { page: 0 })).toThrow('tm2sign: not a page');
    expect(() => matchesUrl(2136, { date: '2026-1-31' })).toThrow('tm2sign: not a YYYY-MM-DD day: 2026-1-31');
    expect(() => matchesUrl(2136, { date: '01/31/2026' })).toThrow('tm2sign: not a YYYY-MM-DD day');
    expect(() => matchesUrl(2136, { date: '2026-01-31T00:00' })).toThrow('tm2sign: not a YYYY-MM-DD day');
  });

  const notRosters = [
    'http://tm2sign.com/api/public/scheduler-teams/245850/roster',
    'https://www.tm2sign.com/api/public/scheduler-teams/245850/roster',
    'https://tm2sign.com/api/public/scheduler-teams/245850/roster/',
    'https://tm2sign.com/api/public/scheduler-teams/245850/roster?x=1',
    'https://tm2sign.com/app/event/2136/team/1',
    'https://tm2sign.com/api/public/scheduler-teams/abc/roster',
  ];

  it('reads a team\'s row id back out of its roster address, and out of nothing else', () => {
    expect(rosterTeamId(rosterUrl(245850))).toBe(245850);
    for (const url of notRosters) expect(rosterTeamId(url), url).toBeNull();
  });

  it('calls an address a roster exactly when lib/players/club-rosters.ts calls it a TM2Sign roster', () => {
    const others = ['https://rankings.gotsport.com/teams/123/roster', 'https://api.the-passport.com/api/events/1/teams/2/roster'];
    for (const url of [rosterUrl(245850), rosterUrl(1), ...notRosters, ...others]) {
      expect(rosterTeamId(url) !== null, url).toBe(rosterSource({ url }) === 'tm2');
    }
  });

  it('reads the age a girls\' USAV team code starts with', () => {
    expect(usavAge('G16RROCK2NC')).toBe(16);
    expect(usavAge('G13OTHER1NC')).toBe(13);
    for (const code of [null, undefined, '', 'B16NEARC1NC', '16RROCK', 'G6X']) expect(usavAge(code), String(code)).toBeNull();
  });
});

/** A list of `rows` as the envelopes `page=N` answers, `size` to a page, each with the filterless next address the source writes. */
function envelopes(rows: unknown[], size = 20): Array<Record<string, unknown>> {
  const last = Math.max(1, Math.ceil(rows.length / size));
  return Array.from({ length: last }, (_, i) => ({
    current_page: i + 1,
    data: rows.slice(i * size, (i + 1) * size),
    first_page_url: `${API}/scheduler-teams?page=1`,
    last_page: last,
    last_page_url: `${API}/scheduler-teams?page=${last}`,
    next_page_url: i + 1 < last ? `${API}/scheduler-teams?page=${i + 2}` : null,
    path: `${API}/scheduler-teams`,
    per_page: size,
    total: rows.length,
  }));
}

/** A fake `get` answering `urlOf(n)` with `pages[n - 1]` (or `[]` past them as an empty page), and recording each address. */
function pagedGet(pages: unknown[]) {
  const asked: string[] = [];
  const get = async (url: string): Promise<unknown> => {
    asked.push(url);
    const m = /&page=(\d+)$/.exec(url);
    if (!m) throw new Error(`asked for an address urlOf did not give: ${url}`);
    return pages[Number(m[1]) - 1];
  };
  return { asked, get };
}

const urlOf = (page: number) => teamsUrl(2136, page);
const rowsOf = (n: number) => Array.from({ length: n }, (_, i) => ({ id: i + 1 }));

describe('paging', () => {
  it('reads a bare array as an unpaged answer, and an envelope as its page', () => {
    expect(parseListPage([{ id: 1 }, { id: 2 }])).toEqual({ rows: [{ id: 1 }, { id: 2 }], page: null, lastPage: null, total: null, perPage: null });
    expect(parseListPage([])).toEqual({ rows: [], page: null, lastPage: null, total: null, perPage: null });
    const [, second] = envelopes(rowsOf(45));
    expect(parseListPage(second)).toEqual({ rows: rowsOf(40).slice(20), page: 2, lastPage: 3, total: 45, perPage: 20 });
  });

  it('refuses anything else', () => {
    const noData: Record<string, unknown> = { ...envelopes(rowsOf(3))[0] };
    delete noData.data;
    for (const body of [{}, null, 'x', noData, { ...envelopes(rowsOf(3))[0], current_page: 0 }]) {
      expect(() => parseListPage(body), JSON.stringify(body)).toThrow('tm2sign: neither a list nor a page of one');
    }
  });

  it('reads page 1 to the last, one address a page, in order, and returns every row', async () => {
    const { asked, get } = pagedGet(envelopes(rowsOf(45)));
    expect(await readPaged(urlOf, get)).toEqual(rowsOf(45));
    // Never the envelope's own next_page_url, which drops the filter.
    expect(asked).toEqual([urlOf(1), urlOf(2), urlOf(3)]);
  });

  it('reads an empty list in one request', async () => {
    const { asked, get } = pagedGet(envelopes([]));
    expect(await readPaged(urlOf, get)).toEqual([]);
    expect(asked).toEqual([urlOf(1)]);
  });

  it('refuses an answer that is not a page of the list', async () => {
    await expect(readPaged(urlOf, pagedGet([rowsOf(3)]).get)).rejects.toThrow(`tm2sign: ${urlOf(1)} answered a list with no pages`);
    await expect(readPaged(urlOf, pagedGet(['<html>']).get)).rejects.toThrow(`tm2sign: ${urlOf(1)}: neither a list nor a page of one`);
    const pages = envelopes(rowsOf(45));
    pages[1] = { ...pages[1], current_page: 1 };
    await expect(readPaged(urlOf, pagedGet(pages).get)).rejects.toThrow(`tm2sign: ${urlOf(2)} is page 1, not page 2`);
  });

  it('refuses a list that changed while it was read', async () => {
    const moreRows = envelopes(rowsOf(45));
    moreRows[1] = { ...moreRows[1], total: 46 };
    await expect(readPaged(urlOf, pagedGet(moreRows).get)).rejects.toThrow(
      `tm2sign: ${urlOf(2)} now counts 46 rows in 3 pages (it was 45 in 3): the list changed while it was read`,
    );
    const morePages = envelopes(rowsOf(45));
    morePages[2] = { ...morePages[2], last_page: 4 };
    await expect(readPaged(urlOf, pagedGet(morePages).get)).rejects.toThrow(
      `tm2sign: ${urlOf(3)} now counts 45 rows in 4 pages (it was 45 in 3): the list changed while it was read`,
    );
  });

  it('refuses an empty page before the last', async () => {
    const pages = envelopes(rowsOf(45));
    pages[1] = { ...pages[1], data: [] };
    await expect(readPaged(urlOf, pagedGet(pages).get)).rejects.toThrow(`tm2sign: ${urlOf(2)} is empty, before the last page (3)`);
  });

  it('refuses a list longer than a filtered list should be, after one request', async () => {
    const { asked, get } = pagedGet([{ ...envelopes(rowsOf(3))[0], last_page: MAX_PAGES + 1, total: 20 * (MAX_PAGES + 1) }]);
    await expect(readPaged(urlOf, get)).rejects.toThrow(`tm2sign: ${urlOf(1)} has 501 pages, more than a filtered list should (500)`);
    expect(asked).toEqual([urlOf(1)]);
  });

  it('refuses a read whose rows are not the total the source counts', async () => {
    const pages = envelopes(rowsOf(45));
    pages[2] = { ...pages[2], data: rowsOf(3) };
    await expect(readPaged(urlOf, pagedGet(pages).get)).rejects.toThrow(`tm2sign: ${urlOf(1)} gave 43 rows of the 45 it counts`);
  });
});

describe('the JSON reader', () => {
  const url = teamsUrl(2136);
  const answer = (body: string, contentType: string | null, from = url): HttpResponse<string> => ({ body, url: from, httpStatus: 200, contentType, attempts: 1 });

  it('asks for JSON and returns the parsed body', async () => {
    const accepts: string[] = [];
    const http = {
      async text(u: string, accept?: string) {
        accepts.push(`${u} ${accept}`);
        return answer('[{"id":1}]', 'application/json');
      },
    };
    expect(await tm2signJson(http, url)).toEqual([{ id: 1 }]);
    expect(accepts).toEqual([`${url} application/json`]);
  });

  it('refuses an answer that is not JSON, naming the address: a filter the API does not take is sent to the home page', async () => {
    const http = { text: async () => answer('<!doctype html><html></html>', 'text/html; charset=UTF-8', 'https://tm2sign.com/') };
    await expect(tm2signJson(http, url)).rejects.toThrow(
      `tm2sign: ${url} did not answer JSON (text/html; charset=UTF-8, from https://tm2sign.com/): a filter the API does not take is sent to the home page`,
    );
    await expect(tm2signJson({ text: async () => answer('', null) }, url)).rejects.toThrow('(no content type, from');
  });

  it('names the address on a failed request, which the client\'s error does not', async () => {
    const thrown = new HttpError('HTTP 400', { url, httpStatus: 400 });
    const http = {
      async text(): Promise<HttpResponse<string>> {
        throw thrown;
      },
    };
    const err = await tm2signJson(http, url).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(Error);
    expect((err as Error).message).toBe(`tm2sign: ${url}: HTTP 400`);
    expect((err as Error).cause).toBe(thrown);
  });
});

describe('the captures', () => {
  it('give the page, last page, count and page size the source answered', () => {
    const numbers = (stem: string) => {
      const { page, lastPage, total, perPage } = parseListPage(capture(stem));
      return { page, lastPage, total, perPage };
    };
    expect(numbers('events-11-p2')).toEqual({ page: 2, lastPage: 2, total: 122, perPage: 100 });
    expect(numbers('scheduler-groups-2136-p1')).toEqual({ page: 1, lastPage: 17, total: 322, perPage: 20 });
    expect(numbers('scheduler-pool-brackets-2136-10258-p1')).toEqual({ page: 1, lastPage: 5, total: 100, perPage: 20 });
    expect(numbers('scheduler-matches-2136-p1')).toEqual({ page: 1, lastPage: 89, total: 8896, perPage: 100 });
    expect(numbers('scheduler-matches-2136-date-p5')).toEqual({ page: 5, lastPage: 5, total: 412, perPage: 100 });
    expect(numbers('scheduler-matches-2164-p1')).toEqual({ page: 1, lastPage: 30, total: 2911, perPage: 100 });
    expect(numbers('scheduler-matches-2164-824778')).toEqual({ page: 1, lastPage: 1, total: 1, perPage: 100 });
    expect(numbers('scheduler-courts-2136-p2')).toEqual({ page: 2, lastPage: 12, total: 236, perPage: 20 });
    expect(numbers('scheduler-teams-2136-p1')).toEqual({ page: 1, lastPage: 45, total: 889, perPage: 20 });
    expect(numbers('scheduler-teams-2164-p22')).toEqual({ page: 22, lastPage: 22, total: 427, perPage: 20 });
    // A page past the last answers 200, empty, with the same counts.
    expect(parseListPage(capture('scheduler-matches-2136-date-p6'))).toEqual({ rows: [], page: 6, lastPage: 5, total: 412, perPage: 100 });
  });

  it('read with no page, answer a bare array', () => {
    for (const stem of [
      'event-divisions-2136',
      'scheduler-rounds-10252',
      'scheduler-pool-brackets-2136-10258',
      'scheduler-teams-2136',
      'league-standings-10252',
    ]) {
      const answer = parseListPage(capture(stem));
      expect(answer.page, stem).toBeNull();
      expect(answer.rows.length, stem).toBeGreaterThan(0);
    }
  });

  it('hold the envelope\'s own addresses, which drop the filters: no page address is taken from the source', () => {
    const page = capture('scheduler-matches-2136-p1') as Record<string, unknown>;
    expect(page.next_page_url).toBe(`${API}/scheduler-matches?page=2`);
    expect(page.first_page_url).toBe(`${API}/scheduler-matches?page=1`);
    expect(page.path).toBe(`${API}/scheduler-matches`);
    expect((capture('scheduler-teams-2136-p1') as Record<string, unknown>).next_page_url).toBe(`${API}/scheduler-teams?page=2`);
    expect((capture('scheduler-matches-2136-date-p5') as Record<string, unknown>).next_page_url).toBeNull();
  });

  it('hold the event\'s public flag on and off, and no flag on a row of the events list', () => {
    const flag = (stem: string) =>
      ((capture(stem) as Record<string, unknown>).schedulerEventProfile as Record<string, unknown>).is_result_lookup_public_view_enabled;
    expect(flag('event-2136')).toBe(true);
    expect(flag('event-2585')).toBe(false);
    const listed = parseListPage(capture('events-11-p2')).rows as Array<Record<string, unknown>>;
    expect(listed.map((r) => r.id)).toEqual([2585, 2587]);
    for (const row of listed) expect(Object.keys(row)).not.toContain('schedulerEventProfile');
  });

  it('hold no official, staff member, phone number, user id, e-mail address, person\'s name or account', () => {
    const files = readdirSync(FIXTURES).filter((f) => CAPTURE.test(f));
    // Walked, so the scan cannot pass on an empty directory.
    expect(files.length).toBeGreaterThan(10);
    const keys = new Set<string>();
    const walk = (value: unknown): void => {
      if (Array.isArray(value)) {
        for (const v of value) walk(v);
      } else if (value !== null && typeof value === 'object') {
        for (const [k, v] of Object.entries(value)) {
          keys.add(k);
          walk(v);
        }
      }
    };
    for (const f of files) walk(JSON.parse(readFileSync(path.join(FIXTURES, f), 'utf8')));
    // An events row keeps its `stripe_description` and a venue its `stripe_location_id`, which name no account.
    expect([...keys].filter((k) => /official|staff|phone|user_id|email|first_name|last_name|stripe_account/i.test(k))).toEqual([]);
    expect(keys).toContain('position_one_scheduler_team_id');
  });
});
