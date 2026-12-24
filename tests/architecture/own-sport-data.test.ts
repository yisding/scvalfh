/**
 * scripts/bundler/own-sport-data.ts, which leaves the other sports' entries of a shared data file out of a build: what is
 * left is what the build's own modules read, and every bundled file every sport shares is one it cuts.
 */
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { KEYED_BY_SPORT, ownSportDataPlugin, ownSportOnly } from '../../scripts/bundler/own-sport-data';
import { SPORT_IDS } from '../../src/catalog/sports/current';
import { brokenLinksOf, loadBrokenLinks } from '../../src/domain/links/broken-links';
import { CommitsFileSchema } from '../../src/domain/players/commits-schema';
import { REPO } from '../support/helpers';
import { SRC_ROOTS, modulesUnder } from '../support/import-graph';

const read = (file: string): string => readFileSync(path.join(REPO, file), 'utf8');

describe('ownSportOnly', () => {
  it.each(SPORT_IDS)('leaves %s its own links and its own commitment round, and everything no sport owns', (sport) => {
    const links = read('data/broken-links.json');
    const ownLinks = loadBrokenLinks(JSON.parse(ownSportOnly(links, 'sports', sport)));
    expect(brokenLinksOf(ownLinks, sport)).toEqual(brokenLinksOf(loadBrokenLinks(JSON.parse(links)), sport));
    expect(Object.keys(ownLinks.sports).filter((s) => s !== sport)).toEqual([]);

    const commits = CommitsFileSchema.parse(JSON.parse(read('data/commitments.json')));
    const own = CommitsFileSchema.parse(JSON.parse(ownSportOnly(read('data/commitments.json'), 'rounds', sport)));
    expect(own).toEqual({ ...commits, rounds: commits.rounds[sport] ? { [sport]: commits.rounds[sport] } : {} });
  });

  it('refuses a file whose field is gone, or is keyed by something else', () => {
    expect(() => ownSportOnly('{"sport":{}}', 'sports', 'soccer')).toThrow(/no 'sports' keyed by sport/);
    expect(() => ownSportOnly('{"sports":{"hockey":{}}}', 'sports', 'soccer')).toThrow(/has hockey, no sport of the site/);
  });
});

describe('ownSportDataPlugin', () => {
  type Handler = (code: string, id: string) => { code: string } | null;
  const plugin = ownSportDataPlugin('soccer');
  (plugin.configResolved as (c: { root: string }) => void)({ root: REPO });
  const { handler, filter } = plugin.transform as { handler: Handler; filter: { id: RegExp } };

  it('cuts the shared files by path under the root, before Vite reads the JSON, and no other', () => {
    const file = path.join(REPO, 'data/broken-links.json');
    expect(plugin.enforce).toBe('pre');
    expect(filter.id.test(file)).toBe(true);
    expect(JSON.parse(handler('{"sports":{"soccer":1,"basketball":2}}', file)!.code)).toEqual({ sports: { soccer: 1 } });
    expect(handler('{"sports":{"soccer":1}}', path.join(REPO, 'data/soccer/clubs.json'))).toBeNull();
    expect(handler('{"sports":{"soccer":1}}', path.join(path.dirname(REPO), 'elsewhere/data/broken-links.json'))).toBeNull();
  });

  it('knows every file of data/ itself that a page’s module imports', () => {
    const shared = new Set(readdirSync(path.join(REPO, 'data')).filter((f) => f.endsWith('.json')));
    const imported = modulesUnder(SRC_ROOTS).flatMap((file) =>
      [...readFileSync(file, 'utf8').matchAll(/^import [^;]*from '(?:\.\.\/)+data\/([^/']+\.json)';/gm)].map((m) => `data/${m[1]}`).filter((f) => shared.has(path.basename(f))),
    );
    expect([...new Set(imported)].sort()).toEqual(Object.keys(KEYED_BY_SPORT).sort());
  });
});
