/**
 * USA Field Hockey's National Indoor Festivals kept as inputs to the national club rating
 * (data/field-hockey/ranking-results/nif-*.json, src/domain/club-rating/nif-editions.ts, DESIGN §55, DATA-SOURCES §1.16k): every
 * festival listed is captured whole, after it ended, and the rating reads its girls' U-14 (where TourneyMachine names it
 * girls), U-16 and U-19 divisions as festivals, and any other U-14 as one co-ed teams play in (§70).
 */

import { describe, expect, it } from 'vitest';

import { RATED_EVENTS } from '../../src/domain/club-rating/rated-events';
import { HISTORY_2023_24_TM_EDITIONS } from '../../src/domain/club-rating/history-2023-24-editions';
import { NIF_RATED_EVENTS, NIF_TM_EDITIONS } from '../../src/domain/club-rating/nif-editions';
import { readRatedGames } from '../../src/ingest/club-rating/games';
import { readRankingEditions } from '../../src/store/tournaments/ranking-results';
import { REPO } from '../support/helpers';

const festivals = readRankingEditions(REPO).filter((e) => e.series === 'nif' || e.series === 'nif-ocean-city');
/** The 2024 festival is listed with its season (§76.1), the rest in nif-editions.ts. */
const listed = [...NIF_TM_EDITIONS, ...HISTORY_2023_24_TM_EDITIONS.filter((c) => c.series === 'nif')];

describe('the festival files', () => {
  it('are the list’s, each from the TourneyMachine tournament USA Field Hockey’s event page links', () => {
    expect(festivals.map((e) => e.id).sort()).toEqual(listed.map((c) => c.id).sort());
    for (const c of listed) {
      const e = festivals.find((f) => f.id === c.id)!;
      expect(e.resultsUrl, c.id).toContain(c.tournamentId);
      expect(e.sources.some((s) => s.url.includes('usafieldhockey.com/events/')), c.id).toBe(true);
    }
  });

  it('were read after the festival ended, national events tied to no club of the site', () => {
    for (const e of festivals) {
      expect(e.capturedOn > (e.end ?? e.start), e.id).toBe(true);
      expect(e.kind, e.id).toBe('national-event');
      expect(e.region, e.id).toBe('national');
      expect(e.divisions.every((d) => d.teams.every((t) => t.club === null))).toBe(true);
      // TourneyMachine never scored a few games of a finished festival (seven of the 2025 NIF’s 291, three of the 2026
      // NIF’s 297, one of Ocean City 2025’s 176, none of Ocean City 2026’s 201); many more would be a festival captured while it was still being played.
      const games = e.divisions.flatMap((d) => d.games);
      expect(games.filter((g) => g.score === null).length / games.length, e.id).toBeLessThan(0.03);
    }
  });
});

describe('what the rating reads', () => {
  it('every festival, as a festival, each rated division one its file holds', () => {
    expect(NIF_RATED_EVENTS.map((r) => r.id)).toEqual(NIF_TM_EDITIONS.map((c) => c.id));
    for (const r of NIF_RATED_EVENTS) {
      expect(RATED_EVENTS).toContainEqual(r);
      expect(r.role).toBe('festival');
      const names = festivals.find((e) => e.id === r.id)!.divisions.map((d) => d.name);
      for (const division of Object.keys(r.divisions)) expect(names, r.id).toContain(division);
    }
  });

  it('U-14 as girls’ only where TourneyMachine names it girls, else as a division co-ed teams play in (§70)', () => {
    for (const r of NIF_RATED_EVENTS) {
      for (const [division, age] of Object.entries(r.divisions)) {
        expect(r.kinds?.[division], `${r.id} ${division}`).toBe(age === 'u14' && !/girls/i.test(division) ? 'coed' : undefined);
      }
    }
    // The 2026 NIF prints U-14 Co-Ed and Girls teams in one "U14" division; the 2025 one kept them apart.
    expect(NIF_RATED_EVENTS.find((r) => r.id === 'nif-2026')).toMatchObject({ divisions: { U14: 'u14', U16: 'u16', U19: 'u19' }, kinds: { U14: 'coed' } });
    expect(NIF_RATED_EVENTS.find((r) => r.id === 'nif-2025')).toMatchObject({
      divisions: { 'Girls U-14': 'u14', 'Co-Ed U-14': 'u14', 'Girls U-16': 'u16', 'Girls U-19': 'u19' },
      kinds: { 'Co-Ed U-14': 'coed' },
    });
    // U-12 and younger are captured and never rated (§70.4).
    for (const r of NIF_RATED_EVENTS) expect(Object.keys(r.divisions).filter((d) => /U-?(10|12)/.test(d)), r.id).toEqual([]);
  });

  it('reads each festival’s games into the season it was played in', () => {
    const games = readRatedGames(REPO).filter((g) => g.role === 'festival' || g.role === 'coed');
    const seasons = Object.fromEntries(NIF_TM_EDITIONS.map((c) => [c.id, new Set(games.filter((g) => g.event === c.id).map((g) => g.season))]));
    expect(seasons['nif-2025']).toEqual(new Set(['2024-25']));
    expect(seasons['nif-2026']).toEqual(new Set(['2025-26']));
    expect(seasons['nif-ocean-city-2025']).toEqual(new Set(['2025-26']));
    expect(seasons['nif-ocean-city-2026']).toEqual(new Set(['2026-27']));
  });
});
