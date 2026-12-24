/**
 * src/site/features/playoffs/section-playoffs-view.ts: the San Diego Section's playoffs in words, on each day of its
 * week, with no seed word but the meeting's own name.
 */

import { describe, expect, it } from 'vitest';

import { getLeague } from '../../../../src/catalog/leagues/leagues';
import { sectionBracketSentence, sectionRoundRows } from '../../../../src/site/features/playoffs/section-playoffs-view';

const VIEW = 'src/site/features/playoffs/section-playoffs-view.ts';

describe('sectionBracketSentence', () => {
  it('says where the Section posts its brackets, true on each day, and projects no place', () => {
    const city = getLeague('city').postseason;
    if (city.kind !== 'section-playoffs') throw new Error('city: section-playoffs');
    expect(sectionBracketSentence(city, '2026-10-31', '2026-10-29'), VIEW).not.toMatch(/\bseed(ed|s)?\b(?! ?ing meeting)/i);
    // The sentence chooser on each day of the Section's week.
    const unpublished = { ...city, bracketSheetUrl: null };
    expect(sectionBracketSentence(unpublished, '2026-10-31', '2026-10-31'), VIEW).toBe(
      'The Section posts its brackets on its field hockey page after its Sat Oct 31 seeding meeting; this site draws no bracket and projects no places. Its playoff games appear on team pages and schedules as MaxPreps lists them.',
    );
    // From the day after, the meeting has happened.
    expect(sectionBracketSentence(unpublished, '2026-10-31', '2026-11-01'), VIEW).toMatch(/^The Section placed teams at its Sat Oct 31 seeding meeting/);
    expect(sectionBracketSentence(unpublished, '2026-10-31', '2026-11-03'), VIEW).toBe(
      'The Section placed teams at its Sat Oct 31 seeding meeting and posts its brackets on its field hockey page; this site draws no bracket and projects no places. Its playoff games appear on team pages and schedules as MaxPreps lists them.',
    );
    expect(sectionBracketSentence({ ...city, bracketSheetUrl: 'https://docs.google.com/spreadsheets/d/x' }, '2026-10-31', '2026-11-03'), VIEW).toBe(
      'The Section has published its brackets; this site draws no bracket and projects no places.',
    );
    // The third state: the owner has transcribed the Section's published brackets, so the page
    // draws them under #sds-bracket (tests/site/shared/brackets/sds-bracket.test.ts renders it).
    const drawn = sectionBracketSentence(city, '2026-10-31', '2026-11-03', true);
    expect(drawn, VIEW).toBe('The Section has published its brackets; the brackets above are the Section’s, with results as MaxPreps posts them.');
    expect(`${sectionRoundRows(city).map((r) => r.label).join(' ')} ${sectionBracketSentence(city, '2026-10-31', '2026-11-03')}`, VIEW).not.toMatch(/\bseed\b|top \w+ qualify/i);
  });
});
