/**
 * data/field-hockey/instagram.json (src/store/links/instagram.ts): the committed file loads (which is every invariant: the
 * loader refuses a file that breaks one), the soccer, basketball and volleyball files parse, and a bad file — built in
 * memory from the real one, never written to disk — is refused at load with a message naming the list, the slug and
 * what is wrong.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  getClubInstagram,
  getInstagramFile,
  getTeamInstagram,
  loadInstagram,
  nationalClubInstagramUrl,
} from '../../src/store/links/instagram';
import { InstagramFileSchema, instagramUrl, type InstagramFile } from '../../src/domain/links/instagram';
import { REPO } from '../support/helpers';

const raw = JSON.parse(readFileSync(path.join(REPO, 'data', 'field-hockey', 'instagram.json'), 'utf8')) as InstagramFile;
const copy = (): InstagramFile => structuredClone(raw);

describe('data/field-hockey/instagram.json', () => {
  const file = getInstagramFile();

  it('loads, with at least one team and one club account', () => {
    expect(file.teams.length).toBeGreaterThan(0);
    expect(file.clubs.length).toBeGreaterThan(0);
  });

  it('serves each account by slug, and a profile address per handle', () => {
    const team = file.teams.find((a) => a.level === 'varsity')!;
    expect(getTeamInstagram(team.slug)).toEqual(team);
    expect(getTeamInstagram(team.slug, 'varsity')).toEqual(team);
    const jv = file.teams.find((a) => a.level === 'jv');
    if (jv) expect(getTeamInstagram(jv.slug, 'jv')).toEqual(jv);
    expect(getClubInstagram(file.clubs[0]!.slug)).toEqual(file.clubs[0]);
    expect(getTeamInstagram('no-such-team')).toBeNull();
    expect(getClubInstagram('no-such-club')).toBeNull();
    expect(instagramUrl('flyfhc')).toBe('https://www.instagram.com/flyfhc/');
  });

  it('parses the soccer, basketball and volleyball files', () => {
    for (const sport of ['soccer', 'basketball', 'volleyball']) {
      const f = JSON.parse(readFileSync(path.join(REPO, 'data', sport, 'instagram.json'), 'utf8')) as unknown;
      expect(InstagramFileSchema.safeParse(f).success, sport).toBe(true);
    }
  });

  it('serves a national club its own record, or its club page’s when it has one', () => {
    const own = file.national[0]!;
    expect(nationalClubInstagramUrl(own.slug, null)).toBe(instagramUrl(own.handle));
    const site = file.clubs[0]!;
    expect(nationalClubInstagramUrl('any-slug', site.slug)).toBe(instagramUrl(site.handle));
    expect(nationalClubInstagramUrl('no-such-club', undefined)).toBeNull();
  });
});

describe('loadInstagram refuses a bad file', () => {
  it('a handle with an @, a capital or a space', () => {
    for (const handle of ['@flyfhc', 'FlyFHC', 'fly fhc', '']) {
      const f = copy();
      f.clubs[0]!.handle = handle;
      expect(() => loadInstagram(f), handle).toThrow(/Instagram username/);
    }
  });

  it('a foundAt page on social media, or not https', () => {
    const f = copy();
    f.teams[0]!.foundAt = 'https://www.instagram.com/someteam/';
    expect(() => loadInstagram(f)).toThrow(/social media is not a source/);
    const g = copy();
    g.teams[0]!.foundAt = 'http://example.com/';
    expect(() => loadInstagram(g)).toThrow(/https/);
  });

  it('a slug that is not a team or a club, or one listed twice', () => {
    const f = copy();
    f.teams[0]!.slug = 'no-such-team';
    expect(() => loadInstagram(f)).toThrow('data/field-hockey/instagram.json: teams no-such-team: not a registry team');
    const g = copy();
    g.clubs[0]!.slug = 'no-such-club';
    expect(() => loadInstagram(g)).toThrow('data/field-hockey/instagram.json: clubs no-such-club: not a club in data/field-hockey/clubs.json');
    const h = copy();
    h.teams.push({ ...h.teams[0]!, handle: 'another.handle' });
    expect(() => loadInstagram(h)).toThrow(/listed twice/);
  });

  it('a handle two records share, or a level that is not varsity or jv', () => {
    const f = copy();
    f.teams.push({ ...f.teams[0]!, level: f.teams[0]!.level === 'jv' ? 'varsity' : 'jv' });
    expect(() => loadInstagram(f)).toThrow(/is already/);
    const g = copy();
    (g.teams[0] as { level: string }).level = 'freshman';
    expect(() => loadInstagram(g)).toThrow();
  });

  it('a national record for no club, for one with a page at /clubs, or listed twice', () => {
    const f = copy();
    f.national[0]!.slug = 'no-such-club';
    expect(() => loadInstagram(f)).toThrow('national no-such-club: not a club in data/field-hockey/national-clubs.json');
    const g = copy();
    g.national[0]!.slug = 'sf-hawks';
    expect(() => loadInstagram(g)).toThrow(/national sf-hawks: its record belongs in clubs/);
    const h = copy();
    h.national.push({ ...h.national[0]!, handle: 'another.handle' });
    expect(() => loadInstagram(h)).toThrow(/listed twice/);
  });

  it('a rejected profile for no team, listed twice, or a record’s own handle', () => {
    const team = raw.teams[0]!;
    const turnedDown = { handle: 'some.namesake', slug: team.slug, why: 'a namesake elsewhere', checkedOn: '2026-11-27' };
    const ok = copy();
    ok.rejected = [turnedDown];
    expect(loadInstagram(ok).rejected).toEqual([turnedDown]);
    // A file without the list loads with none.
    const without: Partial<InstagramFile> = copy();
    delete without.rejected;
    expect(loadInstagram(without).rejected).toEqual([]);
    const f = copy();
    f.rejected = [{ ...turnedDown, slug: 'no-such-team' }];
    expect(() => loadInstagram(f)).toThrow('data/field-hockey/instagram.json: rejected no-such-team: not a registry team or a club');
    const g = copy();
    g.rejected = [turnedDown, { ...turnedDown }];
    expect(() => loadInstagram(g)).toThrow(/listed twice/);
    const h = copy();
    h.rejected = [{ ...turnedDown, handle: team.handle }];
    expect(() => loadInstagram(h)).toThrow(/record/);
  });

});
