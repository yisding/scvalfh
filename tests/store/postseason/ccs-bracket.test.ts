/**
 * src/store/postseason/ccs-bracket.ts — which games are the CCS bracket (`playoffs.games`), and the seed switch.
 *
 * `ccsBracketGames` is the one derivation of `playoffs.games`: src/ingest/pipeline/steps/assemble-step.ts writes it,
 * src/domain/snapshot/snapshot-migrate.ts rebuilds a committed file with it. A game is in the bracket when it is tagged 'ccs' and either falls on or after the quarterfinal
 * date or MaxPreps' feed marks it published (`Game.bracket.published`); a crossover or play-in never is.
 *
 * And the seed file, data/field-hockey/ccs-bracket-<season>.json, with its contract
 * (src/domain/postseason/ccs-bracket-schema.ts). The file is the owner's hand transcription of the CCS seeds from the
 * MaxPreps tournament page once the committee enters them, so this file names none of them: the loader validates
 * the committed file at import, whatever the seeds are and before there are any. The schema is proved against a real sixteen-seed field (the 2025 bracket in data/field-hockey/history-brackets-2025-26.json,
 * converted by `seedsFromHistory`) and refused the ways a transcription slips: a short division, a repeated school,
 * a school of another section, the committee's 9-16 grouping typed as seeds, the divisions out of order.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { HistoryBracketsSchema } from '../../../src/domain/history/history-brackets-schema';
import { requireCcs } from '../../../src/catalog/leagues/config/sections';
import { getCcsSeeds } from '../../../src/store/postseason/ccs-bracket';
import { ccsBracketGames, playoffGamesStale } from '../../../src/domain/postseason/ccs-bracket-games';
import { CcsSeedFileSchema, type CcsSeedFile, type CcsSeeds } from '../../../src/domain/postseason/ccs-bracket-schema';
import type { Game, GameBracket } from '../../../src/model/game';
import type { CcsDivisionName } from '../../../src/model/ids';
import { seedsFromHistory } from '../../fixtures/ccs/bracket-2025';
import { game } from '../../support/game-builder';
import { REPO } from '../../support/helpers';

/** The seed of one team in one division, or null when the file names neither. */
function ccsSeedOf(seeds: CcsSeeds | null, division: CcsDivisionName, slug: string | null): number | null {
  return seeds?.divisions.find((d) => d.name === division)?.seeds.find((s) => s.slug === slug)?.seed ?? null;
}

const BRACKET: GameBracket = {
  tournamentId: requireCcs().tournament!.id,
  bracketId: requireCcs().tournament!.division1BracketId,
  tournament: '2026 Central Coast Section Field Hockey Championship',
  name: 'Division 1',
  published: true,
  matchupId: null,
  url: requireCcs().bracketUrl!,
};

