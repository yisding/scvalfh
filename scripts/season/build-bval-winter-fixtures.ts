/**
 * Writes data/<sport>/official/bval-2026.json, the BVAL official fixtures of the build's sport (boys basketball, girls soccer
 * or girls volleyball: the command's name is from when it knew the winter sports alone), from the text of the league's
 * division schedules (src/ingest/official/transcribe/bval-winter.ts).
 *
 *   SCVAL_SPORT=basketball pnpm build-bval-winter-fixtures            write the file
 *   SCVAL_SPORT=soccer pnpm build-bval-winter-fixtures --check        exit 1 if the file differs
 */

import { officialSchedulePath } from '../../src/catalog/sports/all-seasons';
import { SPORT_ID } from '../../src/catalog/sports/current';
import type { BvalWinterSport } from '../../src/ingest/official/bval-winter-text';
import { buildBundle } from '../../src/ingest/official/transcribe/bval-winter';
import { runCliIfMain } from '../lib/cli';
import { runBundleCommand } from './lib/bundle-cli';

const SPORTS: readonly BvalWinterSport[] = ['basketball', 'soccer', 'volleyball'];
const sport = SPORTS.find((s) => s === SPORT_ID) ?? null;

export function main(argv: readonly string[]): number {
  if (sport === null) {
    console.error('build-bval-winter-fixtures: run with SCVAL_SPORT=basketball, SCVAL_SPORT=soccer or SCVAL_SPORT=volleyball');
    return 1;
  }
  return runBundleCommand(argv, {
    file: officialSchedulePath(sport, 'bval'),
    command: 'pnpm build-bval-winter-fixtures',
    build: () => buildBundle(sport),
  });
}

runCliIfMain(import.meta.url, main);
