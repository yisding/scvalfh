/**
 * lib/official/bval-live.ts: a BVAL division's live schedule text (its Google Doc's text export) → official
 * fixtures, by the build's own parser. The transcribed field hockey texts read live give exactly the bundled
 * fixtures, a BOM and CRLF line ends (as Google's export serves them) change nothing, and a text that does not read
 * throws. The winter sports' parser is the one scripts/build-bval-winter-fixtures.ts builds their bundles with
 * (tests/bval-winter-fixtures.test.ts).
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { googleDocTextUrl, readLiveBvalSchedule } from '../lib/official/bval-live';
import { loadBundledFixtures } from '../lib/official/schema';
import { REPO } from './helpers';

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

  it('throws on a document that is no longer a double round robin', () => {
    const short = textA.replace(/^Leigh @ Gilroy$/m, '');
    expect(() => readLiveBvalSchedule('mt-hamilton', short)).toThrow();
  });
});
