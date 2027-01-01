/**
 * Who has qualified for the NIT (src/site/features/tournaments/event/qualify-view.ts, DESIGN §49.7, §49.8): the rule
 * read off the results, on Brighton's committed results and copies of them; and USA Field Hockey's own lists
 * (data/field-hockey/nitq-qualified.json), which override the rule once posted and which the rule must agree with on
 * every site committed. The refresh runs this file as its non-blocking copy check, so a site played to another format
 * warns there.
 */

import { describe, expect, it } from 'vitest';

import {
  buildEventModel,
  eventModel,
} from '../../../../src/site/features/tournaments/event/model/build-model';
import { type EventModel } from '../../../../src/site/features/tournaments/event/model/event-model';
import { cardOf, officialIds, qualifiedByDivision, qualifyOf, qualifyStates, readsTwelve, resultStates } from '../../../../src/site/features/tournaments/event/qualify-view';
import {
  festivalInfo,
  getFestival,
  getNitqOfficial,
  nitqSites,
} from '../../../../src/store/tournaments/live-event-files';
import { type FestivalFile } from '../../../../src/domain/tournaments/event-file-schema';
import { nitqNameWords } from '../../../../src/domain/tournaments/event-names';
import type { NitqOfficialList } from '../../../../src/domain/tournaments/nitq-schema';

const KEY = 'nitq/brighton' as const;
const m = eventModel(KEY);
const teamOf = (model: EventModel, name: string, division: number) =>
  model.file.teams.find((t) => t.name === name && t.divisionKey === division)!;

/** The committed Brighton file with `edit` applied to a copy, as a site's model. */
function modelWith(edit: (file: FestivalFile) => void): EventModel {
  const file = structuredClone(getFestival(KEY));
  edit(file);
  return buildEventModel(file, { clubs: m.clubs, clubOfTeam: m.clubOfTeam }, festivalInfo(KEY));
}
/**
 * The same with no list of USA Field Hockey's posted, so the pages read the rule alone: Brighton's own lists went up
 * on 2026-12-21, and a list settles its division whatever the games say. (The states are memoized per model: asking
 * first with no lists fixes them so.)
 */
function ruleModelWith(edit: (file: FestivalFile) => void): EventModel {
  const model = modelWith(edit);
  qualifyStates(model, []);
  return model;
}
/** Brighton's states with these lists standing for USA Field Hockey's (a fresh model, so nothing is memoized). */
const statesWith = (lists: NitqOfficialList[]) => qualifyStates(modelWith(() => {}), lists);

