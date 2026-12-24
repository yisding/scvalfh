/**
 * src/store/build-file.ts, the reader of the files a build reads and never bundles: read once, on the first call; never
 * on the Worker, which has no project folder; and an error that says why a page asked for one where it cannot.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { cannotRead, jsonNamesIn, readBuildJson, readOnFirstCall } from '../../src/store/build-file';

const READER = { module: 'src/store/x.ts', what: 'An x file is' };

let root: string;
beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), 'scvalfh-build-file-'));
  mkdirSync(path.join(root, 'data'));
  writeFileSync(path.join(root, 'data', 'b.json'), '{"b":1}');
  writeFileSync(path.join(root, 'data', 'a.json'), '[1]');
  writeFileSync(path.join(root, 'data', 'notes.txt'), 'not JSON');
});
afterEach(() => {
  vi.unstubAllGlobals();
  rmSync(root, { recursive: true, force: true });
});

describe('readBuildJson', () => {
  it('gives the file’s JSON', () => {
    expect(readBuildJson(READER, root, 'data/b.json')).toEqual({ b: 1 });
  });

  it('names the module, the file and the rule when it cannot', () => {
    expect(() => readBuildJson(READER, root, 'data/c.json')).toThrow(
      /^src\/store\/x\.ts: cannot read data\/c\.json \(ENOENT.*\)\. An x file is read at build time only, from the project folder: a page must not be rendered on a request \(src\/store\/build-file\.ts\)\.$/,
    );
    expect(cannotRead(READER, 'data/', 'why').message).toMatch(/^src\/store\/x\.ts: cannot read data\/ \(why\)\. /);
  });
});

describe('jsonNamesIn', () => {
  it('lists the folder’s JSON files in order, and tells no folder from an empty one', () => {
    mkdirSync(path.join(root, 'empty'));
    expect(jsonNamesIn(root, 'data')).toEqual(['a.json', 'b.json']);
    expect(jsonNamesIn(root, 'empty')).toEqual([]);
    expect(jsonNamesIn(root, 'none')).toBeNull();
  });
});

describe('readOnFirstCall', () => {
  it('reads the project folder on the first call, once', () => {
    const read = vi.fn((from: string) => [from]);
    const get = readOnFirstCall(read, []);
    expect(read).not.toHaveBeenCalled();
    expect(get()).toEqual([process.cwd()]);
    expect(get()).toBe(get());
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('gives the empty value on the Worker, and reads nothing', () => {
    vi.stubGlobal('navigator', { userAgent: 'Cloudflare-Workers' });
    const read = vi.fn(() => ['read']);
    const empty: string[] = [];
    expect(readOnFirstCall(read, empty)()).toBe(empty);
    expect(read).not.toHaveBeenCalled();
  });

  it('throws again on the next call when the read throws', () => {
    const read = vi.fn((): string[] => {
      throw new Error('no file');
    });
    const get = readOnFirstCall(read, []);
    expect(get).toThrow('no file');
    expect(get).toThrow('no file');
    expect(read).toHaveBeenCalledTimes(2);
  });
});
