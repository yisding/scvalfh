/**
 * The freshman hub's stamp is the freshman file's own time. Those games are read apart and can be days older than the
 * rest, and `/updated.json`, which the other pages' stamps show (src/site/layout/UpdatedTime.tsx), is the snapshot's.
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';

import { REPO } from '../../../support/helpers';

const READ_AT = '2026-12-20T15:00:00.000Z';
const dir = mkdtempSync(path.join(tmpdir(), 'freshman-hub-'));

beforeAll(() => {
  const committed = JSON.parse(readFileSync(path.join(REPO, 'data', 'basketball', 'freshman.json'), 'utf8')) as object;
  writeFileSync(path.join(dir, 'freshman.json'), JSON.stringify({ ...committed, fetchedAt: READ_AT }));
  vi.stubEnv('SCVAL_SPORT', 'basketball');
  vi.stubEnv('SCVAL_FRESHMAN', path.join(dir, 'freshman.json'));
  vi.resetModules();
});
afterAll(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
  rmSync(dir, { recursive: true, force: true });
});

it('says when the freshman games were read, in the page itself', async () => {
  const { FreshmanHubPage } = await import('../../../../src/site/features/levels/pages/FreshmanHubPage');
  const { getFetchedAt } = await import('../../../../src/store/season/snapshot');
  expect(getFetchedAt()).not.toBe(READ_AT);
  const html = renderToStaticMarkup(createElement(FreshmanHubPage));
  expect(html).toContain(`<span class="sx-stamp">Updated <time dateTime="${READ_AT}">Sun Dec 20, 7:00 AM PT</time></span>`);
  expect(html).not.toContain('data-wait');
}, 120_000);