describe('the rule, on Brighton’s committed results', () => {
  it('sends 12 teams of each age group: its six pool winners and its six 2nd v 3rd crossover winners', () => {
    const divisions = qualifiedByDivision(m);
    expect(divisions.map((d) => [d.short, d.teams.length, d.meta])).toEqual([
      ['U16', 12, '12 of 12 places decided'],
      ['U19', 12, '12 of 12 places decided'],
    ]);
    for (const d of divisions) {
      expect(d.teams.slice(0, 6).map((t) => t.how)).toEqual(['A', 'B', 'C', 'D', 'E', 'F'].map((p) => `1st in Pool ${p}`));
      for (const t of d.teams.slice(6)) expect(t.how).toMatch(/^Won the (2nd v 3rd|3rd v 2nd) crossover, \d+–\d+ v /);
    }
  });

  it('settles every team once the places are taken: SF Hawks U19 in, SF Hawks U16 (4th in its pool) not', () => {
    expect(qualifyStates(m).size).toBe(m.file.teams.length);
    const states = resultStates(m);
    expect(states.get(teamOf(m, 'SF Hawks U19', 2).id)).toEqual({ state: 'qualified', official: false, how: 'Won the 2nd v 3rd crossover, 4–1 v FDL U19 White' });
    expect(states.get(teamOf(m, 'SF Hawks U16', 1).id)).toEqual({ state: 'out', official: false, how: '4th in Pool E' });
    // U-19's one pool of four has no 4th v 4th crossover: its 4th is out once the 12 places are taken.
    expect(states.get(teamOf(m, 'Pinnacle Charcoal', 2).id)).toEqual({ state: 'out', official: false, how: '4th in Pool D' });
    expect(states.get(teamOf(m, 'FDL U19 White', 2).id)).toEqual({ state: 'out', official: false, how: 'Lost the 2nd v 3rd crossover, 1–4 v SF Hawks U19' });
  });

  it('counts a pool winner in before its 1st v 1st crossover is played, and a 2nd v 3rd side only once it is won', () => {
    const before = ruleModelWith((f) => {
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
    expect(qualifyOf(before, teamOf(before, 'SF Hawks U19', 2).id)).toEqual({ state: 'open', official: false, how: null });
  });

  it('says a 2nd v 3rd crossover was won on a shoot-out where the scorer noted it', () => {
    const shootout = ruleModelWith((f) => {
      const b8 = f.games.find((g) => g.divisionKey === 2 && g.number === 'B8')!;
      b8.settledBy = 'shoot-out';
    });
    expect(qualifyOf(shootout, teamOf(shootout, 'SF Hawks U19', 2).id).how).toMatch(/ v FDL U19 White on a shoot-out$/);
  });

  it('leaves both sides of a level 2nd v 3rd crossover undecided: no shoot-out’s winner is posted', () => {
    const level = ruleModelWith((f) => {
      const b8 = f.games.find((g) => g.divisionKey === 2 && g.number === 'B8')!;
      b8.score = [2, 2];
    });
    expect(qualifyOf(level, teamOf(level, 'SF Hawks U19', 2).id).state).toBe('open');
    expect(qualifyOf(level, teamOf(level, 'FDL U19 White', 2).id).state).toBe('open');
    expect(qualifiedByDivision(level)[1]!.meta).toBe('11 of 12 places decided');
  });

  it('is the NITQ’s alone: another event’s cards carry no qualify line', () => {
    const festival = eventModel('festival');
    expect(qualifyStates(festival).size).toBe(0);
    expect(qualifiedByDivision(festival)).toEqual([]);
    expect(cardOf(festival, festival.file.teams[0]!.id).qualify).toBeUndefined();
    expect(cardOf(m, m.file.teams[0]!.id).qualify).toBeTruthy();
  });
});

describe('USA Field Hockey’s lists', () => {
  const lists = getNitqOfficial().lists;
  const sites = nitqSites().map((s) => ({ ...s, m: eventModel(s.key) }));

  it('name a committed site’s tournament, each list one age group of it, each name one team of that division', () => {
    expect(lists.length).toBeGreaterThan(0);
    for (const list of lists) {
      const site = sites.find((s) => s.file.tournament.id === list.tournamentId);
      expect(site, list.heading).toBeTruthy();
      const division = site!.m.file.divisions.find((d) => d.short.slice(0, 3) === list.age)!;
      expect(officialIds(site!.m, division.key, lists)?.size, `${site!.site.slug} ${list.age}`).toBe(list.teams.length);
    }
  });

  it('agree with the rule on every site committed: the same 12 teams, so the rule holds for the format played', () => {
    for (const { site, m: model } of sites) {
      for (const d of model.file.divisions) {
        const listed = officialIds(model, d.key, lists);
        // Read from the results only where they come to 12 (Fitchburg's twelve pools do not).
        if (!listed || !readsTwelve(model, d.key)) continue;
        const derived = [...resultStates(model)].filter(([id, q]) => q.state === 'qualified' && model.teamById.get(id)!.divisionKey === d.key).map(([id]) => id);
        expect(new Set(derived), `${site.slug} ${d.short}`).toEqual(listed);
      }
    }
  });

  it('mark a listed site’s teams official, and override the rule where they differ', () => {
    const sfHawks = teamOf(m, 'SF Hawks U19', 2);
    const fdl = teamOf(m, 'FDL U19 White', 2);
    const u19 = m.file.teams.filter((t) => t.divisionKey === 2);
    const derived = [...resultStates(m)].filter(([id, q]) => q.state === 'qualified' && u19.some((t) => t.id === id)).map(([id]) => m.teamById.get(id)!.name);
    // A made-up list that has FDL in SF Hawks' place.
    const list: NitqOfficialList = { age: 'U19', heading: 'Legacy Center | December 20', tournamentId: m.file.tournament.id, teams: derived.map((n) => (n === sfHawks.name ? fdl.name : n)) };
    const states = statesWith([list]);
    expect(states.get(fdl.id)).toEqual({ state: 'qualified', official: true, how: 'On USA Field Hockey’s list' });
    expect(states.get(sfHawks.id)).toEqual({ state: 'out', official: true, how: '2nd in Pool C' });
    // The other division has no list: its teams stay the rule's.
    expect(states.get(teamOf(m, 'SF Hawks U16', 1).id)?.official).toBe(false);
  });

  it('are ignored, the rule standing, when a name cannot be tied to one team', () => {
    const u19 = m.file.teams.filter((t) => t.divisionKey === 2).slice(0, 12).map((t) => t.name);
    const list: NitqOfficialList = { age: 'U19', heading: 'Legacy Center | December 20', tournamentId: m.file.tournament.id, teams: [...u19.slice(0, 11), 'Nobody FHC'] };
    const states = statesWith([list]);
    expect([...states.values()].some((q) => q.official)).toBe(false);
  });

  it('read a name one letter off one unlisted team as that team, and no further', () => {
    const u19 = m.file.teams.filter((t) => t.divisionKey === 2);
    const derived = [...resultStates(m)].filter(([id, q]) => q.state === 'qualified' && u19.some((t) => t.id === id)).map(([id]) => m.teamById.get(id)!.name);
    const sfHawks = teamOf(m, 'SF Hawks U19', 2);
    const listOf = (spelled: string): NitqOfficialList => ({ age: 'U19', heading: 'Legacy Center | December 20', tournamentId: m.file.tournament.id, teams: derived.map((n) => (n === sfHawks.name ? spelled : n)) });
    // As Ithaca's U-19 list printed "Sure Orange" for Surge Orange (2026-12-21).
    for (const spelled of ['SF Hawk', 'SF Hawkes', 'SF Hanks', 'TF Hawks', 'Hawks SG']) expect(statesWith([listOf(spelled)]).get(sfHawks.id), spelled).toMatchObject({ state: 'qualified', official: true });
    // Two names that could each mean the one team: the list is not used, whichever comes first.
    const twice = (a: string, b: string) => ({ ...listOf(a), teams: listOf(a).teams.map((n, i) => (i === (derived[0] === sfHawks.name ? 1 : 0) ? b : n)) });
    for (const [a, b] of [['SF Hawk', 'SF Hawkz'], ['SF Hawkz', 'SF Hawk']] as const) expect([...statesWith([twice(a, b)]).values()].some((q) => q.official), `${a}, ${b}`).toBe(false);
    for (const spelled of ['SF Hak', 'SF Hawks 2', 'Hawks']) expect([...statesWith([listOf(spelled)]).values()].some((q) => q.official), spelled).toBe(false);
  });

  it('names one of two teams with the same words by its whole name, and both where it names both', () => {
    const [a, b] = m.file.teams.filter((t) => t.divisionKey === 1).map((t) => t.id) as [string, string];
    const model = modelWith((f) => {
      f.teams.find((t) => t.id === a)!.name = 'Rye FHA';
      f.teams.find((t) => t.id === b)!.name = 'Rye FHA U16';
    });
    const listed = (...teams: string[]) => {
      const ids = officialIds(model, 1, [{ age: 'U16', heading: 'Legacy Center | December 20', tournamentId: m.file.tournament.id, teams }]);
      return ids && [...ids].sort();
    };
    expect(listed('Rye FHA')).toEqual([a]);
    expect(listed('Rye FHA U16')).toEqual([b]);
    expect(listed('Rye FHA', 'Rye FHA U16')).toEqual([a, b].sort());
    // Neither one's whole name: which it means is not known, and the list is not used.
    expect(listed('RYE-FHA')).toBeNull();
  });

  it('tie names by their words, whatever the age token and punctuation', () => {
    expect(nitqNameWords('Next Level (PA) Maize')).toBe(nitqNameWords('Next Level PA Maize U16'));
    expect(nitqNameWords('X-Calibur FHC Steel')).toBe(nitqNameWords('X-Calibur FHC Steel U-16'));
    expect(nitqNameWords('SF Hawks U19')).toBe('hawks sf');
  });
});
