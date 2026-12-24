/**
 * data/<sport>/hudl-teams.json (src/store/links/hudl-teams.ts): the committed files load and keep every invariant, each in its
 * own build (SCVAL_SPORT stubbed, modules reset, as tests/catalog/sports/volleyball.test.ts does) and each covering every team of that
 * build's registry, the team
 * page's Elsewhere row links a team's Hudl page where the file has one, and a bad file — built in memory from the real
 * one, never written to disk — is refused at load with a message naming the list, the slug and what is wrong.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TeamElsewhere } from '../../src/site/features/teams/TeamElsewhere';
import { getHudlTeamsFile, getTeamHudl } from '../../src/store/links/hudl-teams';
import { HudlTeamsFileSchema, loadHudlTeams, type HudlTeamsFile } from '../../src/domain/links/hudl-teams';
import { getTeamBySlug } from '../../src/catalog/teams/teams';
import { REPO } from '../support/helpers';

const raw = JSON.parse(readFileSync(path.join(REPO, 'data', 'field-hockey', 'hudl-teams.json'), 'utf8')) as HudlTeamsFile;
const copy = (): HudlTeamsFile => structuredClone(raw);

describe('data/field-hockey/hudl-teams.json', () => {
  const file = getHudlTeamsFile();

  it('loads, with linked teams and the teams searched for and not linked', () => {
    expect(file.teams.length).toBeGreaterThan(0);
    expect(file.unmatched.length).toBeGreaterThan(0);
  });

  it('names only registry teams, each once across both lists, and no Hudl team twice', () => {
    const slugs = [...file.teams, ...file.unmatched].map((t) => t.slug);
    for (const s of slugs) expect(getTeamBySlug(s), s).toBeDefined();
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(new Set(file.teams.map((t) => t.hudlTeamId)).size).toBe(file.teams.length);
  });

  it('links each team to a fan.hudl.com team page naming its own organization and team ids', () => {
    for (const t of file.teams) {
      expect(t.url, t.slug).toMatch(
        new RegExp(`^https://fan\\.hudl\\.com/usa/[a-z]{2}/[a-z0-9-]+/organization/${t.hudlOrganizationId}/[a-z0-9-]+/team/${t.hudlTeamId}/[a-z0-9-]+$`),
      );
    }
  });

  it('serves each team’s page by slug', () => {
    const t = file.teams[0]!;
    expect(getTeamHudl(t.slug)).toEqual(t);
    expect(getTeamHudl(file.unmatched[0]!.slug)).toBeNull();
    expect(getTeamHudl('no-such-team')).toBeNull();
  });

  it('parses the soccer, basketball, volleyball and VAL files', () => {
    for (const sport of ['soccer', 'basketball', 'volleyball', 'val-soccer']) {
      const f = JSON.parse(readFileSync(path.join(REPO, 'data', sport, 'hudl-teams.json'), 'utf8')) as unknown;
      expect(HudlTeamsFileSchema.safeParse(f).success, sport).toBe(true);
    }
  });
});

describe('every build’s file, loaded in its own build', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  // The loader checks only the records a file has, so a team added to a registry later loads unsearched (its page has
  // no Hudl link) rather than failing the build; the committed files, though, were researched for every team.
  it.each(['field-hockey', 'soccer', 'basketball', 'volleyball', 'val-soccer'])(
    '%s: keeps every invariant against that registry and lists each of its teams once, linked or unmatched',
    async (sport) => {
      vi.stubEnv('SCVAL_SPORT', sport);
      vi.resetModules();
      const { TEAMS } = await import('../../src/catalog/teams/teams');
      const hudl = await import('../../src/store/links/hudl-teams');
      const file = hudl.getHudlTeamsFile();
      const listed = [...file.teams, ...file.unmatched].map((t) => t.slug).sort();
      expect(listed).toEqual(TEAMS.map((t) => t.slug).sort());
      for (const t of file.teams) expect(hudl.getTeamHudl(t.slug)?.url, t.slug).toBe(t.url);
    },
  );
});

describe('the team page’s Elsewhere row', () => {
  const render = (slug: string) =>
    renderToStaticMarkup(
      createElement(TeamElsewhere, {
        team: getTeamBySlug(slug)!,
        sblive: undefined,
        history: undefined,
        historySize: 0,
        historyScope: '',
        historyTied: false,
      }),
    );

  it('links the team’s Hudl page where the file has one, and nothing where it has none', () => {
    const linked = getHudlTeamsFile().teams[0]!;
    const html = render(linked.slug);
    expect(html).toContain(`href="${linked.url}"`);
    expect(html).toMatch(/>Hudl</);
    const none = getHudlTeamsFile().unmatched[0]!;
    expect(render(none.slug)).not.toMatch(/fan\.hudl\.com/);
  });
});

describe('loadHudlTeams refuses a bad file', () => {
  it('a slug that is not a registry team, or one listed twice', () => {
    const f = copy();
    f.teams[0]!.slug = 'no-such-team';
    expect(() => loadHudlTeams(f)).toThrow('data/field-hockey/hudl-teams.json: teams no-such-team: not a registry team');
    const g = copy();
    g.unmatched.push({ slug: g.teams[0]!.slug, why: 'not on Hudl', checkedOn: '2026-11-29' });
    expect(() => loadHudlTeams(g)).toThrow(/unmatched .*: listed twice/);
  });

  it('a page that is not a fan.hudl.com team page, or whose ids are not the record’s', () => {
    const f = copy();
    f.teams[0]!.url = 'https://www.hudl.com/team/v2/629869';
    expect(() => loadHudlTeams(f)).toThrow(/fan\.hudl\.com team page/);
    const g = copy();
    g.teams[0]!.hudlTeamId = '1';
    expect(() => loadHudlTeams(g)).toThrow(/url names organization/);
  });

  it('a Hudl team two registry teams share', () => {
    const f = copy();
    const other = f.unmatched.shift()!;
    f.teams.push({ ...f.teams[0]!, slug: other.slug });
    expect(() => loadHudlTeams(f)).toThrow(/is already/);
  });
});
