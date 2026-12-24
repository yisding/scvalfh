/**
 * The JV rosters: data/field-hockey/jv-rosters.json (MaxPreps' JV roster pages, `pnpm fetch-rosters --level jv`),
 * data/field-hockey/jv-rosters-school-sites.json (the schools' own JV lists, transcribed), src/store/levels/jv-rosters.ts
 * (which list a school gets, less its varsity players) and the team page's JV roster section
 * (src/site/features/levels/level-roster-view.ts and TeamLevelRoster.tsx).
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import TeamLevelRoster from '../../../src/site/features/levels/TeamLevelRoster';
import { buildTeamJvRosterView } from '../../../src/site/features/levels/level-roster-view';
import { getJvRoster } from '../../../src/store/levels/jv-rosters';
import { JvSiteRostersFileSchema } from '../../../src/domain/levels/school-site-rosters-schema';
import { readJvSiteRosters, readRosterCapture } from '../../../src/ingest/player-registry/roster-captures';
import { getEnrichedTeamRoster } from '../../../src/store/players/rosters';
import { ROSTER_TEAM_COUNT, RostersSchema } from '../../../src/domain/players/roster-capture-schema';
import { TEAMS, getTeamBySlug } from '../../../src/catalog/teams/teams';
import { REPO } from '../../support/helpers';
import { textOf } from '../../support/html-text';
import { jvRosterUrl } from '../../../src/ingest/sources/maxpreps/requests';

const read = (name: string): unknown => JSON.parse(readFileSync(path.join(REPO, 'data', 'field-hockey', name), 'utf8'));

describe('data/field-hockey/jv-rosters.json', () => {
  const file = RostersSchema.parse(read('jv-rosters.json'));

  it('holds one MaxPreps JV roster entry per registry school, each read from its JV roster page', () => {
    expect(file.teams).toHaveLength(ROSTER_TEAM_COUNT);
    for (const t of file.teams) {
      expect(t.rosterUrl, t.slug).toBe(jvRosterUrl(getTeamBySlug(t.slug)!));
      expect(t.rosterUrl, t.slug).toMatch(/\/field-hockey\/jv\/roster\/$/);
    }
    expect(readRosterCapture('jv')).toEqual(file);
  });
});

describe('data/field-hockey/jv-rosters-school-sites.json', () => {
  const file = JvSiteRostersFileSchema.parse(read('jv-rosters-school-sites.json'));
  /** The season as a school's page writes it ("2026-27"), from the rosters' own ("26-27"). */
  const season = `20${RostersSchema.parse(read('jv-rosters.json')).season}`;

  it('validates, one entry per school, each list this season’s and dated', () => {
    expect(readJvSiteRosters()).toEqual(file);
    expect(file.teams.length).toBeGreaterThan(0);
    for (const t of file.teams) {
      expect(t.season, t.slug).toBe(season);
      expect(t.seasonEvidence.length, t.slug).toBeGreaterThan(0);
      expect(t.checkedOn <= file.capturedAt, t.slug).toBe(true);
    }
  });

  it('takes a list no public page carries only with both of its addresses null', () => {
    const t = { ...file.teams[0], readUrl: null, pageUrl: null };
    expect(JvSiteRostersFileSchema.safeParse({ ...file, teams: [t] }).success).toBe(true);
    expect(JvSiteRostersFileSchema.safeParse({ ...file, teams: [{ ...t, readUrl: file.teams[0].readUrl }] }).success).toBe(false);
  });

  it('lists players only: what stands in the number column is a number or a goalkeeper’s G, never a manager', () => {
    for (const t of file.teams) {
      for (const p of t.players) if (p.jersey !== null) expect(p.jersey, `${t.slug} ${p.name}`).toMatch(/\d|^GK?$/);
    }
  });

  it('never guesses: names are re-cased only out of all-lower-case or all-capitals', () => {
    for (const t of file.teams) {
      for (const p of t.players) {
        expect(p.name, t.slug).not.toBe(p.name.toLowerCase());
        expect(p.name, t.slug).not.toBe(p.name.toUpperCase());
      }
    }
  });
});

