/**
 * `src/site/features/teams/roster-view.ts` and `TeamRoster` — the team page's roster section, on built views: no roster
 * file is read, so no refresh and no new season can move a row under a test. What must hold of every team's view
 * over the committed rosters (the rows are the varsity squad's, every marked value is sourced, every page renders)
 * is the refresh gate's, tests/refresh/team-pages.test.ts.
 *
 * The section makes three promises a test can hold it to: it is varsity only, a blank is never
 * filled with a guess, and every value that did not come from MaxPreps is marked and sourced. A
 * fourth is the club line (DESIGN §17.4): a club a source only lists is never worded as current,
 * and every club line links that club's page on this site, which cites the sources.
 */

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import type { RosterClubGroup } from '../../../../src/site/shared/players/club-lines';
import TeamRoster from '../../../../src/site/features/teams/TeamRoster';
import {
  buildRosterView,
  type RosterRow,
  type RosterView,
} from '../../../../src/site/features/teams/roster-view';
import { conflictLine } from '../../../../src/site/features/teams/roster-conflicts';
import { seasonPage } from '../../../../src/site/features/teams/roster-pages';
import { profileLabel } from '../../../../src/site/shared/players/profile-links';
import { getRosters } from '../../../../src/store/players/rosters';
import { classOf } from '../../../../src/domain/players/class-years';
import { type MergedPlayer, type RowConflict } from '../../../../src/domain/players/roster-row';
import { decodeEntities, stripTags, textOf } from '../../../support/html-text';

/** A listed player with nothing but a name: each test adds the one thing it is about. */
const row = (name: string, extra: Partial<RosterRow> = {}): RosterRow => ({
  key: name.toLowerCase().replace(/\W+/g, '-'),
  anchor: null,
  name,
  nameElsewhere: false,
  jersey: null,
  captain: false,
  facts: [],
  profiles: [],
  clubs: [],
  commitment: null,
  ...extra,
});

const ROSTER_URL = 'https://www.maxpreps.com/ca/example/example-high/field-hockey/roster/';

/** Example High's roster as MaxPreps lists it: three players, nothing from anywhere else. */
const view = (extra: Partial<RosterView> = {}): RosterView => ({
  teamName: 'Example High',
  status: 'ok',
  record: 'maxpreps',
  maxprepsCount: 3,
  rows: [row('Pat Example', { facts: [{ text: 'Senior', elsewhere: false }] }), row('Sam Sample'), row('Lee Other')],
  showNumbers: false,
  numberChars: 0,
  jvLeftOut: 0,
  hasElsewhere: false,
  hasDerivedGrade: false,
  profilePlatforms: [],
  hasClaimedMaxPreps: false,
  hasClubs: false,
  hasListedClub: false,
  hasCommitments: false,
  commitsCheckedOn: '2026-11-01',
  recruitingHref: null,
  coaches: [],
  conflicts: [],
  sources: [{ label: 'MaxPreps roster', url: ROSTER_URL }],
  rosterUrl: ROSTER_URL,
  asOf: '2026-11-01',
  schoolListAsOf: null,
  elsewhereSources: [],
  otherRosters: { status: 'not-checked' },
  ...extra,
});

/** A view with no rows: the states a team with no list of record can be in. */
const noRows = (extra: Partial<RosterView> = {}): RosterView =>
  view({ status: 'empty', record: null, maxprepsCount: 0, rows: [], ...extra });

const render = (v: RosterView) => renderToStaticMarkup(createElement(TeamRoster, { view: v })).replace(/<!-- -->/g, '');
/** The page's words on one line each side of a tag, as a reader (or a screen reader) gets them. */
const words = (html: string) => textOf(html).replace(/\s+/g, ' ').replace(/ \(opens in a new tab\)/g, '');
/** The `<li>` of the player named `name`. */
const rowHtml = (html: string, name: string) =>
  new RegExp(`<li[^>]*>(?:(?!</li>)[\\s\\S])*?${name}(?:(?!</li>)[\\s\\S])*</li>`).exec(html)![0];