describe('ccsBracketGames: the derivation of playoffs.games', () => {
  // Saint Francis (SCVAL) v Leigh (BVAL): two CCS leagues, so only the window or the feed can make it a CCS game.
  const nov7 = game({ home: 'saint-francis', away: 'leigh', date: '2026-11-07', league: false });
  const nov3 = game({ home: 'saint-francis', away: 'leigh', date: '2026-11-03', league: false });
  const crossover = game({ home: 'saint-francis', away: 'mitty', hs: 1, as: 0, date: '2026-10-30', league: false });

  it('includes a ccs game on the quarterfinal date and after', () => {
    expect(nov7.postseason).toEqual({ kind: 'ccs', leagueId: null, via: 'ccs-window' });
    expect(ccsBracketGames([nov7], requireCcs().keyDates)).toEqual([nov7]);
    const final = game({ home: 'saint-francis', away: 'leigh', date: '2026-11-14', league: false });
    expect(ccsBracketGames([final, nov7], requireCcs().keyDates).map((g) => g.dateKey)).toEqual(['2026-11-07', '2026-11-14']);
  });

  it('excludes a game before the quarterfinals unless MaxPreps’ feed marks its bracket published', () => {
    expect(nov3.postseason).toBeNull();
    expect(ccsBracketGames([nov3], requireCcs().keyDates)).toEqual([]);
    const tagged: Game = { ...nov3, postseason: { kind: 'ccs', leagueId: null, via: 'contest-type-4' } };
    expect(ccsBracketGames([tagged], requireCcs().keyDates)).toEqual([]);
    const published: Game = { ...tagged, bracket: BRACKET };
    expect(ccsBracketGames([published], requireCcs().keyDates)).toEqual([published]);
    const unpublished: Game = { ...tagged, bracket: { ...BRACKET, published: false } };
    expect(ccsBracketGames([unpublished], requireCcs().keyDates)).toEqual([]);
  });

  it('never includes a crossover or play-in, whatever its date or bracket fields', () => {
    expect(crossover.postseason?.kind).toBe('scval-crossover');
    expect(ccsBracketGames([crossover], requireCcs().keyDates)).toEqual([]);
    expect(ccsBracketGames([{ ...crossover, bracket: BRACKET }], requireCcs().keyDates)).toEqual([]);
    const late: Game = { ...crossover, dateKey: '2026-11-07', dateLocal: '2026-11-07T16:00:00' };
    expect(ccsBracketGames([late], requireCcs().keyDates)).toEqual([]);
  });

  it('returns the SAME objects as the input, sorted by date then id', () => {
    const a = game({ home: 'saint-francis', away: 'leigh', date: '2026-11-11', league: false });
    const b = game({ home: 'los-gatos', away: 'carmel', date: '2026-11-07', league: false });
    const out = ccsBracketGames([a, b, crossover], requireCcs().keyDates);
    expect(out[0]).toBe(b);
    expect(out[1]).toBe(a);
  });

  it('playoffGamesStale compares by contestId and order', () => {
    expect(playoffGamesStale([nov7, crossover], [], requireCcs().keyDates)).toBe(true);
    expect(playoffGamesStale([nov7, crossover], [nov7], requireCcs().keyDates)).toBe(false);
    expect(playoffGamesStale([nov3, crossover], [], requireCcs().keyDates)).toBe(false);
    const a = game({ home: 'saint-francis', away: 'leigh', date: '2026-11-11', league: false });
    expect(playoffGamesStale([a, nov7], [a, nov7], requireCcs().keyDates)).toBe(true);
    expect(playoffGamesStale([a, nov7], [nov7, a], requireCcs().keyDates)).toBe(false);
  });
});

describe('getCcsSeeds: the owner-file switch', () => {
  it('reads the committed file (validated at import): each seed under its own number, and null seeds print none', () => {
    const seeds = getCcsSeeds();
    for (const d of seeds?.divisions ?? []) {
      for (const s of d.seeds) expect(ccsSeedOf(seeds, d.name, s.slug), `${d.name} ${s.slug}`).toBe(s.seed);
    }
    expect(ccsSeedOf(null, 'Division 1', 'los-gatos')).toBeNull();
  });

  it('reads a filled file as owner-file seeds', () => {
    const seeds = getCcsSeeds({
      season: '2026-27',
      retrievedOn: '2026-11-02',
      source: { label: 'CCS field hockey brackets (MaxPreps tournament page)', url: requireCcs().bracketUrl! },
      divisions: [
        { name: 'Division 1', seeds: [{ seed: 1, slug: 'st-ignatius' }, { seed: 8, slug: 'palo-alto' }] },
        { name: 'Division 2', seeds: [{ seed: 1, slug: 'los-altos' }] },
      ],
    });
    expect(seeds?.provenance).toBe('owner-file');
    expect(seeds?.retrievedOn).toBe('2026-11-02');
    expect(ccsSeedOf(seeds, 'Division 1', 'palo-alto')).toBe(8);
    expect(ccsSeedOf(seeds, 'Division 2', 'los-altos')).toBe(1);
    expect(ccsSeedOf(seeds, 'Division 2', 'palo-alto')).toBeNull();
    expect(ccsSeedOf(seeds, 'Division 1', null)).toBeNull();
  });
});

