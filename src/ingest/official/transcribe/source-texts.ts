/**
 * The texts of the leagues' own schedule documents, as each was read: `pdftotext -layout` of a PDF, `pandoc -t plain` of a
 * Google Doc's .docx, byte for byte. They are kept with the tests' fixtures, because what they are for is to hold each
 * bundled schedule to its document: the build reads the same bytes the tests do, and no page reads them.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import type { DivisionId } from '../../../model/ids';

/** One division's document: the text it was read into, and the document itself by its hash. */
export interface SourceDocument {
  division: DivisionId;
  file: string;
  /** sha256 of the PDF or .docx itself (the division's `bundledSha256`), not of this text. */
  sha256: string;
}

export type ReadSource = (file: string) => string;

export const SOURCE_TEXTS_DIR = path.resolve(import.meta.dirname, '..', '..', '..', '..', 'tests', 'fixtures', 'official', 'source');

export const readSourceText: ReadSource = (file) => readFileSync(path.join(SOURCE_TEXTS_DIR, file), 'utf8');