const linkTag = (html: string, href: string) => html.match(new RegExp(`<a\\b[^>]*href="${href.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^>]*>`))?.[0];

describe('roster-view', () => {
  it('builds no view for a slug that is no team', () => {
    expect(buildRosterView('not-a-school' as never)).toBeNull();
  });

  it('names a MaxPreps roster page of an earlier season by what it is, never as a career page', () => {
    expect(seasonPage('https://www.maxpreps.com/ca/larkspur/redwood-giants/field-hockey/25-26/roster/')?.label).toBe('2025-26 roster');
    expect(seasonPage('https://www.maxpreps.com/ca/san-jose/leland-chargers/field-hockey/jv/25-26/roster/')?.label).toBe(
      '2025-26 JV roster',
    );
    expect(seasonPage('https://www.maxpreps.com/ca/aptos/aptos-mariners/soccer/girls/winter/25-26/roster/')?.label).toBe('2025-26 roster');
    expect(seasonPage('https://www.maxpreps.com/ca/aptos/aptos-mariners/soccer/girls/winter/jv/25-26/roster/')?.label).toBe('2025-26 JV roster');
    expect(seasonPage('https://www.maxpreps.com/ca/cupertino/homestead-mustangs/field-hockey/jv/roster/')).toBeNull();
    expect(seasonPage('https://www.maxpreps.com/ca/x/y/athletes/z/?careerid=abc')).toBeNull();
  });

  it('names a profile’s platform, and its sport when it is not field hockey', () => {
    expect(profileLabel({ platform: 'ncsa' })).toBe('NCSA profile');
    expect(profileLabel({ platform: 'sportsrecruits', sport: 'lacrosse' })).toBe('SportsRecruits lacrosse profile');
    expect(profileLabel({ platform: 'hudl', sport: 'softball' })).toBe('Hudl softball profile');
    expect(profileLabel({ platform: 'prepsoccer', sport: 'soccer' })).toBe('PrepSoccer soccer profile');
    expect(profileLabel({ platform: 'prephoops', sport: 'basketball' })).toBe('Prep Hoops basketball profile');
    expect(profileLabel({ platform: 'topdrawersoccer', sport: 'soccer' })).toBe('TopDrawerSoccer soccer profile');
    expect(profileLabel({ platform: 'soccerwire' })).toBe('SoccerWire profile');
    expect(profileLabel({ platform: 'personal' })).toBe('Recruiting site');
    expect(profileLabel({ platform: 'personal', sport: 'water-polo' })).toBe('Water polo recruiting site');
  });
});

