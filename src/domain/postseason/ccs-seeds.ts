/**
 * Reading a CCS seed list: one team's seed, and a finished bracket turned into the same shape.
 */

import type { CcsDivisionName } from '../../model/ids';
import type { SectionBracket } from '../history/history-brackets-schema';
import type { CcsSeedFile, CcsSeeds } from './ccs-bracket-schema';

/** The seed of one team in one division, or null when the file names neither. */
export function ccsSeedOf(seeds: CcsSeeds | null, division: CcsDivisionName, slug: string | null): number | null {
  if (!seeds || slug === null) return null;
  return seeds.divisions.find((d) => d.name === division)?.seeds.find((s) => s.slug === slug)?.seed ?? null;
}

/**
 * A section bracket of data/field-hockey/history-brackets-2025-26.json (the CCS's: two divisions, a first round of four
 * seeded games each) as a seed file: the sixteen seeded sides of the first round, one division at a time, each
 * division's label as its name. Used by tests/store/postseason/ccs-bracket.test.ts to prove the schema against a real
 * field; a maintainer can use the same shape to check a hand-entered 2026 file.
 */
export function seedsFromHistory(bracket: SectionBracket, season: string): CcsSeedFile {
  return {
    season,
    retrievedOn: bracket.retrievedOn,
    source: { label: bracket.sources[0].label, url: bracket.sources[0].url },
    divisions: bracket.divisions.map((d) => ({
      name: d.label as CcsDivisionName,
      seeds: d.rounds[0].games
        .flatMap((g) => [g.top, g.bottom])
        .map((s) => ({ seed: s.seed, slug: s.slug }))
        .sort((a, b) => a.seed - b.seed),
    })),
  };
}
