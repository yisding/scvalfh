/**
 * `src/site/features/commits/commit-view.ts` and /commits over the committed data/commitments.json,
 * data/field-hockey/rosters.json and data/field-hockey/rosters-enrichment.json (DATA-SOURCES §1.1j3, DESIGN §21), plus
 * the team roster's commitment line.
 *
 * The page makes promises a test can hold it to:
 *   - privacy: only players on the tracked varsity rosters are named, by the roster's spelling, and
 *     nothing the data file keeps but never renders (a quote, a basis, a confidence) reaches a
 *     page — checked with scripts/checks/lib/copy/private-quotes.ts `commitmentLeaks`, the rule assert-copy applies to
 *     the build; no title or description names a player;
 *   - honesty: "Signed" only where the file says signed, a date only "as of", and every row links
 *     the pages it rests on, labelled by kind and host, never by path;
 *   - order: classes earliest first, then school and name; colleges alphabetically by name;
 *   - regions: each commitment sits in its school's half of the state, in that region's
 *     `data-region-scope` block under the switcher, NorCal first.
 *
 * The data is hand research that changes only with a new sweep (tests/data/commits-file.test.ts): the
 * per-row checks below run over whatever the file holds, and the pinned words sit in their own block.
 */

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import AboutPage from '../../../../app/about/page';
import CommitsPage, { metadata as commitsMetadata } from '../../../../app/commits/page';
import TeamPage from '../../../../app/teams/[slug]/page';
import TeamsPage from '../../../../app/teams/page';
import {
  DIVISION_WORDS,
  buildCommitsView,
  ledeWords,
  collegeAnchor,
  commitRegion,
  regionSummary,
  sourceLabel,
  statusWords,
} from '../../../../src/site/features/commits/commit-view';
import {
  SPORT_WORDS,
  commitAnchor,
  playerCommitLine,
  sportLabel,
} from '../../../../src/site/shared/players/commit-line';
import { buildRosterView } from '../../../../src/site/features/teams/roster-view';
import {
  COLLEGE_DIVISIONS,
  COMMIT_SPORTS,
  type College,
  collegeDisplayName,
} from '../../../../src/domain/players/commits-schema';
import {
  commitClassOf,
  commitProgram,
  getCollege,
  getColleges,
  getCommitments,
  getCommitsFile,
  getCommittedPlayer,
} from '../../../../src/store/players/commits';
import { REGIONS } from '../../../../src/catalog/leagues/config/sections';
import { regionOf } from '../../../../src/catalog/leagues/leagues';
import { getRosters } from '../../../../src/store/players/rosters';
import { TEAMS, getTeamBySlug } from '../../../../src/catalog/teams/teams';
import { commitmentLeaks } from '../../../../scripts/checks/lib/copy/private-quotes';
import { PUBLIC_TERMS } from '../../../../scripts/checks/lib/public-terms';
import { textOf } from '../../../support/html-text';

const file = getCommitsFile();
const view = buildCommitsView();
const allClasses = view.regions.flatMap((r) => r.classes);
const allRows = allClasses.flatMap((g) => g.rows);
const renderIndex = () => renderToStaticMarkup(createElement(CommitsPage));
async function renderTeam(slug: string): Promise<string> {
  return renderToStaticMarkup(await TeamPage({ params: Promise.resolve({ slug }) } as never));
}

/** Heading levels in document order. */
const headings = (html: string) => [...html.matchAll(/<h([1-6])[\s>]/g)].map((m) => Number(m[1]));

const COLLEGE: College = {
  slug: 'example-college',
  name: 'Example College',
  shortName: 'Example',
  city: 'Somewhere',
  state: 'PA',
  programs: [
    { sport: 'field-hockey', division: 'ncaa-d3', conference: null, url: 'https://athletics.example.edu/sports/field-hockey' },
    { sport: 'lacrosse', division: 'ncaa-d3', conference: null, url: 'https://athletics.example.edu/sports/womens-lacrosse' },
  ],
  sources: [{ url: 'https://athletics.example.edu/sports/field-hockey', what: 'Field hockey home page' }],
  checkedOn: '2026-10-03',
};

describe('status words (DESIGN §21.3)', () => {
  it.each([
    ['committed', null, 'Committed'],
    ['committed', '2026-06-15', 'Committed, as of Jun 15, 2026'],
    ['committed', '2026-06', 'Committed, as of Jun 2026'],
    ['committed', '2026', 'Committed, as of 2026'],
    ['signed', null, 'Signed'],
    ['signed', '2026-11-12', 'Signed, as of Nov 12, 2026'],
  ] as const)('%s, asOf %s → %s', (status, asOf, words) => {
    expect(statusWords({ status, asOf })).toBe(words);
  });
});

