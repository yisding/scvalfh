/**
 * The 2025-26 CCS and CIF State brackets of the soccer, basketball and volleyball archives
 * (data/<sport>/history-brackets-2025-26.json `published`): MaxPreps' tournament pages read whole once the season
 * was over (src/domain/history/history-brackets-schema.ts PublishedBracketsSchema), drawn on /history/2025-26 by the view
 * /playoffs draws the current season's with (src/site/features/history/PublishedBracketsBlock.tsx).
 *
 * Each file is held to the contract (one tree per division, every game decided, every winner going on), each
 * build's page opens on the CCS block, before any league, with a champion row per CCS division, and a level game
 * MaxPreps marks a winner of reads as drawn. No champion or score is repeated here: the files are the record.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { OtherHistoryBracketsSchema } from '../../../src/domain/history/history-brackets-schema';
import { publishedChampion } from '../../../src/site/features/history/published-bracket-view';
import type { TournamentBracket } from '../../../src/model/postseason';
import { sectionById } from '../../../scripts/checks/lib/copy-rules';
import { REPO } from '../../support/helpers';
import { textOf } from '../../support/html-text';

const SPORTS = ['volleyball', 'soccer', 'basketball'] as const;
type SportId = (typeof SPORTS)[number];

function read(sport: SportId) {
  return OtherHistoryBracketsSchema.parse(
    JSON.parse(readFileSync(path.join(REPO, 'data', sport, 'history-brackets-2025-26.json'), 'utf8')),
  );
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe.each(SPORTS)('%s: the 2025-26 brackets read whole', (sport) => {
  const file = read(sport);
  const brackets = file.published!.brackets as TournamentBracket[];

  /** Every CCS division of the championship, in the order the page lists its champions. */
  const ccsDivisions = brackets.filter((b) => b.event === 'ccs').map((b) => b.name);

  it('holds the CCS divisions, each with a champion, and only CIF State divisions a team of ours played in', () => {
    expect(ccsDivisions.length).toBeGreaterThan(0);
    expect(new Set(ccsDivisions).size).toBe(ccsDivisions.length);
    for (const b of brackets) expect(publishedChampion(b), `${b.event} ${b.name}`).not.toBeNull();
    expect(brackets.filter((b) => b.event === 'cif').length).toBeGreaterThan(0);
    // No transcribed section or tournament: those are field hockey's.
    expect(file.sections).toEqual({});
    expect(file.tournaments).toEqual({});
  });

  it('dates every round, in order from the opening round to the final', () => {
    for (const b of brackets) {
      const byId = new Map(b.matchups.map((m) => [m.id, m]));
      for (const m of b.matchups) {
        if (m.next === null) continue;
        expect(byId.get(m.next)!.roundDate >= m.roundDate, `${b.name}: ${m.round} after ${byId.get(m.next)!.round}`).toBe(true);
      }
      expect(b.matchups.every((m) => m.roundDate.startsWith('2025-') || m.roundDate.startsWith('2026-'))).toBe(true);
    }
  });

  it('opens /history/2025-26 on the CCS championship, then the CIF State divisions, before any league', async () => {
    vi.stubEnv('SCVAL_SPORT', sport);
    vi.resetModules();
    const { default: HistoryPage } = await import('../../../app/history/[season]/page');
    const html = renderToStaticMarkup(createElement(HistoryPage));
    const at = (id: string) => html.indexOf(`<section id="${id}"`);
    expect(at('ccs')).toBeGreaterThan(0);
    expect(at('ccs')).toBeLessThan(at('cif'));
    expect(at('cif')).toBeLessThan(at('scval'));
    const ccs = textOf(sectionById(html, 'ccs')!);
    for (const name of ccsDivisions) expect(ccs).toContain(`${name} champion`);
    expect(ccs).toContain('Brackets, seeds and results as MaxPreps had them on');
    // One jump row per block, each with its own name, and no id twice.
    expect(html).toContain('aria-label="CCS brackets"');
    const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
  });
});

describe('a level final score in a published bracket', () => {
  it('soccer: a level game MaxPreps marks a winner of reads as drawn, the tiebreak unreported, never "beat … 1–1"', async () => {
    vi.stubEnv('SCVAL_SPORT', 'soccer');
    vi.resetModules();
    const { tournamentBracketsView } = await import('../../../src/site/shared/brackets/published-brackets-view');
    const brackets = read('soccer').published!.brackets as TournamentBracket[];
    const view = tournamentBracketsView(brackets.filter((b) => b.event === 'ccs'), [], '9999-12-31');
    const ties = view.brackets.flatMap((b) => b.rounds.flatMap((r) => r.ties));
    const drawn = ties.filter((t) => / drew (\d+)–\1; /.test(t.sentence));
    expect(drawn.length).toBeGreaterThan(0);
    for (const t of drawn) expect(t.sentence).toMatch(/^.+ \(\d+\) and .+ \(\d+\) drew (\d+)–\1; .+ \(\d+\) went through\.$/);
    expect(drawn.some((t) => t.note === 'Tiebreak not reported')).toBe(true);
    expect(ties.filter((t) => / beat .* (\d+)–\1\.$/.test(t.sentence))).toEqual([]);
  });
});
