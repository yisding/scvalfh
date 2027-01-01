/**
 * data/field-hockey/club-events.json (DESIGN §34): the committed file validates and every club it names is in
 * data/field-hockey/clubs.json; src/store/clubs/club-events.ts serves it in calendar order; and a bad file — built in
 * memory from the real one, never written to disk — is refused with a message that names what is
 * wrong. Then volleyball's file (the NCVA's girls' events, since 2026-12-06), loaded under its own build, and a build
 * with no file, which serves no events.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { ClubEventsFileSchema, lastDay, type ClubEventsFile } from '../../src/domain/clubs/club-events-schema';
import { getClubEvents, getClubEventsFile, getClubEventsFor, getClubEventsForNational, getClubEventsLastChecked, loadClubEvents } from '../../src/store/clubs/club-events';
import { getClub } from '../../src/store/clubs/clubs';
import { hasNationalClubPage, siteClubsOfNational } from '../../src/store/tournaments/national-club-directory';
import { REPO } from '../support/helpers';
import { restoreBuild, stubBuild } from '../support/home-build';

const raw = JSON.parse(readFileSync(path.join(REPO, 'data', 'field-hockey', 'club-events.json'), 'utf8')) as ClubEventsFile;

function bad(edit: (f: ClubEventsFile) => void): () => ClubEventsFile {
  const copy = structuredClone(raw);
  edit(copy);
  return () => loadClubEvents(copy);
}

describe('data/field-hockey/club-events.json', () => {
  it('validates, and every club it names is a club in data/field-hockey/clubs.json', () => {
    expect(ClubEventsFileSchema.safeParse(raw).success).toBe(true);
    for (const e of raw.events) {
      if (e.hostClub) expect(getClub(e.hostClub), `${e.id} host`).toBeDefined();
      for (const slug of e.clubs) expect(getClub(slug), `${e.id} ${slug}`).toBeDefined();
    }
  });

  it('is served in calendar order: dated events by first day, then those with no dates posted', () => {
    const events = getClubEvents();
    expect(events).toHaveLength(raw.events.length);
    const dated = events.filter((e) => e.start !== null);
    const undated = events.filter((e) => e.start === null);
    expect(events.slice(0, dated.length)).toEqual(dated);
    for (let i = 1; i < dated.length; i++) expect(dated[i - 1].start! <= dated[i].start!).toBe(true);
    expect(undated.every((e) => e.dateStatus === 'expected' && e.expectedWhen !== null)).toBe(true);
  });

  it('gives each club its hosted and entered events', () => {
    for (const e of raw.events) {
      for (const slug of [...(e.hostClub ? [e.hostClub] : []), ...e.clubs]) {
        expect(getClubEventsFor(slug).map((x) => x.id)).toContain(e.id);
      }
    }
    expect(getClubEventsFor('no-such-club')).toEqual([]);
  });

  it('gives a club with its page at /national-clubs its events, and names none that has a page at /clubs instead', () => {
    const named = raw.events.flatMap((e) => (e.national ?? []).map((slug) => ({ id: e.id, slug })));
    expect(named).toContainEqual({ id: 'grand-canyon-2027', slug: 'phoenix-hc' });
    for (const { id, slug } of named) {
      expect([hasNationalClubPage(slug), siteClubsOfNational().has(slug)], `${id} ${slug}`).toEqual([true, false]);
      expect(getClubEventsForNational(slug).map((e) => e.id)).toContain(id);
    }
    expect(getClubEventsForNational('door5')).toEqual([]);
  });

  it('dates the file by its capturedAt or a later check', () => {
    expect(getClubEventsLastChecked() >= getClubEventsFile().capturedAt).toBe(true);
  });

  it('keeps every dated event’s last day on or after its first', () => {
    for (const e of raw.events) if (e.start) expect(lastDay(e)! >= e.start, e.id).toBe(true);
  });
});

describe('a bad file is refused', () => {
  const first = raw.events[0];

  it('names a duplicate id', () => {
    expect(bad((f) => f.events.push({ ...f.events[0] }))).toThrow(`duplicate event id ${first.id}`);
  });

  it('names a club that is not in data/field-hockey/clubs.json', () => {
    expect(bad((f) => (f.events[0].clubs = ['no-such-club']))).toThrow(`${first.id} names no-such-club`);
  });

  it('refuses social media as a source', () => {
    expect(bad((f) => (f.events[0].sources[0].url = 'https://www.instagram.com/x'))).toThrow('social media is not a source');
  });

  it('refuses an end before the start', () => {
    expect(
      bad((f) => {
        Object.assign(f.events[0], { dateStatus: 'confirmed', start: '2027-01-10', end: '2027-01-09', expectedWhen: null });
      }),
    ).toThrow('end 2027-01-09 is before start 2027-01-10');
  });

  it('refuses dates on an expected event, and an expected event that does not say when it runs', () => {
    expect(
      bad((f) => {
        Object.assign(f.events[0], { dateStatus: 'expected', start: '2027-01-10', end: null, expectedWhen: 'January' });
      }),
    ).toThrow('an expected event has no start');
    expect(
      bad((f) => {
        Object.assign(f.events[0], { dateStatus: 'expected', start: null, end: null, expectedWhen: null });
      }),
    ).toThrow('an expected event says when it usually runs');
  });

  it('refuses league days out of order', () => {
    expect(
      bad((f) => {
        Object.assign(f.events[0], {
          dateStatus: 'confirmed',
          start: '2027-04-01',
          end: '2027-05-31',
          expectedWhen: null,
          sessions: ['2027-04-19', '2027-04-12'],
        });
      }),
    ).toThrow('sessions are in order, each once');
  });
});

describe('data/volleyball/club-events.json, under the volleyball build', () => {
  const vbRaw = JSON.parse(readFileSync(path.join(REPO, 'data', 'volleyball', 'club-events.json'), 'utf8')) as ClubEventsFile;
  let events: typeof import('../../src/store/clubs/club-events');
  let schema: typeof import('../../src/domain/clubs/club-events-schema');
  let clubs: typeof import('../../src/store/clubs/clubs');

  beforeAll(async () => {
    stubBuild('volleyball');
    events = await import('../../src/store/clubs/club-events');
    schema = await import('../../src/domain/clubs/club-events-schema');
    clubs = await import('../../src/store/clubs/clubs');
  });

  afterAll(restoreBuild);

  /** A copy of volleyball's file, edited, loaded by volleyball's loader. */
  function vbBad(edit: (f: ClubEventsFile) => void): () => ClubEventsFile {
    const copy = structuredClone(vbRaw);
    edit(copy);
    return () => events.loadClubEvents(copy);
  }

  it('validates, and is the file the build serves, in calendar order', () => {
    expect(schema.ClubEventsFileSchema.safeParse(vbRaw).success).toBe(true);
    expect(events.getClubEventsFile().capturedAt).toBe(vbRaw.capturedAt);
    const served = events.getClubEvents();
    expect([...served.map((e) => e.id)].sort()).toEqual(vbRaw.events.map((e) => e.id).sort());
    for (let i = 1; i < served.length; i++) {
      const [a, b] = [served[i - 1], served[i]];
      expect(a.start !== null && b.start !== null ? a.start <= b.start : b.start === null, `${a.id} before ${b.id}`).toBe(true);
    }
  });

  it('names no club, so no club page gains an event (the file’s notes: the NCVA runs them all)', () => {
    for (const e of vbRaw.events) {
      expect(e.hostClub, e.id).toBeNull();
      expect(e.clubs, e.id).toEqual([]);
    }
    expect(clubs.getClubSlugs().length).toBeGreaterThan(0);
    for (const slug of clubs.getClubSlugs()) expect(events.getClubEventsFor(slug), slug).toEqual([]);
  });

  it('cites only ncva.com and TM2Sign’s public API, and links no registration or results page', () => {
    const allowed = (url: string) => {
      const u = new URL(url);
      return u.hostname === 'ncva.com' || (u.hostname === 'tm2sign.com' && u.pathname.startsWith('/api/public/'));
    };
    for (const e of vbRaw.events) {
      expect(allowed(e.url), e.url).toBe(true);
      for (const s of e.sources) expect(allowed(s.url), `${e.id} ${s.url}`).toBe(true);
      expect([e.fixturesUrl, e.registrationUrl], e.id).toEqual([null, null]);
    }
    for (const r of vbRaw.resources) expect(allowed(r.url), r.url).toBe(true);
  });

  it('dates the file by its capturedAt or a later check', () => {
    expect(events.getClubEventsLastChecked() >= vbRaw.capturedAt).toBe(true);
  });

  it('refuses a duplicate id and a social-media source in this file too', () => {
    expect(vbBad((f) => f.events.push({ ...f.events[0] }))).toThrow(`duplicate event id ${vbRaw.events[0].id}`);
    expect(vbBad((f) => (f.events[0].sources[0].url = 'https://www.instagram.com/x'))).toThrow('social media is not a source');
  });

  it('names its own clubs file when an event names a club it does not have', () => {
    expect(vbBad((f) => (f.events[0].clubs = ['no-such-club']))).toThrow(
      `${vbRaw.events[0].id} names no-such-club, which is not a club in data/volleyball/clubs.json`,
    );
  });
});

describe('a build with no club calendar', () => {
  let events: typeof import('../../src/store/clubs/club-events');

  beforeAll(async () => {
    stubBuild('soccer');
    events = await import('../../src/store/clubs/club-events');
  });

  afterAll(restoreBuild);

  it('serves no events', () => {
    expect(events.getClubEvents()).toEqual([]);
    expect(events.getClubEventsFile().resources).toEqual([]);
  });
});
