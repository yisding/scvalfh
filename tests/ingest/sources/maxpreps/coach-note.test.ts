/**
 * src/ingest/sources/maxpreps/coach-note.ts: what a coach types into the location field, alone and through normalizeGames.
 */

import { describe, expect, it } from 'vitest';

import { normalizeGames } from '../../../../src/ingest/sources/maxpreps/games';
import { overtimeFromNote, splitLocation } from '../../../../src/ingest/sources/maxpreps/coach-note';
import { type ScheduleRow } from '../../../../src/ingest/sources/maxpreps/payload';
import { getTeamBySlug } from '../../../../src/catalog/teams/teams';
import { allScheduleRows } from '../../../support/helpers';

const rows = allScheduleRows();
const result = normalizeGames(rows, { fetchedAt: '2026-09-29T15:00:00.000Z' });
const { games } = result;

describe('normalize: contest.location is a 50-char free-text field', () => {
  it('reads an explicit "Location:" prefix as the venue, not as a note', () => {
    expect(splitLocation('Location: Archbishop Mitty High School')).toEqual({
      name: 'Archbishop Mitty High School',
      text: null,
    });
    expect(splitLocation('  location :  Wilcox HS  ')).toEqual({ name: 'Wilcox HS', text: null });
  });

  it('marks a note that the source cut off at its field limit', () => {
    // 49 characters, cut mid-word by MaxPreps — shipped verbatim it reads as our bug.
    expect(splitLocation('Lacey played 3Q had 7 saves. Noa played last quart')).toEqual({
      text: 'Lacey played 3Q had 7 saves. Noa played last…',
    });
  });

  it('leaves a short note, and a complete sentence at the limit, exactly as published', () => {
    for (const note of ['Senior Night', 'Scrimmage', 'Too be rescheduled']) {
      expect(splitLocation(note)).toEqual({ text: note });
    }
    const full = `${'a'.repeat(48)}.`;
    expect(splitLocation(full)).toEqual({ text: full });
    expect(splitLocation(null)).toEqual({ text: null });
    expect(splitLocation('   ')).toEqual({ text: null });
  });

  it('is what the fixture corpus carries', () => {
    for (const game of games) {
      if (game.venue.text) expect(game.venue.text).not.toMatch(/^Location\s*:/i);
    }
  });
});

/** A row copy whose contest.teams are rebuilt by `edit`. */
function editTeams(
  row: ScheduleRow,
  edit: (t: ScheduleRow['contest']['teams'][number], i: number) => Partial<ScheduleRow['contest']['teams'][number]>,
): ScheduleRow {
  return {
    ...row,
    contest: { ...row.contest, teams: row.contest.teams.map((t, i) => ({ ...t, ...edit(t, i) })) },
  };
}

