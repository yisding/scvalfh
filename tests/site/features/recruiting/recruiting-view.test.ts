/**
 * `src/site/features/recruiting/recruiting-view.ts` and /recruiting over the committed data files
 * (DESIGN §25): the page that gathers every school's recruiting profiles, clubs and commitments.
 *
 * The page makes promises a test can hold it to:
 *   - the same rows as the team pages: every listed player is a row of that school's roster view
 *     with at least one of the three lines, and every such row is listed, under its own school;
 *   - only schools with a listed player appear: a school with nobody listed is not named, linked
 *     or counted anywhere on the page, and a league with no listed school has no section or chip
 *     (held on rosters this file makes up, so it does not depend on which schools the files leave out);
 *   - regions: each region's leagues sit in that region's `data-region-scope` block, under the switcher;
 *   - privacy: nothing data/field-hockey/clubs.json or data/commitments.json keeps but never renders reaches the
 *     page, and the metadata names no player;
 *   - links in: the team rosters with a listed player link their school's block, and /teams, /clubs
 *     and /commits link the page.
 */

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import AboutPage from '../../../../app/about/page';
import ClubsPage from '../../../../app/clubs/page';
import CommitsPage from '../../../../app/commits/page';
import RecruitingPage, { metadata } from '../../../../app/recruiting/page';
import TeamPage from '../../../../app/teams/[slug]/page';
import TeamsPage from '../../../../app/teams/page';
import {
  buildRecruitingView,
  ledeWords,
  regionSummary,
  schoolMeta,
  type RecruitingView,
} from '../../../../src/site/features/recruiting/recruiting-view';
import { buildRosterView } from '../../../../src/site/features/teams/roster-view';
import { getClubsFile } from '../../../../src/store/clubs/clubs';
import { getEnrichedTeamRoster } from '../../../../src/store/players/rosters';
import { getCommitsFile } from '../../../../src/store/players/commits';
import { getTeamsGrouped } from '../../../../src/store/season/leagues';
import { getLeague } from '../../../../src/catalog/leagues/leagues';
import { TEAMS } from '../../../../src/catalog/teams/teams';
import { affiliationLeaks, commitmentLeaks } from '../../../../scripts/checks/lib/copy/private-quotes';
import { PUBLIC_TERMS } from '../../../../scripts/checks/lib/public-terms';
import { textOf } from '../../../support/html-text';

const view = buildRecruitingView();
const html = renderToStaticMarkup(createElement(RecruitingPage));
const headings = (h: string) => [...h.matchAll(/<h([1-6])[\s>]/g)].map((m) => Number(m[1]));

async function renderTeam(slug: string): Promise<string> {
  return renderToStaticMarkup(await TeamPage({ params: Promise.resolve({ slug }) } as never));
}

const listed = (r: { commitment: unknown; clubs: unknown[]; profiles: unknown[] }) =>
  r.commitment !== null || r.clubs.length > 0 || r.profiles.length > 0;

