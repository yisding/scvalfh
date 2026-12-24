/**
 * The links from the school's side, in the volleyball build (DESIGN §17.4, §17.8; docs/design/club-season-plan.md,
 * "Ready to build", item 7), rendered from the committed files:
 *
 *   - a club line on a school's team page (varsity and JV rows) and on /recruiting links the team's page for each team
 *     the join gives that player in that tie's club, and no other: every link is a page `teamParams` lists, the link's
 *     text says its season, a tie with no such team keeps a plain club line;
 *   - the summary above the roster's footnote counts each player once on every line she is on, its counts equal the
 *     rows' links, its lines are the join's, it comes before the footnote, and its text is names and counts only;
 *   - a team whose club record is another club's or none has no link (the event file is altered in memory to make one);
 *   - no title or description names a player;
 *   - with the switch off, or in another build, nothing new is rendered.
 *
 * Structural: no count of the files is pinned. The oracle is the join (src/domain/clubs/club-teams.ts `byPlayer`) over
 * the ties the pages list, computed here from the loaders, not from the code under test
 * (src/site/shared/players/school-club-teams.ts, src/domain/clubs/club-team-summary.ts).
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { restoreBuild, stubBuild } from '../../../support/home-build';
import { Clubs } from '../../../../src/site/shared/players/RecruitingLines';
import { decodeEntities, stripTags } from '../../../support/html-text';

const TEAM_LINK = /<a [^>]*href="(\/clubs\/[^/"#]+\/(\d{4}-\d{2})\/[^/"#]+)"[^>]*>(.*?)<\/a>/g;
const escape = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;');
const SEASON_TEXT = /^(\d{4}-\d{2}): (.+)$/;
const text = (html: string) => decodeEntities(stripTags(html)).replace(/\s+/g, ' ').trim();
/** A link's own words: its tags drop out without a space, so the aria-hidden brackets stay against the words. */
const linkText = (html: string) => decodeEntities(stripTags(html, '')).replace(/\s+/g, ' ').trim();
/**
 * The accessible name of a link's markup: aria-hidden spans drop out, sr-only ones stay (so the season must be in what
 * is kept).
 */
const accessibleName = (raw: string) => linkText(raw.replace(/<span aria-hidden="true"[^>]*>[^<]*<\/span>/g, ''));
/** What a sighted reader sees of a link: the sr-only spans drop out. */
const visibleName = (raw: string) => linkText(raw.replace(/<span class="sr-only">[^<]*<\/span>/g, ''));
/** The summary's section in a team page's markup, or '' when it has none. */
const summarySection = (html: string) => {
  const start = html.indexOf('<section aria-labelledby="club-team-summary"');
  return start < 0 ? '' : html.slice(start, html.indexOf('</section>', start) + '</section>'.length);
};
const links = (html: string) => [...html.matchAll(TEAM_LINK)].map((m) => ({ href: m[1], season: m[2], text: linkText(m[3]), raw: m[3] }));

type RosterRow = import('../../../../src/site/features/teams/roster-view').RosterRow;
type ClubGroups = import('../../../../src/site/shared/players/club-lines').RosterClubGroup[];
type Summary = import('../../../../src/domain/clubs/club-team-summary').SummaryGroup[];

interface SchoolPage {
  slug: string;
  html: string;
  title: string;
  description: string;
  rows: RosterRow[];
  jvRows: { key: string; name: string; clubs: ClubGroups }[];
  summary: Summary | undefined;
}

