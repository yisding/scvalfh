/**
 * src/ingest/sources/tm2sign/requests.ts: every address, the paging, the second between requests and the JSON reader, over a fake client.
 */

import { describe, expect, it } from 'vitest';

import { rosterSource } from '../../../../src/ingest/club-rosters/club-rosters';
import { HttpError, type HttpResponse } from '../../../../src/ingest/sources/http';
import {
  MAX_PAGES,
  NCVA_COMPANY_ID,
  TM2_SPACING_MS,
  courtsUrl,
  divisionsUrl,
  eventUrl,
  eventsUrl,
  groupsUrl,
  leagueStandingsUrl,
  matchesUrl,
  pacedFetch,
  parseListPage,
  poolBracketsUrl,
  readPaged,
  rosterUrl,
  roundsUrl,
  teamsUrl,
  tm2signJson,
} from '../../../../src/ingest/sources/tm2sign/requests';
import { usavAge } from '../../../../src/ingest/sources/tm2sign/normalize';
import { rosterTeamId } from '../../../../src/domain/clubs/tm2-roster-address';

const API = 'https://tm2sign.com/api/public';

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

  it('calls an address a roster exactly when src/ingest/club-rosters/club-rosters.ts calls it a TM2Sign roster', () => {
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
    pages[2] = { ...pages[2], data: rowsOf(45).slice(40, 43) };
    await expect(readPaged(urlOf, pagedGet(pages).get)).rejects.toThrow(`tm2sign: ${urlOf(1)} gave 43 rows of the 45 it counts`);
  });

  it('refuses a row met twice: a list that shifted between pages, its count unchanged', async () => {
    // Page 2 opens on page 1's last row and so never reaches row 45: 45 rows of 45, one team missing.
    const pages = envelopes(rowsOf(45));
    pages[1] = { ...pages[1], data: rowsOf(45).slice(19, 39) };
    pages[2] = { ...pages[2], data: rowsOf(45).slice(39, 44) };
    await expect(readPaged(urlOf, pagedGet(pages).get)).rejects.toThrow(
      `tm2sign: ${urlOf(2)} repeats row 20: the list changed while it was read`,
    );
  });
});

describe('the paced fetch', () => {
  /** A fetch that records each start on a clock only the injected sleep moves. */
  function clocked() {
    let clock = 5_000;
    const starts: Array<[string, number]> = [];
    const slept: number[] = [];
    const sleep = async (ms: number) => {
      slept.push(ms);
      clock += ms;
    };
    const fetchImpl = (async (input: RequestInfo | URL) => {
      starts.push([String(input), clock]);
      return new Response('[]');
    }) as typeof fetch;
    return { starts, slept, sleep, now: () => clock, tick: (ms: number) => (clock += ms), fetchImpl };
  }

  it('starts each call a second after the one before began, and the first at once', async () => {
    const c = clocked();
    const paced = pacedFetch(c.fetchImpl, { sleep: c.sleep, now: c.now });
    expect(TM2_SPACING_MS).toBe(1000);
    await paced('a');
    c.tick(300); // an answer, or a backoff, that took 300 ms
    await paced('b');
    c.tick(2500); // longer than the second: no wait
    await paced('c');
    expect(c.starts).toEqual([
      ['a', 5000],
      ['b', 6000],
      ['c', 8500],
    ]);
    expect(c.slept).toEqual([700]);
  });

  it('sends calls made together one after another, a second apart', async () => {
    const c = clocked();
    // The three are made at the same moment: each waits its turn, then a second from the one before.
    const paced = pacedFetch(c.fetchImpl, { sleep: c.sleep, now: c.now });
    await Promise.all(['a', 'b', 'c'].map((u) => paced(u)));
    expect(c.starts).toEqual([
      ['a', 5000],
      ['b', 6000],
      ['c', 7000],
    ]);
    expect(c.slept).toEqual([1000, 1000]);
  });

  it('waits out a wait that ends early, so no gap is under the second', async () => {
    const c = clocked();
    // The first wait ends 0.6 ms early, as a timer that counts whole milliseconds can.
    let early = 0.6;
    const waits: number[] = [];
    const sleep = async (ms: number) => {
      waits.push(ms);
      c.tick(ms - early);
      early = 0;
    };
    const paced = pacedFetch(c.fetchImpl, { sleep, now: c.now });
    await Promise.all(['a', 'b', 'c'].map((u) => paced(u)));
    expect(waits).toHaveLength(3);
    expect(waits[0]).toBe(1000);
    expect(waits[1]).toBeCloseTo(0.6, 6);
    expect(waits[2]).toBe(1000);
    for (let i = 1; i < c.starts.length; i += 1) expect(c.starts[i][1] - c.starts[i - 1][1]).toBeGreaterThanOrEqual(TM2_SPACING_MS);
  });

  it('counts each gap from when the call before was really sent, so a wait that ends late shortens none', async () => {
    const c = clocked();
    // The first wait ends 400 ms late, as a timer on a busy machine does.
    let late = 400;
    const sleep = async (ms: number) => {
      await c.sleep(ms);
      c.tick(late);
      late = 0;
    };
    const paced = pacedFetch(c.fetchImpl, { sleep, now: c.now });
    await Promise.all(['a', 'b', 'c'].map((u) => paced(u)));
    expect(c.starts).toEqual([
      ['a', 5000],
      ['b', 6400],
      ['c', 7400],
    ]);
    for (let i = 1; i < c.starts.length; i += 1) expect(c.starts[i][1] - c.starts[i - 1][1]).toBeGreaterThanOrEqual(TM2_SPACING_MS);
  });

  it('sends the next call a second on without waiting for the answer to the one before, and passes a failure on', async () => {
    const c = clocked();
    // The first call is never answered; the second fails. Neither holds up the call after it.
    const fetchImpl = (async (input: RequestInfo | URL) => {
      const u = String(input);
      c.starts.push([u, c.now()]);
      if (u === 'a') return new Promise<Response>(() => undefined);
      if (u === 'b') throw new Error('socket hang up');
      return new Response('[]');
    }) as typeof fetch;
    const paced = pacedFetch(fetchImpl, { sleep: c.sleep, now: c.now });
    void paced('a');
    const b = paced('b');
    const third = paced('c');
    await expect(b).rejects.toThrow('socket hang up');
    await expect(third).resolves.toBeInstanceOf(Response);
    expect(c.starts).toEqual([
      ['a', 5000],
      ['b', 6000],
      ['c', 7000],
    ]);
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

  it("refuses an answer that is not JSON, naming the address: a list asked without its event's filter is redirected to the home page", async () => {
    const http = { text: async () => answer('<!doctype html><html></html>', 'text/html; charset=UTF-8', 'https://tm2sign.com/') };
    await expect(tm2signJson(http, url)).rejects.toThrow(
      `tm2sign: ${url} did not answer JSON (text/html; charset=UTF-8, from https://tm2sign.com/): a list asked without its event's filter is redirected to the home page`,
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
