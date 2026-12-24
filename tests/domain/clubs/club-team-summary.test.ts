/**
 * The summary above a school's roster footnote (src/domain/clubs/club-team-summary.ts; docs/MULTI-SPORT.md, "Ready to build",
 * item 7): pure, on made-up rows, so the rule holds for any build that feeds it its own teams.
 */
import { describe, expect, it } from 'vitest';

import { summarizeClubTeams, type ClubTeamRef, type SummaryRow } from '../../../src/domain/clubs/club-team-summary';

const ref = (season: string, slug: string, name: string, club = 'vision'): ClubTeamRef => ({
  season,
  teamSlug: slug,
  name,
  href: `/clubs/${club}/${season}/${slug}`,
});
const club = (slug: string, teams?: ClubTeamRef[]) => ({ slug, name: slug.toUpperCase(), href: `/clubs/${slug}`, ...(teams ? { teamLinks: teams } : {}) });
const row = (key: string, ...groups: Array<[SummaryRow['clubs'][number]['status'], ...ReturnType<typeof club>[]]>): SummaryRow => ({
  key,
  clubs: groups.map(([status, ...clubs]) => ({ status, clubs })),
});

const blue = ref('2025-26', 'v17b', 'Vision 17 Blue');
const red = ref('2025-26', 'm16r', 'MVVC G 16 Red', 'mvvc');

describe('summarizeClubTeams', () => {
  it('counts the players on each team, most first, each team once however many ties and links name it', () => {
    const groups = summarizeClubTeams([
      row('a', ['current', club('vision', [blue])]),
      row('b', ['current', club('vision', [blue, blue])]),
      row('c', ['current', club('vision', [blue])], ['past', club('mvvc', [red])]),
      row('d', ['current', club('mvvc', [red])]),
      row('e', ['current', club('vision', [blue])]),
    ])!;
    expect(groups).toHaveLength(1);
    expect(groups[0]).toMatchObject({ id: 'teams-2025-26', heading: '2025-26 teams', season: '2025-26' });
    expect(groups[0].lines.map((l) => [l.label, l.count, l.href])).toEqual([
      ['Vision 17 Blue', 4, '/clubs/vision/2025-26/v17b'],
      ['MVVC G 16 Red', 2, '/clubs/mvvc/2025-26/m16r'],
    ]);
    // A player on two teams is on both lines; one on a team twice is on it once.
    expect(groups[0].lines[0].rows).toEqual(['a', 'b', 'c', 'e']);
  });

  it('heads each season’s teams with the season, newest first, and never merges two seasons’ teams', () => {
    const now = ref('2026-27', 'v17b', 'Vision 17 Blue');
    const groups = summarizeClubTeams([row('a', ['current', club('vision', [blue, now])]), row('b', ['current', club('vision', [blue])])])!;
    expect(groups.map((g) => [g.heading, g.lines.map((l) => [l.label, l.count])])).toEqual([
      ['2026-27 teams', [['Vision 17 Blue', 1]]],
      ['2025-26 teams', [['Vision 17 Blue', 2]]],
    ]);
  });

  it('puts a current tie with no team under “Clubs with no team page” by its club, last, and a listed or earlier one nowhere', () => {
    const groups = summarizeClubTeams([
      row('a', ['current', club('vision', [blue])]),
      row('b', ['current', club('vision')]),
      row('c', ['current', club('vision')], ['current', club('mvvc')]),
      row('d', ['unknown', club('vision')]),
      row('e', ['past', club('vision')]),
    ])!;
    expect(groups.map((g) => g.id)).toEqual(['teams-2025-26', 'no-team-page']);
    expect(groups[1].heading).toBe('Clubs with no team page');
    expect(groups[1].season).toBeNull();
    expect(groups[1].lines.map((l) => [l.label, l.count, l.href, l.rows])).toEqual([
      ['VISION', 2, '/clubs/vision', ['b', 'c']],
      ['MVVC', 1, '/clubs/mvvc', ['c']],
    ]);
  });

  it('counts a listed or earlier tie that cites a team under that team, the season said by its group', () => {
    const groups = summarizeClubTeams([row('a', ['unknown', club('vision', [blue])]), row('b', ['past', club('vision', [blue])])])!;
    expect(groups).toHaveLength(1);
    expect(groups[0].lines[0]).toMatchObject({ label: 'Vision 17 Blue', count: 2 });
  });

  it('is null when no row has a team, so a build with no teams prints nothing', () => {
    expect(summarizeClubTeams([])).toBeNull();
    expect(summarizeClubTeams([row('a', ['current', club('vision')]), row('b', ['past', club('mvvc')])])).toBeNull();
  });

  it('orders equal counts by name, and keeps two teams of one title apart by their pages', () => {
    const a = ref('2025-26', 'g16a', 'Vision 16 (G16A)');
    const b = ref('2025-26', 'g16b', 'Vision 16 (G16B)');
    const c = ref('2025-26', 'v15', 'Vision 15');
    const groups = summarizeClubTeams([row('1', ['current', club('vision', [b])]), row('2', ['current', club('vision', [a])]), row('3', ['current', club('vision', [c])])])!;
    expect(groups[0].lines.map((l) => [l.label, l.href])).toEqual([
      ['Vision 15', '/clubs/vision/2025-26/v15'],
      ['Vision 16 (G16A)', '/clubs/vision/2025-26/g16a'],
      ['Vision 16 (G16B)', '/clubs/vision/2025-26/g16b'],
    ]);
  });

  it('prints a count, a name and a link only', () => {
    const groups = summarizeClubTeams([row('a', ['current', club('vision', [blue])])])!;
    expect(Object.keys(groups[0].lines[0]).sort()).toEqual(['count', 'href', 'label', 'rows']);
    expect(Object.keys(groups[0]).sort()).toEqual(['heading', 'id', 'lines', 'season']);
  });
});