describe('the school’s side of the club teams in the volleyball build', () => {
  let rules: typeof import('../../../../scripts/checks/lib/copy/other-sport-words');
  let join: import('../../../../src/domain/clubs/club-teams').ClubTeamJoin;
  let madeTeamPages: Set<string>;
  let teamName: Map<string, string>;
  let ties: { varsity: readonly import('../../../../src/domain/clubs/clubs-schema').ClubAffiliation[]; jv: readonly import('../../../../src/domain/clubs/clubs-schema').ClubAffiliation[] };
  let rowKeyOf: (a: import('../../../../src/domain/clubs/clubs-schema').ClubAffiliation) => string;
  const pages: SchoolPage[] = [];
  let recruiting: { html: string; schools: { slug: string; rows: import('../../../../src/site/features/recruiting/recruiting-view').RecruitingRow[]; list: string }[]; title: string; description: string };

  beforeAll(async () => {
    stubBuild('volleyball');
    rules = await import('../../../../scripts/checks/lib/copy/other-sport-words');
    const { teamParams } = await import('../../../../src/site/features/club-season/league/entries');
    const teamPage = await import('../../../../app/teams/[slug]/page');
    const recruitingPage = await import('../../../../app/recruiting/page');
    const { buildRosterView } = await import('../../../../src/site/features/teams/roster-view');
    const { buildTeamJvRosterView } = await import('../../../../src/site/features/levels/level-roster-view');
    const { buildRecruitingView } = await import('../../../../src/site/features/recruiting/recruiting-view');
    const RecruitingList = (await import('../../../../src/site/features/recruiting/RecruitingList')).default;
    const { joinClubTeams } = await import('../../../../src/domain/clubs/club-teams');
    const clubs = await import('../../../../src/store/clubs/clubs');
    const { ncvaEvents } = await import('../../../../src/store/club-season/ncva');
    const { getTeamSlugs } = await import('../../../../src/store/season/teams');

    ties = { varsity: clubs.getVarsityClubAffiliations(), jv: clubs.getJvClubAffiliations() };
    join = joinClubTeams(ncvaEvents(), [...ties.varsity, ...ties.jv]);
    madeTeamPages = new Set(teamParams().map((p) => `/clubs/${p.slug}/${p.season}/${p.team}`));
    // The page's own title rule: the code (or row id) is added when a club-mate of the season has the same name.
    teamName = new Map(
      ncvaEvents().flatMap((e) =>
        e.file.teams.map((t) => {
          const twin = e.file.teams.some((o) => o.slug !== t.slug && o.clubSlug === t.clubSlug && o.name === t.name);
          return [`${e.season}/${t.slug}`, twin ? `${t.name} (${t.code ?? `row ${t.rows[0].id}`})` : t.name] as const;
        }),
      ),
    );
    rowKeyOf = (a) => clubs.getAffiliatedPlayer(a).key;

    for (const slug of getTeamSlugs()) {
      const roster = buildRosterView(slug)!;
      const jv = buildTeamJvRosterView(slug);
      const meta = await teamPage.generateMetadata({ params: Promise.resolve({ slug }) } as never);
      pages.push({
        slug,
        html: renderToStaticMarkup(await teamPage.default({ params: Promise.resolve({ slug }) } as never)),
        title: String(meta.title),
        description: String(meta.description),
        rows: roster.rows,
        jvRows: jv?.rows ?? [],
        summary: roster.clubTeams,
      });
    }
    const view = buildRecruitingView();
    recruiting = {
      html: renderToStaticMarkup(createElement(recruitingPage.default)),
      schools: view.regions.flatMap((r) => r.leagues.flatMap((l) => l.schools.map((s) => ({ slug: s.slug, rows: s.rows, list: renderToStaticMarkup(createElement(RecruitingList, { rows: s.rows })) })))),
      title: String(recruitingPage.metadata.title),
      description: String(recruitingPage.metadata.description),
    };
  }, 900_000);

  afterAll(restoreBuild);

  /**
   * What the join says a tie's club line links: the teams of the player's links in the tie's club, the club agreeing.
   */
  const expectedTeams = (a: import('../../../../src/domain/clubs/clubs-schema').ClubAffiliation) =>
    (join.byPlayer.get(a.playerId) ?? [])
      .filter((l) => l.tieClub === a.club && l.clubAgrees && l.clubSlug === a.club)
      .map((l) => `/clubs/${l.clubSlug}/${l.season}/${l.teamSlug}`);

  const clubEntry = (clubs: ClubGroups, slug: string) => clubs.flatMap((g) => g.clubs).find((c) => c.slug === slug);

  it('links, on every club line, the teams the join gives that player in that tie’s club, and only those', () => {
    let tiesWithTeam = 0;
    let tiesWithout = 0;
    for (const [kind, list] of [['varsity', ties.varsity], ['jv', ties.jv]] as const) {
      for (const a of list) {
        const page = pages.find((p) => p.slug === a.teamSlug)!;
        const row = kind === 'varsity' ? page.rows.find((r) => r.key === rowKeyOf(a)) : page.jvRows.find((r) => r.key === rowKeyOf(a));
        // A JV tie whose player the varsity list also names is a varsity row's: the JV list leaves her out.
        if (row === undefined) continue;
        const entry = clubEntry(row.clubs, a.club);
        expect(entry, `${a.teamSlug} ${a.playerId} ${a.club}`).toBeDefined();
        const expected = expectedTeams(a);
        const got = (entry!.teamLinks ?? []).map((t) => t.href);
        expect(new Set(got), `${a.teamSlug} ${a.playerId} ${a.club}`).toEqual(new Set(expected));
        expect(got.length, 'one link per team').toBe(new Set(got).size);
        for (const t of entry!.teamLinks ?? []) {
          expect(madeTeamPages.has(t.href), t.href).toBe(true);
          expect(t.name).toBe(teamName.get(`${t.season}/${t.teamSlug}`));
        }
        // The club line is what it was: the club's own link is still there.
        expect(entry!.href).toBe(`/clubs/${a.club}`);
        if (expected.length > 0) tiesWithTeam += 1;
        else {
          tiesWithout += 1;
          expect('teamLinks' in entry!, 'a tie with no team keeps the line it had').toBe(false);
        }
      }
    }
    expect(tiesWithTeam).toBeGreaterThan(0);
    expect(tiesWithout).toBeGreaterThan(0);
  });

  it('tells two club-mates of one name apart by their codes, as the team pages are titled', () => {
    const twins = [...teamName.values()].filter((n) => /\([A-Z0-9]+\)$/.test(n));
    expect(twins.length).toBeGreaterThan(0);
    const shown = pages.flatMap((p) => links(p.html).map((l) => l.text));
    // A twin a club line links is printed with its code, never bare (the committed ties link none today: the next test
    // makes one).
    for (const t of shown) for (const bare of new Set(twins.map((n) => n.replace(/ \([A-Z0-9]+\)$/, '')))) expect(t.endsWith(`: ${bare})`), t).toBe(false);
  });

  it('prints each row’s team links on the school’s team page, each saying its season', () => {
    let printed = 0;
    for (const p of pages) {
      const all = links(p.html);
      for (const l of all) expect(madeTeamPages.has(l.href), `${p.slug} → ${l.href}`).toBe(true);
      for (const r of p.rows) {
        const want = r.clubs.flatMap((g) => g.clubs.flatMap((c) => c.teamLinks ?? []));
        const anchor = r.anchor;
        if (want.length === 0) continue;
        expect(anchor, `${p.slug} ${r.name} has an anchor`).not.toBeNull();
        const start = p.html.indexOf(`id="${anchor}"`);
        const chunk = p.html.slice(start, p.html.indexOf('</li>', start));
        const got = links(chunk);
        expect(got.map((l) => l.href), `${p.slug} ${r.name}`).toEqual(want.map((t) => t.href));
        for (const [i, l] of got.entries()) {
          expect(accessibleName(l.raw), `${p.slug} ${r.name}`).toBe(`${r.name}’s club team in ${want[i].season}: ${want[i].name}`);
          expect(l.season).toBe(want[i].season);
          // The visible words, without the screen-reader prefix, lead with the season.
          expect(visibleName(l.raw)).toMatch(SEASON_TEXT);
          expect(visibleName(l.raw)).toBe(`${want[i].season}: ${want[i].name}`);
          printed += 1;
        }
        // Each club's own link is still on the line, to /clubs/<slug>.
        for (const c of r.clubs.flatMap((g) => g.clubs)) expect(chunk, `${p.slug} ${r.name}`).toContain(`href="${c.href}"`);
      }
      // The JV roster's club lines take the links too.
      for (const r of p.jvRows) {
        for (const t of r.clubs.flatMap((g) => g.clubs.flatMap((c) => c.teamLinks ?? []))) {
          expect(p.html, `${p.slug} JV ${r.name}`).toContain(`href="${t.href}"`);
          printed += 1;
        }
      }
    }
    expect(printed).toBeGreaterThan(0);
  });

  /**
   * What a club line reads as, built from its groups alone: the words, the brackets, the commas and the dot between
   * groups.
   */
  const expectedLine = (clubs: ClubGroups) =>
    clubs
      .map(
        (g, i) =>
          `${g.label}: ` +
          g.clubs
            .map((c, j) => {
              const name = c.name + (c.teamLinks ?? []).map((t) => ` (${t.season}: ${t.name})`).join('');
              return name + (j < g.clubs.length - 1 ? ',' : i < clubs.length - 1 ? ' ·' : '');
            })
            .join(' '),
      )
      .join(' ');

  it('reads each club line with its brackets, commas and dots in place, and carries no hover title beside a team link', () => {
    let lines = 0;
    let titled = 0;
    for (const p of pages) {
      for (const r of [...p.rows, ...p.jvRows]) {
        if (!r.clubs.some((g) => g.clubs.some((c) => c.teamLinks))) continue;
        const html = renderToStaticMarkup(createElement(Clubs, { row: r as never }));
        expect(visibleName(html), `${p.slug} ${r.name}`).toBe(expectedLine(r.clubs));
        lines += 1;
        if (p.rows.includes(r as RosterRow)) expect(p.html, `${p.slug} ${r.name}`).toContain(html);
        // The club's own link: a hover title (the tie's own words for its team) only where no team link says the
        // season.
        for (const c of r.clubs.flatMap((g) => g.clubs)) {
          const tag = html.match(new RegExp(`<a [^>]*href="${c.href}"[^>]*>`))![0];
          if (c.teamLinks) expect(tag, `${p.slug} ${r.name} ${c.slug}`).not.toContain('title=');
          else if (c.team !== null) {
            expect(tag, `${p.slug} ${r.name} ${c.slug}`).toContain(`title="${escape(c.team)}"`);
            titled += 1;
          }
        }
      }
    }
    expect(lines).toBeGreaterThan(0);
    // Control: a club line with no team link keeps its hover title.
    for (const p of pages) for (const r of p.rows) {
      for (const c of r.clubs.flatMap((g) => g.clubs)) {
        if (c.teamLinks || c.team === null) continue;
        expect(renderToStaticMarkup(createElement(Clubs, { row: r as never })), `${p.slug} ${r.name}`).toContain(`title="${escape(c.team)}"`);
        titled += 1;
      }
    }
    expect(titled).toBeGreaterThan(0);
  });

  it('prints the same links on /recruiting, row by row', () => {
    let rowsWithTeams = 0;
    const all = links(recruiting.html);
    for (const l of all) expect(madeTeamPages.has(l.href), l.href).toBe(true);
    for (const s of recruiting.schools) {
      expect(recruiting.html, s.slug).toContain(s.list);
      const items = s.list.split('<li ').slice(1);
      expect(items).toHaveLength(s.rows.length);
      for (const [i, row] of s.rows.entries()) {
        const want = row.clubs.flatMap((g) => g.clubs.flatMap((c) => c.teamLinks ?? []));
        const got = links(items[i]);
        expect(got.map((l) => l.href), `${s.slug} ${row.name}`).toEqual(want.map((t) => t.href));
        for (const [k, l] of got.entries()) expect(accessibleName(l.raw)).toBe(`${row.name}’s club team in ${want[k].season}: ${want[k].name}`);
        if (want.length > 0) rowsWithTeams += 1;
      }
    }
    expect(rowsWithTeams).toBeGreaterThan(0);
    // The page carries no summary: the roster's footnote is on the team page.
    expect(recruiting.html).not.toContain('data-club-team-group');
  });

  /**
   * The summary the join gives: per team page, the school's distinct varsity players with a tie in the team's club
   * citing it.
   */
  function expectedSummary(slug: string) {
    const teams = new Map<string, Set<string>>();
    const noTeam = new Map<string, Set<string>>();
    for (const a of ties.varsity.filter((x) => x.teamSlug === slug)) {
      const player = rowKeyOf(a);
      const mine = expectedTeams(a);
      for (const href of mine) teams.set(href, (teams.get(href) ?? new Set()).add(player));
      if (mine.length === 0 && a.status === 'current') noTeam.set(a.club, (noTeam.get(a.club) ?? new Set()).add(player));
    }
    return { teams, noTeam };
  }

  it('summarises each roster’s players by club team: the join’s teams, each player once a line, counts equal the rows’ links', () => {
    let printed = 0;
    for (const p of pages) {
      const { teams, noTeam } = expectedSummary(p.slug);
      if (teams.size === 0) {
        expect(p.summary, p.slug).toBeUndefined();
        expect(p.html, p.slug).not.toContain('data-club-team-group');
        continue;
      }
      expect(p.summary, p.slug).toBeDefined();
      printed += 1;
      const gotTeams = new Map<string, number>();
      const gotNo = new Map<string, number>();
      for (const g of p.summary!) {
        for (const line of g.lines) {
          expect(new Set(line.rows).size, `${p.slug} ${line.label}: a player once`).toBe(line.rows.length);
          expect(line.count).toBe(line.rows.length);
          if (g.season === null) gotNo.set(line.href, line.count);
          else {
            gotTeams.set(line.href, line.count);
            expect(line.href, 'the line is of its group’s season').toContain(`/${g.season}/`);
            expect(g.heading).toBe(`${g.season} teams`);
          }
          // Its rows are rows of this roster, and each links the line's team.
          for (const key of line.rows) {
            const row = p.rows.find((r) => r.key === key)!;
            expect(row, `${p.slug} ${key}`).toBeDefined();
            const has = row.clubs.flatMap((gr) => gr.clubs.flatMap((c) => (g.season === null ? [{ href: c.href }] : (c.teamLinks ?? []))));
            expect(has.map((t) => t.href), `${p.slug} ${key} ${line.href}`).toContain(line.href);
          }
        }
      }
      expect(gotTeams, p.slug).toEqual(new Map([...teams].map(([href, who]) => [href, who.size])));
      expect(gotNo, p.slug).toEqual(new Map([...noTeam].map(([club, who]) => [`/clubs/${club}`, who.size])));

      // Counts equal the rows' links: every row link of a team is a count on its line.
      const rowLinks = new Map<string, Set<string>>();
      for (const r of p.rows) for (const t of r.clubs.flatMap((gr) => gr.clubs.flatMap((c) => c.teamLinks ?? []))) rowLinks.set(t.href, (rowLinks.get(t.href) ?? new Set()).add(r.key));
      expect(new Map([...rowLinks].map(([h, who]) => [h, who.size])), p.slug).toEqual(gotTeams);

      // On the page: after the legend, which stays directly under the roster's list; its section holds its words and
      // nothing else.
      const region = summarySection(p.html);
      expect(region, p.slug).not.toBe('');
      const legendAt = p.html.search(/<\/ul><p class="sx-note">From (MaxPreps|the school)/);
      const sectionAt = p.html.indexOf('</p><section aria-labelledby="club-team-summary"');
      expect(legendAt, `${p.slug}: the legend directly under the list`).toBeGreaterThan(-1);
      expect(sectionAt, `${p.slug}: the summary directly after the legend`).toBeGreaterThan(legendAt);
      expect(p.html.slice(legendAt, sectionAt), `${p.slug}: nothing between them but the legend`).not.toMatch(/<(h[1-6]|section|ul|li)[ >]/);
      const expectedText = `Players by club team ${p.summary!.map((g) => `${g.heading} ${g.lines.map((l) => `${l.label} ${l.count} ${l.count === 1 ? 'player' : 'players'}`).join(' ')}`).join(' ')}`;
      expect(text(region), p.slug).toBe(expectedText);
      // Each line links its page, a team's or the club's, which the build makes.
      for (const g of p.summary!) {
        for (const line of g.lines) {
          expect(region).toContain(`href="${line.href}"`);
          if (g.season !== null) expect(madeTeamPages.has(line.href), line.href).toBe(true);
          else expect(line.href).toMatch(/^\/clubs\/[^/]+$/);
        }
      }
      // The summary is on a roster's page once.
      expect(p.html.split('Players by club team')).toHaveLength(2);
    }
    expect(printed).toBeGreaterThan(0);
  });

  it('names no player in a title or a description, and no coach or official in the summary', () => {
    let named = 0;
    for (const p of pages) {
      for (const r of [...p.rows, ...p.jvRows]) {
        if (!r.clubs.some((g) => g.clubs.some((c) => c.teamLinks))) continue;
        named += 1;
        expect(p.title).not.toContain(r.name);
        expect(p.description).not.toContain(r.name);
        expect(recruiting.title).not.toContain(r.name);
        expect(recruiting.description).not.toContain(r.name);
      }
      if (p.summary) expect(text(summarySection(p.html)), p.slug).not.toMatch(/\b(coach|coaches|referee|officials?|staff|director)\b/i);
    }
    expect(named).toBeGreaterThan(0);
  });

  it('passes the volleyball copy rule on the summary and the team links', () => {
    const properNouns = [...teamName.values()];
    let checked = 0;
    for (const p of pages) {
      const mine = [...(p.summary ? [text(summarySection(p.html))] : []), ...links(p.html).map((l) => l.text)];
      for (const t of mine) {
        expect(rules.noTiesSportClaims(t, properNouns), `${p.slug}: ${t}`).toEqual([]);
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(0);
  });
});

describe('a team with no page of its own gets no link', () => {
  afterAll(() => {
    vi.doUnmock('../../../../src/store/club-season/ncva');
    restoreBuild();
  });

  /**
   * Every tie that cites a kept team of the committed file, and the event file with that team's club record changed.
   */
  async function withTeamClub(change: (clubSlug: string | null) => string | null) {
    stubBuild('volleyball');
    const real = await import('../../../../src/store/club-season/ncva');
    const entries = real.ncvaEvents();
    const altered = entries.map((e) => ({ ...e, file: { ...e.file, teams: e.file.teams.map((t) => ({ ...t, clubSlug: change(t.clubSlug) })) } }));
    vi.doMock('../../../../src/store/club-season/ncva', async (original) => ({ ...(await original<typeof import('../../../../src/store/club-season/ncva')>()), ncvaEvents: () => altered }));
    vi.resetModules();
    const { clubTeamRefs } = await import('../../../../src/site/shared/players/school-club-teams');
    const clubs = await import('../../../../src/store/clubs/clubs');
    return { clubTeamRefs, ties: [...clubs.getVarsityClubAffiliations(), ...clubs.getJvClubAffiliations()] };
  }

  it('links a cited team, as a control, when its club is the tie’s', async () => {
    const { clubTeamRefs, ties } = await withTeamClub((c) => c);
    expect(ties.filter((a) => clubTeamRefs(a).length > 0).length).toBeGreaterThan(0);
  });

  it('gives a tie no link when the team’s club record is another club’s', async () => {
    const { clubTeamRefs, ties } = await withTeamClub((c) => (c === null ? null : `${c}-other`));
    for (const a of ties) expect(clubTeamRefs(a), `${a.teamSlug} ${a.playerId} ${a.club}`).toEqual([]);
  });

  it('gives a tie no link when the team has no club record', async () => {
    const { clubTeamRefs, ties } = await withTeamClub(() => null);
    for (const a of ties) expect(clubTeamRefs(a), `${a.teamSlug} ${a.playerId} ${a.club}`).toEqual([]);
  });
});

describe('a team in two events of one season is one link and one count', () => {
  afterAll(() => {
    vi.doUnmock('../../../../src/store/club-season/ncva');
    vi.doUnmock('../../../../src/store/clubs/clubs');
    restoreBuild();
  });

  it('gives a player whose ties cite the team’s row in each event one link, and counts her once', async () => {
    stubBuild('volleyball');
    const real = await import('../../../../src/store/club-season/ncva');
    const realClubs = await import('../../../../src/store/clubs/clubs');
    const { rosterTeamId } = await import('../../../../src/domain/clubs/tm2-roster-address');
    const OFFSET = 10_000_000;
    const [first] = real.ncvaEvents();
    // A real tie that cites a team of the file, given a second source: the same team's row in the second event.
    const cites = (a: import('../../../../src/domain/clubs/clubs-schema').ClubAffiliation) => a.sources.find((s) => s.kind === 'league-roster' && rosterTeamId(s.url) !== null);
    const all = [...realClubs.getVarsityClubAffiliations(), ...realClubs.getJvClubAffiliations()];
    const teamOf = (a: import('../../../../src/domain/clubs/clubs-schema').ClubAffiliation) => first.file.teams.find((t) => t.clubSlug === a.club && t.rows.some((r) => r.id === rosterTeamId(cites(a)?.url ?? '')));
    const chosen = all.find((a) => a.status === 'current' && teamOf(a) !== undefined);
    expect(chosen).toBeDefined();
    const cited = teamOf(chosen!)!;
    // The same season's second event: the same teams (one code, one team), each row under another id.
    const second = {
      ...first,
      info: { ...first.info, key: 'second-event' as never },
      file: { ...first.file, teams: first.file.teams.map((t) => ({ ...t, rows: t.rows.map((r) => ({ ...r, id: r.id + OFFSET })) })) },
    };
    // And a club-mate of the cited team's name in the first event, which makes it a twin: its title carries its code.
    const twinTeam = { ...cited, slug: `${cited.slug}-twin`, code: 'TWIN1', rows: cited.rows.map((r) => ({ ...r, id: r.id + 2 * OFFSET })) };
    const events = [{ ...first, file: { ...first.file, teams: [...first.file.teams, twinTeam] } }, second];
    const realName = `${cited.name} (${cited.code ?? `row ${cited.rows[0].id}`})`;
    const src = cites(chosen!)!;
    const twin = { ...src, url: src.url.replace(/\/(\d+)\/roster$/, (_m, id) => `/${Number(id) + OFFSET}/roster`) };
    const doubled = { ...chosen!, sources: [...chosen!.sources, twin] };
    vi.doMock('../../../../src/store/club-season/ncva', async (original) => ({ ...(await original<typeof import('../../../../src/store/club-season/ncva')>()), ncvaEvents: () => events }));
    vi.doMock('../../../../src/store/clubs/clubs', async (original) => {
      const o = await original<typeof import('../../../../src/store/clubs/clubs')>();
      const swap = (list: readonly import('../../../../src/domain/clubs/clubs-schema').ClubAffiliation[]) => list.map((a) => (a.playerId === chosen!.playerId && a.teamSlug === chosen!.teamSlug && a.club === chosen!.club ? { ...a, sources: doubled.sources } : a));
      return { ...o, getVarsityClubAffiliations: () => swap(o.getVarsityClubAffiliations()), getJvClubAffiliations: () => swap(o.getJvClubAffiliations()) };
    });
    vi.resetModules();
    const { joinClubTeams } = await import('../../../../src/domain/clubs/club-teams');
    const { clubTeamRefs } = await import('../../../../src/site/shared/players/school-club-teams');
    const { summarizeClubTeams } = await import('../../../../src/domain/clubs/club-team-summary');
    const clubs = await import('../../../../src/store/clubs/clubs');
    const mocked = [...clubs.getVarsityClubAffiliations(), ...clubs.getJvClubAffiliations()].find((a) => a.playerId === chosen!.playerId && a.teamSlug === chosen!.teamSlug && a.club === chosen!.club)!;
    // Not vacuous: the join sees one citation in each event, of one team.
    const mine = joinClubTeams(events, [mocked]).citations.filter((c) => c.result.kind === 'team');
    const eventsCited = new Set(mine.map((c) => (c.result.kind === 'team' ? c.result.eventKey : '')));
    expect(eventsCited.size).toBe(2);
    expect(new Set(mine.map((c) => (c.result.kind === 'team' ? c.result.teamSlug : ''))).size).toBe(1);
    const refs = clubTeamRefs(mocked);
    expect(refs).toHaveLength(1);
    expect(refs[0].name).toBe(realName);
    const summary = summarizeClubTeams([{ key: 'a', clubs: [{ status: 'current', clubs: [{ slug: mocked.club, name: 'Club', href: `/clubs/${mocked.club}`, teamLinks: refs }] }] }])!;
    expect(summary).toHaveLength(1);
    expect(summary[0].lines).toHaveLength(1);
    expect(summary[0].lines[0].count).toBe(1);
  });
});

describe('a tie that cites two seasons’ teams, and a club-mate of one name in another event', () => {
  afterAll(() => {
    vi.doUnmock('../../../../src/store/club-season/ncva');
    vi.doUnmock('../../../../src/store/clubs/clubs');
    restoreBuild();
  });

  async function setup(build: (first: import('../../../../src/domain/club-season/ncva-event-files').NcvaEventEntry, cited: import('../../../../src/domain/club-season/ncva-event-schema').NcvaTeam, tieSource: { kind: string; url: string; sourceDate: string | null }) => { events: import('../../../../src/domain/club-season/ncva-event-files').NcvaEventEntry[]; extraSource: { kind: string; url: string; sourceDate: string | null } | null }) {
    stubBuild('volleyball');
    const real = await import('../../../../src/store/club-season/ncva');
    const realClubs = await import('../../../../src/store/clubs/clubs');
    const { rosterTeamId } = await import('../../../../src/domain/clubs/tm2-roster-address');
    const [first] = real.ncvaEvents();
    const all = [...realClubs.getVarsityClubAffiliations(), ...realClubs.getJvClubAffiliations()];
    const cites = (a: import('../../../../src/domain/clubs/clubs-schema').ClubAffiliation) => a.sources.find((s) => s.kind === 'league-roster' && rosterTeamId(s.url) !== null);
    const teamOf = (a: import('../../../../src/domain/clubs/clubs-schema').ClubAffiliation) => first.file.teams.find((t) => t.clubSlug === a.club && t.rows.some((r) => r.id === rosterTeamId(cites(a)?.url ?? '')));
    const chosen = all.find((a) => a.status === 'current' && teamOf(a) !== undefined)!;
    const cited = teamOf(chosen)!;
    const { events, extraSource } = build(first, cited, cites(chosen)!);
    vi.doMock('../../../../src/store/club-season/ncva', async (original) => ({ ...(await original<typeof import('../../../../src/store/club-season/ncva')>()), ncvaEvents: () => events }));
    vi.doMock('../../../../src/store/clubs/clubs', async (original) => {
      const o = await original<typeof import('../../../../src/store/clubs/clubs')>();
      const swap = (list: readonly import('../../../../src/domain/clubs/clubs-schema').ClubAffiliation[]) =>
        list.map((a) => (a.playerId === chosen.playerId && a.teamSlug === chosen.teamSlug && a.club === chosen.club && extraSource ? { ...a, sources: [...a.sources, extraSource] } : a));
      return { ...o, getVarsityClubAffiliations: () => swap(o.getVarsityClubAffiliations()), getJvClubAffiliations: () => swap(o.getJvClubAffiliations()) };
    });
    vi.resetModules();
    const links = await import('../../../../src/site/shared/players/school-club-teams');
    const clubs = await import('../../../../src/store/clubs/clubs');
    const tie = [...clubs.getVarsityClubAffiliations(), ...clubs.getJvClubAffiliations()].find((a) => a.playerId === chosen.playerId && a.teamSlug === chosen.teamSlug && a.club === chosen.club)!;
    return { ...links, tie, cited, first, events };
  }

  it('lists a tie’s teams newest season first, each saying its season', async () => {
    const OFFSET = 10_000_000;
    const { clubTeamRefs, tie } = await setup((first, _cited, src) => {
      const next = { ...first, season: '2026-27', file: { ...first.file, teams: first.file.teams.map((t) => ({ ...t, rows: t.rows.map((r) => ({ ...r, id: r.id + OFFSET })) })) } };
      return { events: [first, next], extraSource: { ...src, url: src.url.replace(/\/(\d+)\/roster$/, (_m, id) => `/${Number(id) + OFFSET}/roster`), sourceDate: '2026-27' } };
    });
    const refs = clubTeamRefs(tie);
    expect(refs.map((r) => r.season)).toEqual(['2026-27', '2025-26']);
    expect(refs[0].href).toMatch(/\/2026-27\//);
    expect(refs[1].href).toMatch(/\/2025-26\//);
  });

  it('words a linked team as its page titles it when a club-mate of its name plays only another event of the season', async () => {
    const OFFSET = 50_000_000;
    const { clubTeamRefs, tie, cited, first, events } = await setup((first, cited) => {
      const other = { ...cited, slug: `${cited.slug}-other`, code: 'OTHER1', rows: cited.rows.map((r) => ({ ...r, id: r.id + OFFSET })) };
      const second = { ...first, info: { ...first.info, key: 'second-event' as never }, file: { ...first.file, teams: [other] } };
      return { events: [first, second], extraSource: null };
    });
    expect(clubTeamRefs(tie)[0].name).toBe(`${cited.name} (${cited.code ?? `row ${cited.rows[0].id}`})`);
    // The rule is one function (src/domain/club-season/addresses.ts `teamTitleAmong`), which the team's page titles
    // itself by.
    const { teamTitleAmong } = await import('../../../../src/domain/club-season/addresses');
    expect(clubTeamRefs(tie)[0].name).toBe(teamTitleAmong(events, first.season, cited));
  });
});

describe('the switch gates the summary by itself', () => {
  afterAll(() => {
    vi.doUnmock('../../../../src/site/shared/players/school-club-teams');
    vi.doUnmock('../../../../src/catalog/sports/features');
    restoreBuild();
  });

  /**
   * The first school whose roster has a row with a tie, built with every tie given a team link (the links module
   * mocked).
   */
  async function rosterWith(summarySwitch: boolean) {
    stubBuild('volleyball');
    vi.doMock('../../../../src/site/shared/players/school-club-teams', () => ({
      clubTeamRefs: () => [{ season: '2025-26', teamSlug: 'x', name: 'X', href: '/clubs/any/2025-26/x' }],
    }));
    vi.doMock('../../../../src/catalog/sports/features', async (original) => ({ ...(await original<typeof import('../../../../src/catalog/sports/features')>()), HAS_CLUB_TEAM_GROUPS: summarySwitch }));
    const { buildRosterView } = await import('../../../../src/site/features/teams/roster-view');
    const { getTeamSlugs } = await import('../../../../src/store/season/teams');
    const views = getTeamSlugs().map((slug) => buildRosterView(slug)!);
    expect(views.some((v) => v.rows.some((r) => r.clubs.some((g) => g.clubs.some((c) => c.teamLinks)))), 'the mocked links reach the rows').toBe(true);
    return views;
  }

  it('builds a summary with the switch on, and none with it off even where the rows carry links', async () => {
    expect((await rosterWith(true)).some((v) => v.clubTeams !== undefined)).toBe(true);
    expect((await rosterWith(false)).every((v) => v.clubTeams === undefined)).toBe(true);
  });
});

describe('the other builds, and volleyball with the switch off', () => {
  afterAll(() => {
    vi.doUnmock('../../../../src/catalog/sports/features');
    restoreBuild();
  });

  async function views() {
    const { getTeamSlugs } = await import('../../../../src/store/season/teams');
    const { buildRosterView } = await import('../../../../src/site/features/teams/roster-view');
    const { buildTeamJvRosterView } = await import('../../../../src/site/features/levels/level-roster-view');
    const { getTeamClubAffiliations } = await import('../../../../src/store/clubs/clubs');
    let clubLines = 0;
    for (const slug of getTeamSlugs()) {
      const roster = buildRosterView(slug)!;
      expect('clubTeams' in roster, `${slug} gains no key`).toBe(false);
      const rows = [...roster.rows, ...(buildTeamJvRosterView(slug)?.rows ?? [])];
      for (const r of rows) for (const g of r.clubs) for (const c of g.clubs) {
        clubLines += 1;
        expect('teamLinks' in c, `${slug} ${r.name}`).toBe(false);
      }
    }
    expect(getTeamClubAffiliations).toBeDefined();
    return clubLines;
  }

  it.each(['soccer', 'basketball', 'field-hockey'] as const)('renders no team link and no summary in the %s build', async (sport) => {
    stubBuild(sport);
    expect(await views()).toBeGreaterThan(0);
  });

  it('renders none in the volleyball build with clubTeamGroups off, whatever the event files hold', async () => {
    stubBuild('volleyball');
    vi.doMock('../../../../src/catalog/sports/features', async (original) => {
      const real = await original<typeof import('../../../../src/catalog/sports/features')>();
      return { ...real, HAS_CLUB_TEAM_GROUPS: false };
    });
    const { ncvaEvents } = await import('../../../../src/store/club-season/ncva');
    expect(ncvaEvents().length).toBeGreaterThan(0);
    expect(await views()).toBeGreaterThan(0);
  });
});
