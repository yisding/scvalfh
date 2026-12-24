/**
 * data/field-hockey/sds-brackets-2026.json, imported so the build bundles it (a Worker has no project filesystem; see
 * src/store/season/snapshot.ts) and validated once at module scope, so a slip in the hand-entered file fails the build rather
 * than drawing a wrong bracket. Read by src/domain/postseason/sds-bracket.ts (the brackets) and by the pipeline's
 * read of the Section's bracket sheet (src/ingest/crosscheck/sds-sheet-results.ts), which needs each division's teams
 * and places. Nothing here reads the snapshot.
 */

import bundledFileBasketball from '../../../data/basketball/sds-brackets-2026.json';
import bundledFileFieldHockey from '../../../data/field-hockey/sds-brackets-2026.json';
import bundledFileSoccer from '../../../data/soccer/sds-brackets-2026.json';
import bundledFileValSoccer from '../../../data/val-soccer/sds-brackets-2026.json';
import bundledFileVolleyball from '../../../data/volleyball/sds-brackets-2026.json';
import { validateData } from '../../core/schema-primitives';
import type { SdsBracketsFile } from '../../domain/postseason/sds-brackets-schema';
import { SdsBracketsSchema } from '../../domain/postseason/sds-brackets-schema';

/** This build's copy (data/<sport>/: src/catalog/sports/current.ts DATA_DIR). */
const bundledFile = process.env.SCVAL_SPORT === 'basketball' ? bundledFileBasketball : process.env.SCVAL_SPORT === 'volleyball' ? bundledFileVolleyball : process.env.SCVAL_SPORT === 'val-soccer' ? bundledFileValSoccer : process.env.SCVAL_SPORT === 'soccer' ? bundledFileSoccer : bundledFileFieldHockey;

function loadFile(): SdsBracketsFile {
  return validateData('sds-brackets', SdsBracketsSchema, bundledFile);
}

export const SDS_BRACKETS_FILE: SdsBracketsFile = loadFile();