describe('TeamRoster', () => {
  it('renders every row, a † only where a value came from elsewhere, and no raw nulls', () => {
    const plain = render(view());
    for (const r of view().rows) expect(plain).toContain(r.name);
    expect(plain).not.toContain('†');
    expect(plain).not.toMatch(/>(null|undefined)</);
    const marked = view({
      rows: [row('Pat Example', { facts: [{ text: 'Senior', elsewhere: true }] }), row('Sam O’Sample & Co')],
      hasElsewhere: true,
      elsewhereSources: ['the school site'],
    });
    expect(render(marked)).toContain('†');
    expect(words(render(marked))).toContain('Sam O’Sample & Co');
  });

  it('renders a profile as an off-site link named for the player; how they are matched is said on /about', () => {
    const base = view();
    const [first, second, third] = base.rows;
    const withProfiles = view({
      rows: [
        { ...first, profiles: [{ label: 'NCSA profile', url: 'https://www.ncsasports.org/x/one' }] },
        // A row with no facts still gets its line of links.
        { ...second, profiles: [{ label: 'Recruiting site', url: 'https://example.com/two' }] },
        third,
      ],
      profilePlatforms: ['NCSA', 'personal sites'],
    });
    const html = render(withProfiles);
    const link = linkTag(html, 'https://www.ncsasports.org/x/one');
    expect(link).toContain('target="_blank"');
    expect(link).toMatch(/rel="[^"]*noopener/);
    expect(words(html)).toContain(`${first.name}’s NCSA profile`);
    expect(words(html)).toContain(`${second.name}’s Recruiting site`);
    // ONE legend line under the list (DESIGN §33): the method paragraphs are /about's.
    expect(html).not.toContain('own recruiting pages');
    expect(html).not.toContain('claimed it there');
    expect(html.match(/<p[^>]*class="[^"]*\bsx-note\b/g)).toHaveLength(1);
    expect(render(base)).not.toContain('ncsasports.org');
  });

  it('links a claimed MaxPreps page beside the others', () => {
    const [first, ...rest] = view().rows;
    const url = 'https://www.maxpreps.com/ca/x/y/athletes/z/?careerid=abc';
    const html = render(view({ rows: [{ ...first, profiles: [{ label: 'MaxPreps profile', url }] }, ...rest], hasClaimedMaxPreps: true }));
    expect(linkTag(html, url)).toBeDefined();
    expect(words(html)).toContain(`${first.name}’s MaxPreps profile`);
    // No method sentence on the team page.
    expect(html).not.toContain('own recruiting pages');
    expect(html).not.toContain('has claimed it there');
  });

  it('says only what the file records about other sources where MaxPreps lists nobody: none, a partial list, or not checked', () => {
    const none = render(noRows({ otherRosters: { status: 'none', checkedOn: '2026-10-03', note: 'looked' } }));
    expect(none).toContain('MaxPreps lists no players for Example High.');
    expect(none).toContain('No other public source we checked has a current roster either.');
    // A stated empty state, not an empty list: the only list left is the Sources row.
    expect(none.split('<ul').length - 1).toBe(1);

    const source = 'https://school.example.org/athletics/field-hockey';
    const partial = render(
      noRows({ otherRosters: { status: 'partial', checkedOn: '2026-10-03', source, summary: 'The school page lists 18 current players by first name.' } }),
    );
    expect(partial).toContain('lists 18 current players');
    expect(linkTag(partial, source)).toBeDefined();
    expect(partial).not.toContain('No other public source we checked');

    const unchecked = render(noRows());
    expect(unchecked).toContain('We have not checked other public sources for this team.');
    expect(unchecked).not.toContain('No other public source we checked');
  });

  it('shows a school’s own list as the roster where MaxPreps lists nobody, naming and linking its source', () => {
    const source = 'https://school.example.org/athletics/field-hockey/roster';
    const listed = view({
      status: 'empty',
      record: 'school',
      maxprepsCount: 0,
      rows: [row('Pat Example', { facts: [{ text: 'Goalkeeper', elsewhere: false }] }), row('Sam Sample')],
      schoolListAsOf: '2026-11-26',
      otherRosters: {
        status: 'listed',
        checkedOn: '2026-11-26',
        source,
        summary: 'The school’s athletics site lists its varsity.',
        players: [
          { firstName: 'Pat', lastName: 'Example', position: 'GK' },
          { firstName: 'Sam', lastName: 'Sample', position: null },
        ],
      },
    });
    const html = render(listed);
    expect(html).toContain('MaxPreps lists no players for Example High.');
    expect(html).toContain('The school’s athletics site lists its varsity.');
    expect(linkTag(html, source)).toBeDefined();
    expect(words(html)).toContain('From the school’s list, read 2026-11-26.');
    for (const r of listed.rows) expect(html, r.name).toContain(r.name);
    expect(html).not.toContain('No other public source we checked');
    // The list is the roster, so nothing it gives is marked as from elsewhere; a MaxPreps roster never claims to be one.
    expect(html).not.toContain('†');
    expect(render(view())).not.toContain('From the school’s list');
  });

  it('calls a list this site put together a partial list of its own, not the school’s', () => {
    const source = 'https://www.maxpreps.com/ca/example/example-high/soccer/girls/winter/roster/all-time/';
    const assembled = view({
      status: 'empty',
      record: 'school',
      maxprepsCount: 0,
      rows: [row('Pat Example'), row('Sam Sample')],
      schoolListAsOf: '2026-12-19',
      otherRosters: {
        status: 'listed',
        checkedOn: '2026-12-19',
        source,
        summary: 'A partial list, put together by this site.',
        assembledHere: true,
        players: [
          { firstName: 'Pat', lastName: 'Example', position: null },
          { firstName: 'Sam', lastName: 'Sample', position: null },
        ],
      },
    });
    const html = render(assembled);
    expect(words(html)).toContain('A partial list put together by this site from the sources described above, read 2026-12-19.');
    expect(html).toContain('players, a partial list put together by this site');
    expect(html).not.toContain('From the school’s list');
    expect(html).not.toContain('from the school’s own list');
  });

  it('shows the coaches and their sources for a team with no list', () => {
    const page = 'https://school.example.org/athletics/coaches';
    const html = render(
      noRows({
        coaches: [{ key: 'c1', name: 'Coach Example', role: 'Head coach' }],
        sources: [{ label: 'MaxPreps roster', url: ROSTER_URL }, { label: 'school.example.org: coach', url: page }],
      }),
    );
    expect(html).toContain('Coach Example');
    expect(html).toContain('Sources');
    expect(linkTag(html, page)).toBeDefined();
  });

  it('says a team no update has covered yet is not collected, and never that MaxPreps lists nobody', () => {
    const html = render(noRows({ status: 'pending', asOf: null }));
    expect(words(html)).toContain('Example High\'s roster has not been collected yet.');
    // It will appear once a run collects it, not "after the next one".
    expect(html).toContain('It will appear once a run collects it.');
    expect(html).not.toContain('after the next one');
    expect(html).not.toContain('MaxPreps lists no players');
    expect(html).not.toContain('could not be read');
    expect(html).not.toMatch(/>(null|undefined)</);
  });
});

