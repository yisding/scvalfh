/**
 * The qualifier played the weekend before the one /nitq follows (data/field-hockey/nitq-previous.json, written by
 * `pnpm build-nitq-previous`; DESIGN §49.7), validated once at module scope in field hockey's build; null in any other.
 * The test is the literal `process.env.SCVAL_SPORT`, as lib/festival/festival.ts's, so the bundler leaves the file out
 * of every other sport's Worker (tests/sport-choices.test.ts).
 */

import bundled from '../../data/field-hockey/nitq-previous.json';
import { validateData } from '../data-file';
import { NitqPreviousFileSchema, type NitqPreviousFile } from './nitq-previous-schema';

export type { NitqPreviousDivision, NitqPreviousFile } from './nitq-previous-schema';

const file: NitqPreviousFile | null =
  (process.env.SCVAL_SPORT || 'field-hockey') === 'field-hockey' ? validateData('nitq-previous', NitqPreviousFileSchema, bundled) : null;

export function getNitqPrevious(): NitqPreviousFile | null {
  return file;
}
