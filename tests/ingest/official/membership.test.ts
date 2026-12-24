/**
 * src/ingest/official/membership.ts: a grid's roster line against the registry.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { parseSchedulePdfText } from '../../../src/ingest/sources/scval/schedule-grid';
import { diffMembership } from '../../../src/ingest/official/membership';
import { teamsInDivision } from '../../../src/catalog/teams/teams';
import { REPO } from '../../support/helpers';

const FIX = path.join(REPO, 'tests', 'fixtures', 'scval');
const daText = readFileSync(path.join(FIX, 'da-pdftotext.txt'), 'utf8');
const ecText = readFileSync(path.join(FIX, 'ec-pdftotext.txt'), 'utf8');

const da = parseSchedulePdfText(daText, 'de-anza');
const ec = parseSchedulePdfText(ecText, 'el-camino');

describe('scval-pdf: membership diff', () => {
  it('agrees with the registry on both divisions', () => {
    for (const schedule of [da, ec]) {
      const diff = diffMembership(schedule);
      expect(diff.unknownOfficialNames).toEqual([]);
      expect(diff.missingFromOfficial).toEqual([]);
      expect(diff.wrongDivision).toEqual([]);
      expect(diff.warnings).toEqual([]);
    }
  });

  it('leaves Wilcox out of De Anza membership without a warning', () => {
    expect(teamsInDivision('de-anza')).toHaveLength(7);
    const diff = diffMembership(da);
    expect(diff.unknownOfficialNames).toEqual([]);
    expect(diff.missingFromOfficial).toEqual([]);
    expect(diff.warnings).toEqual([]);
  });

  it('warns rather than rewriting when the official roster disagrees', () => {
    const diff = diffMembership({
      ...da,
      officialTeamNames: ['Cupertino', 'Mitty', 'Somewhere Else'],
      officialTeamSlugs: ['cupertino', 'mitty', null],
    });
    expect(diff.unknownOfficialNames).toEqual(['Somewhere Else']);
    expect(diff.wrongDivision).toEqual([{ slug: 'mitty', registryDivision: 'el-camino' }]);
    expect(diff.missingFromOfficial).toContain('fremont');
    expect(diff.warnings.length).toBeGreaterThan(0);
  });
});
