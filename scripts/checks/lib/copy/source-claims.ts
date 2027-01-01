/**
 * Where a page may not say its scores come from, and how often it may not say they are read.
 *
 * A build names only the sources it reads (src/site/metadata/site.ts MAIN_SOURCE, SCORE_SOURCES): MaxPreps carries none
 * of the VAL's schools, and volleyball reads no si.com. No build is refreshed all year, so a cadence is true only with
 * the words "in season".
 */
import { READS_SBLIVE } from '../../../../src/catalog/leagues/leagues';
import { HAS_MAXPREPS } from '../../../../src/catalog/sports/current';

const FROM = '\\b(?:from|via)\\s+(?:the\\s+)?';

export const SOURCE_CLAIMS: ReadonlyArray<{ what: string; pattern: RegExp }> = [
  ...(HAS_MAXPREPS ? [] : [{ what: 'says something comes from MaxPreps, which this build does not read', pattern: new RegExp(`${FROM}MaxPreps\\b`, 'i') }]),
  ...(READS_SBLIVE
    ? []
    : [{ what: 'says something comes from si.com, which this build does not read', pattern: new RegExp(`${FROM}(?:MaxPreps\\s+and\\s+)?(?:si\\.com|High School on SI)\\b`, 'i') }]),
  { what: 'promises a refresh all year', pattern: /\btwice (?:daily|a day)\b(?!\s+in\s+season)/i },
];