describe('source labels: the kind and the host, never the path', () => {
  const label = (url: string, kind: Parameters<typeof sourceLabel>[0]['kind']) => sourceLabel({ url, kind }, COLLEGE);

  it('names the recruiting platforms by page type', () => {
    expect(label('https://nfhca.sportsrecruits.com/athlete/pat_example', 'sportsrecruits')).toBe('SportsRecruits profile');
    expect(label('https://nfhca.sportsrecruits.com/organization/example', 'sportsrecruits')).toBe('SportsRecruits page');
    expect(
      label('https://sportsrecruits.com/athletic-scholarships/womens-field-hockey/new-york/example_college', 'sportsrecruits'),
    ).toBe('SportsRecruits college page');
    expect(label('https://www.ncsasports.org/field-hockey-recruiting/california/x/y/pat-example', 'ncsa')).toBe('NCSA profile');
    expect(label('https://www.hudl.com/profile/123', 'hudl')).toBe('Hudl profile');
    expect(label('https://www.maxpreps.com/ca/x/y/athletes/pat-example/?careerid=abc', 'maxpreps')).toBe('MaxPreps profile');
    expect(label('https://www.maxpreps.com/news/abc/story.htm', 'maxpreps')).toBe('MaxPreps page');
  });

  it('names the college’s own site by the college, and any other college host by the host', () => {
    expect(label('https://athletics.example.edu/news/2026/11/12/signing-class', 'college')).toBe('Example athletics');
    expect(label('https://news.other.edu/story', 'college')).toBe('news.other.edu');
  });

  it('names a club’s site by the club, and a known outlet by its name', () => {
    expect(label('https://sfyouthfieldhockey.com/player-accomplishments/', 'club-site')).toBe('SF Hawks site');
    expect(label('https://www.sticktogetherfh.com/some-post/', 'news')).toBe('Stick Together');
    expect(label('https://maxfh.longstreth.com/collegecommitments-2027s/', 'event')).toBe('MAX Field Hockey');
    expect(label('https://www.fhcollegepath.com/class-of-2028.html', 'event')).toBe('FH College Path');
    expect(label('https://lahstalon.org/a-story/', 'news')).toBe('The Talon');
    expect(label('https://siwildcats.com/news/2026/10/1/a-report.aspx', 'school-site')).toBe('St. Ignatius athletics');
    expect(label('https://saratogafalcon.org/1/sports/a-story/', 'news')).toBe('The Saratoga Falcon');
    expect(label('https://www.lacrossemasters.com/girls-college-commits', 'other')).toBe('Lacrosse Masters');
    expect(label('https://unknown.example.org/pat-example-commits', 'news')).toBe('unknown.example.org');
  });

  it('names another sport’s club by the club', () => {
    expect(label('https://stepscalifornia.com/college-commitments/', 'club-site')).toBe('STEPS California site');
    expect(label('https://www.advnclacrosse.com/alumnicommits', 'club-site')).toBe('ADVNC Lacrosse site');
    expect(label('https://unknown-club.example.org/commits', 'club-site')).toBe('unknown-club.example.org');
    // A shared host names the club only on that club's own site: Davis High's Google Site is not D-City's.
    expect(label('https://sites.google.com/view/dcityhockeyclub/home', 'club-site')).toBe('D-City site');
    expect(label('https://sites.google.com/djusd.net/dhsfieldhockey/home', 'club-site')).toBe('sites.google.com');
  });
});

