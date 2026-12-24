/**
 * Rule 7 (src/ingest/crosscheck/backfill/sblive-rows.ts): which si.com rows may be read at all, on made rows and on the captured pages.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { cleanSbliveRows, isIdResolved } from '../../../../src/ingest/crosscheck/backfill/sblive-rows';
import { parseScoresPage, parseTeamGamesPage, type SbliveGame } from '../../../../src/ingest/sources/sblive/games';
import { REPO, corpusDir } from '../../../support/helpers';
import { sb } from './rows';

describe('backfill rule 7: junk-row guards', () => {
  it('drops non-California rows and JV-only/withdrawn sides, collapses ids then (date, pair) keeping the scored row', () => {
    const scored = sb('2026-09-11', ['salinas', 1], ['stevenson', 2], { sbliveGameId: '6499419' });
    const unscoredDup = sb('2026-09-11', ['salinas', null], ['stevenson', null], { sbliveGameId: '6641765' });
    const sameIdWorse = { ...scored, isFinal: false, isScored: false, sides: scored.sides.map((s) => ({ ...s, score: null })) as typeof scored.sides };
    const ny = sb('2026-10-12', ['salinas', null], ['stevenson', null], { sbliveGameId: '6642005', url: 'https://www.si.com/high-school/stats/new-york/field-hockey/games/6642005-salinas-vs-stevenson' });
    const york: SbliveGame = {
      ...sb('2026-09-30', ['salinas', 1], ['stevenson', 1], { sbliveGameId: '6641900' }),
    };
    york.sides = [york.sides[0], { name: 'York', sbliveTeamId: '456851', slug: null, via: null, refused: 'ignored-team', score: 1 }];
    const wilcox: SbliveGame = { ...sb('2026-09-30', ['los-altos', 3], ['cupertino', 0], { sbliveGameId: '6528223' }) };
    wilcox.sides = [wilcox.sides[0], { name: 'Wilcox', sbliveTeamId: null, slug: null, via: null, refused: 'unknown', score: 0 }];

    const out = cleanSbliveRows([sameIdWorse, unscoredDup, scored, ny, york, wilcox]);
    expect(out.rows.map((g) => g.sbliveGameId)).toEqual(['6499419']);
    expect(out.rows[0].isScored).toBe(true);
    expect(out.junkPath.map((g) => g.sbliveGameId)).toEqual(['6642005']);
    expect(out.ignored.map((g) => g.sbliveGameId).sort()).toEqual(['6528223', '6641900']);
  });

  it('only id-resolved sides count', () => {
    expect(isIdResolved({ slug: 'carmel', via: 'team-id' })).toBe(true);
    expect(isIdResolved({ slug: 'carmel', via: 'school-id' })).toBe(true);
    expect(isIdResolved({ slug: 'carmel', via: 'name' })).toBe(false);
    expect(isIdResolved({ slug: null, via: null })).toBe(false);
  });
});

describe('backfill: the corpus si.com pages as parser/resolver facts', () => {
  const CORPUS = path.join(corpusDir('all-2026-10-02'), 'sblive');
  const PCAL = path.join(REPO, 'tests', 'fixtures', 'sblive', 'pcal-1002');
  const read = (file: string) => readFileSync(file, 'utf8');
  const teamPages = ['carmel', 'greenfield', 'hollister', 'salinas', 'santa-catalina', 'stevenson'].flatMap((slug) =>
    parseTeamGamesPage(read(path.join(CORPUS, 'team-games', `${slug}.html`))),
  );
  const scoreboards = ['2026-09-23', '2026-09-30'].flatMap((d) => parseScoresPage(read(path.join(CORPUS, 'scores', `${d}.html`))));
  const york = parseTeamGamesPage(read(path.join(PCAL, 'team-456851-york-falcons.html')));
  const cleaned = cleanSbliveRows([...scoreboards, ...teamPages, ...york]);
  const byId = (id: string) => cleaned.rows.find((g) => g.sbliveGameId === id);

  it('the three PCAL fill candidates are id-resolved si.com Finals with the verified scores', () => {
    const expected: Array<[string, string, Record<string, number>]> = [
      ['6541425', '2026-09-04', { greenfield: 0, 'santa-catalina': 1 }],
      ['6543072', '2026-09-30', { hollister: 3, greenfield: 1 }],
      ['6499423', '2026-09-29', { carmel: 0, stevenson: 9 }],
    ];
    for (const [id, date, scores] of expected) {
      const g = byId(id);
      expect(g, id).toBeDefined();
      expect(g?.dateKey).toBe(date);
      expect(g?.isFinal).toBe(true);
      expect(g?.sides.every(isIdResolved)).toBe(true);
      expect(Object.fromEntries(g!.sides.map((s) => [s.slug, s.score]))).toEqual(scores);
    }
  });

  it('the York JV row, the /new-york/ duplicate and the double 9/11 Stevenson-Salinas rows never reach a fill', () => {
    expect(cleaned.ignored.map((g) => g.sbliveGameId)).toContain('6641900');
    expect(cleaned.junkPath.map((g) => g.sbliveGameId)).toContain('6642005');
    expect(byId('6641900')).toBeUndefined();
    expect(byId('6642005')).toBeUndefined();
    // 6641765 names a Stevenson whose si.com id is not ours, so it is not the same pair as 6499419.
    const sept11 = cleaned.rows.filter((g) => g.dateKey === '2026-09-11');
    expect(sept11.map((g) => g.sbliveGameId).sort()).toEqual(['6499419', '6641765']);
    expect(sept11.find((g) => g.sbliveGameId === '6641765')?.sides.some((s) => s.name === 'Stevenson' && s.slug === null)).toBe(true);
    expect(sept11.every((g) => !g.isScored)).toBe(true);
  });

  it('scoreboard rows of our teams resolve through logo ids', () => {
    const row = scoreboards.find((g) => g.sbliveGameId === '6543072');
    expect(row?.sides.map((s) => [s.slug, s.via])).toEqual([
      ['greenfield', 'school-id'],
      ['hollister', 'school-id'],
    ]);
  });
});