describe('TeamRoster: commitment lines', () => {
  // No real player is named as committed anywhere data/commitments.json does not say so.
  const HREF = '/commits#example-high-pat-example';
  const committed = (status: 'committed' | 'signed', sport: string | null = null, extra: Partial<RosterRow> = {}) =>
    view({
      rows: [
        row('Pat Example', {
          facts: [{ text: 'Senior', elsewhere: false }],
          commitment: {
            status,
            label: status === 'signed' ? 'Signed' : 'Committed',
            srLabel: `college ${sport === null ? '' : `${sport} `}${status === 'signed' ? 'signing' : 'commitment'}`,
            college: { slug: 'example-college', name: 'Example', href: HREF },
            sport,
          },
          ...extra,
        }),
        row('Sam Sample'),
      ],
      hasCommitments: true,
    });

  it('links the player’s row on /commits, named for the player, right under the facts and above the club line', () => {
    const html = render(
      committed('committed', null, {
        clubs: [{ status: 'current', label: 'Club', srLabel: 'club', clubs: [{ slug: 'example-club', name: 'Example Club', href: '/clubs/example-club', team: null }] }],
        profiles: [{ label: 'NCSA profile', url: 'https://www.ncsasports.org/x/one' }],
      }),
    );
    expect(html).toContain('<span><span class="sr-only">Pat Example’s college commitment: </span>Example</span>');
    expect(html).toContain('<span aria-hidden="true" class="text-ink-3">Committed:</span>');
    const li = rowHtml(html, 'Pat Example');
    expect(li.indexOf(HREF)).toBeGreaterThan(-1);
    expect(li.indexOf(HREF)).toBeLessThan(li.indexOf('/clubs/example-club'));
    expect(li.indexOf(HREF)).toBeLessThan(li.indexOf('target="_blank"'));
    // Internal: no arrow, no new tab; and not nowrap, since an official college name must wrap.
    const a = linkTag(html, HREF)!;
    expect(a).not.toContain('target=');
    expect(a).not.toContain('whitespace-nowrap');
  });

  it('names a sport other than field hockey after the college, and in the link’s name', () => {
    expect(render(committed('committed', 'soccer'))).toContain(
      '<span><span class="sr-only">Pat Example’s college soccer commitment: </span>Example<span aria-hidden="true"> (soccer)</span></span>',
    );
    expect(render(committed('committed'))).not.toContain('(field hockey)');
  });

  it('says "Signed" only for a signed commitment', () => {
    const html = render(committed('signed'));
    expect(html).toContain('<span aria-hidden="true" class="text-ink-3">Signed:</span>');
    expect(html).toContain('<span class="sr-only">Pat Example’s college signing: </span>');
    expect(render(committed('committed'))).not.toContain('Signed');
  });

  it('prints no footnote about commitment lines: the method is on /about, the line itself links /commits', () => {
    const html = render(committed('committed'));
    expect(html).not.toContain('Commitment lines link to the player’s entry on the');
    expect(html).not.toContain('Recall is partial');
    expect(linkTag(html, HREF)).toBeDefined();
  });
});