describe('the lede counts players, schools, colleges, programs per level and sports', () => {
  type Pick = Parameters<typeof ledeWords>[1][number];
  const at = (teamSlug: string, college: string, division: Pick['division'], sport: Pick['sport'] = 'field-hockey'): Pick => ({
    teamSlug,
    college,
    sport,
    division,
  });
  const tail = (picks: Pick[]) => ledeWords(43, picks).split('the college and the sport. ')[1];

  it('says when nothing is found', () => {
    expect(ledeWords(43, [])).toBe(
      'Which players on this site’s 43 varsity rosters have committed to play a sport in college, field hockey or any other, according to public pages that name the player, the college and the sport. No public page we found shows a commitment by a player here yet.',
    );
  });

  it('one player', () => {
    expect(tail([at('a', 'x', 'ncaa-d1')])).toBe('1 player from 1 school has committed to 1 college, an NCAA Division I field hockey program.');
  });

  it('several players at one program, or at several of one level', () => {
    expect(tail([at('a', 'x', 'ncaa-d1'), at('a', 'x', 'ncaa-d1')])).toBe(
      '2 players from 1 school have committed to 1 college, an NCAA Division I field hockey program.',
    );
    expect(tail([at('a', 'x', 'ncaa-d3'), at('b', 'y', 'ncaa-d3')])).toBe(
      '2 players from 2 schools have committed to 2 colleges, all NCAA Division III field hockey programs.',
    );
  });

  it('several levels, in division order, each counted by its programs', () => {
    expect(
      tail([at('a', 'x', 'ncaa-d3'), at('a', 'x', 'ncaa-d1'), at('b', 'x', 'ncaa-d1'), at('b', 'y', 'ncaa-d1'), at('c', 'z', 'naia')]),
    ).toBe(
      '5 players from 3 schools have committed to 3 colleges. Of them, 3 committed to NCAA Division I field hockey programs, 1 to an NCAA Division III field hockey program and 1 to an NAIA field hockey program.',
    );
    expect(tail([at('a', 'x', 'ncaa-d1'), at('b', 'x', 'ncaa-d1'), at('c', 'w', 'ncaa-d2')])).toBe(
      '3 players from 3 schools have committed to 2 colleges. Of them, 2 committed to an NCAA Division I field hockey program and 1 to an NCAA Division II field hockey program.',
    );
  });

  it('one sport other than field hockey goes in the level words', () => {
    expect(tail([at('a', 'x', 'ncaa-d3', 'lacrosse')])).toBe('1 player from 1 school has committed to 1 college, an NCAA Division III lacrosse program.');
  });

  it('several sports: levels without the sport, then a sentence by sport, the most players first', () => {
    expect(
      tail([
        at('a', 'x', 'ncaa-d1'),
        at('b', 'y', 'ncaa-d1', 'soccer'),
        at('c', 'x', 'ncaa-d1', 'lacrosse'),
        at('d', 'z', 'ncaa-d3', 'lacrosse'),
      ]),
    ).toBe(
      '4 players from 4 schools have committed to 3 colleges. Of them, 3 committed to NCAA Division I programs and 1 to an NCAA Division III program. By sport, 2 in lacrosse, 1 in field hockey and 1 in soccer.',
    );
    // Two sports at one college are two programs.
    expect(tail([at('a', 'x', 'ncaa-d1'), at('b', 'x', 'ncaa-d1', 'lacrosse')])).toBe(
      '2 players from 2 schools have committed to 1 college, all NCAA Division I programs. By sport, 1 in field hockey and 1 in lacrosse.',
    );
  });

  it('a region’s sentence leads with its name, and says when the region has none', () => {
    expect(regionSummary('Southern California', [])).toBe(
      'Southern California: no public page we found shows a commitment by a player here yet.',
    );
    expect(regionSummary('Northern California', [at('a', 'x', 'ncaa-d1'), at('b', 'y', 'ncaa-d3')])).toBe(
      'Northern California: 2 players from 2 schools have committed to 2 colleges. Of them, 1 committed to an NCAA Division I field hockey program and 1 to an NCAA Division III field hockey program.',
    );
  });
});

describe('sport words', () => {
  it('words every sport the schema allows, and capitalizes it to start a line', () => {
    for (const sport of COMMIT_SPORTS) {
      expect(SPORT_WORDS[sport]).toMatch(/^[a-z][a-z ]+$/);
      expect(sportLabel(sport)).toBe(SPORT_WORDS[sport][0].toUpperCase() + SPORT_WORDS[sport].slice(1));
    }
    expect(sportLabel('field-hockey')).toBe('Field hockey');
    expect(sportLabel('swimming-and-diving')).toBe('Swimming and diving');
  });

  it('names a college’s own site by the college for any of its programs', () => {
    expect(sourceLabel({ url: 'https://athletics.example.edu/sports/womens-lacrosse/roster', kind: 'college' }, COLLEGE)).toBe(
      'Example athletics',
    );
  });

  it('names an official account by its owner and platform, never its handle', () => {
    const account = { platform: 'x', handle: 'ExampleHS', owner: 'school', ownerName: 'Example High athletics', proof: 'https://examplehs.org/' } as const;
    expect(sourceLabel({ url: 'https://x.com/ExampleHS/status/1', kind: 'official-social', account }, COLLEGE)).toBe('Example High athletics on X');
    expect(
      sourceLabel({ url: 'https://www.instagram.com/examplehs/p/AbC/', kind: 'official-social', account: { ...account, platform: 'instagram' } }, COLLEGE),
    ).toBe('Example High athletics on Instagram');
  });
});

