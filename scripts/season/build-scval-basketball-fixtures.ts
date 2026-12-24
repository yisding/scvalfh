/**
 * Writes data/basketball/official/scval-2026.json, the SCVAL boys basketball official fixtures, from the text of the
 * league's schedule PDFs (src/ingest/official/transcribe/scval-basketball.ts).
 *
 *   SCVAL_SPORT=basketball pnpm build-scval-basketball-fixtures            write the file
 *   SCVAL_SPORT=basketball pnpm build-scval-basketball-fixtures --check    exit 1 if the file differs
 */

import { IS_BASKETBALL } from '../../src/catalog/sports/current';
import { officialSchedulePath } from '../../src/catalog/sports/all-seasons';
import { runCliIfMain } from '../lib/cli';
import { buildBundle } from '../../src/ingest/official/transcribe/scval-basketball';
import { runBundleCommand } from './lib/bundle-cli';

export function main(argv: readonly string[]): number {
  if (!IS_BASKETBALL) {
    console.error("build-scval-basketball-fixtures: run with SCVAL_SPORT=basketball (the registry and league config are the build's sport's)");
    return 1;
  }
  return runBundleCommand(argv, {
    file: officialSchedulePath('basketball', 'scval'),
    command: 'pnpm build-scval-basketball-fixtures',
    build: buildBundle,
  });
}

runCliIfMain(import.meta.url, main);
