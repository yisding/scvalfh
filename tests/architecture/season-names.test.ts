/**
 * Whatever is named after a season follows the sport's season object (src/catalog/sports/all-seasons.ts; README, "Rolling a
 * build to a new season"). A season's years are written once per sport, as the object's `year` and `archive`, and:
 *
 * - a season-named file a page imports is a static import, whose name a bundler needs spelled out. Each one must be
 *   the name `seasonFileNames` computes, in one of the three modules that hold them, and data/<sport>/ must hold no
 *   other season's copy beside it;
 * - an NCVA event file (`ncva-<key>-<season>.json`, the volleyball build's) is the one season-named kind that is read,
 *   not imported (src/store/club-season/ncva.ts reads it at build time, by the name `seasonFileNames` computes from the registry):
 *   no module imports one or writes its name out, and data/<sport>/ holds the computed names and no other (a current
 *   event's file may not be written yet: the fetch writes none before its public flag first turns on);
 * - a league's transcribed schedule is `officialSchedulePath`'s, in the league's config and in the script that writes
 *   it, never a path with the year written out;
 * - the archive's address is src/catalog/sports/current-season.ts ARCHIVE_PATH, never written out in a page or a component. The gate scripts
 *   that cannot import it (a shell script, an .mjs) may write it, and must then write the archived season's.
 *
 * So after a season object changes, this file fails at each place that still names the old season.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { NCVA_EVENTS, ncvaFileMayBeAbsent, ncvaFileName } from '../../src/domain/club-season/ncva-events';
import { SPORT_IDS, type SportId } from '../../src/catalog/sports/current';
import { SPORT_SEASONS, archiveSeason, officialSchedulePath, seasonFileNames, seasonSpan, seasonStartYear } from '../../src/catalog/sports/all-seasons';
import { REPO } from '../support/helpers';
import { ALL_ROOTS } from '../support/import-graph';
import { ncvaEventFileNames } from '../../src/domain/club-season/ncva-event-files';

const SOURCES: ReadonlyArray<{ file: string; text: string }> = ALL_ROOTS.flatMap((root) =>
  (readdirSync(path.join(REPO, root), { recursive: true }) as string[])
    .filter((f) => /\.(ts|tsx|mts|mjs|sh)$/.test(f) && !f.endsWith('.d.json.ts'))
    .map((f) => {
      const file = `${root}/${f.split(path.sep).join('/')}`;
      return { file, text: readFileSync(path.join(REPO, file), 'utf8') };
    }),
);

/** The source without comments, so a file named in a comment is not read as code. */
const code = (text: string): string => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');

/** The modules that import the season-named files, each a leaf of src/store/bundled/ holding one of the four. */
const IMPORTERS = [
  'src/store/bundled/ccs-bracket.ts', 'src/store/bundled/history-brackets.ts',
  'src/store/bundled/history.ts', 'src/store/bundled/sds-brackets.ts',
];

/** A file name that ends in a year or a school year: `ccs-bracket-2026.json`, `history-2025-26.json`. */
const SEASON_NAMED = /-\d{4}(?:-\d{2})?\.json$/;

describe('the season objects', () => {
  it.each(SPORT_IDS)('%s: `year` is two consecutive years and `archive` a school year before it', (sport) => {
    const start = seasonStartYear(sport);
    expect(SPORT_SEASONS[sport].year).toBe(`${String(start % 100).padStart(2, '0')}-${String((start + 1) % 100).padStart(2, '0')}`);
    expect(seasonSpan(sport)).toMatch(/^\d{4}-\d{2}$/);
    expect(Number(archiveSeason(sport).slice(0, 4))).toBeLessThan(start);
  });
});

describe('season-named files the pages import', () => {
  const imports = SOURCES.flatMap(({ file, text }) =>
    [...code(text).matchAll(/from\s+'((?:\.\.\/)+data\/([a-z-]+)\/([^'/]+\.json))'/g)]
      .filter((m) => SEASON_NAMED.test(m[3]))
      .map((m) => ({ file, sport: m[2] as SportId, name: m[3] })),
  );

  it('are imported only by the four modules that hold them', () => {
    expect([...new Set(imports.map((i) => i.file))].sort()).toEqual([...IMPORTERS].sort());
  });

  it.each(SPORT_IDS)('%s: each import is the name the season object gives, and all four are imported', (sport) => {
    const imported = Object.values(seasonFileNames(sport));
    const mine = imports.filter((i) => i.sport === sport).map((i) => i.name).sort();
    expect(mine).toEqual(imported.sort());
  });

  it.each(SPORT_IDS)('%s: data/<sport>/ holds those files and no other season\'s copy of them', (sport) => {
    const ncvaEvents = sport === 'volleyball' ? ncvaEventFileNames() : [];
    const kinds = /^(ccs-bracket|sds-brackets|history|history-brackets|ncva-[a-z]+(?:-[a-z]+)*)-\d{4}(?:-\d{2})?\.json$/;
    const present = readdirSync(path.join(REPO, 'data', sport)).filter((f) => kinds.test(f)).sort();
    // A current NCVA event's file may wait for its flag (src/domain/club-season/ncva-events.ts ncvaFileMayBeAbsent); every other is there.
    const mayWait = new Set(
      sport === 'volleyball' ? NCVA_EVENTS.filter(ncvaFileMayBeAbsent).map((e) => ncvaFileName(e.key, seasonSpan(sport))) : [],
    );
    const names = [...Object.values(seasonFileNames(sport)), ...ncvaEvents.filter((n) => !mayWait.has(n) || present.includes(n))];
    expect(present).toEqual([...names].sort());
  });
});

