/**
 * `components/teams/roster-view.ts` and `TeamRoster` — the team page's roster section, over the
 * committed data/field-hockey/rosters.json + data/field-hockey/rosters-enrichment.json.
 *
 * The section makes three promises a test can hold it to: it is varsity only, a blank is never
 * filled with a guess, and every value that did not come from MaxPreps is marked and sourced. A
 * fourth is the club line (DESIGN §17.4): a club a source only lists is never worded as current,
 * and every club line links that club's page on this site, which cites the sources.
 */

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { clubTeamWords } from '../../components/clubs/club-view';
import TeamRoster from '../../components/teams/TeamRoster';
import { buildRosterView, conflictLine, profileLabel, seasonPage, type RosterRow } from '../../components/teams/roster-view';
import { getPlayerClubs } from '../../lib/players/clubs';
import { LEAGUE_IDS } from '../../lib/leagues';
import { classOf, getEnrichedTeamRoster, getJvSquad, getRosters, type MergedPlayer, type RowConflict } from '../../lib/players/rosters';
import { TEAMS, teamsInLeague } from '../../lib/teams';
import { decodeEntities, stripTags, textOf } from './html-text';

/** Rosters cover every registry team, all five leagues: 49 views. */
const views = TEAMS.map((t) => ({ slug: t.slug, view: buildRosterView(t.slug)! }));

