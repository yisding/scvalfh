/**
 * Writes data/volleyball/official/scval-2026.json, the SCVAL girls volleyball official fixtures, from the text of the
 * league's schedule PDFs (src/ingest/official/transcribe/scval-volleyball.ts).
 *
 *   SCVAL_SPORT=volleyball pnpm build-scval-volleyball-fixtures            write the file
 *   SCVAL_SPORT=volleyball pnpm build-scval-volleyball-fixtures --check    exit 1 if the file differs
 */

import { IS_VOLLEYBALL } from '../../src/catalog/sports/current';
import { officialSchedulePath } from '../../src/catalog/sports/all-seasons';
import { runCliIfMain } from '../lib/cli';
import { buildBundle } from '../../src/ingest/official/transcribe/scval-volleyball';
import { runBundleCommand } from './lib/bundle-cli';

export function main(argv: readonly string[]): number {
  if (!IS_VOLLEYBALL) {
    console.error("build-scval-volleyball-fixtures: run with SCVAL_SPORT=volleyball (the registry and league config are the build's sport's)");
    return 1;
  }
  return runBundleCommand(argv, {
    file: officialSchedulePath('volleyball', 'scval'),
    command: 'pnpm build-scval-volleyball-fixtures',
    build: buildBundle,
  });
}

runCliIfMain(import.meta.url, main);