describe('getJvRoster: which list a school gets', () => {
  const sites = new Map(readJvSiteRosters().teams.map((t) => [t.slug, t]));
  const maxpreps = new Map(readRosterCapture('jv').teams.map((t) => [t.slug, t]));

  it('the fuller list, less varsity players, where both sources have one (the school’s on a tie); else the one there is', () => {
    for (const t of TEAMS) {
      const roster = getJvRoster(t.slug);
      const mp = maxpreps.get(t.slug)!;
      const hasSite = sites.has(t.slug);
      const hasMp = mp.players.length > 0;
      if (!hasSite && !hasMp) {
        expect(roster, t.slug).toBeNull();
        continue;
      }
      expect(roster, t.slug).not.toBeNull();
      expect(roster!.chosenBy, t.slug).toBe('rule');
      if (roster!.other) {
        // The other list is named only when it lists a JV player who is not on varsity.
        expect(hasSite && hasMp, t.slug).toBe(true);
        expect(roster!.other.count, t.slug).toBeGreaterThan(0);
        expect(roster!.players.length, t.slug).toBeGreaterThanOrEqual(roster!.other.count);
        if (roster!.players.length === roster!.other.count) expect(roster!.source, t.slug).toBe('school-site');
      } else if (!(hasSite && hasMp)) {
        expect(roster!.source, t.slug).toBe(hasSite ? 'school-site' : 'maxpreps');
      }
      if (roster!.source === 'maxpreps') expect(roster!.url, t.slug).toBe(mp.rosterUrl);
      else expect(roster!.url, t.slug).toBe(sites.get(t.slug)!.pageUrl);
    }
  });

  it('leaves out every player on the varsity roster the page shows, and counts them; a player a list names twice is one row', () => {
    for (const t of TEAMS) {
      const roster = getJvRoster(t.slug);
      if (!roster) continue;
      const varsity = getEnrichedTeamRoster(t.slug)?.players ?? [];
      const names = new Set(varsity.map((p) => p.fullName.toLowerCase()));
      const people = new Set(varsity.flatMap((p) => (p.playerId === null ? [] : [p.playerId])));
      for (const p of roster.players) {
        expect(names.has(p.fullName.toLowerCase()), `${t.slug}: ${p.fullName}`).toBe(false);
        if (p.playerId !== null) expect(people.has(p.playerId), `${t.slug}: ${p.fullName}`).toBe(false);
      }
      expect(new Set(roster.players.map((p) => p.key)).size, t.slug).toBe(roster.players.length);
      const listed = roster.source === 'school-site' ? sites.get(t.slug)!.players.length : maxpreps.get(t.slug)!.players.length;
      expect(roster.players.length + roster.onVarsity, t.slug).toBeLessThanOrEqual(listed);
      // …and nobody the list names is lost: every row it has is a JV row here or a varsity player.
      const rowNames = roster.source === 'school-site' ? sites.get(t.slug)!.players.map((p) => p.name) : maxpreps.get(t.slug)!.players.map((p) => p.fullName);
      if (new Set(rowNames.map((n) => n.toLowerCase())).size === rowNames.length) {
        expect(roster.players.length + roster.onVarsity, t.slug).toBe(listed);
      }
    }
  });
});

describe('the team page’s JV roster section', () => {
  it('is built for exactly the schools some source lists JV players for', () => {
    for (const t of TEAMS) {
      expect(buildTeamJvRosterView(t.slug) === null, t.slug).toBe(getJvRoster(t.slug) === null);
    }
  });

  it('prints only facts the source gives, in the site’s words', () => {
    for (const t of TEAMS) {
      const view = buildTeamJvRosterView(t.slug);
      if (!view) continue;
      for (const row of view.rows) {
        for (const fact of row.facts) {
          // A position MaxPreps' code list does not know ("SW") is printed as entered, as on the varsity roster.
          expect(fact, `${t.slug}: ${row.name}`).toMatch(/^(Freshman|Sophomore|Junior|Senior|Grade \d+|\d'\d{1,2}"|[A-Z][A-Za-z]*( \/ [A-Z][A-Za-z]*)*)$/);
          expect(fact).not.toMatch(/null|undefined/);
        }
      }
    }
  });

  it('renders every listed player, and says how many more are on the varsity roster', () => {
    for (const t of TEAMS) {
      const view = buildTeamJvRosterView(t.slug);
      if (!view || view.rows.length === 0) continue;
      const text = textOf(renderToStaticMarkup(createElement(TeamLevelRoster, { view })));
      for (const row of view.rows) expect(text, `${t.slug}: ${row.name}`).toContain(row.name);
      // The players left out for the varsity roster are counted in a sentence of their own.
      expect(/more players? on .+ (is|are) on the varsity roster/.test(text), t.slug).toBe(view.onVarsity > 0);
    }
  });

  it('says so, in place of the grid, when every player listed is on the varsity roster', () => {
    const allVarsity = TEAMS.map((t) => buildTeamJvRosterView(t.slug)).find((v) => v && v.rows.length === 0 && v.onVarsity > 0);
    if (!allVarsity) return;
    const text = textOf(renderToStaticMarkup(createElement(TeamLevelRoster, { view: allVarsity })));
    expect(text).toMatch(/is on the varsity roster above, so none is repeated here\./);
  });
});