describe('TeamRoster: club lines (DESIGN §17.4)', () => {
  const club = (name: string, team: string | null = null) => {
    const slug = name.toLowerCase().replace(/\W+/g, '-');
    return { slug, name, href: `/clubs/${slug}`, team };
  };
  const group = (status: RosterClubGroup['status'], ...clubs: RosterClubGroup['clubs']): RosterClubGroup => {
    const one = { current: 'Club', unknown: 'Listed club', past: 'Earlier club' }[status];
    const label = (clubs.length > 1 ? `${one}s` : one) as RosterClubGroup['label'];
    return { status, label, srLabel: label.toLowerCase() as RosterClubGroup['srLabel'], clubs };
  };
  const withClubs = (clubs: RosterClubGroup[], extra: Partial<RosterView> = {}) =>
    view({
      rows: [
        row('Pat Example', { clubs, profiles: [{ label: 'NCSA profile', url: 'https://www.ncsasports.org/x/one' }] }),
        row('Sam Sample', { clubs: [group('current', club('Example Club'))] }),
        row('Lee Other'),
      ],
      hasClubs: true,
      ...extra,
    });

  it('links the club’s page, named for the player, between the facts and the profile links', () => {
    const html = render(withClubs([group('current', club('Example Club', 'U19 Blue'))]));
    expect(words(html)).toContain('Club: Pat Example’s club: Example Club');
    // The club line comes before the row's profile links.
    const li = rowHtml(html, 'Pat Example');
    expect(li.indexOf('/clubs/example-club')).toBeGreaterThan(-1);
    expect(li.indexOf('/clubs/example-club')).toBeLessThan(li.indexOf('target="_blank"'));
    // An internal link: no new tab.
    expect(linkTag(li, '/clubs/example-club')).not.toContain('target=');
  });

  it('shows the player’s club team on hover, and no tooltip when no source names one', () => {
    const html = render(withClubs([group('current', club('Example Club', 'U19 Blue'))]));
    expect(linkTag(rowHtml(html, 'Pat Example'), '/clubs/example-club')).toContain('title="U19 Blue"');
    expect(linkTag(rowHtml(html, 'Sam Sample'), '/clubs/example-club')).not.toContain('title=');
  });

  it('prints no footnote about club lines, and says "listed club" only on the line of a player who has one', () => {
    const current = render(withClubs([group('current', club('Example Club'))]));
    expect(current).not.toContain('Club lines link to the club’s page on this site');
    expect(current).not.toContain('Recall is partial');
    expect(current).not.toMatch(/listed club/i);
    const listed = render(withClubs([group('unknown', club('Other Club'))], { hasListedClub: true }));
    expect(words(listed)).toContain('Listed club: Pat Example’s listed club: Other Club');
    expect(listed).not.toContain('A “listed club” is one a source names');
    // ONE legend line under a roster that lists players.
    expect(listed.match(/<p[^>]*class="[^"]*\bsx-note\b/g)).toHaveLength(1);
    expect(render(view())).not.toContain('/clubs/');
  });

  it('separates a row’s groups and clubs so no dot or comma starts a line', () => {
    const html = render(
      withClubs([group('current', club('Example Club')), group('past', club('Other Club'), club('Third Club'))]),
    );
    // textOf puts a space where each tag was, so compare without whitespace.
    expect(textOf(html).replace(/\s+/g, '')).toContain(
      'Club: Pat Example’s club: Example Club · Earlier clubs: Pat Example’s earlier clubs: Other Club, Pat Example’s earlier clubs: Third Club'.replace(/\s+/g, ''),
    );
    // The comma sits inside the nowrap span of the club link before it: the link is an atomic inline, so a line
    // could otherwise start with it.
    expect(rowHtml(html, 'Pat Example')).toMatch(/<span class="whitespace-nowrap"><a[^>]*href="\/clubs\/other-club"[^>]*>(?:(?!<\/a>)[\s\S])*<\/a>,<\/span>/);
  });
});

