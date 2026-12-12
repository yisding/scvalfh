/**
 * The NCVA event files as committed, the registry (lib/ncva/events.ts) and the loader (lib/ncva/ncva.ts):
 *
 * - every registered event's file is in data/volleyball/ under its computed name, validates, and is written in the
 *   fetch's one layout (so a refresh over the same answers rewrites the same bytes);
 * - every team's club slug in an event file is a record of data/volleyball/clubs.json;
 * - the loader reads the files in the volleyball build and nothing in any other;
 * - no module of the site or the scripts imports an event file: they are read at build time and
 *   stay out of the Worker (lib/ncva/ncva.ts says why), and an `import` would put megabytes of matches in it;
 * - the registry's rules: one entry per key and season, `day` never a key, each slot's ages.
 */
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { NCVA_EVENTS, NCVA_RESERVED_KEYS, NCVA_SLOT_AGES, agesOfDivision, keepsDivision, ncvaEvent, ncvaFileName } from '../lib/ncva/events';
import { ncvaFilePath, readNcvaEvents } from '../lib/ncva/ncva';
import { formatNcvaEventFile, isScored, setPointsLegible } from '../lib/ncva/schema';
import { SLUG_PATTERN } from '../lib/schema-primitives';
import { seasonFileNames } from '../lib/sports/seasons';
import { REPO } from './helpers';
import { sourceFiles } from './import-graph';

const entries = readNcvaEvents(REPO);

describe('the committed NCVA event files', () => {
  it('data/volleyball/ holds exactly the registered events\' files, under the names seasonFileNames computes', () => {
    const present = readdirSync(path.join(REPO, 'data', 'volleyball')).filter((f) => /^ncva-.*\.json$/.test(f)).sort();
    expect(present).toEqual([...seasonFileNames('volleyball').ncvaEvents].sort());
    expect(entries.map((e) => e.fileName)).toEqual(seasonFileNames('volleyball').ncvaEvents);
    expect(seasonFileNames('volleyball').ncvaEvents).toEqual(['ncva-power-league-2025-26.json']);
  });

  it.each(entries.map((e) => [e.fileName, e] as const))('%s validates and is written in the fetch\'s layout', (_, e) => {
    expect(readFileSync(path.join(REPO, ncvaFilePath(e.info)), 'utf8')).toBe(formatNcvaEventFile(e.file));
  });

  it('the 2025-26 Power League is the finished 2026 league, 13s to 18s, read whole with its flag on', () => {
    const { file } = entries.find((e) => e.info.key === 'power-league' && e.season === '2025-26')!;
    expect(file.event).toMatchObject({ id: 2136, resultsPublic: true });
    expect(file.ageGroups.map((a) => a.name).sort()).toEqual(['13', '14', '15', '16', '17 Championship', '18 Championship', '18/17 League']);
    expect(file.rounds.every((r) => r.resultsPublic)).toBe(true);
    expect(file.matches.length).toBeGreaterThan(7000);
    expect(file.matches.filter(isScored).length).toBe(file.matches.length - 6);
    expect(file.teams.filter((t) => t.code === 'G14TUCVBNC').map((t) => t.slug)).toEqual(['power-league-257024', 'power-league-257026']);
    // Danville 13 Mikey: one club_team_id under two codes, two teams until a person joins them.
    expect(file.teams.filter((t) => t.rows.some((r) => r.id === 258001 || r.id === 258110)).map((t) => t.slug).sort()).toEqual(['g13danvb1nc', 'g13danvc1nc']);
    // The 13s row that works a 14s match (908167) is a team of the file now.
    expect(file.teams.some((t) => t.rows.some((r) => r.id === 249271))).toBe(true);
  });

  it('a set no page prints (a side over 99) is a source\'s typing error: a three-digit side, its match\'s result still agreeing with its points', () => {
    for (const e of entries) {
      const faulty = e.file.matches.flatMap((m) => m.points.filter((p) => !setPointsLegible(p)).map((p) => ({ m, p })));
      for (const { m, p } of faulty) {
        expect(p.some((x) => x >= 100 && x <= 999), `${e.fileName}: match ${m.id}`).toBe(true);
        const won = (side: 0 | 1) => m.points.filter((q) => q[side] > q[1 - side]).length;
        expect([won(0), won(1)], `${e.fileName}: match ${m.id}`).toEqual([m.one.sets, m.two.sets]);
        if (m.winner !== null) expect(m.winner === m.one.team ? won(0) > won(1) : won(1) > won(0), `${e.fileName}: match ${m.id}`).toBe(true);
      }
    }
    // The 2026 league's: 18 sets on 18 matches (DATA-SOURCES §1.18, "A known fault of the source"); 826408 is one.
    const archive = entries.find((e) => e.fileName === 'ncva-power-league-2025-26.json')!;
    const archiveFaulty = archive.file.matches.filter((m) => m.points.some((p) => !setPointsLegible(p)));
    expect(archiveFaulty.flatMap((m) => m.points.filter((p) => !setPointsLegible(p)))).toHaveLength(18);
    expect(archiveFaulty).toHaveLength(18);
    expect(archiveFaulty.find((m) => m.id === 826408)!.points).toEqual([[26, 24], [23, 252], [15, 13]]);
  });

  it('every team\'s club slug is a record of data/volleyball/clubs.json', () => {
    const clubs = new Set((JSON.parse(readFileSync(path.join(REPO, 'data', 'volleyball', 'clubs.json'), 'utf8')) as { clubs: Array<{ slug: string }> }).clubs.map((c) => c.slug));
    const missing = entries.flatMap((e) => e.file.teams.filter((t) => t.clubSlug !== null && !clubs.has(t.clubSlug)).map((t) => `${e.fileName}: ${t.slug} → ${t.clubSlug}`));
    expect(missing).toEqual([]);
    expect(entries.every((e) => e.file.teams.some((t) => t.clubSlug !== null))).toBe(true);
  });
});