describe('buildCommitsView (/commits)', () => {
  it('answers the question in the lede, and says so when nothing is found', () => {
    expect(view.lede).toContain(`this site’s ${getRosters().teams.length} varsity rosters`);
    if (file.commitments.length === 0) {
      expect(view.lede).toContain('No public page we found shows a commitment by a player here yet.');
      expect(allClasses).toEqual([]);
      expect(view.regions.flatMap((r) => r.colleges)).toEqual([]);
    } else {
      expect(view.lede).toMatch(/committed to \d+ colleges?/);
    }
  });

  it('has both regions, NorCal first, each holding exactly its own schools’ commitments', () => {
    expect(view.regions.map((r) => r.id)).toEqual(REGIONS.map((r) => r.id));
    for (const region of view.regions) {
      const mine = getCommitments().filter((c) => regionOf(getTeamBySlug(c.teamSlug)!.league) === region.id);
      expect(region.classes.flatMap((g) => g.rows).map((r) => r.anchor)).toEqual(mine.map(commitAnchor));
      expect(region.summary.startsWith(`${region.name}: `)).toBe(true);
      expect(region.collegesId).toBe(`${region.id}-colleges`);
      for (const c of mine) expect(commitRegion(c)).toBe(region.id);
    }
  });

  it('groups every commitment by class within its region, earliest first, each row once', () => {
    expect(allRows).toHaveLength(file.commitments.length);
    expect(new Set(allRows.map((r) => r.anchor)).size).toBe(allRows.length);
    for (const region of view.regions) {
      const prefix = `${region.id}-class-`;
      for (const g of region.classes) expect(g.id.startsWith(prefix)).toBe(true);
      const years = region.classes.map((g) => (g.id === `${prefix}unknown` ? Infinity : Number(g.id.slice(prefix.length))));
      expect(years).toEqual([...years].sort((a, b) => a - b));
      for (const g of region.classes) expect(g.meta).toMatch(/^\d+ players?$/);
    }
  });

  it('shows each player under the name the roster shows, with the college, the status and every source once', () => {
    for (const c of getCommitments()) {
      const row = allRows.find((r) => r.anchor === commitAnchor(c))!;
      const { college, program } = commitProgram(c);
      expect(row.name).toBe(getCommittedPlayer(c).shownName);
      expect(row.school.href).toBe(`/teams/${c.teamSlug}#roster`);
      expect(row.college.name).toBe(collegeDisplayName(college));
      expect(row.college.sport).toBe(sportLabel(c.sport));
      expect(row.college.division).toBe(DIVISION_WORDS[program.division]);
      expect(row.status).toBe(statusWords(c));
      expect(row.status.startsWith(c.status === 'signed' ? 'Signed' : 'Committed')).toBe(true);
      expect(row.sources.map((s) => s.url)).toEqual([...new Set(c.sources.map((s) => s.url))]);
      expect(new Set(row.sources.map((s) => s.label)).size).toBe(row.sources.length);
      const cls = commitClassOf(c);
      expect(allClasses.find((g) => g.rows.includes(row))!.heading).toBe(cls === null ? 'Class year not listed' : `Class of ${cls}`);
    }
  });

  it('lists each college once per region it has players from, alphabetically by name', () => {
    for (const region of view.regions) {
      const mine = getCommitments().filter((c) => commitRegion(c) === region.id);
      const count = (slug: string) => mine.filter((c) => c.college === slug).length;
      const slugs = region.colleges.map((c) => c.slug);
      expect(new Set(slugs)).toEqual(new Set(mine.map((c) => c.college)));
      expect(new Set(slugs).size).toBe(slugs.length);
      const names = region.colleges.map((c) => c.name);
      expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' })));
      for (const row of region.colleges) {
        const college = getCollege(row.slug)!;
        const sports = new Set(mine.filter((c) => c.college === row.slug).map((c) => c.sport));
        const programs = college.programs.filter((p) => sports.has(p.sport));
        expect(row.anchor).toBe(collegeAnchor(region.id, row.slug));
        expect(row.place).toBe(`${college.city}, ${college.state}`);
        expect(row.countLine).toBe(count(row.slug) === 1 ? '1 player' : `${count(row.slug)} players`);
        expect(row.programs.map((p) => p.sport)).toEqual(programs.map((p) => p.sport));
        row.programs.forEach((p, i) => {
          expect(p.facts.slice(0, 2)).toEqual([sportLabel(p.sport), DIVISION_WORDS[programs[i].division]]);
          expect(p.link?.url ?? null).toBe(programs[i].url);
          if (p.link) expect(p.link.label).toBe(`${collegeDisplayName(college)} ${SPORT_WORDS[p.sport]}`);
        });
        expect(row.schools.length).toBeGreaterThan(0);
      }
    }
    // Every college in the file has a row in at least one region.
    expect(new Set(view.regions.flatMap((r) => r.colleges.map((c) => c.slug)))).toEqual(new Set(getColleges().map((c) => c.slug)));
  });

  it('carries nothing the data file keeps but never renders', () => {
    const json = JSON.stringify(view);
    expect(json).not.toMatch(/"(quote|basis|confidence|statedSchool|statedClassYear)"/);
    for (const c of file.commitments) {
      expect(json).not.toContain(c.basis);
      for (const s of c.sources) expect(json).not.toContain(s.quote);
    }
  });

  it('has the two-year colleges\' levels, last', () => {
    expect(COLLEGE_DIVISIONS.slice(-2)).toEqual(['njcaa', 'cccaa']);
    expect([DIVISION_WORDS.njcaa, DIVISION_WORDS.cccaa]).toEqual(['NJCAA', 'CCCAA']);
  });

  it('words every level the schema allows', () => {
    for (const d of COLLEGE_DIVISIONS) expect(DIVISION_WORDS[d]).toMatch(/^(NCAA Division I{1,3}|NAIA|NJCAA|CCCAA)$/);
  });
});

