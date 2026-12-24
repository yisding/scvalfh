/**
 * Every team page of the build this run checks (./sport.ts: the refresh's own sport, field hockey in a full run), over
 * the committed rosters, stats and curated files: the route renders for every registry team
 * (app/teams/[slug]/page.tsx), and its roster section (src/site/features/teams/roster-view.ts and TeamRoster.tsx) says
 * exactly what the merged roster holds, whatever the sources posted. Each page is rendered once.
 *
 * What the section's lines read like, on built views, is tests/site/features/teams/roster-view.test.ts; a curated row that no longer
 * matches a roster is `pnpm roster-drift`'s to report, not this file's.
 */

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeAll, describe, expect, it } from 'vitest';

import TeamPage from '../../app/teams/[slug]/page';
import { clubTeamWords } from '../../src/site/shared/players/club-lines';
import TeamRoster from '../../src/site/features/teams/TeamRoster';
import { buildRosterView, type RosterView } from '../../src/site/features/teams/roster-view';
import { seasonPage } from '../../src/site/features/teams/roster-pages';
import { profileLinks } from '../../src/site/shared/players/profile-links';
import { LEAGUE_IDS } from '../../src/catalog/leagues/leagues';
import { getPlayerClubs } from '../../src/store/clubs/clubs';
import { getPlayerStats } from '../../src/store/players/player-stats';
import { reporterPost } from '../../src/domain/clubs/reporter-posts';
import { getEnrichedTeamRoster } from '../../src/store/players/rosters';
import { type MergedPlayer } from '../../src/domain/players/roster-row';
import { HAS_RECRUITING, LISTS_PLAYERS } from '../../src/catalog/sports/features';
import { TEAMS, teamsInLeague } from '../../src/catalog/teams/teams';
import { SCVAL_ONLY_CLAIM } from '../../scripts/checks/lib/copy/league-claims';

const views: Array<{ slug: string; view: RosterView }> = TEAMS.map((t) => ({ slug: t.slug, view: buildRosterView(t.slug)! }));
const mergedOf = (slug: string) => getEnrichedTeamRoster(slug as never)!;
const escaped = (text: string) => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;');

/** Each team's page and its roster section alone, rendered once. */
const pages = new Map<string, string>();
const sections = new Map<string, string>();

beforeAll(async () => {
  for (const { slug, view } of views) {
    pages.set(slug, renderToStaticMarkup(await TeamPage({ params: Promise.resolve({ slug }) } as never)));
    if (view) sections.set(slug, renderToStaticMarkup(createElement(TeamRoster, { view })));
  }
}, 600_000);

