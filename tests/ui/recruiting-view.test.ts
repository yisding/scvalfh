/**
 * `components/recruiting/recruiting-view.ts` and /recruiting over the committed data files
 * (DESIGN §25): the page that gathers every school's recruiting profiles, clubs and commitments.
 *
 * The page makes promises a test can hold it to:
 *   - the same rows as the team pages: every listed player is a row of that school's roster view
 *     with at least one of the three lines, and every such row is listed, under its own school;
 *   - only schools with a listed player appear: a school with nobody listed is not named, linked
 *     or counted anywhere on the page, and a league with no listed school has no section or chip;
 *   - regions: each region's leagues sit in that region's `data-region-scope` block, under the switcher;
 *   - privacy: nothing data/field-hockey/clubs.json or data/commitments.json keeps but never renders reaches the
 *     page, and the metadata names no player;
 *   - links in: the team rosters with a listed player link their school's block, and /teams, /clubs
 *     and /commits link the page.
 */

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import AboutPage from '../../app/about/page';
import ClubsPage from '../../app/clubs/page';
import CommitsPage from '../../app/commits/page';
import RecruitingPage, { metadata } from '../../app/recruiting/page';
import TeamPage from '../../app/teams/[slug]/page';
import TeamsPage from '../../app/teams/page';
import { buildRecruitingView, ledeWords, regionSummary, schoolMeta } from '../../components/recruiting/recruiting-view';
import { buildRosterView } from '../../components/teams/roster-view';
import { getClubsFile } from '../../lib/players/clubs';
import { getCommitsFile } from '../../lib/players/commits';
import { listedPlayerKey } from '../../lib/players/rosters';
import { getTeamsGrouped } from '../../lib/data';
import { getLeague } from '../../lib/leagues';
import { TEAMS } from '../../lib/teams';
import { affiliationLeaks, commitmentLeaks } from '../../scripts/copy-rules';
import { PUBLIC_TERMS } from '../../scripts/public-terms';
import { textOf } from './html-text';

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

  it('lists each school’s roster rows that have a profile, a club or a commitment, in roster order', () => {
    for (const s of schools) {
      const roster = buildRosterView(s.slug)!;
      // The varsity rows; the JV rows after them are tests/jv-profiles.test.ts'. A school MaxPreps lists nobody for
      // shows the rows of its own list (otherRosters `listed`) instead, keyed `listed-<key>`, its position the one fact.
      const varsityRows = s.rows.filter((r) => !r.jv && !r.key.startsWith('listed-'));
      expect(
        varsityRows.map((r) => r.key),
        s.slug,
      ).toEqual(roster.rows.filter(listed).map((r) => r.key));
      const listedRows = s.rows.filter((r) => r.key.startsWith('listed-'));
      expect(listedRows.map((r) => r.key), s.slug).toEqual(roster.listedRows.filter(listed).map((r) => `listed-${r.key}`));
      for (const row of listedRows) {
        const rosterRow = roster.listedRows.find((r) => `listed-${r.key}` === row.key)!;
        expect(row.commitment, `${s.slug} / ${row.name}`).toEqual(rosterRow.commitment);
        expect(row.clubs).toEqual(rosterRow.clubs);
        expect(row.profiles).toEqual(rosterRow.profiles);
        expect(row.facts).toEqual(rosterRow.position ? [rosterRow.position] : []);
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
      return [...(v?.rows ?? []), ...(v?.listedRows ?? [])].some(listed);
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
      new Set([...file.affiliations, ...file.jvAffiliations, ...file.listedAffiliations.map((a) => ({ ...a, athleteId: listedPlayerKey(a.fullName) }))].map((a) => `${a.teamSlug} ${a.athleteId}`)).size,
    );
    expect(view.counts.jvWithClub).toBe(new Set(file.jvAffiliations.map((a) => `${a.teamSlug} ${a.athleteId}`)).size);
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

  it('never names, links or anchors a school with nobody listed', () => {
    const listedSlugs = new Set(view.regions.flatMap((r) => r.leagues).flatMap((l) => l.schools.map((s) => s.slug)));
    const unlisted = TEAMS.filter((t) => !listedSlugs.has(t.slug));
    expect(unlisted.length).toBeGreaterThan(0);
    for (const t of unlisted) {
      expect(html, t.slug).not.toContain(`id="${t.slug}"`);
      expect(html, t.slug).not.toContain(`/teams/${t.slug}"`);
      expect(html, t.slug).not.toContain(`/teams/${t.slug}#`);
    }
    expect(textOf(html)).not.toMatch(/nothing found|no recruiting profile, club or commitment found|no varsity roster/i);
    // Nor by name: never a text of its own (a heading, a list), and no league membership note, each of
    // which names or counts all its league's schools. Matched as whole text, since a school's name can
    // be a player's first name (Marina), and skipped inside a listed school's (Carmel in Mt. Carmel).
    const listedNames = TEAMS.filter((t) => listedSlugs.has(t.slug)).map((t) => t.name);
    for (const t of unlisted.filter((u) => !listedNames.some((n) => n.includes(u.name))))
      expect(html, t.name).not.toMatch(new RegExp(`>[^<]*\\b${t.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b(?! [A-Z])[^<]*<`));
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

describe('the pages that link /recruiting', () => {
  it('a team page with a listed player links its school’s block; one with none does not', async () => {
    const schools = view.regions.flatMap((r) => r.leagues).flatMap((l) => l.schools);
    const withRows = schools[0];
    expect(await renderTeam(withRows.slug)).toContain(`href="/recruiting#${withRows.slug}"`);
    // A school whose only rows are its own list's (MaxPreps lists nobody) links it too.
    const listOnly = schools.filter((s) => s.rows.every((r) => r.key.startsWith('listed-')));
    expect(listOnly.length).toBeGreaterThan(0);
    for (const s of listOnly) expect(await renderTeam(s.slug), s.slug).toContain(`href="/recruiting#${s.slug}"`);
    const listedSlugs = new Set(schools.map((s) => s.slug));
    const without = TEAMS.find((t) => !listedSlugs.has(t.slug))!;
    expect(await renderTeam(without.slug)).not.toContain('href="/recruiting');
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