describe('the roster’s commitment line', () => {
  it('appears on exactly the committed players’ rows, linking their row on /commits', () => {
    for (const team of TEAMS) {
      const roster = buildRosterView(team.slug)!;
      const committed = new Set(getCommitments().filter((c) => c.teamSlug === team.slug).map((c) => c.playerId));
      for (const row of roster.rows) {
        if (committed.has(row.key)) {
          const c = getCommitments().find((x) => x.teamSlug === team.slug && x.playerId === row.key)!;
          expect(row.commitment).toEqual(playerCommitLine(team.slug, row.key));
          expect(row.commitment!.college.href).toBe(`/commits#${commitAnchor(c)}`);
          expect(row.commitment!.label).toBe(c.status === 'signed' ? 'Signed' : 'Committed');
          // Field hockey goes without saying on the roster; any other sport is named.
          expect(row.commitment!.sport).toBe(c.sport === 'field-hockey' ? null : SPORT_WORDS[c.sport]);
          expect(row.commitment!.srLabel).toBe(
            `college ${c.sport === 'field-hockey' ? '' : `${SPORT_WORDS[c.sport]} `}${c.status === 'signed' ? 'signing' : 'commitment'}`,
          );
        } else {
          expect(row.commitment, `${team.slug} / ${row.name}`).toBeNull();
        }
      }
      expect(roster.rows.filter((r) => r.commitment !== null)).toHaveLength(committed.size);
    }
  });

  it('is null for a person no commitment names', () => {
    expect(playerCommitLine('st-ignatius', 'p0000000000')).toBeNull();
  });
});