describe('buildRecruitingView', () => {
  const leagues = view.regions.flatMap((r) => r.leagues);
  const schools = leagues.flatMap((l) => l.schools);

  it('lists each school’s roster rows that have a profile, a club or a commitment, alphabetical by last name', () => {
    for (const s of schools) {
      const roster = buildRosterView(s.slug)!;
      // The varsity rows; the JV rows after them are tests/store/levels/jv-profiles.test.ts'. A school MaxPreps lists nobody for
      // shows the rows of its own list, which are roster rows like any other.
      const varsityRows = s.rows.filter((r) => !r.jv);
      expect(
        [...varsityRows.map((r) => r.key)].sort(),
        s.slug,
      ).toEqual(roster.rows.filter(listed).map((r) => r.key).sort());
      // Alphabetical by last name, then full name (owner's request, 2026-12-16), not the roster's jersey order.
      const people = new Map((getEnrichedTeamRoster(s.slug)?.players ?? []).map((p) => [p.key, p]));
      const sortKeys = varsityRows.map((r) => {
        const p = people.get(r.key)!;
        return [p.lastName ?? p.fullName, p.fullName] as const;
      });
      for (let i = 1; i < sortKeys.length; i++) {
        const [a, b] = [sortKeys[i - 1], sortKeys[i]];
        expect(a[0].localeCompare(b[0]) || a[1].localeCompare(b[1]), `${s.slug}: ${a[1]} before ${b[1]}`).toBeLessThanOrEqual(0);
      }
      for (const row of varsityRows) {
        const rosterRow = roster.rows.find((r) => r.key === row.key)!;
        expect(row.commitment, `${s.slug} / ${row.name}`).toEqual(rosterRow.commitment);
        expect(row.clubs).toEqual(rosterRow.clubs);
        expect(row.profiles).toEqual(rosterRow.profiles);
        expect(row.facts).toEqual(rosterRow.facts.map((f) => f.text));
      }
      expect(s.href).toBe(`/teams/${s.slug}#roster`);
    }
  });

  it('lists exactly the schools with a listed player, each once, in its own region and league', () => {
    const want = TEAMS.filter((t) => {
      const v = buildRosterView(t.slug);
      return (v?.rows ?? []).some(listed);
    }).map((t) => t.slug);
    expect(schools.map((s) => s.slug).sort()).toEqual([...want].sort());
    for (const region of view.regions) {
      // Section by section, as /teams groups them (the Southern Section's independents before the San Diego Section).
      const grouped = getTeamsGrouped(region.id).flatMap((g) => g.leagues);
      expect(region.leagues.map((l) => l.id)).toEqual(
        grouped.filter((g) => region.leagues.some((l) => l.id === g.league.id)).map((g) => g.league.id),
      );
      for (const l of region.leagues) {
        expect(l.schools.length, l.id).toBeGreaterThan(0);
        const inLeague = new Set(grouped.find((g) => g.league.id === l.id)!.divisions.flatMap((d) => d.teams.map((t) => t.slug)));
        for (const s of l.schools) expect(inLeague.has(s.slug), `${l.id} / ${s.slug}`).toBe(true);
      }
    }
  });

  it('counts what the files hold: every commitment, and every player tied to a club, on a varsity row or a JV list', () => {
    const rows = schools.flatMap((s) => s.rows);
    expect(view.counts.players).toBe(rows.length);
    expect(view.counts.schools).toBe(schools.length);
    expect(view.counts.committed).toBe(getCommitsFile().commitments.length);
    const file = getClubsFile();
    expect(view.counts.withClub).toBe(
      new Set([...file.affiliations, ...file.jvAffiliations].map((a) => `${a.teamSlug} ${a.playerId}`)).size,
    );
    expect(view.counts.jvWithClub).toBe(new Set(file.jvAffiliations.map((a) => `${a.teamSlug} ${a.playerId}`)).size);
    expect(view.counts.withProfile).toBe(rows.filter((r) => r.profiles.length > 0).length);
  });

  it('words the counts', () => {
    expect(schoolMeta([])).toBe('0 players');
    expect(ledeWords(3, { players: 0, schools: 0, committed: 0, withClub: 0, withProfile: 0 })).toBe(
      'Every player on this site’s 3 varsity rosters with a recruiting profile, a youth club or a college commitment that a public page shows, school by school. No public page we found shows one for a player here yet.',
    );
    expect(ledeWords(3, { players: 1, schools: 1, committed: 1, withClub: 0, withProfile: 1 })).toBe(
      'Every player on this site’s 3 varsity rosters with a recruiting profile, a youth club or a college commitment that a public page shows, school by school. 1 player from 1 school is listed: 1 has committed to a college and 1 has a recruiting profile.',
    );
    expect(regionSummary('Northern California', { players: 5, schools: 2, committed: 0, withClub: 2, withProfile: 4 })).toBe(
      'Northern California: 5 players at 2 schools. Of them, 2 are tied to a club and 4 have a recruiting profile.',
    );
    for (const l of view.regions.flatMap((r) => r.leagues)) expect(l.meta, l.id).not.toMatch(/ of /);
  });
});

