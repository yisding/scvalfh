/**
 * src/ingest/sources/sblive/react-props.ts: finding and decoding the JSON a si.com page carries.
 */

import { describe, expect, it } from 'vitest';

import { parseTeamGamesPage } from '../../../../src/ingest/sources/sblive/games';
import { extractReactProps, parseJsonPrefix, reactPropsPairs } from '../../../../src/ingest/sources/sblive/react-props';
import { htmlUnescape } from '../../../../src/ingest/sources/http';
import { page, teamGamesProps, teamNode } from './page-builder';

describe('sblive: props extraction', () => {
  it('finds exactly the pairs the old regex found, and finishes on a hostile page', () => {
    const RE = /data-react-class="([^"]+)"[^>]*?data-react-props="([^"]*)"/g;
    const viaRegex = (html: string) => [...html.matchAll(RE)].map((m) => [m[1], m[2]]);
    const tokens = ['data-react-class="', 'data-react-props="', '"', '>', '<div ', 'a', 'b{}', ' '];
    let x = 7;
    const next = () => ((x = (x * 1103515245 + 12345) >>> 0) % tokens.length);
    for (let n = 0; n < 400; n++) {
      const html = Array.from({ length: 1 + (n % 40) }, () => tokens[next()]).join('');
      expect(reactPropsPairs(html), html).toEqual(viaRegex(html));
    }
    // ~840 KB, no props, no '>': the old regex backtracked from every class on it and never came back; a scan that
    // does is stopped by the test timeout, not by a clock read here.
    const hostile = 'data-react-class="a" '.repeat(40_000);
    expect(reactPropsPairs(hostile)).toEqual([]);
  });

  it('unescapes the five entity forms si.com emits', () => {
    expect(htmlUnescape('&quot;a&quot; &amp; &#39;b&#39; &lt;c&gt;')).toBe('"a" & \'b\' <c>');
  });

  it('decodes the attribute and finds the top level {query, variables, application}', () => {
    const html = page('teams/Games', teamGamesProps([teamNode()]));
    const blocks = extractReactProps(html);
    expect(blocks).toHaveLength(1);
    expect(blocks[0].className).toBe('teams/Games');
    // ⚠️ There is NO top-level `props` key — every path drops that prefix.
    expect(Object.keys(blocks[0].props as object).sort()).toEqual(['application', 'query', 'variables']);
  });

  it('filters by react class', () => {
    const html = page('teams/Games', teamGamesProps([])) + page('games/Other', { query: {} });
    expect(extractReactProps(html, 'games/Other')).toHaveLength(1);
    expect(extractReactProps(html, 'nope/Missing')).toHaveLength(0);
  });

  it('raw_decodes a value with trailing junk, the way JSONDecoder.raw_decode does', () => {
    expect(parseJsonPrefix('{"a":1}  trailing garbage')).toEqual({ a: 1 });
    expect(parseJsonPrefix('[1,2]}}')).toEqual([1, 2]);
    // A brace inside a string must not close the value early.
    expect(parseJsonPrefix('{"a":"}"} junk')).toEqual({ a: '}' });
    expect(() => parseJsonPrefix('not json')).toThrow();
  });

  it('names the classes it did see when the wanted one is absent', () => {
    expect(() => parseTeamGamesPage(page('games/Show', { query: {} }))).toThrow(/games\/Show/);
  });
});
