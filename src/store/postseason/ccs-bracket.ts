/**
 * The CCS bracket's data: which games are the bracket, and the seeds beside them (plan final-05, 2026-10-29).
 *
 * `ccsBracketGames` is the one derivation of `playoffs.games` (src/model/postseason.ts CcsPlayoffs): every game tagged
 * 'ccs' (src/domain/games/classify.ts rules 1c, 2 and 2b) that is dated on or after the quarterfinals (CCS.keyDates), or
 * that MaxPreps' own feed marks as a published bracket game (`Game.bracket.published`, src/ingest/sources/maxpreps/games.ts) —
 * the committee enters the bracket on Mon Nov 2 and the games appear on the team feeds that evening, five
 * days before the first round, so the date alone would leave the bracket empty until Nov 7. The result holds
 * the SAME `Game` objects as `snapshot.games`, in `byDateThenId` order, so every `gameHref` resolves and a
 * score is written once. src/ingest/pipeline/steps/assemble-step.ts calls it when the snapshot is built;
 * src/domain/snapshot/migrations/playoff-games.ts rebuilds a committed file's `playoffs.games` on load when it no longer matches
 * (needsPlayoffGames), the way stale tags are reclassified, so a file written before this derivation
 * existed heals itself.
 *
 * `getCcsSeeds` is the seed switch: the owner file data/field-hockey/ccs-bracket-2026.json when it is filled
 * (src/domain/postseason/ccs-bracket-schema.ts says what it guards and why it is hand-entered), else null — a bracket with no
 * seeds prints no seed, never a guessed one (DESIGN §7.11). `seedsFromHistory` turns a 2025 bracket from
 * data/field-hockey/history-brackets-2025-26.json into the same file shape, which is how the schema is proved against a
 * real sixteen-seed field before the 2026 file exists.
 */

import bundledFileBasketball from '../../../data/basketball/ccs-bracket-2026.json';
import bundledFileFieldHockey from '../../../data/field-hockey/ccs-bracket-2026.json';
import bundledFileSoccer from '../../../data/soccer/ccs-bracket-2026.json';
import bundledFileValSoccer from '../../../data/val-soccer/ccs-bracket-2026.json';
import bundledFileVolleyball from '../../../data/volleyball/ccs-bracket-2026.json';
import { validateData } from '../../core/schema-primitives';
import type { CcsSeedFile, CcsSeeds } from '../../domain/postseason/ccs-bracket-schema';
import { CcsSeedFileSchema } from '../../domain/postseason/ccs-bracket-schema';

/** This build's copy (data/<sport>/: src/catalog/sports/current.ts DATA_DIR). */
const bundledFile = process.env.SCVAL_SPORT === 'basketball' ? bundledFileBasketball : process.env.SCVAL_SPORT === 'volleyball' ? bundledFileVolleyball : process.env.SCVAL_SPORT === 'val-soccer' ? bundledFileValSoccer : process.env.SCVAL_SPORT === 'soccer' ? bundledFileSoccer : bundledFileFieldHockey;

/** The owner file, validated once at import (a bad file fails the build and `pnpm test`, never a render). */
function loadSeedFile(): CcsSeedFile {
  return validateData('ccs-bracket', CcsSeedFileSchema, bundledFile);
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
