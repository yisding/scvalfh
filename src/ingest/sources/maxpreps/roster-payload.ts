/**
 * Where a MaxPreps roster page keeps its data: the `pageProps` of its `__NEXT_DATA__` script or, on the App Router page
 * served since December 2026, the same props inside React's flight stream. Both are returned in one shape, so
 * ./roster.ts reads them alike.
 */

import { z } from 'zod';

const CountDataSchema = z.looseObject({
  teamId: z.string(),
  sportSeasonId: z.string().nullable().optional(),
  athleteCount: z.number().int(),
  staffCount: z.number().int(),
});

const RosterPagePropsSchema = z.looseObject({
  canonicalUrl: z.string().nullable().optional(),
  schoolId: z.string().nullable().optional(),
  countData: CountDataSchema,
  athleteData: z.array(z.array(z.unknown())),
});

export const RosterNextDataSchema = z.looseObject({
  props: z.looseObject({ pageProps: RosterPagePropsSchema }),
});

/** One `self.__next_f.push([...])` script of an App Router page: React's flight stream, in chunks. */
const FLIGHT_PUSH_RE = /<script>self\.__next_f\.push\((\[[\s\S]*?\])\)<\/script>/g;

/** A flight row: a hex id, a colon and its JSON payload (other row kinds, "I[…]", "T…", do not start with "[" or "{"). */
const FLIGHT_ROW_RE = /^([0-9a-f]+):([[{][\s\S]*)$/;

const isRosterProps = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' &&
  v !== null &&
  !Array.isArray(v) &&
  typeof (v as Record<string, unknown>).countData === 'object' &&
  Array.isArray((v as Record<string, unknown>).athleteData) &&
  ((v as Record<string, unknown>).athleteData as unknown[]).every(Array.isArray);

/**
 * React's flight encoding escapes a string that starts with "$" as "$$"; any other "$" string is a reference
 * or a special value ("$undefined", "$D…", "$12:3:…"). In the roster's own data (countData and the rows) none
 * is expected, so one is drift and fails the page rather than being guessed at.
 */
function unflightValue(v: unknown, path: string, fail: (message: string) => never): unknown {
  if (typeof v === 'string') {
    if (!v.startsWith('$')) return v;
    if (v.startsWith('$$')) return v.slice(1);
    return fail(`the flight stream's ${path} holds ${JSON.stringify(v.slice(0, 40))}, a reference this parser does not follow`);
  }
  if (Array.isArray(v)) return v.map((x, i) => unflightValue(x, `${path}[${i}]`, fail));
  if (typeof v === 'object' && v !== null) {
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, unflightValue(x, `${path}.${k}`, fail)]));
  }
  return v;
}

/**
 * The roster page's props on MaxPreps' App Router page (first seen 2026-12-12, when every roster read of that
 * day's refresh failed on the missing `__NEXT_DATA__`): the page no longer ships `__NEXT_DATA__`, and the same
 * `pageProps` (canonicalUrl, countData, athleteData in the 38-column layout, schoolId…) is the `pageProps` prop of
 * the page wrapper's element in the flight stream (`self.__next_f`). Returned in `__NEXT_DATA__`'s shape,
 * `{ props: { pageProps } }`, so the rest of the parser and every check it makes are unchanged; null when the page
 * has no flight stream. `countData` and `athleteData` are unescaped (`unflightValue`); the other props are
 * passed through as they are.
 */
export function flightRosterNextData(html: string, fail: (message: string) => never): unknown {
  let stream = '';
  let pushes = 0;
  for (const m of html.matchAll(FLIGHT_PUSH_RE)) {
    pushes += 1;
    let chunk: unknown;
    try {
      chunk = JSON.parse(m[1]) as unknown;
    } catch (err) {
      fail(`a self.__next_f chunk is not JSON: ${(err as Error).message}`);
    }
    if (Array.isArray(chunk) && chunk[0] === 1 && typeof chunk[1] === 'string') stream += chunk[1];
  }
  if (pushes === 0) return null;
  for (const line of stream.split('\n')) {
    const row = FLIGHT_ROW_RE.exec(line);
    if (!row || !line.includes('"athleteData"')) continue;
    let payload: unknown;
    try {
      payload = JSON.parse(row[2]) as unknown;
    } catch {
      continue;
    }
    // Depth-first, document order: the first object holding a real countData and athleteData is the page's.
    const stack: unknown[] = [payload];
    while (stack.length > 0) {
      const v = stack.pop();
      if (typeof v !== 'object' || v === null) continue;
      if (!Array.isArray(v)) {
        const pageProps = (v as Record<string, unknown>).pageProps;
        if (isRosterProps(pageProps)) {
          return {
            props: {
              pageProps: {
                ...pageProps,
                countData: unflightValue(pageProps.countData, 'countData', fail),
                athleteData: unflightValue(pageProps.athleteData, 'athleteData', fail),
              },
            },
          };
        }
      }
      const children = Array.isArray(v) ? v : Object.values(v);
      for (let i = children.length - 1; i >= 0; i -= 1) stack.push(children[i]);
    }
  }
  return fail('the flight stream (self.__next_f) has no pageProps with countData and athleteData');
}