describe('the NCVA event files', () => {
  it('are named from the registry, each after its season or the archived one', () => {
    const names = ncvaEventFileNames();
    for (const name of names) expect(name).toMatch(new RegExp(`^ncva-[a-z]+(?:-[a-z]+)*-(${seasonSpan('volleyball')}|${archiveSeason('volleyball')})\\.json$`));
    expect(names).toContain(`ncva-power-league-${archiveSeason('volleyball')}.json`);
  });

  it('no module writes an event file\'s name out with its season (src/store/club-season/ncva.ts computes it)', () => {
    const written = SOURCES.flatMap(({ file, text }) => [...code(text).matchAll(/ncva-[a-z-]+-\d{4}-\d{2}\.json/g)].map((m) => `${file}: ${m[0]}`));
    expect(written).toEqual([]);
  });
});

describe('the leagues\' transcribed schedules', () => {
  it('no path under data/<sport>/official/ is written out with the season\'s year', () => {
    const written = SOURCES.flatMap(({ file, text }) =>
      [...code(text).matchAll(/data\/[a-z-]+\/official\/[a-z-]+-(\d{4})\.json/g)].map((m) => `${file}: ${m[0]}`),
    );
    expect(written).toEqual([]);
  });

  it.each(SPORT_IDS)('%s: every <league>-<year>.json in data/<sport>/official/ is the season\'s', (sport) => {
    const dir = path.join(REPO, 'data', sport, 'official');
    const files = existsSync(dir) ? readdirSync(dir).filter((f) => /^[a-z-]+-\d{4}\.json$/.test(f)) : [];
    for (const f of files) {
      const league = f.replace(/-\d{4}\.json$/, '');
      expect(`data/${sport}/official/${f}`).toBe(officialSchedulePath(sport, league));
    }
  });
});

describe('the archive\'s address', () => {
  const ARCHIVE_URL = /\/?history\/(\d{4}-\d{2})\b/g;

  it('is never written out in TypeScript (src/catalog/sports/current-season.ts ARCHIVE_PATH and ARCHIVE_SEASON)', () => {
    const written = SOURCES.filter(({ file }) => /\.(ts|tsx|mts)$/.test(file)).flatMap(({ file, text }) =>
      [...code(text).matchAll(ARCHIVE_URL)].map((m) => `${file}: ${m[0]}`),
    );
    expect(written).toEqual([]);
  });

  it('is the archived season\'s in the gate scripts that cannot import it', () => {
    const archives = new Set(SPORT_IDS.map(archiveSeason));
    const named = (file: string): string[] =>
      [...SOURCES.find((s) => s.file === file)!.text.matchAll(ARCHIVE_URL)].map((m) => m[1]);
    // The axe run visits the archive page, and no other season's.
    expect(named('scripts/checks/lib/a11y/routes.mjs').length).toBeGreaterThan(0);
    expect(named('scripts/checks/lib/a11y/routes.mjs').filter((season) => !archives.has(season))).toEqual([]);
    // The smoke test fetches the archive page, and asks for one season that was never archived to see a 404.
    const smoke = named('scripts/checks/smoke-server.sh');
    expect(smoke.filter((season) => archives.has(season))).toHaveLength(1);
    expect(smoke.filter((season) => !archives.has(season))).toEqual(['2024-25']);
    // No other script that cannot import the constant names the address.
    const others = SOURCES.filter(({ file }) => /\.(mjs|sh)$/.test(file) && !['scripts/checks/lib/a11y/routes.mjs', 'scripts/checks/smoke-server.sh'].includes(file))
      .filter(({ text }) => [...text.matchAll(ARCHIVE_URL)].length > 0)
      .map(({ file }) => file);
    expect(others).toEqual([]);
  });

  it('is one folder, app/history/[season]/, with no season\'s own beside it', () => {
    expect(readdirSync(path.join(REPO, 'app', 'history'))).toEqual(['[season]']);
  });
});
