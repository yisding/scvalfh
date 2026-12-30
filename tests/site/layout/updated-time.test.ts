/**
 * The freshness stamp (DESIGN §33): the page keeps its place, `/updated.json` says the time, and every stamp on the page
 * shows it. A page that appears later asks again, since it can be of a newer build than the document around it.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PLAIN_FILES } from '../../../scripts/bundler/plain-files';
import { shortStamp, updated } from '../../../src/site/layout/updated';
import UpdatedTime from '../../../src/site/layout/UpdatedTime';
import { UPDATED_URL } from '../../../src/site/layout/updated-store';
import { getFetchedAt } from '../../../src/store/season/snapshot';

describe('what the file says', () => {
  it('is the time alone on the day of the build, Pacific, and with its weekday after it', () => {
    expect(shortStamp('2026-12-29T23:42:00Z', '2026-12-30T07:59:00Z')).toBe('3:42 PM');
    expect(shortStamp('2026-12-29T23:42:00Z', '2026-12-30T08:01:00Z')).toBe('Tue 3:42 PM');
  });

  it('is the snapshot’s time in both forms', () => {
    expect(updated('2026-12-29T23:42:00Z', '2026-12-30T00:00:00Z')).toEqual({ at: '2026-12-29T23:42:00Z', short: '3:42 PM', long: 'Tue Dec 29, 3:42 PM PT' });
    expect(updated().at).toBe(getFetchedAt());
  });

  it('is at the address the pages ask, a plain file on Cloudflare', async () => {
    const route = await import('../../../app/updated.json/route');
    expect(route.dynamic).toBe('force-static');
    expect(await (await route.GET()).json()).toEqual(updated());
    expect(PLAIN_FILES).toContain(UPDATED_URL);
  });
});

describe('the stamp', () => {
  it('is a kept place in the page itself, with no time in it', () => {
    expect(renderToStaticMarkup(createElement(UpdatedTime))).toBe('<span class="sx-stamp" data-wait="short">Updated <time></time></span>');
    expect(renderToStaticMarkup(createElement(UpdatedTime, { long: true }))).toBe('<span class="sx-stamp" data-wait="long">Updated <time></time></span>');
  });
});

describe('the store', () => {
  const [first, second] = [updated('2026-12-29T23:42:00Z', '2026-12-30T00:00:00Z'), updated('2026-12-30T15:07:00Z', '2026-12-30T15:30:00Z')];
  let answer: () => Promise<Response>;
  let asked: string[];
  let store: typeof import('../../../src/site/layout/updated-store');

  beforeEach(async () => {
    asked = [];
    answer = async () => Response.json(first);
    vi.stubGlobal('fetch', (url: string) => {
      asked.push(url);
      return answer();
    });
    vi.resetModules();
    store = await import('../../../src/site/layout/updated-store');
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });
  const settled = () => new Promise((resolve) => setTimeout(resolve, 5));

  it('asks once for all the stamps of a page, and tells them', async () => {
    const told = vi.fn();
    store.onUpdated(told);
    expect(store.updatedNow()).toBeNull();
    store.askUpdated('/');
    store.askUpdated('/');
    await settled();
    // One that appears later on the page, in the More sheet: the scores under it are still those.
    store.askUpdated('/');
    await settled();
    expect(asked).toEqual([UPDATED_URL]);
    expect(told).toHaveBeenCalledTimes(1);
    expect(store.updatedNow()).toEqual(first);
  });

  it('asks again for the next page, and tells only of a new time', async () => {
    store.askUpdated('/');
    await settled();
    const told = vi.fn();
    const leave = store.onUpdated(told);
    store.askUpdated('/teams');
    await settled();
    expect([asked.length, told.mock.calls.length]).toEqual([2, 0]);
    answer = async () => Response.json(second);
    store.askUpdated('/');
    await settled();
    expect([told.mock.calls.length, store.updatedNow()]).toEqual([1, second]);
    leave();
  });

  it('asks for the next page while the last one still waits, and leaves the last one’s answer', async () => {
    let late: (r: Response) => void = () => {};
    answer = () => new Promise((resolve) => (late = resolve));
    store.askUpdated('/');
    answer = async () => Response.json(second);
    store.askUpdated('/teams');
    await settled();
    late(Response.json(first));
    await settled();
    expect([asked.length, store.updatedNow()]).toEqual([2, second]);
  });

  it('leaves the stamp as it was when there is no answer, and may ask again', async () => {
    for (const none of [async () => Response.json({ error: 'none' }, { status: 503 }), async () => new Response('<html>'), () => Promise.reject(new Error('offline'))]) {
      answer = none;
      store.askUpdated('/');
      await settled();
      expect(store.updatedNow()).toBeNull();
    }
    answer = async () => Response.json(first);
    store.askUpdated('/');
    await settled();
    expect(store.updatedNow()).toEqual(first);
  });
});
