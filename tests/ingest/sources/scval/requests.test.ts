/**
 * src/ingest/sources/scval/requests.ts: the documents' addresses and the look for this season's standings PDF.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { findStandingsPdfLink, listFieldHockeyLinks, scvalPdfDivisions, scvalScheduleUrl } from '../../../../src/ingest/sources/scval/requests';
import { REPO } from '../../../support/helpers';

const FIX = path.join(REPO, 'tests', 'fixtures', 'scval');

const indexHtml = readFileSync(path.join(FIX, 'standings-index.html'), 'utf8');

describe('scval-pdf: urls', () => {
  it('uses https, because http 302s', () => {
    expect(scvalScheduleUrl('de-anza')).toMatch(/^https:\/\/scval\.com\//);
    expect(scvalScheduleUrl('el-camino')).toMatch(/^https:\/\/scval\.com\//);
  });

  it('parses only the live-PDF (SCVAL) divisions', () => {
    expect(scvalPdfDivisions()).toEqual(['de-anza', 'el-camino']);
  });
});

describe('scval-pdf: standings-index poll', () => {
  it('finds the two 2025-26 field hockey PDFs on the real index', () => {
    const links = listFieldHockeyLinks(indexHtml);
    expect(links).toContain('2025-26 Field Hockey standings.pdf');
    expect(links).toContain('SCVAL 2025-26 Field Hockey all league.pdf');
  });

  it('reports NO 2026-27 standings PDF, because SCVAL has not published one', () => {
    expect(findStandingsPdfLink(indexHtml)).toBeNull();
  });

  it('percent-encodes the filename when the file does appear', () => {
    const link = findStandingsPdfLink(indexHtml, { start: '2025-26', alt: '25-26' });
    expect(link?.href).toBe('2025-26 Field Hockey standings.pdf');
    expect(link?.url).toBe(
      'https://www.scval.com/standings/2025-26%20Field%20Hockey%20standings.pdf',
    );
  });

  it('does not mistake the all-league PDF for a standings PDF', () => {
    const html = '<a href="SCVAL 2026-27 Field Hockey all league.pdf">x</a>';
    expect(findStandingsPdfLink(html)).toBeNull();
  });
});
