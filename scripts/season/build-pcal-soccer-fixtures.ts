/**
 * Writes data/soccer/official/pcal-2026.json, the PCAL's girls soccer official fixtures, from the text of the league's four
 * division schedules (src/ingest/official/transcribe/pcal-soccer.ts).
 *
 *   SCVAL_SPORT=soccer pnpm build-pcal-soccer-fixtures            write the file
 *   SCVAL_SPORT=soccer pnpm build-pcal-soccer-fixtures --check    exit 1 if the file differs
 */

import { officialSchedulePath } from '../../src/catalog/sports/all-seasons';
import { SPORT_ID } from '../../src/catalog/sports/current';
import { buildBundle } from '../../src/ingest/official/transcribe/pcal-soccer';
import { runCliIfMain } from '../lib/cli';
import { runBundleCommand } from './lib/bundle-cli';

export function main(argv: readonly string[]): number {
  if (SPORT_ID !== 'soccer') {
    console.error('build-pcal-soccer-fixtures: run with SCVAL_SPORT=soccer');
    return 1;
  }
  try {
    return runBundleCommand(argv, {
      file: officialSchedulePath('soccer', 'pcal'),
      command: 'SCVAL_SPORT=soccer pnpm build-pcal-soccer-fixtures',
      build: buildBundle,
    });
  } catch (e) {
    console.error((e as Error).message);
    return 1;
  }
}

runCliIfMain(import.meta.url, main);
