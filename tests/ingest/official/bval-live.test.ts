/**
 * src/ingest/official/bval-live.ts: a BVAL division's live schedule text (its Google Doc's text export) → official
 * fixtures, by the build's own parser. The transcribed field hockey texts read live give exactly the bundled
 * fixtures, a BOM and CRLF line ends (as Google's export serves them) change nothing, and a text that does not read
 * throws. The winter sports' parser is the one scripts/season/build-bval-winter-fixtures.ts builds their bundles with
 * (tests/scripts/bval-winter-fixtures.test.ts).
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { googleDocTextUrl, readLiveBvalSchedule } from '../../../src/ingest/official/bval-live';
import { parseGameTimes } from '../../../src/ingest/official/bval-winter-text';
import { loadBundledFixtures } from '../../../src/ingest/official/official-schema';
import { REPO } from '../../support/helpers';

const FIX = path.join(REPO, 'tests', 'fixtures', 'official');
const textA = readFileSync(path.join(FIX, 'bval-sched-A.txt'), 'utf8');
const textB = readFileSync(path.join(FIX, 'bval-sched-B.txt'), 'utf8');

describe('googleDocTextUrl', () => {
  it("turns a Google Doc's /edit link into its plain-text export", () => {
    expect(googleDocTextUrl('https://docs.google.com/document/d/1pHT1ZNodauWX0RX1J3_8MoVx2saqsHcP/edit')).toBe(
      'https://docs.google.com/document/d/1pHT1ZNodauWX0RX1J3_8MoVx2saqsHcP/export?format=txt',
    );
    expect(googleDocTextUrl('https://docs.google.com/document/d/abc-DEF_1/edit?usp=sharing')).toBe(
      'https://docs.google.com/document/d/abc-DEF_1/export?format=txt',
    );
  });

  it('is null for anything else', () => {
    expect(googleDocTextUrl('https://drive.google.com/uc?export=download&id=abc')).toBeNull();
    expect(googleDocTextUrl('https://www.scval.org/schedule.pdf')).toBeNull();
  });
});

describe('parseGameTimes', () => {
  it("reads every form the documents' GAME TIMES line takes", () => {
    expect(parseGameTimes('x\n   GAME TIMES: JV @ 5:30pm / Varsity @ 7:00pm\n')).toEqual({ jv: '17:30', varsity: '19:00' });
    expect(parseGameTimes('GAME TIMES: JV @ 5:30pm / Varsity @ 7:00pm, unless noted below')).toEqual({ jv: '17:30', varsity: '19:00' });
    expect(parseGameTimes('GAME TIMES: JV – 5:00pm; VARSITY – 7:00pm (unless stated below)')).toEqual({ jv: '17:00', varsity: '19:00' });
    expect(parseGameTimes('GAME TIMES: JV @ 5:30PM, Varsity @ 7:00PM')).toEqual({ jv: '17:30', varsity: '19:00' });
    expect(parseGameTimes('\tGAME TIMES:  VARSITY – 5:00pm, JV – 6:15pm')).toEqual({ jv: '18:15', varsity: '17:00' });
  });

  it('throws when the line is missing or gives no start for a level', () => {
    expect(() => parseGameTimes('CHAIRPERSON: someone')).toThrow(/no "GAME TIMES:" line/);
    expect(() => parseGameTimes('GAME TIMES: Varsity @ 7:00pm')).toThrow(/unreadable GAME TIMES/);
  });
});

describe('readLiveBvalSchedule', () => {
  const bundled = loadBundledFixtures('bval');

  it('reads each transcribed document to exactly its bundled fixtures', () => {
    expect(readLiveBvalSchedule('mt-hamilton', textA)).toEqual(bundled.filter((f) => f.division === 'mt-hamilton'));
    expect(readLiveBvalSchedule('santa-teresa', textB)).toEqual(bundled.filter((f) => f.division === 'santa-teresa'));
  });

  it('ignores a byte-order mark and CRLF line ends', () => {
    const exported = `﻿${textA.replace(/\n/g, '\r\n')}`;
    expect(readLiveBvalSchedule('mt-hamilton', exported)).toEqual(readLiveBvalSchedule('mt-hamilton', textA));
  });

  it("throws on another division's document and on a text that is no schedule", () => {
    expect(() => readLiveBvalSchedule('santa-teresa', textA)).toThrow();
    expect(() => readLiveBvalSchedule('mt-hamilton', 'Sorry, the file you have requested does not exist.')).toThrow();
  });

  it("refuses a document whose GAME TIMES moves the default varsity start (field hockey's parser assumes 5:00)", () => {
    const moved = textA.replace(/VARSITY – 5:00pm/, 'VARSITY – 4:00pm');
    expect(moved).not.toBe(textA);
    expect(() => readLiveBvalSchedule('mt-hamilton', moved)).toThrow(/GAME TIMES gives varsity 16:00/);
  });

  it('throws on a document that is no longer a double round robin', () => {
    const short = textA.replace(/^Leigh @ Gilroy$/m, '');
    expect(() => readLiveBvalSchedule('mt-hamilton', short)).toThrow();
  });
});
