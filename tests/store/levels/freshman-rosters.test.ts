/**
 * The freshman rosters, on boys basketball's committed files: data/basketball/freshman-rosters.json (MaxPreps'
 * freshman roster pages, `pnpm fetch-rosters --level freshman`), the freshman squads `pnpm build-players` publishes
 * from it and from the schools' own lists (data/basketball/team-rosters.json `freshman`), src/store/levels/freshman-rosters.ts
 * and the team page's freshman roster section (src/site/features/levels/level-roster-view.ts buildTeamFreshmanRosterView,
 * TeamLevelRoster). A basketball build's registry names the teams, so this file sets the switch before importing
 * anything that reads it.
 */
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeAll, describe, expect, it, vi } from 'vitest';

import { REPO, runScript } from '../../support/helpers';
import { textOf } from '../../support/html-text';

type View = typeof import('../../../src/site/features/levels/level-roster-view');
type Roster = typeof import('../../../src/store/levels/freshman-rosters');
type Rosters = typeof import('../../../src/store/players/rosters');
type Teams = typeof import('../../../src/catalog/teams/teams');
type Url = typeof import('../../../src/ingest/sources/maxpreps/requests');
type Schema = typeof import('../../../src/domain/players/roster-capture-schema');

let view: View;
let roster: Roster;
let rosters: Rosters;
let teams: Teams;
let url: Url;
let schema: Schema;
let TeamLevelRoster: typeof import('../../../src/site/features/levels/TeamLevelRoster').default;

const read = (name: string): unknown => JSON.parse(readFileSync(path.join(REPO, 'data', 'basketball', name), 'utf8'));

beforeAll(async () => {
  vi.stubEnv('SCVAL_SPORT', 'basketball');
  vi.resetModules();
  view = await import('../../../src/site/features/levels/level-roster-view');
  roster = await import('../../../src/store/levels/freshman-rosters');
  rosters = await import('../../../src/store/players/rosters');
  teams = await import('../../../src/catalog/teams/teams');
  url = await import('../../../src/ingest/sources/maxpreps/requests');
  schema = await import('../../../src/domain/players/roster-capture-schema');
  TeamLevelRoster = (await import('../../../src/site/features/levels/TeamLevelRoster')).default;
});

const html = (slug: string) => {
  const v = view.buildTeamFreshmanRosterView(slug as never);
  if (!v) throw new Error(`${slug}: no freshman roster`);
  return textOf(renderToStaticMarkup(createElement(TeamLevelRoster, { view: v })));
};

describe('data/basketball/freshman-rosters.json', () => {
  it('holds one MaxPreps freshman roster entry per registry school, each read from its freshman roster page', () => {
    const file = schema.RostersSchema.parse(read('freshman-rosters.json'));
    expect(file.teams.map((t) => t.slug).sort()).toEqual(teams.TEAMS.map((t) => t.slug).sort());
    for (const t of file.teams) {
      expect(t.rosterUrl, t.slug).toBe(url.freshmanRosterUrl(teams.getTeamBySlug(t.slug)!));
      expect(t.rosterUrl, t.slug).toMatch(/\/basketball\/freshman\/(winter\/)?roster\/$/);
    }
  });

  it('a freshman page MaxPreps answered 404 when it was captured replays as that 404: an empty roster, not a failure', () => {
    const gunn = teams.getTeamBySlug('gunn')!;
    const league = teams.TEAMS.filter((t) => t.league === gunn.league);
    const dir = mkdtempSync(path.join(tmpdir(), 'scvalfh-freshman-404-'));
    for (const t of league) writeFileSync(path.join(dir, `freshman-roster-${t.slug}.404`), `${url.freshmanRosterUrl(t)}\n`, 'utf8');
    const out = path.join(dir, 'freshman-rosters.json');
    const res = runScript(
      'scripts/refresh/fetch-rosters.ts',
      ['--level', 'freshman', '--fixtures', dir, '--leagues', gunn.league, '--out', out, '--fetched-at', '2026-12-15T00:00:00.000Z'],
      { env: { ...process.env, SCVAL_SPORT: 'basketball' } },
    );
    expect(res.status, res.output).toBe(0);
    const file = schema.RostersSchema.parse(JSON.parse(readFileSync(out, 'utf8')));
    for (const t of league) {
      const row = file.teams.find((r) => r.slug === t.slug)!;
      expect(row.status, t.slug).toBe('empty');
      expect(row.warnings, t.slug).toEqual(['MaxPreps has no freshman team page for this school (HTTP 404)']);
    }
  });
});

describe('the freshman squads', () => {
  it('every team of a build with the level has one, never repeating a varsity or JV player', () => {
    for (const t of rosters.getRosters().teams) {
      expect(t.freshman, t.slug).toBeDefined();
      const above = new Set([...t.varsity.players, ...t.jv.players].flatMap((l) => (l.playerId ? [l.playerId] : [])));
      for (const l of t.freshman!.players) if (l.playerId) expect(above.has(l.playerId), `${t.slug} ${l.name}`).toBe(false);
    }
  });

  it('a school with no list at the level has no freshman roster, and no section', () => {
    const none = rosters.getRosters().teams.find((t) => t.freshman!.record === null)!;
    expect(roster.getFreshmanRoster(none.slug as never)).toBeNull();
    expect(view.buildTeamFreshmanRosterView(none.slug as never)).toBeNull();
  });
});

describe('the team page’s freshman roster section', () => {
  it("Mitty: the school's own two lists, under a heading for each of its freshman teams", () => {
    const v = view.buildTeamFreshmanRosterView('mitty' as never)!;
    expect(v).toMatchObject({ level: 'freshman', source: 'school-site', sourceUrl: null, profilesCheckedOn: null });
    expect(v.sections.map((s) => [s.name, s.rows.length])).toEqual([
      ['Freshman A', 13],
      ['Freshman B', 11],
    ]);
    const text = html('mitty');
    expect(text).toContain('Freshman A');
    expect(text).toContain('Freshman B');
    expect(text).toContain('Mitty’s own freshman list, as of');
    expect(text).not.toContain('JV');
  });

  it('a MaxPreps list: in its own words, linked', () => {
    const v = view.buildTeamFreshmanRosterView('terra-nova' as never)!;
    expect(v).toMatchObject({ level: 'freshman', source: 'maxpreps' });
    expect(v.sections).toHaveLength(1);
    expect(v.sections[0].name).toBeNull();
    expect(v.rows.length).toBeGreaterThan(0);
    const text = html('terra-nova');
    expect(text).toContain('What the coach entered on MaxPreps’ freshman roster as of');
    expect(text).toContain('MaxPreps freshman roster');
  });

  it('a list whose every player is on the varsity or JV roster says so, in place of the grid', () => {
    const all = rosters.getRosters().teams.find((t) => t.freshman!.record !== null && t.freshman!.players.length === 0 && t.freshman!.elsewhere > 0);
    if (!all) return;
    expect(html(all.slug)).toContain('is on the varsity or JV roster above, so none is repeated here.');
  });
});