describe('/recruiting, rendered', () => {
  it('has one h1, skips no heading level, and ends with a link to how the lists are gathered, on /about', () => {
    const levels = headings(html);
    expect(levels.filter((l) => l === 1)).toHaveLength(1);
    for (let i = 1; i < levels.length; i++) expect(levels[i] - levels[i - 1]).toBeLessThanOrEqual(1);
    // The method is said once, on /about (DESIGN §33): no section of it here, one link to it last.
    expect(html).not.toContain('how-matched');
    expect(html.lastIndexOf('<a ')).toBe(html.indexOf('<a class="sx-action" href="/about#recruiting">'));
    expect(html).toContain('<nav aria-label="Recruiting"');
    expect(html).toContain('<a class="sx-tab" aria-current="page" href="/recruiting">By school</a>');
  });

  it('gives every id once, and puts each region’s leagues in its own scope block, NorCal first', () => {
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
    expect(html.indexOf('data-region-scope="norcal"')).toBeLessThan(html.indexOf('data-region-scope="socal"'));
    for (const region of view.regions) {
      const start = html.indexOf(`<div id="${region.id}" data-region-scope="${region.id}">`);
      expect(start, region.id).toBeGreaterThan(-1);
      for (const l of region.leagues) {
        const at = html.indexOf(`id="${l.id}"`);
        expect(at, l.id).toBeGreaterThan(start);
        for (const s of l.schools) expect(html.indexOf(`id="${s.id}"`), s.slug).toBeGreaterThan(at);
      }
    }
    // The region switch under the tabs, but no league row of its own (DESIGN §33: one tab row a page).
    expect(html).toMatch(/<span class="sx-scope-util">[\s\S]*?data-region-option="socal"/);
    expect(html).not.toContain('data-league-option');
  });

  it('shows every listed player’s lines, linking /commits and /clubs, and no quote or basis', () => {
    for (const s of view.regions.flatMap((r) => r.leagues).flatMap((l) => l.schools)) {
      for (const row of s.rows) {
        if (row.commitment) expect(html).toContain(`href="${row.commitment.college.href}"`);
        for (const g of row.clubs) for (const c of g.clubs) expect(html).toContain(`href="${c.href}"`);
        for (const p of row.profiles) expect(html).toContain(`href="${p.url.replace(/&/g, '&amp;')}"`);
      }
    }
    expect(affiliationLeaks(html, getClubsFile(), { publicTerms: PUBLIC_TERMS })).toEqual([]);
    expect(commitmentLeaks(html, getCommitsFile(), { publicTerms: PUBLIC_TERMS })).toEqual([]);
  });

  it('prints no "nothing found" line and no league membership note', () => {
    expect(textOf(html)).not.toMatch(/nothing found|no recruiting profile, club or commitment found|no varsity roster/i);
    // A membership note names or counts all of its league's schools, listed here or not.
    for (const l of view.regions.flatMap((r) => r.leagues)) {
      const note = getLeague(l.id as never).membershipNote;
      if (note) expect(textOf(html), l.id).not.toContain(note);
    }
  });

  it('names no player in its metadata', () => {
    const meta = `${String(metadata.title)} ${String(metadata.description)}`;
    expect(meta).toContain('Unofficial and incomplete.');
    for (const s of view.regions.flatMap((r) => r.leagues).flatMap((l) => l.schools)) {
      for (const row of s.rows) expect(meta).not.toContain(row.name);
    }
  });
});

/**
 * The rule that a school with nobody listed is not named, on rosters this file makes up: two schools of the registry
 * have one player with a profile each, and every other school has a roster of players with nothing to list. So the
 * rule is held on the same page whichever schools the committed files happen to leave out.
 */
