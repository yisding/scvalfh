/**
 * scripts/bundler/plain-files.ts: the body a build prerendered is copied to its own address in the Static Assets, after the
 * adapter has packed the rest, and a build that did not prerender one stops.
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { PLAIN_FILES, withPlainFiles, writePlainFiles } from '../../scripts/bundler/plain-files';
import { REPO } from '../support/helpers';
import { put, scratchDir } from '../support/shell';

const built = () => {
  const root = scratchDir();
  for (const route of PLAIN_FILES) put(root, `dist/server/prerendered-routes${route}.route`, `{"at":"${route}"}`);
  return { root, clientOutDir: path.join(root, 'client') };
};

describe('the plain files', () => {
  it('are routes of the app the build renders once, at an address with an extension', () => {
    for (const route of PLAIN_FILES) {
      expect(route).toMatch(/^\/[\w/-]+\.\w+$/);
      expect(readFileSync(path.join(REPO, 'app', route, 'route.ts'), 'utf8')).toContain("export const dynamic = 'force-static';");
    }
  });

  it('are written after the adapter’s own output, with the prerendered bodies', async () => {
    const output = built();
    const order: string[] = [];
    const packed = async ({ clientOutDir }: typeof output) => void order.push(existsSync(clientOutDir) ? 'late' : 'first');
    const adapter = { name: 'x', output: { finalizePrerenderOutput: packed } };
    const wrapped = withPlainFiles(adapter);
    expect(wrapped.name).toBe('x');
    await wrapped.output.finalizePrerenderOutput(output);
    expect(order).toEqual(['first']);
    for (const route of PLAIN_FILES) expect(readFileSync(path.join(output.clientOutDir, route), 'utf8')).toBe(`{"at":"${route}"}`);
  });

  it('stop a build that did not prerender one', () => {
    const root = scratchDir();
    expect(() => writePlainFiles({ root, clientOutDir: path.join(root, 'client') })).toThrow(`did not prerender ${PLAIN_FILES[0]}`);
  });
});
