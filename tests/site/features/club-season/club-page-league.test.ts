/**
 * `/clubs/<slug>` and `/clubs` with the club's teams in the NCVA league, in the volleyball build (DESIGN §17.7),
 * rendered from the committed files:
 *
 *   - every club page: one h1, no heading level skipped, the volleyball copy rule, no player in its title or
 *     description, its players' lists never called a team's roster, every link to a team season page a page the build
 *     makes;
 *   - a club with many league teams, a club with one, a club with tracked players and no league team, a club with
 *     league teams and no tracked player: each team of the club in the event files is listed and linked, under its age
 *     group, with the read's stamp;
 *   - the players under a team are that team's page's players (`teamSeasonPlayers`, the function its page calls), each
 *     linking her row, and each team is named by its page's title;
 *   - a row is under a team or under the club, never both, and none is lost: counted in the rendered page's full rows,
 *     against the two-thirds rule computed here from the rows and the team pages' lists;
 *   - each team's places against the file's standings (its own age group's count, each row), its next day of play
 *     against the days its own page lists, on a day of play and either side of the season;
 *   - age groups oldest first, then the file's order; teams by name within one; printed in that order;
 *   - /clubs: each club's own entry holds its own count of teams, and the note the file's counts;
 *   - another build's club pages show none of it.
 *
 * tests/site/routes/club-page-league-events.test.ts holds the copies of the file: a round hidden, the event's flag off,
 * two events in one season, twins, age groups of one oldest age. Structural: no count of the files is pinned.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { restoreBuild, stubBuild } from '../../../support/home-build';
import { leagueViews } from '../../../support/club-league-views';

function headingLevels(html: string): number[] {
  return [...html.matchAll(/<h([1-6])[\s>]/g)].map((m) => Number(m[1]));
}

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;');

interface ClubRendered {
  slug: string;
  html: string;
  title: string;
  description: string;
  /** Every player the page names: its rows' and its teams' players'. */
  names: string[];
  view: NonNullable<ReturnType<typeof import('../../../../src/site/features/club-season/club-league-view').clubLeagueView>> | null;
  rows: { key: string; status: 'current' | 'past' | 'unknown' }[];
  teams: { season: string; slug: string; path: string }[];
}

