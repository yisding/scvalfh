/**
 * Who has qualified for the NIT (components/festival/qualify-view.ts, DESIGN §49.7), and the qualifier the /nitq hub
 * shows as "Last weekend" (data/field-hockey/nitq-previous.json, scripts/build-nitq-previous.ts).
 *
 * The rule (each pool's winner and each 2nd v 3rd crossover's winner) is read off USA Field Hockey's own lists, so it is
 * checked against one here: the list for Collegeville, December 12-13, 2026, played in the same format.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { buildFestivalModel, festivalModel, type FestivalModel } from '../components/festival/festival-model';
import { cardOf, qualifiedByDivision, qualifyOf, qualifyStates } from '../components/festival/qualify-view';
import { FESTIVAL_EVENTS, getFestival, type FestivalFile } from '../lib/festival/festival';
import { getNitqPrevious } from '../lib/festival/nitq-previous';
import { NitqPreviousFileSchema } from '../lib/festival/nitq-previous-schema';
import { buildNitqPrevious, nameWords, NITQ_PREVIOUS_FILE, PREVIOUS } from '../scripts/build-nitq-previous';
import { readRankingEditions } from '../scripts/lib/ranking-results';
import { REPO } from './helpers';

const m = festivalModel('nitq');
const teamOf = (model: FestivalModel, name: string, division: number) =>
  model.file.teams.find((t) => t.name === name && t.divisionKey === division)!;

/** The committed file with `edit` applied to a copy, as the NITQ's model. */
function modelWith(edit: (file: FestivalFile) => void): FestivalModel {
  const file = structuredClone(getFestival('nitq'));
  edit(file);
  return buildFestivalModel(file, { clubs: m.clubs, clubOfTeam: m.clubOfTeam }, FESTIVAL_EVENTS.nitq);
}

describe('the rule, on Brighton’s committed results', () => {
  it('sends 12 teams of each age group: its six pool winners and its six 2nd v 3rd crossover winners', () => {
    const divisions = qualifiedByDivision(m);
    expect(divisions.map((d) => [d.short, d.teams.length, d.meta])).toEqual([
      ['U16', 12, '12 of 12 places decided'],
      ['U19', 12, '12 of 12 places decided'],
    ]);
    for (const d of divisions) {
      expect(d.teams.slice(0, 6).map((t) => t.how)).toEqual(['A', 'B', 'C', 'D', 'E', 'F'].map((p) => `1st in Pool ${p}`));
      for (const t of d.teams.slice(6)) expect(t.how).toMatch(/^Won (2nd v 3rd|3rd v 2nd) crossover, \d+–\d+ v /);
    }
  });

  it('settles every team once the places are taken: SF Hawks U19 in, SF Hawks U16 (4th in its pool) not', () => {
    expect(qualifyStates(m).size).toBe(m.file.teams.length);
    expect(qualifyOf(m, teamOf(m, 'SF Hawks U19', 2).id)).toEqual({ state: 'qualified', how: 'Won 2nd v 3rd crossover, 4–1 v FDL U19 White' });
    expect(qualifyOf(m, teamOf(m, 'SF Hawks U16', 1).id)).toEqual({ state: 'out', how: '4th in Pool E' });
    // U-19's one pool of four has no 4th v 4th crossover: its 4th is out once the 12 places are taken.
    expect(qualifyOf(m, teamOf(m, 'Pinnacle Charcoal', 2).id)).toEqual({ state: 'out', how: '4th in Pool D' });
    expect(qualifyOf(m, teamOf(m, 'FDL U19 White', 2).id)).toEqual({ state: 'out', how: 'Lost 2nd v 3rd crossover, 1–4 v SF Hawks U19' });
  });

  it('counts a pool winner in before its 1st v 1st crossover is played, and a 2nd v 3rd side only once it is won', () => {
    const before = modelWith((f) => {
      for (const g of f.games) {
        if (g.kind === 'placement') {
          g.status = 'scheduled';
          g.score = null;
        }
      }
    });
    const [u16] = qualifiedByDivision(before);
    expect(u16!.teams.map((t) => t.how)).toEqual(['A', 'B', 'C', 'D', 'E', 'F'].map((p) => `1st in Pool ${p}`));
    expect(u16!.meta).toBe('6 of 12 places decided');
    expect(qualifyOf(before, teamOf(before, 'SF Hawks U19', 2).id)).toEqual({ state: 'open', how: null });
  });

  it('leaves both sides of a level 2nd v 3rd crossover undecided: TourneyMachine posts no shoot-out', () => {
    const level = modelWith((f) => {
      const b8 = f.games.find((g) => g.divisionKey === 2 && g.number === 'B8')!;
      b8.score = [2, 2];
    });
    expect(qualifyOf(level, teamOf(level, 'SF Hawks U19', 2).id).state).toBe('open');
    expect(qualifyOf(level, teamOf(level, 'FDL U19 White', 2).id).state).toBe('open');
    expect(qualifiedByDivision(level)[1]!.meta).toBe('11 of 12 places decided');
  });

  it('is the NITQ’s alone: another event’s cards carry no qualify line', () => {
    const festival = festivalModel('festival');
    expect(qualifyStates(festival).size).toBe(0);
    expect(qualifiedByDivision(festival)).toEqual([]);
    expect(cardOf(festival, festival.file.teams[0]!.id).qualify).toBeUndefined();
    expect(cardOf(m, m.file.teams[0]!.id).qualify).toBeTruthy();
  });
});

describe('last weekend: Collegeville', () => {
  const file = getNitqPrevious()!;

  it('is what pnpm build-nitq-previous writes from the capture and USA Field Hockey’s list', () => {
    expect(NitqPreviousFileSchema.parse(JSON.parse(readFileSync(path.join(REPO, NITQ_PREVIOUS_FILE), 'utf8')))).toEqual(file);
    expect(buildNitqPrevious(readRankingEditions(REPO))).toEqual(file);
    expect(file.id).toBe(PREVIOUS.edition);
    expect([file.name, file.place, file.start, file.end]).toEqual(['2026 Ursinus College NITQ', 'Collegeville, Pa.', '2026-12-12', '2026-12-13']);
  });

  it('ties each listed name to one team by its words', () => {
    expect(nameWords('Next Level (PA) U16 Maize')).toBe(nameWords('Next Level (PA) Maize'));
    expect(nameWords('PowerHouse U19 Bronze')).toBe(nameWords('Powerhouse Bronze'));
    expect(nameWords('Hymax Tigers U19')).toBe(nameWords('Hymax Tigers'));
    expect(nameWords('New Heights U16 Blue')).not.toBe(nameWords('New Heights Black'));
  });

  it('USA Field Hockey’s 12 per age group are exactly the rule’s: the pool winners and the 2nd v 3rd winners', () => {
    for (const d of file.divisions) {
      const rule = new Set<string>();
      for (const c of d.crossovers) {
        const places = c.sides.map((s) => s.place).sort().join('v');
        if (places === '1v1') for (const s of c.sides) rule.add(s.team);
        if (places === '2v3' && c.winner !== null) rule.add(c.sides[c.winner].team);
      }
      expect(d.qualified.length, d.name).toBe(12);
      expect([...rule].sort(), d.name).toEqual(d.qualified.map((q) => q.team).sort());
      // Six pool winners, and every pool winner is listed.
      const winners = d.pools.map((p) => p.rows[0]!.team);
      expect(winners.every((w) => rule.has(w)), d.name).toBe(true);
    }
  });
});