describe('/commits, rendered', () => {
  const html = renderIndex();

  it('has one h1, skips no heading level, and ends with a link to how commitments are matched, on /about', () => {
    const levels = headings(html);
    expect(levels.filter((l) => l === 1)).toHaveLength(1);
    for (let i = 1; i < levels.length; i++) expect(levels[i] - levels[i - 1]).toBeLessThanOrEqual(1);
    // The method is said once, on /about (DESIGN §33): no section of it here, one link to it last.
    expect(html).not.toContain('how-matched');
    expect(html.lastIndexOf('<a ')).toBe(html.indexOf('<a class="sx-action" href="/about#commits-matched">'));
    const about = renderToStaticMarkup(createElement(AboutPage));
    expect(about).toContain('<section aria-labelledby="commits-matched"><h3 id="commits-matched">How commitments are matched</h3>');
    expect(html).toContain('<nav aria-label="Recruiting"');
    expect(html).toContain('<a class="sx-tab" aria-current="page" href="/commits">Commitments</a>');
  });

  it('gives every commitment and every region’s colleges their anchors, each id once', () => {
    for (const c of file.commitments) expect(html).toContain(`id="${commitAnchor(c)}"`);
    // No two commitments share a row id, a listed player's (her name as a slug) included.
    expect(new Set(file.commitments.map(commitAnchor)).size).toBe(file.commitments.length);
    for (const region of view.regions) {
      for (const c of region.colleges) expect(html).toContain(`id="${collegeAnchor(region.id, c.slug)}"`);
    }
    const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    expect(ids.length).toBe(new Set(ids).size);
  });

  it('puts each region’s commitments in its own scope block, NorCal first, under the region switch', () => {
    if (file.commitments.length === 0) return;
    const starts = view.regions.map((r) => html.indexOf(`<div id="${r.id}" data-region-scope="${r.id}">`));
    for (const at of starts) expect(at).toBeGreaterThan(-1);
    expect(starts).toEqual([...starts].sort((a, b) => a - b));
    // The region switch sits under the tabs, before the first region's block.
    const sw = html.indexOf('data-region-option="socal"');
    expect(sw).toBeGreaterThan(-1);
    expect(sw).toBeLessThan(starts[0]);
    view.regions.forEach((region, i) => {
      const block = html.slice(starts[i], starts[i + 1] ?? html.length);
      expect(textOf(block)).toContain(region.summary);
      for (const row of region.classes.flatMap((g) => g.rows)) expect(block).toContain(`id="${row.anchor}"`);
      for (const c of region.colleges) expect(block).toContain(`id="${collegeAnchor(region.id, c.slug)}"`);
    });
  });

  it('shows no quote and no basis', () => {
    expect(commitmentLeaks(html, file, { publicTerms: PUBLIC_TERMS })).toEqual([]);
  });

  it('names no player in its metadata', () => {
    const meta = `${String(commitsMetadata.title)} ${String(commitsMetadata.description)}`;
    expect(meta).toContain('Unofficial and incomplete.');
    for (const c of file.commitments) expect(meta).not.toContain(c.fullName);
  });
});

describe('the pages that link /commits', () => {
  it('a committed player’s team page shows the line and leaks nothing; what the line means is on /about', async () => {
    const slugs = [...new Set(file.commitments.map((c) => c.teamSlug))];
    for (const slug of slugs) {
      const html = await renderTeam(slug);
      for (const c of file.commitments.filter((x) => x.teamSlug === slug)) {
        expect(html).toContain(`href="/commits#${commitAnchor(c)}"`);
      }
      // The roster does not explain its lines (DESIGN §33: method text lives on /about only).
      expect(textOf(html)).not.toContain('Commitment lines');
      expect(commitmentLeaks(html, file, { publicTerms: PUBLIC_TERMS })).toEqual([]);
    }
    expect(textOf(renderToStaticMarkup(createElement(AboutPage))).replace(/\s+/g, ' ')).toContain(
      'Commitment lines link the player’s entry among the college commitments, which cites a source for each one.',
    );
  });

  it('a commitment in another sport names it on the roster line; a field hockey one does not', async () => {
    for (const c of file.commitments) {
      const html = await renderTeam(c.teamSlug);
      const line = new RegExp(`href="/commits#${commitAnchor(c)}"[^>]*>(?:(?!</a>)[\\s\\S])*</a>`).exec(html)![0];
      if (c.sport === 'field-hockey') expect(line, c.fullName).not.toMatch(/aria-hidden="true"> \(/);
      else expect(line, c.fullName).toContain(`<span aria-hidden="true"> (${SPORT_WORDS[c.sport]})</span>`);
    }
  });

  it('a team page with no commitment has no footnote about them', async () => {
    const committed = new Set(file.commitments.map((c) => c.teamSlug));
    const slug = TEAMS.find((t) => !committed.has(t.slug))!.slug;
    expect(textOf(await renderTeam(slug))).not.toContain('Commitment lines');
  });

  it('/teams and /about link it, and /about leaks nothing', () => {
    expect(renderToStaticMarkup(createElement(TeamsPage))).toContain('href="/commits"');
    const about = renderToStaticMarkup(createElement(AboutPage));
    expect(about).toContain('id="commits-coverage"');
    expect(about).toContain('href="/commits"');
    expect(commitmentLeaks(about, file, { publicTerms: PUBLIC_TERMS })).toEqual([]);
  });
});