describe('buildRosterView', () => {
  it('builds a view for every team of every league, and null only for a slug that is no team', () => {
    expect(views).toHaveLength(102);
    for (const { slug, view } of views) expect(view, slug).toBeTruthy();
    for (const id of LEAGUE_IDS) {
      for (const t of teamsInLeague(id)) expect(buildRosterView(t.slug), `${id} / ${t.slug}`).not.toBeNull();
    }
    expect(buildRosterView('not-a-school' as never)).toBeNull();
  });

  it('says what each team\'s list is: the list its rows are read from, and what the read of MaxPreps came to', () => {
    for (const { slug, view } of views) {
      const merged = getEnrichedTeamRoster(slug)!;
      expect(view.status, slug).toBe(merged.status);
      expect(view.record, slug).toBe(merged.record);
      // No list of record, no rows: MaxPreps lists nobody (or its read failed, or has not run) and no school list is known.
      expect(view.rows.length === 0, slug).toBe(view.record === null);
      // MaxPreps is the list wherever it lists anyone; a school's own list is where it lists nobody.
      if (view.maxprepsCount > 0) expect(view.record, slug).toBe('maxpreps');
      if (view.record === 'school') expect([view.maxprepsCount, view.schoolListAsOf === null], slug).toEqual([0, false]);
      else expect(view.schoolListAsOf, slug).toBeNull();
      if (view.status === 'pending') expect(view.asOf, slug).toBeNull();
    }
    // Newport Harbor: MaxPreps lists nobody for it, so its roster is its school's list.
    expect(views.filter((v) => v.view.record === 'school').map((v) => v.slug)).toEqual(['newport-harbor']);
  });

  it('lists every row of the varsity squad, which leaves out the ones a school source marks JV', () => {
    for (const { slug, view } of views) {
      const merged = getEnrichedTeamRoster(slug)!;
      expect(merged.players.every((p) => p.level === 'varsity'), slug).toBe(true);
      expect(view.rows.map((r) => r.key), slug).toEqual(merged.players.map((p) => p.key).sort((a, b) => view.rows.findIndex((r) => r.key === a) - view.rows.findIndex((r) => r.key === b)));
      expect(view.jvLeftOut, slug).toBe(merged.jvLeftOut);
    }
    // Los Gatos' MaxPreps page is the whole program; the school site splits it, and the 28 it marks JV are its JV squad's.
    const losGatos = views.find((v) => v.slug === 'los-gatos')!.view;
    expect(losGatos.jvLeftOut).toBe(28);
    expect([losGatos.rows.length, losGatos.maxprepsCount]).toEqual([30, 30]);
    const jv = new Set(getJvSquad('los-gatos')!.players.map((p) => p.key));
    expect(losGatos.rows.filter((r) => jv.has(r.key))).toEqual([]);
  });

  it('prints only facts somebody published, in words', () => {
    for (const { slug, view } of views) {
      // By the row's key: a player MaxPreps lists twice under two careers (Granite Hills' Anaai Trujillo, once with
      // a grade and once without) is one row, with what either gives.
      const merged = new Map<string, MergedPlayer>(getEnrichedTeamRoster(slug)!.players.map((p) => [p.key, p]));
      expect(merged.size, slug).toBe(view.rows.length);
      for (const row of view.rows) {
        const p = merged.get(row.key)!;
        expect(row.facts.length, `${slug} / ${row.name}`).toBe((p.grade !== null ? 1 : 0) + (p.positions.length ? 1 : 0) + (p.height !== null ? 1 : 0));
        expect(row.jersey?.text ?? null, `${slug} / ${row.name}`).toBe(p.jersey);
        for (const f of row.facts) {
          expect(f.text, `${slug} / ${row.name}`).not.toMatch(/^(null|undefined|)$/);
          // Position codes are spelled out; the raw MaxPreps letters never reach the page.
          expect(f.text, `${slug} / ${row.name}`).not.toMatch(/^[FMDG]( \/ [FMDG])*$/);
        }
      }
    }
  });

  it('marks exactly the values that came from somewhere other than the squad\'s list of record', () => {
    for (const { slug, view } of views) {
      const byKey = new Map(getEnrichedTeamRoster(slug)!.players.map((p) => [p.key, p]));
      for (const row of view.rows) {
        const p = byKey.get(row.key)!;
        const grade = row.facts.find((f) => /^(Freshman|Sophomore|Junior|Senior)$/.test(f.text));
        if (grade) expect(grade.elsewhere, `${slug} / ${row.name}`).toBe(p.provenance.grade !== 'list');
        if (row.jersey) expect(row.jersey.elsewhere, `${slug} / ${row.name}`).toBe(p.provenance.jersey !== 'list');
      }
      expect(view.hasElsewhere, slug).toBe(
        view.rows.some((r) => r.jersey?.elsewhere || r.facts.some((f) => f.elsewhere)),
      );
    }
    // Saint Francis is MaxPreps-complete; Cupertino's grades all come from the school site.
    expect(views.find((v) => v.slug === 'saint-francis')!.view.hasElsewhere).toBe(false);
    expect(views.find((v) => v.slug === 'cupertino')!.view.hasElsewhere).toBe(true);
  });

  it('drops the number column only when no listed player has a number', () => {
    for (const { slug, view } of views) {
      expect(view.showNumbers, slug).toBe(view.rows.some((r) => r.jersey !== null));
    }
  });

  it('publishes every recorded disagreement, in the list’s own words', () => {
    for (const { slug, view } of views) {
      const merged = getEnrichedTeamRoster(slug)!;
      const expected = merged.players.reduce((n, p) => n + p.conflicts.length, 0);
      expect(view.conflicts.length, slug).toBe(expected);
    }
    const monta = views.find((v) => v.slug === 'monta-vista')!.view;
    expect(monta.conflicts.length).toBeGreaterThan(0);
    expect(monta.conflicts.every((c) => c.field === 'number')).toBe(true);
    const saratoga = views.find((v) => v.slug === 'saratoga')!.view.conflicts;
    expect(saratoga.map((c) => [c.field, c.shown, c.other])).toEqual([['grade', 'junior', 'sophomore']]);
  });

  it('leads the sources with the MaxPreps roster and lists each page once, under its own label', () => {
    for (const { slug, view } of views) {
      expect(view.sources[0], slug).toEqual({ label: 'MaxPreps roster', url: getEnrichedTeamRoster(slug)!.rosterUrl });
      const urls = view.sources.map((s) => s.url);
      const labels = view.sources.map((s) => s.label);
      expect(new Set(urls).size, slug).toBe(urls.length);
      expect(new Set(labels).size, slug).toBe(labels.length);
      for (const s of view.sources) expect(s.url, slug).toMatch(/^https?:\/\//);
    }
  });

  it('names a MaxPreps roster page of an earlier season by what it is, never as a career page', () => {
    expect(seasonPage('https://www.maxpreps.com/ca/larkspur/redwood-giants/field-hockey/25-26/roster/')?.label).toBe('2025-26 roster');
    expect(seasonPage('https://www.maxpreps.com/ca/san-jose/leland-chargers/field-hockey/jv/25-26/roster/')?.label).toBe(
      '2025-26 JV roster',
    );
    expect(seasonPage('https://www.maxpreps.com/ca/cupertino/homestead-mustangs/field-hockey/jv/roster/')).toBeNull();
    expect(seasonPage('https://www.maxpreps.com/ca/x/y/athletes/z/?careerid=abc')).toBeNull();
    for (const { slug, view } of views) {
      for (const s of view.sources) {
        if (seasonPage(s.url)) expect(s.label, `${slug} ${s.url}`).toMatch(/^MaxPreps 20\d\d-\d\d (JV )?roster: /);
      }
    }
    const redwood = views.find((v) => v.slug === 'redwood')!.view.sources.map((s) => s.label);
    expect(redwood).toContain('MaxPreps 2025-26 roster: grades');
    expect(redwood.some((l) => l.startsWith('MaxPreps career') && l.includes('Pipitone'))).toBe(false);
  });

  it('says what an earlier season’s roster shows and what that grade means now', () => {
    const redwood = views.find((v) => v.slug === 'redwood')!.view.conflicts;
    const tonderys = redwood.filter((c) => c.name === 'Eloise Tonderys');
    expect(tonderys.map((c) => [c.shown, c.other, c.now, c.sourceLabel])).toEqual([
      [null, 'junior', null, 'a news story'],
      [null, 'freshman', 'sophomore', 'MaxPreps’ 2025-26 roster'],
    ]);
    const leland = views.find((v) => v.slug === 'leland')!.view.conflicts;
    expect(leland.find((c) => c.name === 'Michaela Reichmuth' && c.now)).toMatchObject({
      other: 'sophomore',
      now: 'junior',
      sourceLabel: 'MaxPreps’ 2025-26 JV roster',
    });
    // A career page shows a class year, not this grade: the line says the grade was worked out.
    const alejandrino = views.find((v) => v.slug === 'berkeley')!.view.conflicts.find((c) => c.derived)!;
    expect(alejandrino).toMatchObject({ name: 'Anisa Alejandrino', other: 'senior', now: null });
    const html = renderToStaticMarkup(createElement(TeamRoster, { view: views.find((v) => v.slug === 'redwood')!.view }));
    expect(html.replace(/<!-- -->/g, '')).toMatch(/freshman on <a [^>]*>MaxPreps’ 2025-26 roster|freshman on <a [^>]*>MaxPreps&#x27; 2025-26 roster/);
    expect(html.replace(/<!-- -->/g, '')).toContain(', so sophomore now.');
  });

  it('calls news a news story, never a school paper (BenitoLink is local news)', () => {
    for (const { slug, view } of views) {
      const html = renderToStaticMarkup(createElement(TeamRoster, { view }));
      expect(html, slug).not.toContain('school paper');
    }
    const hollister = views.find((v) => v.slug === 'hollister')!.view;
    // MaxPreps lists Isabella Guzman twice, as a junior and as a sophomore; the story says sophomore too.
    expect(hollister.conflicts.map((c) => c.sourceLabel)).toEqual(['MaxPreps’ roster', 'a news story']);
    expect(hollister.conflicts[0]).toMatchObject({ name: 'Isabella Guzman', field: 'grade', shown: 'junior', other: 'sophomore', listTwice: true });
    expect(hollister.elsewhereSources).toEqual(['a news story']);
  });

  it('links the page behind every value it marks †, MaxPreps career and JV pages included', () => {
    for (const { slug, view } of views) {
      const merged = getEnrichedTeamRoster(slug)!;
      const linked = new Set(view.sources.map((s) => s.url));
      const hosts = new Set(view.sources.map((s) => new URL(s.url).hostname));
      for (const p of merged.players) {
        for (const tag of Object.values(p.provenance)) {
          // The list of record's own values are unmarked; a school list no public page carries has no page to link.
          if (tag === null || tag === 'list' || tag.source === null) continue;
          // Either the exact page, or (for a run of per-player profiles) that site's roster page.
          const reachable = linked.has(tag.source) || hosts.has(new URL(tag.source).hostname);
          expect(reachable, `${slug} / ${p.fullName}: ${tag.source}`).toBe(true);
          if (tag.kind.startsWith('maxpreps-')) {
            expect(linked.has(tag.source), `${slug} / ${p.fullName}: ${tag.source}`).toBe(true);
          }
        }
      }
      for (const c of merged.coaches) expect(linked.has(c.source), `${slug} coach ${c.name}`).toBe(true);
    }
    // The grades the review caught going unsourced: Los Altos' career-page grades, Homestead's JV one.
    const labels = (slug: string) => views.find((v) => v.slug === slug)!.view.sources.map((s) => s.label);
    expect(labels('los-altos').filter((l) => l.startsWith('MaxPreps career:')).length).toBeGreaterThan(0);
    expect(labels('homestead')).toContain('MaxPreps JV roster: grade');
    // A school site's player pages fold into its roster page rather than one link each. Saratoga's 20 did until
    // 2026-11-13, when MaxPreps' roster gave every one of those grades; Glendora's still do.
    expect(labels('saratoga')).not.toContain('shs-athletics.com: grades (player pages)');
    expect(labels('glendora').some((l) => l.endsWith('(player pages)'))).toBe(true);
  });

  it("links each listed player's own recruiting pages, and names the platforms once", () => {
    // A claimed MaxPreps page is matched by MaxPreps' own id, not by name: its footnote is its own.
    const isMaxPreps = (x: { label: string }) => x.label === 'MaxPreps profile';
    for (const { slug, view } of views) {
      // By name, each name's rows against its players as a set: MaxPreps can list one player twice under one
      // career (Hollister's Paige Pierson, read 2026-11-13), and the two rows' links are those two records'.
      const merged = new Map<string, string[][]>();
      for (const p of getEnrichedTeamRoster(slug)!.players) {
        merged.set(p.fullName, [...(merged.get(p.fullName) ?? []), p.profiles.map((x) => x.url).sort()]);
      }
      const shown = new Map<string, string[][]>();
      for (const row of view.rows) {
        shown.set(row.name, [...(shown.get(row.name) ?? []), row.profiles.map((x) => x.url).sort()]);
        for (const x of row.profiles) expect(x.label, `${slug} / ${row.name}`).toMatch(/profile$|^Recruiting site$/);
      }
      const asSet = (lists: string[][]) => lists.map((l) => l.join(' ')).sort();
      for (const [name, lists] of shown) {
        const rows = view.rows.filter((r) => r.name === name).length;
        // Every shown row's links are some record's of that name (a JV-marked record is not a row here).
        for (const l of asSet(lists)) expect(asSet(merged.get(name)!), `${slug} / ${name}`).toContain(l);
        expect(rows, `${slug} / ${name}`).toBeLessThanOrEqual(merged.get(name)!.length);
      }
      expect(view.profilePlatforms.length > 0, slug).toBe(view.rows.some((r) => r.profiles.some((x) => !isMaxPreps(x))));
      expect(view.profilePlatforms, slug).not.toContain('MaxPreps');
      expect(view.hasClaimedMaxPreps, slug).toBe(view.rows.some((r) => r.profiles.some(isMaxPreps)));
      expect(new Set(view.profilePlatforms).size, slug).toBe(view.profilePlatforms.length);
      // A profile is not a source of a listed value: it never joins the Sources row, unless the
      // same page backs one of that player's values (a claimed MaxPreps career page a grade was
      // worked out from, as at Homestead).
      const sources = new Set(view.sources.map((s) => s.url));
      const players = getEnrichedTeamRoster(slug)!.players;
      for (const row of view.rows) {
        const backs = new Set(
          players
            .filter((p) => p.fullName === row.name)
            .flatMap((p) => Object.values(p.provenance).flatMap((v) => (v && v !== 'list' && v.source !== null ? [v.source] : []))),
        );
        for (const x of row.profiles) expect(sources.has(x.url) && !backs.has(x.url), slug).toBe(false);
      }
    }
    const platforms = (slug: string) => views.find((v) => v.slug === slug)!.view.profilePlatforms;
    // MAX Field Hockey since the 2026-11-16 sweep (three Los Gatos players' athlete pages).
    expect(platforms('los-gatos')).toEqual(['NCSA', 'SportsRecruits', 'MAX Field Hockey']);
    expect(platforms('saratoga')).toEqual(['Hudl']);
    // Valley Christian had none until the 2026-10-12 probe found its softball players' SportsRecruits pages,
    // and the 2026-11-13 Hudl sweep added seven of its players' Hudl pages. PrepSoccer since 2026-12-03: Jess
    // Lashgari also plays soccer, and her claimed PrepSoccer page is hers in either sport's roster.
    expect(platforms('valley-christian')).toEqual(['SportsRecruits', 'Hudl', 'PrepSoccer']);
    // The EAL (recruiting pages swept 2026-10-04): footnote platforms in NCSA, SportsRecruits, Hudl order.
    expect(platforms('chico')).toEqual(['NCSA', 'SportsRecruits', 'Hudl']);
    expect(platforms('davis')).toEqual(['NCSA', 'SportsRecruits', 'MAX Field Hockey']);
    expect(platforms('lassen')).toEqual(['NCSA']);
    expect(platforms('pleasant-valley')).toEqual(['NCSA', 'Hudl']);
    // Bella Vista had none until the 2026-10-12 probe found Rylee Tabor's lacrosse page.
    expect(platforms('bella-vista')).toEqual(['SportsRecruits']);
    // Corning had none until the 2026-11-26 sweep of the rows MaxPreps added on 2026-11-13 (Makayla Lodin's NCSA
    // basketball and SportsRecruits softball pages, Belinda Loera's Hudl soccer page).
    expect(platforms('corning')).toEqual(['NCSA', 'SportsRecruits', 'Hudl']);
    const eal = (slug: string) => views.find((v) => v.slug === slug)!.view.rows;
    // What the 2026-10-04 sweep found: the claimed MaxPreps pages of 2026-10-13 are not counted.
    const swept = (r: RosterRow) => r.profiles.some((x) => !isMaxPreps(x));
    expect(eal('chico').filter(swept).length).toBe(13);
    expect(eal('davis').filter(swept).length).toBe(4);
    // Pleasant Valley's twelfth, Lexi Quin's Hudl page, is from the 2026-11-13 sweep of the schools' Hudl rosters.
    expect(eal('pleasant-valley').filter(swept).length).toBe(12);
    expect(eal('lassen').filter(swept).length).toBe(1);
    expect(eal('chico').find((r) => r.name === 'Olivia Council')!.profiles.map((x) => x.label)).toEqual([
      'NCSA profile',
      'SportsRecruits profile',
      // Her track and field page, from the 2026-10-12 probe, sits beside the field hockey one.
      'SportsRecruits track and field profile',
      'Hudl profile',
    ]);
    // NCSA first on a row that has both, and her claimed MaxPreps page after the recruiting sites.
    const lizzie = views.find((v) => v.slug === 'los-gatos')!.view.rows.find((r) => r.name === 'Lizzie Moorehouse')!;
    expect(lizzie.profiles.map((x) => x.label)).toEqual(['NCSA profile', 'SportsRecruits profile', 'MAX Field Hockey profile', 'MaxPreps profile']);
  });

  it('shows no profile from a JV row, which the list leaves out', () => {
    const jvWithProfile = getJvSquad('los-gatos')!.players.filter((p) => p.profiles.length > 0);
    expect(jvWithProfile.length).toBeGreaterThan(0);
    const shown = new Set(views.find((v) => v.slug === 'los-gatos')!.view.rows.flatMap((r) => r.profiles.map((x) => x.url)));
    for (const p of jvWithProfile) for (const x of p.profiles) expect(shown.has(x.url), p.fullName).toBe(false);
  });
});

describe('buildRosterView: club lines (DESIGN §17.4)', () => {
  const rowOf = (slug: string, name: string) => views.find((v) => v.slug === slug)!.view.rows.find((r) => r.name === name)!;
  const pairs = (slug: string, name: string) => rowOf(slug, name).clubs.map((g) => [g.label, g.clubs.map((c) => c.name)]);

  it('gives every row exactly its player’s clubs: current, then listed, then earlier', () => {
    let tied = 0;
    for (const { slug, view } of views) {
      const merged = getEnrichedTeamRoster(slug)!.players;
      for (const row of view.rows) {
        const p = merged.find((x) => x.key === row.key)!;
        const ties = p.playerId === null ? [] : getPlayerClubs(slug, p.playerId);
        const shown = row.clubs.flatMap((g) => g.clubs.map((c) => `${g.status} ${c.slug}`));
        expect(shown.sort(), `${slug} / ${row.name}`).toEqual(ties.map((a) => `${a.status} ${a.club}`).sort());
        expect(row.clubs.map((g) => g.status), `${slug} / ${row.name}`).toEqual(
          (['current', 'unknown', 'past'] as const).filter((s) => ties.some((a) => a.status === s)),
        );
        for (const g of row.clubs) {
          const many = g.clubs.length > 1;
          const words = { current: ['Club', 'Clubs'], unknown: ['Listed club', 'Listed clubs'], past: ['Earlier club', 'Earlier clubs'] }[g.status];
          expect(g.label, `${slug} / ${row.name}`).toBe(words[many ? 1 : 0]);
          expect(g.srLabel, `${slug} / ${row.name}`).toBe(g.label.toLowerCase());
          for (const c of g.clubs) {
            expect(c.href).toBe(`/clubs/${c.slug}`);
            const tie = ties.find((a) => a.club === c.slug && a.status === g.status)!;
            expect(c.team, `${slug} / ${row.name} / ${c.slug}`).toBe(clubTeamWords(tie));
          }
        }
        if (row.clubs.length > 0) tied += 1;
      }
      expect(view.hasClubs, slug).toBe(view.rows.some((r) => r.clubs.length > 0));
      expect(view.hasListedClub, slug).toBe(view.rows.some((r) => r.clubs.some((g) => g.status === 'unknown')));
      // A club page is not a source of a listed value: it never joins the Sources row.
      for (const s of view.sources) expect(s.url, slug).not.toMatch(/^\/clubs/);
    }
    // 150 since Beatrix Monk's Los Gatos row moved to varsity (2026-11-16); 153 with the 2026-11-26 sweep's three; 154
    // with Convent's Julia Ahlstrand (the kept club rosters, 2026-11-27).
    // 155 with Scripps Ranch's Lucy Miller (the owner's decision, 2026-11-27); 156 with Marina's Anna Schwab, a listed
    // player's row until MaxPreps listed her team (2026-12-05); 157 with Newport Harbor's Kate Shepherd, whose row of
    // her school's list is a roster row like any other since the rosters are built from the registry.
    expect(tied).toBe(157);
  });

  it('words the pinned rows', () => {
    expect(pairs('saint-francis', 'Melanie Henderson')).toEqual([
      ['Club', ['NorCal Impact']],
      ['Earlier clubs', ['Fly FHC', 'Lightning']],
    ]);
    expect(pairs('los-altos', 'Riya Mehrotra')).toEqual([['Listed club', ['Fly FHC']]]);
    expect(pairs('homestead', 'Gabrielle Moll')).toEqual([['Listed club', ['Fly FHC']]]);
    expect(pairs('st-ignatius', 'Storey Lewis')).toEqual([['Club', ['SF Hawks']]]);
    expect(pairs('davis', 'Kira Kelly')).toEqual([['Club', ['NorCal Impact']], ['Listed club', ['D-City']]]);
    expect(pairs('davis', 'Amelia Zedonis')).toEqual([['Club', ['NorCal Impact']], ['Listed club', ['D-City']]]);
    expect(pairs('davis', 'Kate Loscutoff')).toEqual([['Club', ['NorCal Impact']], ['Earlier club', ['D-City']]]);
    expect(pairs('pleasant-valley', 'Lilah Letcher')).toEqual([['Club', ['Chico Hotshots']]]);
    expect(pairs('pleasant-valley', 'Kate Panighetti')).toEqual([['Club', ['Chico Hotshots']]]);
    expect(pairs('gilroy', 'Hailey Moncada')).toEqual([
      ['Club', ['HTC']],
      ['Earlier club', ['Infinity']],
    ]);
    expect(rowOf('valley-christian', views.find((v) => v.slug === 'valley-christian')!.view.rows[0].name).clubs).toEqual([]);
  });
});

describe('TeamRoster', () => {
  it('renders every row, a † only where a value came from elsewhere, and no raw nulls', () => {
    for (const { slug, view } of views) {
      const html = renderToStaticMarkup(createElement(TeamRoster, { view }));
      for (const row of view.rows) {
        expect(html, `${slug} / ${row.name}`).toContain(row.name.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;'));
      }
      expect(html.includes('†'), slug).toBe(view.hasElsewhere);
      expect(html, slug).not.toMatch(/>(null|undefined)</);
      expect((html.match(/<li/g) ?? []).length, slug).toBeGreaterThanOrEqual(view.rows.length);
    }
  });

  it('renders a profile as an off-site link named for the player; how they are matched is said on /about', () => {
    const base = views.find((v) => v.slug === 'saint-francis')!.view;
    const [first, second, ...rest] = base.rows;
    const view = {
      ...base,
      rows: [
        { ...first, profiles: [{ label: 'NCSA profile', url: 'https://www.ncsasports.org/x/one' }] },
        { ...second, facts: [], profiles: [{ label: 'Recruiting site', url: 'https://example.com/two' }] },
        ...rest.map((r) => ({ ...r, profiles: [] })),
      ],
      profilePlatforms: ['NCSA', 'personal sites'],
      hasClaimedMaxPreps: false,
    };
    const html = renderToStaticMarkup(createElement(TeamRoster, { view }));
    const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;');
    expect(html).toMatch(
      /<a href="https:\/\/www\.ncsasports\.org\/x\/one" target="_blank" rel="noopener noreferrer"[^>]*>/,
    );
    // One wrapper span, so `.sx-action`'s inline-flex cannot trim the space before the label.
    expect(html).toContain(`<span><span class="sr-only">${esc(first.name)}’s </span>NCSA profile</span>`);
    // A row with no facts still gets its line of links.
    expect(html).toContain(`<span><span class="sr-only">${esc(second.name)}’s </span>Recruiting site</span>`);
    // ONE legend line under the list (DESIGN §33): the method paragraphs are /about's.
    expect(html).not.toContain('own recruiting pages');
    expect(html.match(/<p class="sx-note">/g)?.length).toBe(1);

    const none = renderToStaticMarkup(
      createElement(TeamRoster, { view: { ...view, rows: view.rows.map((r) => ({ ...r, profiles: [] })), profilePlatforms: [] } }),
    );
    expect(none).not.toContain('own recruiting pages');
    expect(none).not.toContain('ncsasports.org');
    expect(html).not.toContain('claimed it there');
  });

  it('links a claimed MaxPreps page beside the others', () => {
    const base = views.find((v) => v.slug === 'saint-francis')!.view;
    const [first, ...rest] = base.rows;
    const url = 'https://www.maxpreps.com/ca/x/y/athletes/z/?careerid=abc';
    const view = {
      ...base,
      rows: [{ ...first, profiles: [{ label: 'MaxPreps profile', url }] }, ...rest.map((r) => ({ ...r, profiles: [] }))],
      profilePlatforms: [],
      hasClaimedMaxPreps: true,
    };
    const html = renderToStaticMarkup(createElement(TeamRoster, { view }));
    expect(html).toContain(`href="${url.replace(/&/g, '&amp;')}"`);
    expect(html).toContain('MaxPreps profile</span>');
    // No method sentence on the team page.
    expect(html).not.toContain('own recruiting pages');
    expect(html).not.toContain('has claimed it there');
  });

  it('shows a stated empty state, not an empty card, when a team has no rows', () => {
    const base = views[0].view;
    const html = renderToStaticMarkup(
      createElement(TeamRoster, {
        view: {
          ...base,
          status: 'empty',
          rows: [],
          conflicts: [],
          coaches: [],
          otherRosters: { status: 'none', checkedOn: '2026-10-03', note: 'looked' },
        },
      }),
    );
    expect(html).toContain(`MaxPreps lists no players for ${base.teamName}.`);
    expect(html).toContain('No other public source we checked has a current roster either.');
    expect(html).not.toContain('<ul class="sx-auto');
    expect(html).toMatch(/^<div><p class="sx-empty">/);
  });

  it('says only what the file records about other sources: none, a partial list, or not checked', () => {
    for (const { slug, view } of views) {
      expect(view.otherRosters, slug).toEqual(getEnrichedTeamRoster(slug)!.otherRosters);
    }
    // Every team MaxPreps lists nobody for says what other sources showed, or that none were checked;
    // none is left to a default.
    const socal = new Set(TEAMS.filter((t) => ['sunset', 'city', 'north-county', 'metro'].includes(t.league)).map((t) => t.slug));
    const empty = views.filter((v) => v.view.status === 'empty').map((v) => [v.slug, v.view.otherRosters.status]);
    // Southern California: no school-site sweep has been done (DESIGN-socal §3), so an empty SoCal roster
    // says other sources were not checked, except Marina and Newport Harbor, whose own sites list their 2026
    // varsity (found 2026-11-26).
    const LISTED = new Set(['marina', 'newport-harbor']);
    for (const [slug, status] of empty.filter(([slug]) => socal.has(slug))) {
      expect(status, slug).toBe(LISTED.has(slug) ? 'listed' : 'not-checked');
    }
    // Sobrato was here until 2026-11-13, when MaxPreps first listed its players, and so was Corning (below).
    expect(empty.filter(([slug]) => !socal.has(slug))).toEqual([
      ['del-mar', 'none'],
      ['silver-creek', 'none'],
      ['monterey', 'none'],
      ['santa-catalina', 'none'],
      // Corning, an EAL team with no school-athletics sweep, was here as 'not-checked' until MaxPreps listed its
      // players (2026-11-13).
    ]);
    for (const { slug, view } of views.filter((v) => v.view.status === 'empty')) {
      const html = renderToStaticMarkup(createElement(TeamRoster, { view }));
      expect(html.includes('No other public source we checked'), slug).toBe(view.otherRosters.status === 'none');
    }
    // Marin Academy's school page lists 18 current players as first name + last initial: not "none".
    // MaxPreps has listed Marin Academy's 18 since 2026-10-07, so its page no longer shows this; the
    // file's record is still the one `partial` case, rendered here as an empty roster would show it.
    const ma = views.find((v) => v.slug === 'marin-academy')!.view;
    expect(ma.otherRosters.status).toBe('partial');
    const maHtml = renderToStaticMarkup(
      createElement(TeamRoster, { view: { ...ma, status: 'empty', rows: [], conflicts: [] } }),
    ).replace(/<!-- -->/g, '');
    expect(maHtml).toContain('lists 18 current players');
    expect(maHtml).toContain('href="https://www.ma.org/athletics/athletic-teams/team-details/~athletics-team-id/175"');

    const base = views[0].view;
    const unchecked = renderToStaticMarkup(
      createElement(TeamRoster, {
        view: { ...base, status: 'empty', rows: [], conflicts: [], coaches: [], otherRosters: { status: 'not-checked' } },
      }),
    );
    expect(unchecked).toContain('We have not checked other public sources for this team.');
    expect(unchecked).not.toContain('No other public source we checked');
  });

  it('shows a school\'s own list as the roster where MaxPreps lists nobody, naming and linking its source', () => {
    // Marina's too until MaxPreps listed the team (2026-12-05): its 20 MaxPreps rows are shown since.
    const nh = views.find((v) => v.slug === 'newport-harbor')!.view;
    const other = getEnrichedTeamRoster('newport-harbor')!.otherRosters;
    if (other.status !== 'listed') throw new Error('newport-harbor: expected listed');
    expect([nh.record, nh.maxprepsCount, nh.status]).toEqual(['school', 0, 'empty']);
    // The list's own order and spelling, each player a row like any other: a key, an anchor, her pages and clubs.
    expect(nh.rows.map((r) => r.name)).toEqual(other.players.map((p) => `${p.firstName} ${p.lastName}`));
    expect(nh.rows.every((r) => /^p[0-9a-f]+$/.test(r.key) && r.anchor !== null)).toBe(true);
    const html = renderToStaticMarkup(createElement(TeamRoster, { view: nh })).replace(/<!-- -->/g, '');
    expect(html).toContain(`MaxPreps lists no players for ${nh.teamName}.`);
    expect(html).toContain(other.summary);
    expect(html).toContain(`href="${other.source.replace(/&/g, '&amp;')}"`);
    expect(textOf(html)).toContain(`From the school’s list, read ${nh.schoolListAsOf}.`);
    for (const r of nh.rows) expect(html, r.name).toContain(r.name);
    expect(html).not.toContain('No other public source we checked');
    // The list is the roster, so nothing it gives is marked as from elsewhere.
    expect(nh.hasElsewhere).toBe(false);
    // The source's "GK" reads in the site's words; a player it gives no position has none.
    expect(nh.rows.filter((r) => r.facts.length > 0).map((r) => [r.name, r.facts.map((f) => f.text)])).toEqual([
      ['Katelyn Clark', ['Goalkeeper']],
      ['Paris Rodriguez', ['Goalkeeper']],
    ]);
    // Her own recruiting pages show on her row, as on a MaxPreps row (2026-11-26: 13 players, 15 pages; 12 and 14 at
    // Newport Harbor since Marina's one is on a MaxPreps row).
    const withPages = nh.rows.filter((r) => r.profiles.length > 0);
    expect(withPages).toHaveLength(12);
    expect(withPages.reduce((n, r) => n + r.profiles.length, 0)).toBe(14);
    const shepherd = nh.rows.find((r) => r.name === 'Kate Shepherd')!;
    for (const link of shepherd.profiles) expect(html).toContain(`href="${link.url.replace(/&/g, '&amp;')}"`);
    // …and her club tie, linked to the club's page.
    expect(nh.rows.filter((r) => r.clubs.length > 0).map((r) => [r.name, r.clubs.map((g) => `${g.label}: ${g.clubs.map((c) => `${c.name} ${c.team ?? ''}`.trim()).join(', ')}`)])).toEqual([
      ['Kate Shepherd', ['Club: VCRD VCRD/Rush Devils']],
    ]);
    // Marina's Anna Schwab keeps her page and her club on her MaxPreps row: both are filed under her, not under a row.
    const marina = views.find((v) => v.slug === 'marina')!.view;
    expect(marina.record).toBe('maxpreps');
    const anna = marina.rows.find((r) => r.name === 'Anna Schwab')!;
    expect(anna.profiles.map((x) => x.url)).toEqual(['https://nfhca.sportsrecruits.com/athlete/anna_schwab']);
    const marinaHtml = renderToStaticMarkup(createElement(TeamRoster, { view: marina }));
    expect(marinaHtml).toContain('href="/clubs/vcrd"');
    expect(marinaHtml).toContain('Anna Schwab’s club: ');
    expect(marinaHtml).not.toContain('From the school’s list');
  });

  it('shows the coaches and their sources for a team with no list', () => {
    // Sobrato was one until MaxPreps listed its players on 2026-11-13.
    for (const slug of ['del-mar', 'silver-creek']) {
      const view = views.find((v) => v.slug === slug)!.view;
      expect(view.rows, slug).toEqual([]);
      expect(view.coaches.length, slug).toBeGreaterThan(0);
      const html = renderToStaticMarkup(createElement(TeamRoster, { view }));
      for (const c of view.coaches) expect(html, `${slug} ${c.name}`).toContain(c.name);
      expect(html, slug).toContain('Sources');
      for (const c of getEnrichedTeamRoster(slug)!.coaches) expect(html, `${slug} ${c.source}`).toContain(`href="${c.source}"`);
    }
  });

  it('says a pending list will appear once a run collects it, not "after the next one"', () => {
    const base = views[0].view;
    const html = renderToStaticMarkup(
      createElement(TeamRoster, { view: { ...base, status: 'pending', rows: [], conflicts: [], coaches: [], asOf: null } }),
    );
    expect(html).toContain('It will appear once a run collects it.');
    expect(html).not.toContain('after the next one');
  });

  it('says a team no update has covered yet is not collected, and never that MaxPreps lists nobody', () => {
    const base = views[0].view;
    const html = renderToStaticMarkup(
      createElement(TeamRoster, {
        view: { ...base, status: 'pending', rows: [], conflicts: [], coaches: [], asOf: null },
      }),
    );
    expect(html).toContain(`${base.teamName}&#x27;s roster has not been collected yet.`);
    expect(html).not.toContain('MaxPreps lists no players');
    expect(html).not.toContain('could not be read');
    // Every pending team in the committed file renders the same way.
    for (const { slug, view } of views.filter((v) => v.view.status === 'pending')) {
      const out = renderToStaticMarkup(createElement(TeamRoster, { view }));
      expect(out, slug).toContain('has not been collected yet');
      expect(out, slug).not.toMatch(/>(null|undefined)</);
    }
  });
});

describe('TeamRoster: commitment lines', () => {
  // A synthetic row on a real view: the line's markup is what is under test, and no real player is
  // named as committed anywhere data/commitments.json does not say so.
  const si = views.find((v) => v.slug === 'st-ignatius')!.view;
  const committedRow = (status: 'committed' | 'signed', college = 'Example', sport: string | null = null) => ({
    ...si.rows[0],
    key: 'pat-example',
    name: 'Pat Example',
    commitment: {
      status,
      label: status === 'signed' ? ('Signed' as const) : ('Committed' as const),
      srLabel: `college ${sport === null ? '' : `${sport} `}${status === 'signed' ? 'signing' : 'commitment'}`,
      college: { slug: 'example-college', name: college, href: '/commits#st-ignatius-pat-example' },
      sport,
    },
  });
  const withLine = (row: ReturnType<typeof committedRow>) =>
    renderToStaticMarkup(
      createElement(TeamRoster, { view: { ...si, rows: [row, ...si.rows.slice(1)], hasCommitments: true } }),
    );

  it('links the player’s row on /commits, named for the player, right under the facts and above the club line', () => {
    const html = withLine(committedRow('committed'));
    expect(html).toContain('href="/commits#st-ignatius-pat-example"');
    expect(html).toContain('<span><span class="sr-only">Pat Example’s college commitment: </span>Example</span>');
    expect(html).toContain('<span aria-hidden="true" class="text-ink-3">Committed:</span>');
    const row = /<li[^>]*>(?:(?!<\/li>)[\s\S])*?Pat Example(?:(?!<\/li>)[\s\S])*<\/li>/.exec(html)![0];
    const at = row.indexOf('/commits#');
    if (row.includes('/clubs/')) expect(at).toBeLessThan(row.indexOf('/clubs/'));
    if (row.includes('target="_blank"')) expect(at).toBeLessThan(row.indexOf('target="_blank"'));
    // Internal: no arrow, no new tab; and not nowrap, since an official college name must wrap.
    const a = /<a[^>]*href="\/commits#st-ignatius-pat-example"[^>]*>/.exec(html)![0];
    expect(a).not.toContain('target=');
    expect(a).not.toContain('whitespace-nowrap');
  });

  it('names a sport other than field hockey after the college, and in the link’s name', () => {
    const html = withLine(committedRow('committed', 'Example', 'soccer'));
    expect(html).toContain(
      '<span><span class="sr-only">Pat Example’s college soccer commitment: </span>Example<span aria-hidden="true"> (soccer)</span></span>',
    );
    expect(withLine(committedRow('committed'))).not.toContain('(field hockey)');
  });

  it('says "Signed" only for a signed commitment', () => {
    const html = withLine(committedRow('signed'));
    expect(html).toContain('<span aria-hidden="true" class="text-ink-3">Signed:</span>');
    expect(html).toContain('<span class="sr-only">Pat Example’s college signing: </span>');
  });

  it('prints no footnote about commitment lines: the method is on /about, the line itself links /commits', () => {
    const footnote = 'Commitment lines link to the player’s entry on the';
    const html = withLine(committedRow('committed'));
    expect(html).not.toContain(footnote);
    expect(html).not.toContain('Recall is partial');
    expect(html).toContain('href="/commits#st-ignatius-pat-example"');
    for (const { slug, view } of views) {
      expect(renderToStaticMarkup(createElement(TeamRoster, { view })), slug).not.toContain(footnote);
    }
  });
});

describe('TeamRoster: club lines', () => {
  const si = views.find((v) => v.slug === 'st-ignatius')!.view;

  it('links the club’s page, named for the player, between the facts and the profile links', () => {
    const html = renderToStaticMarkup(createElement(TeamRoster, { view: si }));
    expect(html).toContain('href="/clubs/sf-hawks"');
    expect(html).toContain('<span><span class="sr-only">Storey Lewis’s club: </span>SF Hawks</span>');
    expect(html).toContain('<span aria-hidden="true" class="text-ink-3">Club:</span>');
    // The club line comes before the row's profile links.
    const row = /<li[^>]*>(?:(?!<\/li>)[\s\S])*?Storey Lewis(?:(?!<\/li>)[\s\S])*<\/li>/.exec(html)![0];
    expect(row.indexOf('/clubs/sf-hawks')).toBeGreaterThan(-1);
    expect(row.indexOf('/clubs/sf-hawks')).toBeLessThan(row.indexOf('target="_blank"'));
    // Internal links: no arrow, no "opens in a new tab", never prefetched as a row.
    expect(/<a[^>]*href="\/clubs\/sf-hawks"[^>]*>/.exec(html)![0]).not.toContain('target=');
  });

  it('shows the player’s club team on hover, and no tooltip when no source names one', () => {
    const html = renderToStaticMarkup(createElement(TeamRoster, { view: si }));
    const clubLinkOf = (name: string) => {
      const row = new RegExp(`<li[^>]*>(?:(?!</li>)[\\s\\S])*?${name}(?:(?!</li>)[\\s\\S])*</li>`).exec(html)![0];
      return /<a[^>]*href="\/clubs\/sf-hawks"[^>]*>/.exec(row)![0];
    };
    expect(clubLinkOf('Storey Lewis')).toContain('title="U19 Hawks Blue"');
    expect(clubLinkOf('Stella Kwok')).toContain('title="U16 Hawks Blue"');
    expect(clubLinkOf('Dylan Powell')).not.toContain('title=');
  });

  it('prints no footnote about club lines, and says "listed club" only on the line of a player who has one', () => {
    const footnote = 'Club lines link to the club’s page on this site';
    const listed = 'A “listed club” is one a source names';
    const withClubs = renderToStaticMarkup(createElement(TeamRoster, { view: si }));
    expect(withClubs).not.toContain(footnote);
    expect(withClubs).not.toContain('Recall is partial');
    expect(si.hasListedClub).toBe(false);
    expect(withClubs).not.toContain('listed club');
    const losAltos = renderToStaticMarkup(createElement(TeamRoster, { view: views.find((v) => v.slug === 'los-altos')!.view }));
    expect(losAltos).not.toContain(listed);
    expect(losAltos).toContain('<span><span class="sr-only">Riya Mehrotra’s listed club: </span>Fly FHC</span>');
    for (const { slug, view } of views) {
      const html = renderToStaticMarkup(createElement(TeamRoster, { view }));
      expect(html, slug).not.toContain(footnote);
      // ONE legend line under a roster that lists players, none under an empty one.
      expect(html.split('<p class="sx-note">').length - 1, slug).toBeLessThanOrEqual(view.rows.length > 0 ? 1 : 0);
      expect(html, slug).not.toMatch(/\bsx-(card|pill|badge|flag|lift|bleed|flush)\b/);
    }
    const none = renderToStaticMarkup(
      createElement(TeamRoster, { view: { ...si, rows: si.rows.map((r) => ({ ...r, clubs: [] })), hasClubs: false } }),
    );
    expect(none).not.toContain('/clubs/');
  });

  it('separates a row’s groups and clubs so no dot or comma starts a line', () => {
    const sf = views.find((v) => v.slug === 'saint-francis')!.view;
    const html = renderToStaticMarkup(createElement(TeamRoster, { view: sf }));
    // textOf puts a space where each tag was, so compare without whitespace.
    const text = textOf(html).replace(/\s+/g, '');
    expect(text).toContain(
      'Club: Melanie Henderson’s club: NorCal Impact · Earlier clubs: Melanie Henderson’s earlier clubs: Fly FHC, Melanie Henderson’s earlier clubs: Lightning'.replace(/\s+/g, ''),
    );
    // The comma, and the dot before the next group, sit inside the nowrap span of the club link
    // before them: the link is an atomic inline, so a line could otherwise start with either.
    expect(html).toContain('Fly FHC</span></a>,</span></span><span> <span class="whitespace-nowrap"><a');
    expect(html).toMatch(/NorCal Impact<\/span><\/a>\u00a0·<\/span><\/span><\/span><span> <span aria-hidden="true" class="text-ink-3">Earlier clubs:<\/span>\u00a0/);
  });
});

describe('profile link text', () => {
  it('names the platform, and the sport when it is not field hockey', () => {
    expect(profileLabel({ platform: 'ncsa' })).toBe('NCSA profile');
    expect(profileLabel({ platform: 'sportsrecruits', sport: 'lacrosse' })).toBe('SportsRecruits lacrosse profile');
    expect(profileLabel({ platform: 'hudl', sport: 'softball' })).toBe('Hudl softball profile');
    expect(profileLabel({ platform: 'prepsoccer', sport: 'soccer' })).toBe('PrepSoccer soccer profile');
    expect(profileLabel({ platform: 'personal' })).toBe('Recruiting site');
    expect(profileLabel({ platform: 'personal', sport: 'water-polo' })).toBe('Water polo recruiting site');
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
    const row: Pick<MergedPlayer, 'key' | 'fullName' | 'provenance'> = {
      key: 'p1',
      fullName: 'Jane Doe',
      provenance: { name: 'list', grade: 'list', positions: 'list', jersey: { kind: 'school-site', source: 'https://example-school.org/roster', derived: false, preferred: true }, height: null },
    };
    const line = conflictLine(row, overruled, 0);
    expect(line).toMatchObject({ field: 'number', shown: '14', other: '4', sourceLabel: 'the school site', sourceUrl: 'https://example-school.org/roster', listBehind: false, listOverruled: true, listWords: 'MaxPreps’ roster' });
    const base = buildRosterView(TEAMS[0].slug)!;
    const text = decodeEntities(stripTags(renderToStaticMarkup(createElement(TeamRoster, { view: { ...base, conflicts: [line] } })), ''))
      .replace(/\s+/g, ' ')
      .replace(/ \(opens in a new tab\)/g, '');
    expect(text).toContain('Jane Doe: number 14 here, from the school site; MaxPreps’ roster shows 4.');
  });

  it('says so where the list of record names a player twice and its two rows differ', () => {
    const twice: RowConflict = { field: 'jersey', kept: '12', other: '20', kind: 'maxpreps-roster', source: 'https://www.maxpreps.com/x/roster/', listBehind: false, listOverruled: false, listTwice: true };
    const row: Pick<MergedPlayer, 'key' | 'fullName' | 'provenance'> = { key: 'p1', fullName: 'Jane Doe', provenance: { name: 'list', grade: 'list', positions: 'list', jersey: 'list', height: null } };
    const line = conflictLine(row, twice, 0);
    expect(line).toMatchObject({ field: 'number', shown: '12', other: '20', sourceLabel: 'MaxPreps’ roster', listTwice: true, listWords: 'MaxPreps’ roster' });
    const base = buildRosterView(TEAMS[0].slug)!;
    const text = decodeEntities(stripTags(renderToStaticMarkup(createElement(TeamRoster, { view: { ...base, conflicts: [line] } })), ''))
      .replace(/\s+/g, ' ')
      .replace(/ \(opens in a new tab\)/g, '');
    expect(text).toContain('Jane Doe: number 12 here; MaxPreps’ roster lists the player twice, and the other row says 20.');
    expect(conflictLine(row, twice, 0, 'school').sourceLabel).toBe('the school’s list');
  });

  it('says on the page which grade is shown, where it is from, and that the list shows last season\'s', () => {
    const base = buildRosterView(TEAMS[0].slug)!;
    const line = conflictLine(player('recruiting-profile', 'https://www.ncsasports.org/a/b/jane-doe'), behind, 0);
    const text = decodeEntities(stripTags(renderToStaticMarkup(createElement(TeamRoster, { view: { ...base, conflicts: [line] } })), ''))
      .replace(/\s+/g, ' ')
      .replace(/ \(opens in a new tab\)/g, ''); // the link's screen-reader note
    expect(text).toContain(
      `Jane Doe: grade ${senior} here, from the player’s NCSA profile; MaxPreps’ roster still shows last season’s grade, junior.`,
    );
  });
});