describe('the club pages with their league teams in the volleyball build', () => {
  let rules: typeof import('../../../../scripts/checks/lib/built-html') & typeof import('../../../../scripts/checks/lib/copy/other-sport-words');
  let properNouns: string[];
  let ownWords: (text: string) => string;
  let teamPlayersOf: (slug: string, season: string, teamSlug: string) => { key: string; name: string; school: { href: string } }[];
  let entries: readonly import('../../../../src/domain/club-season/ncva-event-files').NcvaEventEntry[];
  let buildTeamView: typeof import('../../../../src/site/features/club-season/league/team-season-view').buildTeamView;
  let clubLeagueView: typeof import('../../../../src/site/features/club-season/club-league-view').clubLeagueView;
  let leagueOf: typeof import('../../../../src/domain/club-season/league-index').leagueOf;
  let madeTeamPages: Set<string>;
  let indexHtml = '';
  let indexLines: Map<string, string[]>;
  let notes: string[];
  const clubs: ClubRendered[] = [];

  beforeAll(async () => {
    stubBuild('volleyball');
    rules = { ...(await import('../../../../scripts/checks/lib/built-html')), ...(await import('../../../../scripts/checks/lib/copy/other-sport-words')) };
    const page = await import('../../../../app/clubs/[slug]/page');
    const index = await import('../../../../app/clubs/page');
    const { buildClubPageView } = await import('../../../../src/site/features/clubs/club-view');
    const leagueView = await import('../../../../src/site/features/club-season/club-league-view');
    const seasonView = await leagueViews();
    const { getClubSlugs } = await import('../../../../src/store/clubs/clubs');
    const { ncvaEvents } = await import('../../../../src/store/club-season/ncva');
    ({ leagueOf } = await import('../../../../src/domain/club-season/league-index'));

    // The gate's own exemptions (scripts/checks/lib/copy/printed-names.ts printedNames): a league team's or club's
    // name, and what a club's own site says of itself (its description, programs and pages: a club that also runs a
    // boys' program).
    const { getClubsFile } = await import('../../../../src/store/clubs/clubs');
    properNouns = [
      ...ncvaEvents().flatMap((e) => e.file.teams.flatMap((t) => [t.name, t.club ?? ''])),
      ...getClubsFile().clubs.flatMap((c) => [c.description, ...c.programs.flatMap((p) => [p.name, p.detail ?? '']), ...c.sources.map((x) => x.what)]),
    ].filter((n) => n !== '' && rules.noTiesSportClaims(n, []).length > 0);
    const teamNames = [...new Set(ncvaEvents().flatMap((e) => e.file.teams.flatMap((t) => [t.name, t.club ?? '', ...t.rows.map((r) => r.name)])))]
      .filter((n) => n !== '')
      .sort((a, b) => b.length - a.length);
    ownWords = (text) => teamNames.reduce((t, n) => t.split(n).join(' '), text);
    madeTeamPages = new Set(seasonView.teamParams().map((p) => `/clubs/${p.slug}/${p.season}/${p.team}`));
    // The team page's own list (its page calls the same function), not a re-derivation.
    teamPlayersOf = (slug, season, teamSlug) => seasonView.teamSeasonPlayers(slug, season, teamSlug);
    entries = seasonView.leagueEntries();
    buildTeamView = seasonView.buildTeamView;
    clubLeagueView = leagueView.clubLeagueView;

    for (const slug of getClubSlugs()) {
      const built = buildClubPageView(slug)!;
      const rows = built.groups.flatMap((g) => g.rows.map((r) => ({ key: r.key, status: r.statusKind })));
      const view = leagueView.clubLeagueView(slug, rows);
      const meta = await page.generateMetadata({ params: Promise.resolve({ slug }) } as never);
      const teams = seasonView
        .leagueEntries()
        .flatMap((e) => e.file.teams.filter((t) => t.clubSlug === slug).map((t) => ({ season: e.season, slug: t.slug, path: `/clubs/${slug}/${e.season}/${t.slug}` })));
      const names = [
        ...built.groups.flatMap((g) => g.rows.map((r) => r.name)),
        ...(view?.seasons.flatMap((s) => s.ageGroups.flatMap((a) => a.teams.flatMap((t) => (t.players ?? []).map((p) => p.name)))) ?? []),
      ];
      clubs.push({
        slug,
        html: renderToStaticMarkup(await page.default({ params: Promise.resolve({ slug }) } as never)),
        title: String(meta.title),
        description: String(meta.description),
        names,
        view,
        rows,
        teams,
      });
    }
    indexHtml = renderToStaticMarkup(createElement(index.default));
    indexLines = new Map(getClubSlugs().map((s) => [s, leagueView.clubIndexLeagueLines(s)]));
    notes = leagueView.leagueClubsNote();
  }, 180_000);

  afterAll(restoreBuild);

  const pick = (what: string, test: (c: ClubRendered) => boolean, order: (a: ClubRendered, b: ClubRendered) => number = () => 0) => {
    const found = clubs.filter(test).sort(order)[0];
    expect(found, what).toBeDefined();
    return found;
  };

  it('has the four kinds of club the page must handle', () => {
    const many = pick('many teams', (c) => c.teams.length > 1, (a, b) => b.teams.length - a.teams.length);
    const one = pick('one team', (c) => c.teams.length === 1);
    const tiesNoTeam = pick('players, no league team', (c) => c.rows.length > 0 && c.teams.length === 0);
    const teamsNoTies = pick('league teams, no player', (c) => c.rows.length === 0 && c.teams.length > 0);
    expect(many.teams.length).toBeGreaterThan(10);
    for (const c of [many, one, teamsNoTies]) {
      expect(c.view, c.slug).not.toBeNull();
      // Every team of the club in the files is listed and linked, the stamp is there, and an age group heads each.
      for (const t of c.teams) expect(c.html, `${c.slug} → ${t.path}`).toContain(`href="${t.path}"`);
      expect(rules.visibleText(c.html)).toMatch(/Scores as of [A-Z][a-z]{2} \d{1,2}, \d{4}, \d{1,2}:\d{2} [AP]M PT, from the NCVA’s results on TM2Sign/);
      expect(c.html).toMatch(/<h2[^>]*>\d{4}-\d{2} teams<\/h2>/);
      expect(c.html).toContain('href="/club-season/');
    }
    // A club with tracked players and no league team: no teams section, its players under the club.
    expect(tiesNoTeam.view).toBeNull();
    expect(tiesNoTeam.html).not.toMatch(/\d{4}-\d{2} teams/);
    expect(tiesNoTeam.html).not.toContain('No team page');
    // A club with league teams and no tracked player: its teams, and the players' empty state.
    expect(teamsNoTies.html).toContain('No player on this site');
    expect(teamsNoTies.view!.underTeams).toBe(0);
  });

  it('gives every club page one h1 and skips no heading level', () => {
    for (const c of clubs) {
      const levels = headingLevels(c.html);
      expect(levels.filter((l) => l === 1), c.slug).toHaveLength(1);
      expect(levels[0], c.slug).toBe(1);
      for (let i = 1; i < levels.length; i++) expect(levels[i] - levels[i - 1], `${c.slug} h${levels[i]}`).toBeLessThanOrEqual(1);
    }
  });

  it('passes the volleyball copy rule on every club page, its title and its description', () => {
    for (const c of clubs) {
      const shown = `${rules.visibleText(c.html)}\n${rules.attributeText(c.html)}\n${c.title}\n${c.description}`;
      expect(rules.noTiesSportClaims(shown, properNouns), c.slug).toEqual([]);
    }
    expect(rules.noTiesSportClaims(`${rules.visibleText(indexHtml)}\n${rules.attributeText(indexHtml)}`, properNouns)).toEqual([]);
  });

  it('names no player in a title or description, and calls no list a team’s roster', () => {
    let named = 0;
    for (const c of clubs) {
      for (const name of c.names) {
        named += 1;
        expect(c.title, c.slug).not.toContain(name);
        expect(c.description, c.slug).not.toContain(name);
      }
      const text = ownWords(rules.visibleText(c.html));
      expect(text, c.slug).not.toMatch(/team[’']s roster|\broster of (the|this) team/i);
      // The league's sections name no coach, official or staff member (the club's own pages, cited under "Where this
      // comes from", are titled as the club titles them).
      const start = c.html.indexOf('id="teams-');
      if (start >= 0) {
        const league = ownWords(rules.visibleText(c.html.slice(start, c.html.indexOf('id="players"'))));
        expect(league, c.slug).not.toMatch(/\b(coach|coaches|work team|referee|officials?|staff|director)\b/i);
      }
    }
    expect(named).toBeGreaterThan(0);
  });

  it('links a team season page only where the build makes one', () => {
    for (const c of clubs) {
      for (const m of c.html.matchAll(/href="(\/clubs\/[^/"#]+\/[^/"#]+\/[^/"#]+)(?:#[^"]*)?"/g)) {
        expect(madeTeamPages.has(m[1]), `${c.slug} → ${m[1]}`).toBe(true);
      }
    }
  });

  it('lists under each team exactly its season page’s players, each linking her row', () => {
    let compared = 0;
    for (const c of clubs) {
      if (!c.view?.grouped) continue;
      for (const s of c.view.seasons) {
        const season = s.heading.slice(0, 7);
        for (const ag of s.ageGroups) {
          for (const t of ag.teams) {
            const expected = teamPlayersOf(c.slug, season, t.key);
            expect(t.players!.map((p) => p.key), `${c.slug} ${t.key}`).toEqual(expected.map((p) => p.key));
            expect(t.playerCount).toBe(expected.length);
            for (const p of expected) {
              expect(c.html, `${c.slug} ${t.key} ${p.name}`).toContain(`href="${escape(p.school.href)}">${escape(p.name)}</a>`);
              compared += 1;
            }
          }
        }
      }
    }
    expect(compared).toBeGreaterThan(0);
  });

  it('lists each row under a team or under the club, never both and never neither', () => {
    for (const c of clubs) {
      if (!c.view) continue;
      const under = new Set(c.view.seasons.flatMap((s) => s.ageGroups.flatMap((a) => a.teams.flatMap((t) => (t.players ?? []).map((p) => p.key)))));
      for (const r of c.rows) {
        const inRest = c.view.rest.has(r.key);
        if (c.view.grouped) expect(inRest !== under.has(r.key), `${c.slug} ${r.key}`).toBe(true);
        else expect(inRest, `${c.slug} ${r.key}`).toBe(true);
      }
      expect(c.view.underTeams, c.slug).toBe(c.rows.filter((r) => !c.view!.rest.has(r.key)).length);
      if (c.view.underTeams > 0) expect(rules.visibleText(c.html), c.slug).toMatch(/listed above, (each )?under the team/);
    }
  });

  it('orders a season’s age groups oldest first, and says the season', () => {
    for (const c of clubs) {
      for (const s of c.view?.seasons ?? []) {
        expect(s.heading).toMatch(/^\d{4}-\d{2} teams$/);
        const ages = s.ageGroups.map((a) => Number(/\d+/.exec(a.title)![0]));
        expect(ages, c.slug).toEqual([...ages].sort((a, b) => b - a));
      }
    }
  });

  it('gives /clubs each club’s teams in the league and one line for the clubs with no record', () => {
    let withTeams = 0;
    for (const c of clubs) {
      const lines = indexLines.get(c.slug)!;
      expect(lines.length > 0, c.slug).toBe(c.teams.length > 0);
      for (const line of lines) {
        withTeams += 1;
        expect(rules.visibleText(indexHtml), c.slug).toContain(line);
      }
    }
    expect(withTeams).toBeGreaterThan(0);
    expect(notes.length).toBeGreaterThan(0);
    for (const n of notes) expect(rules.visibleText(indexHtml)).toContain(n);
  });

  // ---------------------------------------------------------------- facts checked against the file, not the view

  /** The club's teams in the file, by season, each once, from the raw file. */
  const rawTeams = (slug: string) => {
    const out = new Map<string, { season: string; slug: string; teams: { entry: (typeof entries)[number]; team: (typeof entries)[number]['file']['teams'][number] }[] }>();
    for (const entry of entries) {
      for (const team of entry.file.teams.filter((t) => t.clubSlug === slug)) {
        const k = `${entry.season}/${team.slug}`;
        if (!out.has(k)) out.set(k, { season: entry.season, slug: team.slug, teams: [] });
        out.get(k)!.teams.push({ entry, team });
      }
    }
    return [...out.values()];
  };

  it('prints each team’s places as its age group’s standings give them, out of its own age group’s count', () => {
    let checked = 0;
    let otherAgeGroup = 0;
    let twoRows = 0;
    for (const c of clubs) {
      const listed = new Map((c.view?.seasons ?? []).flatMap((s) => s.ageGroups.flatMap((a) => a.teams.map((t) => [`${s.heading.slice(0, 7)}/${t.key}`, t] as const))));
      for (const r of rawTeams(c.slug)) {
        const t = listed.get(`${r.season}/${r.slug}`)!;
        expect(t, `${c.slug} ${r.slug}`).toBeDefined();
        const expected: string[] = [];
        for (const { entry, team } of r.teams) {
          for (const row of team.rows) {
            // The index's lines: the places the age group page prints (the site's where the NCVA gives no points,
            // DESIGN §41.12).
            const inAg = leagueOf(entry.file).ageGroups.find((a) => a.ageGroup.id === row.ageGroupId)?.standings ?? [];
            if (inAg.length === 0) continue;
            const line = inAg.find((x) => x.team === row.id);
            expected.push(!line ? 'not in the ncva’s standings' : line.place === null ? 'no place given' : `place ${line.place} of ${inAg.length}`);
            // A team with two rows in one age group: each line by the name the row is entered under.
            if (team.rows.filter((x) => x.ageGroupId === row.ageGroupId).length > 1) {
              expect(t.places.some((p) => p.includes(` as ${row.name}: `)), `${c.slug} ${r.slug} ${row.name}`).toBe(true);
              twoRows += 1;
            }
            if (row.ageGroupId !== team.rows[0].ageGroupId) otherAgeGroup += 1;
          }
        }
        const got = t.places.map((p) => p.replace(/^.*: /, '').toLowerCase());
        expect([...got].sort(), `${c.slug} ${r.slug}`).toEqual([...expected].sort());
        // The home age group's line comes first, and is the one with no age group named.
        if (got.length > 0 && !/:/.test(t.places[0])) expect(t.places[0].toLowerCase()).toBe(expected[0]);
        checked += expected.length;
      }
    }
    expect(checked).toBeGreaterThan(300);
    expect(otherAgeGroup).toBeGreaterThan(0);
    expect(twoRows).toBeGreaterThan(0);
  });

  it('gives a team’s next day of play from the days its own page lists, on or after the build’s day', () => {
    // The view takes the day as an argument. A code is a team's in every season, so a page is its season's and its slug's.
    let some = 0;
    let onTheDay = 0;
    for (const slug of ['mountain-view-volleyball-club', 'red-rock-volleyball', 'vision-volleyball-club']) {
      const r = rawTeams(slug);
      const pages = new Map(r.map((x) => [`${x.season}/${x.slug}`, buildTeamView(slug, x.season, x.slug, 'x')!]));
      const allDays = [...new Set([...pages.values()].flatMap((p) => p.events.flatMap((e) => e.days.map((d) => d.day))))].sort();
      // A day some team plays on (so `>` and `>=` differ), one before every day, one after.
      const probes = [allDays[Math.floor(allDays.length / 2)], allDays[0], '2025-01-01', '2027-01-01'];
      for (const day of probes) {
        const view = clubLeagueView(slug, [], `${day}T20:00:00Z`)!;
        for (const s of view.seasons) {
          for (const ag of s.ageGroups) {
            for (const t of ag.teams) {
              const days = pages.get(`${s.heading.slice(0, 7)}/${t.key}`)!.events.flatMap((e) => e.days.map((d) => d.day)).filter((d) => d >= day).sort();
              const want = days.length === 0 ? null : days[0];
              if (want === null) expect(t.next, `${slug} ${s.heading} ${t.key} ${day}`).toBeNull();
              else {
                some += 1;
                if (want === day) onTheDay += 1;
                const [y, m, d] = want.split('-').map(Number);
                const words = new Date(Date.UTC(y, m - 1, d, 12)).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
                expect(t.next, `${slug} ${s.heading} ${t.key} ${day}`).toBe(`Next day of play: ${words}`);
              }
            }
          }
        }
      }
    }
    expect(some).toBeGreaterThan(0);
    expect(onTheDay).toBeGreaterThan(0);
    // At the build's instant a page says a day is to come where the view has one, which is in no archived season.
    for (const c of clubs) {
      const coming = (c.view?.seasons ?? []).filter((s) => s.ageGroups.some((ag) => ag.teams.some((t) => t.next !== null))).map((s) => s.heading);
      expect(rules.visibleText(c.html).includes('Next day of play'), c.slug).toBe(coming.length > 0);
      expect(coming, c.slug).not.toContain('2025-26 teams');
    }
  });

  it('lists a season’s teams by their page’s title, by name within an age group, age groups oldest first then in the file’s order', () => {
    for (const c of clubs) {
      for (const s of c.view?.seasons ?? []) {
        const entry = entries.find((e) => e.season === s.heading.slice(0, 7))!;
        const agOrder = [...entry.file.ageGroups].sort((a, b) => a.order - b.order || a.id - b.id);
        const keys = s.ageGroups.map((a) => a.key);
        const expected = [...keys].sort((x, y) => {
          const [a, b] = [agOrder.find((g) => String(g.id) === x)!, agOrder.find((g) => String(g.id) === y)!];
          return Math.max(...b.ages) - Math.max(...a.ages) || agOrder.indexOf(a) - agOrder.indexOf(b);
        });
        expect(keys, c.slug).toEqual(expected);
        for (const ag of s.ageGroups) {
          const names = ag.teams.map((t) => t.name);
          expect(names, `${c.slug} ${ag.title}`).toEqual([...names].sort((a, b) => a.localeCompare(b)));
          for (const t of ag.teams) expect(t.name).toBe(buildTeamView(c.slug, s.heading.slice(0, 7), t.key, 'x')!.name);
        }
        // The page prints them in that order.
        const hrefs = s.ageGroups.flatMap((a) => a.teams.map((t) => t.href));
        const at = hrefs.map((h) => c.html.indexOf(`href="${h}"`));
        expect(at, c.slug).toEqual([...at].sort((a, b) => a - b));
      }
    }
    // Some club's teams are not in name order in the file: the sort is doing something.
    expect(clubs.some((c) => rawTeams(c.slug).map((r) => r.teams[0].team.name).some((n, i, all) => i > 0 && all[i - 1].localeCompare(n) > 0))).toBe(true);
  });

  it('prints each row once on the page: under its team when grouped, in a full row otherwise', () => {
    let grouped = 0;
    for (const c of clubs) {
      if (!c.view) continue;
      const onTeam = new Set(rawTeams(c.slug).flatMap((r) => teamPlayersOf(c.slug, r.season, r.slug).map((p) => p.key)));
      const current = c.rows.filter((r) => r.status === 'current');
      const counted = current.length > 0 ? current : c.rows;
      const n = counted.filter((r) => onTeam.has(r.key)).length;
      const isGrouped = counted.length > 0 && n * 3 >= counted.length * 2;
      expect(c.view.grouped, c.slug).toBe(isGrouped);
      const under = isGrouped ? c.rows.filter((r) => onTeam.has(r.key)).length : 0;
      const start = c.html.indexOf('id="players"');
      const players = c.html.slice(start, c.html.indexOf('</section>', start));
      const fullRows = players.split('<span class="block text-body font-semibold text-ink">').length - 1;
      expect(fullRows, c.slug).toBe(c.rows.length - under);
      if (isGrouped) {
        grouped += 1;
        const text = rules.visibleText(players);
        if (under === c.rows.length) expect(text, c.slug).toContain('Each is listed above, under the team whose league roster names her.');
        else expect(text, c.slug).toContain(`${under === 1 ? '1 is listed above, under' : `${under} are listed above, each under`} the team whose league roster names her; `);
      }
    }
    expect(grouped).toBeGreaterThan(0);
  });

  it('puts under "No team page" only rows on no team with a page here', () => {
    let rows = 0;
    let printsATeam = 0;
    for (const c of clubs) {
      const at = c.html.indexOf('>No team page</h3>');
      if (!c.view?.grouped) {
        expect(at, c.slug).toBe(-1);
        continue;
      }
      expect(at >= 0, c.slug).toBe(c.view.rest.size > 0);
      if (at < 0) continue;
      const onTeam = new Set(rawTeams(c.slug).flatMap((r) => teamPlayersOf(c.slug, r.season, r.slug).map((p) => p.key)));
      const under = c.html.slice(at, c.html.indexOf('</section>', at));
      // No row under it links a team season page, and none is on a team's list (its page would make it a team page's).
      expect(under, c.slug).not.toMatch(/href="\/clubs\/[^/"]+\/\d{4}-\d{2}\/[^/"]+"/);
      for (const r of c.rows.filter((x) => c.view!.rest.has(x.key))) expect(onTeam.has(r.key), `${c.slug} ${r.key}`).toBe(false);
      const full = under.split('<span class="block text-body font-semibold text-ink">').length - 1;
      rows += full;
      expect(full, c.slug).toBe(c.view.rest.size);
      // The sentence above says the same.
      expect(rules.visibleText(c.html.slice(c.html.indexOf('id="players"'), at)), c.slug).toMatch(/have no team page here\.|has no team page here\./);
      // Many print the team their tie names: why the heading is not "No team named".
      printsATeam += [...under.matchAll(/<li[\s\S]*?<\/li>/g)].filter((m) => /<span>[^<]*\d{2}[^<]*<\/span>/.test(m[0])).length;
    }
    expect(rows).toBeGreaterThan(0);
    expect(printsATeam).toBeGreaterThan(0);
  });

  it('gives each club’s own entry on /clubs its own count of teams, and the note the file’s counts', () => {
    const text = (html: string) => rules.visibleText(html).replace(/\s+/g, ' ');
    let checked = 0;
    for (const c of clubs) {
      const r = rawTeams(c.slug);
      const at = indexHtml.indexOf(`href="/clubs/${c.slug}"`);
      expect(at, c.slug).toBeGreaterThanOrEqual(0);
      // The club's own entry: its <li>, or its name and bracket in the line of clubs with no tied player.
      const li = indexHtml.lastIndexOf('<li', at) > indexHtml.lastIndexOf('</li>', at) ? indexHtml.slice(at, indexHtml.indexOf('</li>', at)) : null;
      const entry = li ?? indexHtml.slice(at, indexHtml.indexOf('</a>', at) + 4 + 200).split(/, <a /)[0];
      const counts = [...text(entry).matchAll(/(\d+) teams? in the NCVA/g)].map((m) => Number(m[1]));
      if (r.length === 0) expect(counts, c.slug).toEqual([]);
      else {
        // One line a season, newest first.
        const seasons = [...new Set(r.map((x) => x.season))].sort().reverse().map((season) => r.filter((x) => x.season === season));
        expect(counts, c.slug).toEqual(seasons.map((teams) => teams.length));
        for (const teams of seasons)
          expect(text(entry), c.slug).toContain(`${teams.length} ${teams.length === 1 ? 'team' : 'teams'} in the NCVA ${teams[0].teams[0].entry.info.title} ${teams[0].season}`);
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(20);
    for (const entry of entries) {
      const all = entry.file.teams;
      const withRecord = all.filter((t) => t.clubSlug !== null);
      const clubsWith = new Set(withRecord.map((t) => t.clubSlug)).size;
      const without = all.filter((t) => t.clubSlug === null);
      expect(text(indexHtml)).toContain(
        `had ${all.length} teams: ${withRecord.length} of the ${clubsWith} clubs above that count teams in it, and ${without.length} of `,
      );
    }
  });
});

describe.each(['field-hockey', 'soccer', 'basketball'] as const)('the club pages in the %s build', (sport) => {
  afterAll(restoreBuild);

  it('show no league team and group no player', async () => {
    stubBuild(sport);
    const view = await import('../../../../src/site/features/club-season/club-league-view');
    const { getClubSlugs } = await import('../../../../src/store/clubs/clubs');
    for (const slug of getClubSlugs()) {
      expect(view.clubLeagueView(slug, [{ key: 'x', status: 'current' }])).toBeNull();
      expect(view.clubIndexLeagueLines(slug)).toEqual([]);
      expect(view.clubLeagueDescription(slug)).toBeNull();
    }
    expect(view.leagueClubsNote()).toEqual([]);
  });
});