describe('the roster view of every team (src/site/features/teams/roster-view.ts)', () => {
  it('builds a view for every team of every league, saying which list its rows are read from', () => {
    for (const id of LEAGUE_IDS) {
      for (const t of teamsInLeague(id)) expect(buildRosterView(t.slug), `${id} / ${t.slug}`).not.toBeNull();
    }
    for (const { slug, view } of views) {
      const merged = mergedOf(slug);
      expect(view.status, slug).toBe(merged.status);
      expect(view.record, slug).toBe(merged.record);
      // No list of record, no rows: MaxPreps lists nobody (or its read failed, or has not run) and no school list is known.
      expect(view.rows.length === 0, slug).toBe(view.record === null);
      // A squad read from its school's own list says when that list was read; no other squad does.
      expect(view.schoolListAsOf === null, slug).toBe(view.record !== 'school');
      if (view.status === 'pending') expect(view.asOf, slug).toBeNull();
    }
  });

  it('lists the varsity squad’s rows, and prints only facts somebody published, in words', () => {
    for (const { slug, view } of views) {
      const merged = mergedOf(slug);
      expect(merged.players.every((p) => p.level === 'varsity'), slug).toBe(true);
      expect(view.jvLeftOut, slug).toBe(merged.jvLeftOut);
      // By the row's key: a player the list names twice under two careers is one row, with what either gives.
      const byKey = new Map<string, MergedPlayer>(merged.players.map((p) => [p.key, p]));
      expect([...view.rows.map((r) => r.key)].sort(), slug).toEqual([...byKey.keys()].sort());
      for (const row of view.rows) {
        const p = byKey.get(row.key)!;
        const at = `${slug} / ${row.name}`;
        expect(row.facts.length, at).toBe((p.grade !== null ? 1 : 0) + (p.positions.length ? 1 : 0) + (p.height !== null ? 1 : 0));
        expect(row.jersey?.text ?? null, at).toBe(p.jersey);
        for (const f of row.facts) expect(f.text, at).not.toMatch(/^(null|undefined|)$/);
      }
      // The number column is dropped only when no listed player has a number.
      expect(view.showNumbers, slug).toBe(view.rows.some((r) => r.jersey !== null));
      // Every recorded disagreement is published.
      expect(view.conflicts.length, slug).toBe(merged.players.reduce((n, p) => n + p.conflicts.length, 0));
    }
  });

  it('marks exactly the values that came from somewhere other than the squad’s list of record, and links their pages', () => {
    for (const { slug, view } of views) {
      const merged = mergedOf(slug);
      const byKey = new Map(merged.players.map((p) => [p.key, p]));
      for (const row of view.rows) {
        const p = byKey.get(row.key)!;
        const grade = row.facts.find((f) => /^(Freshman|Sophomore|Junior|Senior)$/.test(f.text));
        if (grade) expect(grade.elsewhere, `${slug} / ${row.name}`).toBe(p.provenance.grade !== 'list');
        if (row.jersey) expect(row.jersey.elsewhere, `${slug} / ${row.name}`).toBe(p.provenance.jersey !== 'list');
        expect(row.nameElsewhere, `${slug} / ${row.name}`).toBe(p.provenance.name !== null && p.provenance.name !== 'list');
      }
      // A list put together here has no one page behind it: each name is marked, and links the page that places her. Not
      // so an official name that page spells otherwise (`listedAs`): it is the registry's own word, and cites a page
      // only where another spells it so (`from.name`, src/domain/players/team-rosters-schema.ts).
      if (view.record === 'school' && view.otherRosters.status === 'listed' && view.otherRosters.assembledHere === true) {
        for (const row of view.rows) {
          if (byKey.get(row.key)!.listedAs === null) expect(row.nameElsewhere, `${slug} / ${row.name}`).toBe(true);
        }
      }
      expect(view.hasElsewhere, slug).toBe(view.rows.some((r) => r.nameElsewhere || r.jersey?.elsewhere || r.facts.some((f) => f.elsewhere)));

      // The sources: each page once; an earlier season's roster page named as what it is.
      const urls = view.sources.map((s) => s.url);
      expect(new Set(urls).size, slug).toBe(urls.length);
      for (const s of view.sources) {
        expect(s.url, slug).toMatch(/^https?:\/\//);
        if (seasonPage(s.url)) expect(s.label, `${slug} ${s.url}`).toMatch(/^MaxPreps 20\d\d-\d\d (JV )?roster: /);
        // A reporter's post says whose it is (src/domain/clubs/reporter-posts.ts).
        const reporter = reporterPost(s.url);
        if (reporter) expect(s.label, `${slug} ${s.url}`).toContain(`${reporter.name} (${reporter.outlet}) on X`);
      }
      const linked = new Set(urls);
      const hosts = new Set(urls.map((url) => new URL(url).hostname));
      for (const p of merged.players) {
        for (const tag of Object.values(p.provenance)) {
          // The list of record's own values are unmarked; a school list no public page carries has no page to link.
          if (tag === null || tag === 'list' || tag.source === null) continue;
          // Either the exact page, or (for a run of per-player profiles) that site's roster page.
          expect(linked.has(tag.source) || hosts.has(new URL(tag.source).hostname), `${slug} / ${p.fullName}: ${tag.source}`).toBe(true);
          // A MaxPreps page backs values its roster page lacks; a list put together here links the page placing each name.
          if (tag.kind.startsWith('maxpreps-') || tag.kind === 'placement') expect(linked.has(tag.source), `${slug} / ${p.fullName}: ${tag.source}`).toBe(true);
        }
      }
      for (const c of merged.coaches) expect(linked.has(c.source), `${slug} coach ${c.name}`).toBe(true);
    }
  });

  it('gives every row its own player’s pages and clubs, and nobody else’s', () => {
    const isMaxPreps = (x: { label: string }) => x.label === 'MaxPreps profile';
    const asSet = (lists: string[][]) => lists.map((l) => l.join(' ')).sort();
    for (const { slug, view } of views) {
      const players = mergedOf(slug).players;
      // By name, each name's rows against its players as a set: the list can name one player twice under one career.
      // A row shows one page a site and sport, her primary (profileLinks); the others stay unshown.
      const merged = new Map<string, string[][]>();
      for (const p of players) merged.set(p.shownName, [...(merged.get(p.shownName) ?? []), profileLinks(p.profiles).map((x) => x.url).sort()]);
      const shown = new Map<string, string[][]>();
      for (const row of view.rows) shown.set(row.name, [...(shown.get(row.name) ?? []), row.profiles.map((x) => x.url).sort()]);
      for (const [name, lists] of shown) {
        for (const l of asSet(lists)) expect(asSet(merged.get(name)!), `${slug} / ${name}`).toContain(l);
        expect(lists.length, `${slug} / ${name}`).toBeLessThanOrEqual(merged.get(name)!.length);
      }
      expect(view.profilePlatforms.length > 0, slug).toBe(view.rows.some((r) => r.profiles.some((x) => !isMaxPreps(x))));
      expect(view.hasClaimedMaxPreps, slug).toBe(view.rows.some((r) => r.profiles.some(isMaxPreps)));
      expect(new Set(view.profilePlatforms).size, slug).toBe(view.profilePlatforms.length);

      // The clubs: current, then listed, then earlier, each linking the club's page on this site.
      for (const row of view.rows) {
        const p = players.find((x) => x.key === row.key)!;
        const ties = p.playerId === null ? [] : getPlayerClubs(slug as never, p.playerId);
        const at = `${slug} / ${row.name}`;
        expect(row.clubs.flatMap((g) => g.clubs.map((c) => `${g.status} ${c.slug}`)).sort(), at).toEqual(ties.map((a) => `${a.status} ${a.club}`).sort());
        expect(row.clubs.map((g) => g.status), at).toEqual((['current', 'unknown', 'past'] as const).filter((s) => ties.some((a) => a.status === s)));
        for (const g of row.clubs) {
          for (const c of g.clubs) {
            expect(c.href, at).toBe(`/clubs/${c.slug}`);
            expect(c.team, `${at} / ${c.slug}`).toBe(clubTeamWords(ties.find((a) => a.club === c.slug && a.status === g.status)!));
          }
        }
      }
      expect(view.hasClubs, slug).toBe(view.rows.some((r) => r.clubs.length > 0));
      expect(view.hasListedClub, slug).toBe(view.rows.some((r) => r.clubs.some((g) => g.status === 'unknown')));
    }
  });
});

describe('the team page of every team (app/teams/[slug]/page.tsx)', () => {
  it('renders Player stats then Roster, once each, and never calls another league’s data "SCVAL only"', () => {
    for (const team of TEAMS) {
      const html = pages.get(team.slug)!;
      const stats = [...html.matchAll(/<section[^>]*\bid="player-stats"/g)];
      const roster = [...html.matchAll(/<section[^>]*\bid="roster"/g)];
      expect(html, team.slug).not.toMatch(SCVAL_ONLY_CLAIM);
      // A build that lists no players (src/catalog/sports/features.ts LISTS_PLAYERS) has neither section on any page.
      expect([stats.length, roster.length], team.slug).toEqual(LISTS_PLAYERS ? [1, 1] : [0, 0]);
      if (!LISTS_PLAYERS) continue;
      expect(stats[0].index!, team.slug).toBeLessThan(roster[0].index!);
      // Where the site has club pages, every roster section links them (DESIGN §17.4), an empty roster's included.
      if (HAS_RECRUITING) expect(html.slice(roster[0].index!), team.slug).toMatch(/<a [^>]*href="\/clubs"[^>]*>/);
    }
  });

  it('prints every listed player, a † only where a value came from elsewhere, and no raw nulls', () => {
    for (const { slug, view } of views) {
      const html = sections.get(slug)!;
      for (const row of view.rows) expect(html, `${slug} / ${row.name}`).toContain(escaped(row.name));
      expect(html.includes('†'), slug).toBe(view.hasElsewhere);
      expect(html, slug).not.toMatch(/>(null|undefined)</);
      for (const c of view.coaches) expect(html, `${slug} ${c.name}`).toContain(escaped(c.name));
    }
  });

  it('says honestly what a team without a roster or stats has', () => {
    for (const { slug, view } of views) {
      const html = sections.get(slug)!;
      // A team the list of record names nobody for says what other sources showed, or that none were checked.
      if (view.status === 'empty') {
        expect(html, slug).toContain('MaxPreps lists no players for');
        expect(html.includes('No other public source we checked'), slug).toBe(view.otherRosters.status === 'none');
      }
      if (view.status === 'pending') expect(html, slug).toContain('has not been collected yet');
    }
    for (const team of getPlayerStats().teams.filter((t) => t.status === 'none')) {
      // ONE plain line under the section's heading; the section itself never vanishes.
      const html = pages.get(team.slug)!;
      const at = html.search(/<section[^>]*\bid="player-stats"/);
      expect(html.slice(at, html.indexOf('</section>', at)), team.slug).toContain('No stats reported');
    }
  });
});