describe('the loader', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('reads nothing outside the volleyball build', async () => {
    for (const sport of ['field-hockey', 'soccer', 'basketball', 'val-soccer', '']) {
      vi.stubEnv('SCVAL_SPORT', sport);
      vi.resetModules();
      const { ncvaEvents, ncvaEventFile } = await import('../lib/ncva/ncva');
      expect(ncvaEvents()).toEqual([]);
      expect(ncvaEventFile('power-league', '2025-26')).toBeUndefined();
    }
  });

  it('reads every registered file, validated, in the volleyball build', async () => {
    vi.stubEnv('SCVAL_SPORT', 'volleyball');
    vi.resetModules();
    const { ncvaEvents, ncvaEventFile, indexNcvaEvent } = await import('../lib/ncva/ncva');
    expect(ncvaEvents().map((e) => e.fileName)).toEqual(['ncva-power-league-2025-26.json']);
    const entry = ncvaEventFile('power-league', '2025-26')!;
    const ix = indexNcvaEvent(entry.file);
    const m = entry.file.matches[0];
    expect(ix.chainOf(m).ageGroup.id).toBe(ix.round.get(ix.group.get(ix.pool.get(m.poolId)!.groupId)!.roundId)!.ageGroupId);
    expect(ix.teamOfRow.get(m.one.team!)!.team.rows.some((r) => r.id === m.one.team)).toBe(true);
  });

  it('chooses the build by the literal process.env.SCVAL_SPORT, so the bundler folds it', () => {
    const text = readFileSync(path.join(REPO, 'lib', 'ncva', 'ncva.ts'), 'utf8');
    expect(text).toContain("if (process.env.SCVAL_SPORT === 'volleyball') {");
    expect(text).not.toMatch(/IS_VOLLEYBALL|SPORT_ID/);
  });

  it('a read that cannot find a file says it is build-time only (as on a Worker, which has no project folder)', () => {
    expect(() => readNcvaEvents('/nonexistent')).toThrow(/read at build time only/);
  });
});