const history = HistoryBracketsSchema.parse(
  JSON.parse(readFileSync(path.join(REPO, 'data', 'field-hockey', 'history-brackets-2025-26.json'), 'utf8')) as unknown,
);
const seeds2025 = seedsFromHistory(history.sections.ccs, '2025-26');

/** The first issue's message, for a refused file. */
function refusal(file: unknown): string {
  const result = CcsSeedFileSchema.safeParse(file);
  expect(result.success).toBe(false);
  return result.error!.issues.map((i) => i.message).join(' | ');
}

/** A valid file with one division's seeds replaced. */
function withSeeds(index: 0 | 1, seeds: CcsSeedFile['divisions'][number]['seeds']): CcsSeedFile {
  return { ...seeds2025, divisions: seeds2025.divisions.map((d, i) => (i === index ? { ...d, seeds } : d)) };
}

describe('the contract, against the real 2025 field', () => {
  it('accepts the 2025 bracket’s sixteen seeds converted from data/field-hockey/history-brackets-2025-26.json', () => {
    const parsed = CcsSeedFileSchema.parse(seeds2025);
    expect(parsed.divisions.map((d) => d.name)).toEqual(requireCcs().ccsDivisions.map((d) => d.name));
    for (const d of parsed.divisions) expect(d.seeds.map((s) => s.seed), d.name).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    const seeds = getCcsSeeds(parsed);
    expect(seeds?.provenance).toBe('owner-file');
    expect(seeds?.source.url).toMatch(/^https:\/\//);
    for (const d of parsed.divisions) {
      for (const x of d.seeds) expect(ccsSeedOf(seeds, d.name, x.slug), `${d.name} ${x.slug}`).toBe(x.seed);
    }
  });

  it('refuses seven seeds in a division', () => {
    expect(refusal(withSeeds(0, seeds2025.divisions[0].seeds.slice(0, 7)))).toMatch(/exactly 8 seeds/);
  });

  it('refuses a school seeded twice, across divisions too', () => {
    const [first, ...rest] = seeds2025.divisions[0].seeds;
    const twice = withSeeds(0, [first, { ...rest[0], slug: first.slug }, ...rest.slice(1)]);
    expect(refusal(twice)).toMatch(/is seeded twice/);
    const across = withSeeds(1, seeds2025.divisions[1].seeds.map((s, i) => (i === 0 ? { ...s, slug: 'los-gatos' } : s)));
    expect(refusal(across)).toMatch(/los-gatos is seeded twice/);
  });

  it('refuses a team of another section (Tamalpais, NCS)', () => {
    const tam = withSeeds(0, seeds2025.divisions[0].seeds.map((s, i) => (i === 0 ? { ...s, slug: 'tamalpais' } : s)));
    expect(refusal(tam)).toMatch(/tamalpais is not a registry team of a CCS league/);
  });

  it('refuses Division 2 numbered 9-16: MaxPreps and the CCS number each division 1-8', () => {
    const nineUp = withSeeds(1, seeds2025.divisions[1].seeds.map((s) => ({ ...s, seed: s.seed + 8 })));
    expect(refusal(nineUp)).toMatch(/numbered 1\.\.8|less than or equal to 8|<=8/);
  });

  it('refuses the divisions out of order, and a lone division', () => {
    const swapped = { ...seeds2025, divisions: [seeds2025.divisions[1], seeds2025.divisions[0]] };
    expect(refusal(swapped)).toMatch(/exactly 'Division 1', 'Division 2' in that order/);
    const lone = { ...seeds2025, divisions: [seeds2025.divisions[0]] };
    expect(refusal(lone)).toMatch(/exactly 'Division 1', 'Division 2' in that order/);
  });

  it('requires retrievedOn and source once a division is filled, and an https source', () => {
    expect(refusal({ ...seeds2025, retrievedOn: null })).toMatch(/retrievedOn and source are required/);
    expect(refusal({ ...seeds2025, source: null })).toMatch(/retrievedOn and source are required/);
    expect(refusal({ ...seeds2025, source: { label: 'x', url: 'http://www.maxpreps.com/' } })).toMatch(/https/);
  });
});
