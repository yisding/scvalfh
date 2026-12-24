/**
 * The JV players' recruiting pages: filed by person in data/player-accounts.json, shown on the team page's JV list on
 * the JV squad's rows, each of which names its person (src/store/players/rosters.ts; src/store/levels/jv-profiles.ts
 * gathers them), the profile links on the team page's JV roster (src/site/features/levels/level-roster-view.ts and
 * TeamLevelRoster.tsx) and the JV rows on /recruiting.
 */

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import TeamLevelRoster from '../../../src/site/features/levels/TeamLevelRoster';
import { buildTeamJvRosterView } from '../../../src/site/features/levels/level-roster-view';
import { profileLinks } from '../../../src/site/shared/players/profile-links';
import { buildRecruitingView } from '../../../src/site/features/recruiting/recruiting-view';
import { getJvProfilesFile } from '../../../src/store/levels/jv-profiles';
import { getJvRoster } from '../../../src/store/levels/jv-rosters';
import { readAccountsFile } from '../../../src/ingest/player-registry/registry-file';
import { getEnrichedTeamRoster, getRosterEnrichment, shownNameOf } from '../../../src/store/players/rosters';
import { classOf } from '../../../src/domain/players/class-years';
import type { TeamSlug } from '../../../src/model/ids';
import { REPO } from '../../support/helpers';
import { textOf } from '../../support/html-text';

