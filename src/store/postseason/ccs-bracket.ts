/**
 * The CCS seeds printed beside the bracket's games: the owner file data/field-hockey/ccs-bracket-2026.json when it is filled
 * (src/domain/postseason/ccs-bracket-schema.ts says what it guards and why it is hand-entered), else none. A bracket with no
 * seeds prints no seed, never a guessed one (DESIGN §7.11). Which games are the bracket is src/domain/postseason/ccs-bracket-games.ts.
 */

import { bundledCcsBracket } from '../bundled/ccs-bracket';
import { validateData } from '../../core/schema-primitives';
import type { CcsSeedFile, CcsSeeds } from '../../domain/postseason/ccs-bracket-schema';
import { CcsSeedFileSchema } from '../../domain/postseason/ccs-bracket-schema';

/** The owner file, validated once at import (a bad file fails the build and `pnpm test`, never a render). */
function loadSeedFile(): CcsSeedFile {
  return validateData('ccs-bracket', CcsSeedFileSchema, bundledCcsBracket);
}

const seedFile = loadSeedFile();

/**
 * The CCS seeds to show: the owner file when it is filled, else null (no seed is printed). A pipeline parser
 * of the published MaxPreps page would slot in behind the owner file here (P2).
 */
export function getCcsSeeds(file: CcsSeedFile = seedFile): CcsSeeds | null {
  if (file.divisions.length === 0 || file.retrievedOn === null || file.source === null) return null;
  return {
    season: file.season,
    retrievedOn: file.retrievedOn,
    source: { ...file.source },
    provenance: 'owner-file',
    divisions: file.divisions.map((d) => ({ name: d.name, seeds: d.seeds.map((s) => ({ ...s })) })),
  };
}
