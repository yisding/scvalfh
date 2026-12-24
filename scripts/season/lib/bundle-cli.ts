/**
 * How a script that bundles a league's official schedule runs: it writes the file its documents give, or with `--check`
 * says whether the committed one is that file (exit 1 when it is not). What a document says is
 * src/ingest/official/transcribe/'s business.
 */

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { serializeBundle, type OfficialBundle } from '../../../src/ingest/official/official-schema';

const REPO = path.resolve(import.meta.dirname, '..', '..', '..');

export interface BundleCommand {
  /** The bundled file, from the repository's root. */
  file: string;
  /** What to run to write it, as `--check` tells it. */
  command: string;
  build(): OfficialBundle;
}

export function runBundleCommand(argv: readonly string[], { file, command, build }: BundleCommand): number {
  const out = path.join(REPO, file);
  const text = serializeBundle(build());
  const sha = createHash('sha256').update(text).digest('hex').slice(0, 12);
  if (argv.includes('--check')) {
    if (!existsSync(out) || readFileSync(out, 'utf8') !== text) {
      console.error(`${file} differs from the transcription (${sha}); run ${command}`);
      return 1;
    }
    console.log(`${file} is up to date (${sha})`);
    return 0;
  }
  mkdirSync(path.dirname(out), { recursive: true });
  writeFileSync(out, text);
  console.log(`wrote ${file} (${sha})`);
  return 0;
}