/** A name as this test compares two sources' spellings of it: case, accents and punctuation aside, its words kept apart. */
function nameWords(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const file = getJvProfilesFile();
/** A JV row's pages, by either spelling of the player's name. */
const getJvPlayerProfiles = (slug: TeamSlug, name: string) =>
  getJvRoster(slug)?.players.find((p) => nameWords(p.fullName) === nameWords(name) || (p.sourceName !== null && nameWords(p.sourceName) === nameWords(name)))?.profiles ?? [];
const accounts = readAccountsFile(REPO)!;
/** Every JV list row with a profile, as the site shows it. */
const entries = file.teams.flatMap((t) => t.players.map((p) => ({ slug: t.slug, ...p })));
describe('the JV lists\u2019 recruiting pages', () => {
  it('carry the JV round\u2019s own record', () => {
    expect(file.capturedAt).toBe(accounts.jvResearch['field-hockey']?.capturedAt);
    expect(file.season).toBe(getRosterEnrichment().season);
  });

  it('say in the footnote when a later, partial search added to them, and nothing when none did', () => {
    const view = buildTeamJvRosterView(entries[0].slug)!;
    const footnote = (profilesAddedOn: string | null) =>
      textOf(renderToStaticMarkup(createElement(TeamLevelRoster, { view: { ...view, profilesAddedOn } })));
    expect(footnote('Dec 15, 2026')).toContain(
      `by hand on ${view.profilesCheckedOn} (a later, partial search on Dec 15, 2026 added to them), and recall is partial`,
    );
    expect(footnote(null)).toContain(`by hand on ${view.profilesCheckedOn}, and recall is partial`);
  });

  it('show on a player on the JV list the team page shows, never a varsity player', () => {
    for (const e of entries) {
      const roster = getJvRoster(e.slug);
      expect(roster, e.slug).not.toBeNull();
      expect(roster!.players.some((p) => p.key === e.key && p.fullName === e.name), `${e.slug}: ${e.name}`).toBe(true);
      const varsity = (getEnrichedTeamRoster(e.slug)?.players ?? []).map((p) => nameWords(p.fullName));
      expect(varsity, `${e.slug}: ${e.name}`).not.toContain(nameWords(e.name));
      expect(getJvPlayerProfiles(e.slug, e.name)).toEqual(e.profiles);
    }
  });

  it('show a JV-marked MaxPreps row\u2019s pages on the JV list (a team whose MaxPreps list is the whole program)', () => {
    for (const t of getRosterEnrichment().teams) {
      const marked = t.players.filter((p) => p.level === 'jv');
      if (marked.length === 0) continue;
      const varsity = getEnrichedTeamRoster(t.slug)!;
      expect(varsity.jvLeftOut, t.slug).toBe(marked.length);
      const jv = getJvRoster(t.slug)!.players;
      // Each is one row of the JV list, under the name the school's list gives her, and off the varsity list.
      for (const m of marked) {
        const row = jv.find((p) => p.athleteIds.includes(m.athleteId));
        expect(row, `${t.slug}: ${m.fullName}`).toBeDefined();
        expect(varsity.players.some((p) => p.athleteIds.includes(m.athleteId)), m.fullName).toBe(false);
        expect(row!.profiles.every((x) => x.platform !== 'maxpreps'), m.fullName).toBe(true);
      }
    }
  });

  it('agree with the JV list\u2019s grade wherever a page states a class year, and link no MaxPreps page', () => {
    for (const e of entries) {
      const grade = getJvRoster(e.slug)!.players.find((p) => p.key === e.key)!.grade;
      for (const x of e.profiles) {
        expect(x.platform, `${e.slug}: ${e.name}`).not.toBe('maxpreps');
        if (x.classOf === null || grade === null) continue;
        expect(x.classOf, `${e.slug}: ${e.name}`).toBe(classOf(file.season, grade));
      }
    }
  });

  it('link no page twice', () => {
    const urls = entries.flatMap((e) => e.profiles.map((x) => x.url));
    expect(new Set(urls).size).toBe(urls.length);
  });
});

describe('the profile links on the team page’s JV roster', () => {
  it('give each listed JV player their links, in the varsity roster’s words, and explain them', () => {
    const slugs = [...new Set(entries.map((e) => e.slug))];
    for (const slug of slugs) {
      const view = buildTeamJvRosterView(slug)!;
      for (const e of entries.filter((x) => x.slug === slug)) {
        const row = view.rows.find((r) => r.name === shownNameOf(e.name, e.slug))!;
        expect(row.profiles.map((p) => p.url).sort(), `${slug}: ${e.name}`).toEqual(profileLinks(e.profiles).map((p) => p.url).sort());
      }
      expect(view.profilePlatforms.length, slug).toBeGreaterThan(0);
      const text = textOf(renderToStaticMarkup(createElement(TeamLevelRoster, { view })));
      expect(text).toMatch(/Profile links/);
      const first = entries.find((x) => x.slug === slug)!;
      expect(text).toContain(`${shownNameOf(first.name, slug)}’s `);
    }
  });

  it('are absent, and unexplained, on a JV roster with none', () => {
    const linked = new Set(entries.map((e) => e.slug));
    // Any team with a JV roster nobody on which has a page; none when every JV roster has one.
    const view = getRosterEnrichment().teams.filter((t) => !linked.has(t.slug)).map((t) => buildTeamJvRosterView(t.slug)).find((v) => v !== null && v.rows.length > 0);
    if (!view) return;
    expect(view.rows.every((r) => r.profiles.length === 0)).toBe(true);
    expect(textOf(renderToStaticMarkup(createElement(TeamLevelRoster, { view })))).not.toMatch(/Profile links/);
  });
});

describe('/recruiting’s JV rows', () => {
  const view = buildRecruitingView();
  const rows = view.regions.flatMap((r) => r.leagues.flatMap((l) => l.schools.flatMap((s) => s.rows.map((row) => ({ slug: s.slug, row })))));

  it('list every JV player with a profile or a club line, after the school’s varsity rows, with "JV" leading the facts and no commitment', () => {
    const jv = rows.filter((r) => r.row.jv);
    // A JV row is listed for its profile links, or for its club line alone (data/<sport>/clubs.json jvAffiliations).
    const withProfile = jv.filter((r) => r.row.profiles.length > 0);
    expect(withProfile.length).toBe(entries.length);
    expect(jv.filter((r) => r.row.profiles.length === 0).every((r) => r.row.clubs.length > 0)).toBe(true);
    expect(view.counts.jvWithProfile).toBe(jv.length);
    expect(view.counts.jvWithClub).toBe(jv.filter((r) => r.row.clubs.length > 0).length);
    for (const { slug, row } of jv) {
      expect(row.facts[0]).toBe('JV');
      expect(row.commitment).toBeNull();
      expect(row.profiles.length + row.clubs.length).toBeGreaterThan(0);
      const school = rows.filter((r) => r.slug === slug).map((r) => r.row.jv);
      expect(school.indexOf(true), slug).toBe(school.length - school.filter(Boolean).length);
    }
    if (jv.length > 0) {
      expect(view.lede).toMatch(
        view.counts.jvWithClub
          ? /and every JV player with a recruiting profile or a youth club, school by school\./
          : /and every JV player with a recruiting profile, school by school\./,
      );
    }
  });
});
