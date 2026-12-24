/**
 * data/field-hockey/sds-brackets-2026.json, imported so the build bundles it (a Worker has no project filesystem; see
 * src/store/season/snapshot.ts) and validated once at module scope, so a slip in the hand-entered file fails the build rather
 * than drawing a wrong bracket. Read by src/domain/postseason/sds-bracket.ts (the brackets) and by the pipeline's
 * read of the Section's bracket sheet (src/ingest/crosscheck/sds-sheet-results.ts), which needs each division's teams
 * and places. Nothing here reads the snapshot.
 */

import { bundledSdsBrackets } from '../bundled/sds-brackets';
import { validateData } from '../../core/schema-primitives';
import type { SdsBracketsFile } from '../../domain/postseason/sds-brackets-schema';
import { SdsBracketsSchema } from '../../domain/postseason/sds-brackets-schema';

function loadFile(): SdsBracketsFile {
  return validateData('sds-brackets', SdsBracketsSchema, bundledSdsBrackets);
}

export const SDS_BRACKETS_FILE: SdsBracketsFile = loadFile();