describe('no module imports an NCVA event file', () => {
  const roots = ['app', 'components', 'lib', 'scripts'].flatMap((r) => sourceFiles(path.join(REPO, r)));
  const files = [...roots, path.join(REPO, 'proxy.ts')];
  /** Comments a bundler skips between `import(` and its argument. */
  const GAP = String.raw`\s*(?:\/\*[\s\S]*?\*\/\s*|\/\/[^\n]*\n\s*)*`;
  const IMPORTS = [
    // An import, a re-export, an `import()` or a `require` of any `ncva-*.json` by a written name.
    new RegExp(String.raw`(?:\bfrom|\bimport|\bimport\s*\(|\brequire\s*\()${GAP}['"\`][^'"\`]*ncva-[^'"\`/]*\.json['"\`]`),
    // An `import()` or a `require` of a computed name in data/volleyball/: any of its files, an event file among them.
    new RegExp(String.raw`\b(?:import|require)\s*\(${GAP}\`[^\`]*data\/volleyball\/[^\`]*\$\{`),
    // A glob over data/ (Vite's import.meta.glob), which bundles every file it matches.
    /\bimport\.meta\.glob(?:Eager)?\s*(?:<[^>]*>)?\s*\(\s*(?:\[[^\]]*|['"`][^'"`]*)\bdata\//,
  ];
  const imports = (text: string) => IMPORTS.some((re) => re.test(text));

  it('finds the modules, and the rule catches each way of importing', () => {
    expect(files.length).toBeGreaterThan(300);
    for (const leak of [
      "import file from '../../data/volleyball/ncva-power-league-2025-26.json';",
      "const f = await import('../data/volleyball/ncva-power-league-2025-26.json');",
      "export { default } from '@/data/volleyball/ncva-premier-league-2026-27.json';",
      "import '../data/volleyball/ncva-power-league-2025-26.json';",
      'const f = await import(/* webpackChunkName: "x" */ "../data/volleyball/ncva-power-league-2025-26.json");',
      "const f = require('../data/volleyball/ncva-power-league-2025-26.json');",
      'const f = await import(`../data/volleyball/${name}`);',
      'const f = await import(\n  // the season\'s file\n  `../../data/volleyball/ncva-${key}-${season}.json`\n);',
      "const all = import.meta.glob('../data/volleyball/*.json', { eager: true });",
      "const all = import.meta.glob(['../data/*/ncva-*.json']);",
      "const all = import.meta.globEager('/data/volleyball/*.json');",
    ]) {
      expect(imports(leak), leak).toBe(true);
    }
    for (const allowed of [
      "return `data/volleyball/${ncvaFileName(info.key, season)}`;",
      "import clubs from '../data/volleyball/clubs.json';",
      "import snapshot from '../../data/volleyball/snapshot.json' with { type: 'json' };",
      'const mod = await import(`./views/${name}`);',
      "const pages = import.meta.glob('./pages/*.tsx');",
      "readFileSync(path.join(root, 'data', 'volleyball', ncvaFileName(key, season)), 'utf8');",
    ]) {
      expect(imports(allowed), allowed).toBe(false);
    }
  });

  it('none under app/, components/, lib/, scripts/ or proxy.ts does', () => {
    const found = files.filter((f) => imports(readFileSync(f, 'utf8'))).map((f) => path.relative(REPO, f));
    expect(found).toEqual([]);
  });

  it('lib/ncva/ never reads club-rosters.json: the fetch writes the club slug into the file', () => {
    const code = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
    const offenders = sourceFiles(path.join(REPO, 'lib', 'ncva')).filter((f) => /club-rosters/.test(code(readFileSync(f, 'utf8'))));
    expect(offenders).toEqual([]);
  });
});

describe('the registry', () => {
  it('has one entry per key and season, each key a slug and never a reserved word', () => {
    const pairs = NCVA_EVENTS.map((e) => `${e.key} ${e.season}`);
    expect(new Set(pairs).size).toBe(pairs.length);
    for (const e of NCVA_EVENTS) {
      expect(e.key).toMatch(SLUG_PATTERN);
      expect(NCVA_RESERVED_KEYS as readonly string[]).not.toContain(e.key);
      expect(Number.isSafeInteger(e.eventId) && e.eventId > 0).toBe(true);
      expect(e.ages.min).toBeLessThanOrEqual(e.ages.max);
      // An archive entry keeps the 13s (last season's 13s are this season's freshmen), a current one the 14s up.
      expect(e.ages).toEqual(NCVA_SLOT_AGES[e.season]);
    }
    expect(NCVA_SLOT_AGES).toEqual({ current: { min: 14, max: 18 }, archive: { min: 13, max: 18 } });
    expect(() => ncvaEvent('power-league', 'current')).toThrow(/no NCVA event power-league for the current season/);
  });

  it('keeps an age group when every age its name gives is in the range', () => {
    const league = { ages: { min: 14, max: 18 } };
    expect(agesOfDivision('18/17 League')).toEqual([18, 17]);
    expect(agesOfDivision('12 + 11s')).toEqual([12, 11]);
    expect(agesOfDivision('16/15 Sierra+San Andreas')).toEqual([16, 15]);
    for (const kept of ['18 Championship', '17 Championship', '16', '15', '14', '18/17 League']) expect(keepsDivision(league, kept), kept).toBe(true);
    for (const left of ['13', '12', '11', '14/13 Eagle', 'Open', '12 + 11s']) expect(keepsDivision(league, left), left).toBe(false);
  });

  it('names a file ncva-<key>-<season>.json', () => {
    expect(ncvaFileName('power-league', '2025-26')).toBe('ncva-power-league-2025-26.json');
  });
});