describe('normalize: overtime a game note states (Homestead, Oct 5)', () => {
  it('reads OT and overtime from a note, and only those', () => {
    expect(overtimeFromNote('tied in OT 1:1  goal scored by Emery Borges')).toBe(1);
    expect(overtimeFromNote('Won in overtime, goal by Smith')).toBe(1);
    expect(overtimeFromNote('OT winner from Jones')).toBe(1);
    expect(overtimeFromNote('Won in double OT')).toBe(2);
    expect(overtimeFromNote('2OT thriller')).toBe(2);
    expect(overtimeFromNote('OT2 winner')).toBe(2);
    expect(overtimeFromNote('went to 2 overtimes')).toBe(2);
    expect(overtimeFromNote('two overtimes')).toBe(2);
    // Basketball plays as many periods as it takes: the note's own count, by digit or by word.
    expect(overtimeFromNote('Won 62-60 3OT')).toBe(3);
    expect(overtimeFromNote('triple overtime win')).toBe(3);
    expect(overtimeFromNote('4 OT')).toBe(4);
    expect(overtimeFromNote('OT3')).toBe(3);
    expect(overtimeFromNote('went to OT, then double OT')).toBe(2);
    // A digit that belongs to a score is never a count.
    expect(overtimeFromNote('won 4-3 OT')).toBe(1);
    expect(overtimeFromNote('OT 3-2')).toBe(1);
    // The count is the accepted mention's, never another, negated one's or a score's.
    expect(overtimeFromNote('won in overtime, no double OT')).toBe(1);
    expect(overtimeFromNote('won in OT 2-1')).toBe(1);
    expect(overtimeFromNote('won 3-2 OT')).toBe(1);
    expect(overtimeFromNote('1:2 OT')).toBe(1);
    // A negation only counts right before the mention.
    expect(overtimeFromNote('no goals in OT, tied 1-1')).toBe(1);
    expect(overtimeFromNote('not a league game, won in overtime')).toBe(1);
    for (const note of [
      'Senior Night',
      'no OT, tie stands',
      'No overtime played',
      'No double OT, tie stands',
      'not OT, ended level',
      'Finished without overtime',
      'never OT in this league',
      'Not double OT',
      'OTHS gym',
      'Hot day, lots of water',
      'Not a league game',
      'ot',
      null,
      '',
    ]) {
      expect(overtimeFromNote(note), String(note)).toBe(0);
    }
  });

  // The Homestead–Cupertino row as MaxPreps serves it: a 1-1 final with 0 overtime periods.
  const template = allScheduleRows().find(
    (r) =>
      r.calculatedFields.contestState === 4 &&
      r.contest.teams.length === 2 &&
      r.contest.teams.some((t) => t.homeAwayType === 0) &&
      r.contest.teams.some((t) => t.homeAwayType === 1) &&
      r.contest.teams.every((t) => !t.isForfeit),
  )!;
  function finalRow(home: number, away: number, location: string | null, ot = 0): ScheduleRow {
    const row = editTeams(template, (t) => {
      const team = getTeamBySlug(t.homeAwayType === 0 ? 'homestead' : 'cupertino')!;
      const score = t.homeAwayType === 0 ? home : away;
      const result = home === away ? 'T' : (t.homeAwayType === 0) === home > away ? 'W' : 'L';
      return { teamId: team.id, name: team.name, score, result, contestType: 0 };
    });
    return {
      ...row,
      contest: { ...row.contest, contestId: 'fd403fcf-68d7-4105-b68e-cc19df94e580', location },
      calculatedFields: { ...row.calculatedFields, overtimePeriodsPlayed: ot },
    };
  }
  const one = (row: ScheduleRow) => normalizeGames([row], { fetchedAt: '2026-10-06T12:00:00.000Z' });

  it('marks a final OT when MaxPreps records none and the note says so, and says where it came from', () => {
    const note = 'tied in OT 1:1  goal scored by Emery Borges';
    const [g] = one(finalRow(1, 1, note)).games;
    expect([g.otPeriods, g.isOt, g.decider]).toEqual([1, true, 'OT']);
    expect(g.provenance.overtimeNote).toBe(note);
    const [won] = one(finalRow(2, 1, 'won in overtime')).games;
    expect([won.otPeriods, won.decider]).toEqual([1, 'OT']);
  });

  it("keeps MaxPreps' own count, and believes no overtime a sudden-victory period could not produce", () => {
    const [counted] = one(finalRow(1, 1, 'tied in OT', 2)).games;
    expect([counted.otPeriods, counted.decider, counted.provenance.overtimeNote]).toEqual([2, '2OT', undefined]);
    const res = one(finalRow(3, 1, 'great comeback in OT'));
    expect([res.games[0].otPeriods, res.games[0].decider]).toEqual([0, 'REG']);
    expect(res.warnings.join('\n')).toMatch(/3-1 cannot come out of sudden victory/);
    const [plain] = one(finalRow(1, 1, 'Senior Night')).games;
    expect([plain.otPeriods, plain.decider, plain.provenance.overtimeNote]).toEqual([0, 'REG', undefined]);
  });
});