describe('/recruiting over two listed schools', () => {
  const LISTED = [TEAMS[0], TEAMS[TEAMS.length - 1]];
  const listedSlugs = new Set<string>(LISTED.map((t) => t.slug));
  const unlisted = TEAMS.filter((t) => !listedSlugs.has(t.slug));
  /** As React escapes a text node. */
  const escaped = (text: string) => text.replace(/&/g, '&amp;').replace(/'/g, '&#x27;');
  let fixtureView: RecruitingView;
  let fixtureHtml: string;

  beforeAll(async () => {
    const row = (key: string, name: string, profiles: { label: string; url: string }[]) => ({
      key,
      name,
      facts: [{ text: '11', elsewhere: false }],
      profiles,
      clubs: [],
      commitment: null,
    });
    vi.resetModules();
    vi.doMock('../../../../src/site/features/teams/roster-view', async (original) => ({
      ...(await original<typeof import('../../../../src/site/features/teams/roster-view')>()),
      buildRosterView: (slug: string) => ({
        rows: listedSlugs.has(slug)
          ? [row('a', 'Ada Example', [{ label: 'NCSA profile', url: `https://example.com/${slug}` }]), row('b', 'Bea Example', [])]
          : [row('c', 'Cy Example', [])],
      }),
    }));
    vi.doMock('../../../../src/site/features/levels/level-roster-view', async (original) => ({
      ...(await original<typeof import('../../../../src/site/features/levels/level-roster-view')>()),
      buildTeamJvRosterView: () => null,
    }));
    fixtureView = (await import('../../../../src/site/features/recruiting/recruiting-view')).buildRecruitingView();
    fixtureHtml = renderToStaticMarkup(createElement((await import('../../../../app/recruiting/page')).default));
  });

  afterAll(() => {
    vi.doUnmock('../../../../src/site/features/teams/roster-view');
    vi.doUnmock('../../../../src/site/features/levels/level-roster-view');
    vi.resetModules();
  });

  it('lists the two schools, one player each, and no league but theirs', () => {
    const leagues = fixtureView.regions.flatMap((r) => r.leagues);
    const schools = leagues.flatMap((l) => l.schools);
    expect(schools.map((s) => s.slug).sort()).toEqual([...listedSlugs].sort());
    for (const s of schools) expect(s.rows.map((r) => r.name)).toEqual(['Ada Example']);
    expect(fixtureView.counts).toMatchObject({ players: 2, schools: 2, withProfile: 2, committed: 0 });
    expect(leagues.length).toBeLessThanOrEqual(2);
  });

  it('never names, links or anchors a school with nobody listed', () => {
    for (const t of LISTED) {
      expect(fixtureHtml, t.slug).toContain(`id="${t.slug}"`);
      expect(fixtureHtml, t.slug).toContain(`href="/teams/${t.slug}#roster"`);
    }
    // The school strips are the page's only h3s: one per listed school, and none of another.
    const strips = [...fixtureHtml.matchAll(/<h3[^>]*>([^<]*)<\/h3>/g)].map((m) => m[1]);
    expect(strips.sort()).toEqual(LISTED.map((t) => escaped(t.name)).sort());
    for (const t of unlisted) {
      expect(fixtureHtml, t.slug).not.toContain(`id="${t.slug}"`);
      expect(fixtureHtml, t.slug).not.toContain(`/teams/${t.slug}"`);
      expect(fixtureHtml, t.slug).not.toContain(`/teams/${t.slug}#`);
    }
    // Nor a player with nothing to list, at a listed school or at another.
    expect(fixtureHtml).not.toContain('Bea Example');
    expect(fixtureHtml).not.toContain('Cy Example');
  });
});

describe('the pages that link /recruiting', () => {
  it('a team page with a listed player links its school’s block; one with none does not', async () => {
    const schools = view.regions.flatMap((r) => r.leagues).flatMap((l) => l.schools);
    for (const s of schools.slice(0, 1)) expect(await renderTeam(s.slug)).toContain(`href="/recruiting#${s.slug}"`);
    // A school whose only rows are its own list's (MaxPreps lists nobody) links it too.
    const listOnly = schools.filter((s) => buildRosterView(s.slug)!.record === 'school');
    for (const s of listOnly) expect(await renderTeam(s.slug), s.slug).toContain(`href="/recruiting#${s.slug}"`);
    const listedSlugs = new Set(schools.map((s) => s.slug));
    const without = TEAMS.find((t) => !listedSlugs.has(t.slug));
    if (without) expect(await renderTeam(without.slug)).not.toContain('href="/recruiting');
  });

  it('/teams, /clubs and /commits link it', () => {
    for (const page of [TeamsPage, ClubsPage, CommitsPage]) {
      expect(renderToStaticMarkup(createElement(page))).toContain('href="/recruiting"');
    }
    // /teams links it by name, in its last section; what it gathers is said on /about.
    expect(renderToStaticMarkup(createElement(TeamsPage))).toMatch(/<a class="sx-action" href="\/recruiting">Recruiting[^<]*<\/a>/);
    expect(textOf(renderToStaticMarkup(createElement(AboutPage))).replace(/\s+/g, ' ')).toContain(
      'lists gather every school’s recruiting profiles, clubs and commitments in one place.',
    );
  });
});