describe('a listBehind grade conflict: the roster\'s list shows last season\'s grade', () => {
  /** A row that shows the grade a person recorded from `source`; its list of record still shows the one below. */
  const player = (kind: Exclude<MergedPlayer['provenance']['grade'], 'list' | null>['kind'], source: string): Pick<MergedPlayer, 'key' | 'fullName' | 'provenance'> => ({
    key: 'p1',
    fullName: 'Jane Doe',
    provenance: { name: 'list', grade: { kind, source, derived: false, preferred: true }, positions: null, jersey: null, height: null },
  });
  const behind: RowConflict = { field: 'grade', kept: '12', other: '11', kind: 'maxpreps-roster', source: null, listBehind: true, listOverruled: false, listTwice: false };
  const senior = `senior (class of ${classOf(getRosters().season, 12)})`;
  /** The page's text with no space where a tag was: a conflict line is one sentence across several elements. */
  const conflictText = (line: ReturnType<typeof conflictLine>) =>
    decodeEntities(stripTags(render(view({ conflicts: [line] })), ''))
      .replace(/\s+/g, ' ')
      .replace(/ \(opens in a new tab\)/g, ''); // the link's screen-reader note

  it('names the grade shown, its class year and the page it is from, whichever kind that page is', () => {
    const cases: Array<[Parameters<typeof player>[0], string, string]> = [
      ['hudl', 'https://www.hudl.com/profile/123456/Jane-Doe', 'the player’s Hudl profile'],
      ['recruiting-profile', 'https://www.ncsasports.org/basketball-recruiting/california/x/y/jane-doe', 'the player’s NCSA profile'],
      ['recruiting-profile', 'https://my.sportsrecruits.com/athlete/jane_doe', 'the player’s SportsRecruits profile'],
      ['scouting-site', 'https://prephoops.com/player/jane-doe/', 'the player’s Prep Hoops page'],
      ['scouting-site', 'https://www.on3.com/rivals/jane-doe-1/', 'the player’s On3 page'],
      ['news', 'https://example-student-paper.org/2026/11/story', 'a news story'],
    ];
    for (const [kind, url, label] of cases) {
      expect(conflictLine(player(kind, url), behind, 0), url).toMatchObject({
        field: 'grade', shown: senior, other: 'junior', now: null, derived: false, sourceLabel: label, sourceUrl: url, listBehind: true, listWords: 'MaxPreps’ roster',
      });
    }
    // A squad read from the school's list names that list as the one behind.
    expect(conflictLine(player('hudl', 'https://www.hudl.com/profile/123456/Jane-Doe'), behind, 0, 'school').listWords).toBe('the school’s list');
    // A grade two pages simply disagree on reads as it always did: what the row shows, and what the other page shows.
    const plain: RowConflict = { field: 'grade', kept: '11', other: '12', kind: 'hudl', source: 'https://www.hudl.com/team/v2/1/roster', listBehind: false, listOverruled: false, listTwice: false };
    expect(conflictLine({ ...player('hudl', 'x'), provenance: { ...player('hudl', 'x').provenance, grade: 'list' } }, plain, 0)).toMatchObject({
      shown: 'junior', other: 'senior', sourceLabel: 'the team’s Hudl page', listBehind: false, listWords: null,
    });
  });

  it('words any other value a person marked as right the same way: shown here, from the page, and what the list shows', () => {
    const overruled: RowConflict = { field: 'jersey', kept: '14', other: '4', kind: 'maxpreps-roster', source: null, listBehind: false, listOverruled: true, listTwice: false };
    const marked: Pick<MergedPlayer, 'key' | 'fullName' | 'provenance'> = {
      key: 'p1',
      fullName: 'Jane Doe',
      provenance: { name: 'list', grade: 'list', positions: 'list', jersey: { kind: 'school-site', source: 'https://example-school.org/roster', derived: false, preferred: true }, height: null },
    };
    const line = conflictLine(marked, overruled, 0);
    expect(line).toMatchObject({ field: 'number', shown: '14', other: '4', sourceLabel: 'the school site', sourceUrl: 'https://example-school.org/roster', listBehind: false, listOverruled: true, listWords: 'MaxPreps’ roster' });
    expect(conflictText(line)).toContain('Jane Doe: number 14 here, from the school site; MaxPreps’ roster shows 4.');
  });

  it('says so where the list of record names a player twice and its two rows differ', () => {
    const twice: RowConflict = { field: 'jersey', kept: '12', other: '20', kind: 'maxpreps-roster', source: 'https://www.maxpreps.com/x/roster/', listBehind: false, listOverruled: false, listTwice: true };
    const listed: Pick<MergedPlayer, 'key' | 'fullName' | 'provenance'> = { key: 'p1', fullName: 'Jane Doe', provenance: { name: 'list', grade: 'list', positions: 'list', jersey: 'list', height: null } };
    const line = conflictLine(listed, twice, 0);
    expect(line).toMatchObject({ field: 'number', shown: '12', other: '20', sourceLabel: 'MaxPreps’ roster', listTwice: true, listWords: 'MaxPreps’ roster' });
    expect(conflictText(line)).toContain('Jane Doe: number 12 here; MaxPreps’ roster lists the player twice, and the other row says 20.');
    expect(conflictLine(listed, twice, 0, 'school').sourceLabel).toBe('the school’s list');
  });

  it('says on the page which grade is shown, where it is from, and that the list shows last season\'s', () => {
    const line = conflictLine(player('recruiting-profile', 'https://www.ncsasports.org/a/b/jane-doe'), behind, 0);
    expect(conflictText(line)).toContain(
      `Jane Doe: grade ${senior} here, from the player’s NCSA profile; MaxPreps’ roster still shows last season’s grade, junior.`,
    );
  });

  it('says what an earlier season’s roster shows and what that grade means now', () => {
    // Last season's roster page, whichever season the rosters are of: a grade read from it is stored a season on.
    const start = Number(getRosters().season.slice(0, 2));
    const last = `${start - 1}-${start}`;
    const earlier: RowConflict = { field: 'grade', kept: '11', other: '10', kind: 'maxpreps-roster', source: `https://www.maxpreps.com/ca/x/y/field-hockey/${last}/roster/`, listBehind: false, listOverruled: false, listTwice: false };
    const listed: Pick<MergedPlayer, 'key' | 'fullName' | 'provenance'> = { key: 'p1', fullName: 'Jane Doe', provenance: { name: 'list', grade: 'list', positions: null, jersey: null, height: null } };
    const line = conflictLine(listed, earlier, 0);
    expect(line).toMatchObject({ shown: 'junior', other: 'freshman', now: 'sophomore', sourceLabel: `MaxPreps’ 20${last} roster` });
    const text = conflictText(line);
    expect(text).toContain(`freshman on MaxPreps’ 20${last} roster`);
    expect(text).toContain(', so sophomore now.');
  });
});
