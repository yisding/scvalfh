/**
 * Shooting Star Thanksgiving through the normalizer and the fetch script (DESIGN §37, DATA-SOURCES §1.16a), on a
 * trimmed real capture (tests/fixtures/tourneymachine/shootingstar-results-2026-11-28T1523Z.json): the options
 * src/domain/tournaments/live-events.ts gives it (skipDivisions, crossoverGames, defaultFormat, siteNames), the
 * two-complex venue and field shape, the "Pool A" names, and `pnpm fetch-festival --event shootingstar` end to end
 * through its fetchImpl seam, written to a temporary file.
 */
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { describe, expect, it, vi } from 'vitest';

import { FESTIVAL_EVENTS } from '../../../src/domain/tournaments/live-events';
import { FestivalFileSchema } from '../../../src/domain/tournaments/event-file-schema';
import { normalizeFestival } from '../../../src/ingest/sources/tourneymachine/feed-event';
import { lastUpdatedUrl, tournamentResultsUrl } from '../../../src/ingest/sources/tourneymachine/requests';
import { main } from '../../../scripts/refresh/fetch-festival';
import { REPO } from '../../support/helpers';

const EVENT = FESTIVAL_EVENTS.shootingstar;
const RAW = readFileSync(path.join(REPO, 'tests', 'fixtures', 'tourneymachine', 'shootingstar-results-2026-11-28T1523Z.json'), 'utf8');
const raw = () => JSON.parse(RAW) as Record<string, unknown>;
const options = {
  fetchedAt: '2026-11-28T15:23:00.000Z',
  sourceVersion: 'v6_11/28/2026 3:11:58 PM',
  infoUrl: EVENT.infoUrl,
  skipDivisions: EVENT.skipDivisions,
  crossoverGames: EVENT.crossoverGames,
  dropTeamsWithoutGames: EVENT.dropTeamsWithoutGames,
  defaultFormat: EVENT.defaultFormat,
  siteNames: EVENT.siteNames,
};

describe('normalizeFestival with Shooting Star’s options', () => {
  const file = normalizeFestival(raw(), options);

  it('produces a file the schema accepts', () => {
    expect(FestivalFileSchema.safeParse(file).success).toBe(true);
  });

  it('leaves the showcase out, and reads "U16 Team Division" as 11v11', () => {
    expect(file.divisions.map((d) => [d.slug, d.format])).toEqual([
      ['u14-coed', '7v7'],
      ['u14-7v7', '7v7'],
      ['u16', '11v11'],
    ]);
    expect(file.teams.some((t) => /showcase/i.test(t.name))).toBe(false);
  });

  it('keeps both complexes, and names each field’s site by the event’s short names', () => {
    expect(file.tournament.venues?.map((v) => v.city)).toEqual(['Glen Allen', 'Midlothian']);
    expect(new Set(file.fields.map((f) => f.site))).toEqual(new Set(['Glover Park', 'River City']));
  });

  it('reads games between two pools of a division as crossovers, and gives bare pool letters their word', () => {
    expect(file.games.filter((g) => g.kind === 'crossover').length).toBe(3);
    expect(file.divisions.flatMap((d) => d.pools.map((p) => p.name)).every((n) => n.startsWith('Pool '))).toBe(true);
  });

  it('leaves out a team no game names (College Connection U14), with its pool place', () => {
    expect(file.teams.some((t) => /^College Con/.test(t.name))).toBe(false);
    const kept = normalizeFestival(raw(), { ...options, dropTeamsWithoutGames: false });
    const cc = kept.teams.find((t) => t.name === 'College Connection U14')!;
    expect(cc).toBeDefined();
    const pool = (f: typeof file) => f.divisions.flatMap((d) => d.pools).find((p) => p.id === cc.poolId)!;
    expect(pool(file).teamIds).toEqual(pool(kept).teamIds.filter((id) => id !== cc.id));
    expect(file.teams.length).toBe(kept.teams.length - 1);
  });

  it('refuses the same feed without the event’s options, as the festival would', () => {
    expect(() => normalizeFestival(raw(), { fetchedAt: options.fetchedAt, sourceVersion: options.sourceVersion })).toThrow(
      /names no 11v11 or 7v7 format/,
    );
    expect(() => normalizeFestival(raw(), { ...options, crossoverGames: false })).toThrow(/is not between two teams of one pool/);
  });
});

describe('pnpm fetch-festival --event shootingstar', () => {
  it('reads the event’s own endpoints and writes its file with its options', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'shootingstar-fetch-'));
    const out = path.join(dir, 'shootingstar.json');
    const asked: string[] = [];
    const fetchImpl = (async (input: unknown) => {
      const url = String(input);
      asked.push(url);
      const body = url.includes('LastUpdated') ? JSON.stringify('v6_11/28/2026 3:11:58 PM') : RAW;
      return new Response(body, { status: 200, headers: { 'content-type': 'application/json', 'last-modified': 'Sat, 28 Nov 2026 15:21:47 GMT' } });
    }) as typeof fetch;
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    try {
      expect(await main(['--event', 'shootingstar', '--out', out, '--fetched-at', '2026-11-28T15:23:00Z'], fetchImpl)).toBe(0);
      expect(asked).toEqual([lastUpdatedUrl(EVENT.tournamentId), tournamentResultsUrl(EVENT.tournamentId)]);
      const written = FestivalFileSchema.parse(JSON.parse(readFileSync(out, 'utf8')));
      expect(written.tournament.id).toBe(EVENT.tournamentId);
      expect(written.tournament.infoUrl).toBe(EVENT.infoUrl);
      expect(written.games.some((g) => g.kind === 'crossover')).toBe(true);
    } finally {
      log.mockRestore();
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('refuses an event it does not know', async () => {
    await expect(main(['--event', 'nope'])).rejects.toThrow(/unknown event nope/);
  });
});

describe('the normalizer refuses what it cannot place (review, 2026-11-28)', () => {
  it('a field at a complex the tournament does not list', () => {
    const feed = raw() as {
      IDComplexes: string[];
      ComplexDictionary: Record<string, unknown>;
      FacilityDictionary: Record<string, { IDComplex: string }>;
    };
    // In the dictionary, so only the IDComplexes check can refuse it (the old lookup accepted it).
    feed.ComplexDictionary.hnotlisted = { ...(feed.ComplexDictionary[feed.IDComplexes[0]!] as object), IDComplex: 'hnotlisted', Name: 'Elsewhere Park' };
    const [first] = Object.values(feed.FacilityDictionary);
    first.IDComplex = 'hnotlisted';
    expect(() => normalizeFestival(feed, options)).toThrow(/names no complex of the tournament/);
  });

  it('a game a skipped division and a kept one both list', () => {
    const feed = raw() as { DivisionDictionary: Record<string, { IDGames: number[] }> };
    feed.DivisionDictionary['1'].IDGames.push(feed.DivisionDictionary['20'].IDGames[0]);
    expect(() => normalizeFestival(feed, options)).toThrow(/and by a skipped division/);
  });
});

describe('festivalEvent', () => {
  it('knows only its own ids, not inherited names', async () => {
    const { festivalEvent } = await import('../../../src/domain/tournaments/live-events');
    expect(festivalEvent('shootingstar').base).toBe('/tournaments/shootingstar/2026');
    expect(() => festivalEvent('toString')).toThrow(/unknown event toString/);
  });
});
