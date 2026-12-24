/**
 * data/field-hockey/hudl-teams.json — each registry team's own page on Hudl's fan site (fan.hudl.com), where we found
 * one, keyed by team slug. The team page's Elsewhere row links it ("Hudl") beside MaxPreps and SI.com.
 *
 * The page is the school's varsity team in this build's sport and gender (girls field hockey, girls soccer, boys
 * basketball, girls volleyball) on Hudl: its schedule, its livestreams and replays, and its roster. It is a link,
 * not a source: nothing on the site is read from it (Hudl's rosters carry over from one season to the next, so a
 * page's "2026-2027" roster can be last season's team; README, "Hudl team pages").
 *
 * Each school was found through Hudl's public GraphQL endpoint (docs/DATA-SOURCES.md, "Hudl team pages"): the
 * school by name and city (`fanSearch`), its teams (`teamHeadersForSchool`), and the team's canonical address
 * (`teamHeader.teamProfileUrl`), which is the `url` here. A team that was searched for and not linked is listed in
 * `unmatched` with the reason (the school is not on Hudl, it has no such team there), so a later round need not
 * look again; a team in neither list was not searched.
 *
 * Research, written by a script run by hand (`builtBy`); no data job rewrites it.
 *
 * Invariants, checked once at module scope so a bad file fails at import:
 *   1. a slug is a registry team, and appears once across `teams` and `unmatched`
 *   2. `url` is an https fan.hudl.com team page, and its organization and team ids are the record's
 *   3. no Hudl team is two registry teams'
 *
 * One file per sport, as data/field-hockey/instagram.json: data/soccer/, data/basketball/, data/volleyball/ and
 * data/val-soccer/.
 */

import { z } from 'zod';

import bundledFieldHockey from '../../../data/field-hockey/hudl-teams.json';
import bundledBasketball from '../../../data/basketball/hudl-teams.json';
import bundledVolleyball from '../../../data/volleyball/hudl-teams.json';
import bundledSoccer from '../../../data/soccer/hudl-teams.json';
import bundledValSoccer from '../../../data/val-soccer/hudl-teams.json';
import { calendarDateKey, httpsUrl, slugId, validateData } from '../../core/schema-primitives';
import { DATA_DIR } from '../../catalog/sports/current';
import { TEAMS } from '../../catalog/teams/teams';

/** This build's copy (data/<sport>/: src/catalog/sports/current.ts DATA_DIR). */
const bundled = process.env.SCVAL_SPORT === 'basketball' ? bundledBasketball : process.env.SCVAL_SPORT === 'volleyball' ? bundledVolleyball : process.env.SCVAL_SPORT === 'val-soccer' ? bundledValSoccer : process.env.SCVAL_SPORT === 'soccer' ? bundledSoccer : bundledFieldHockey;

const text = z.string().trim().min(1);
const hudlId = z.string().regex(/^[1-9][0-9]*$/, 'expected a Hudl id: digits');

/** `https://fan.hudl.com/usa/<state>/<city>/organization/<org id>/<org>/team/<team id>/<team>`, Hudl's own form. */
const TEAM_PAGE = /^https:\/\/fan\.hudl\.com\/usa\/[a-z]{2}\/[a-z0-9-]+\/organization\/([1-9][0-9]*)\/[a-z0-9-]+\/team\/([1-9][0-9]*)\/[a-z0-9-]+$/;

/** A team's page on Hudl's fan site, as Hudl's `teamProfileUrl` gives it. */
export const hudlTeamUrl = httpsUrl.refine((v) => TEAM_PAGE.test(v), 'expected a fan.hudl.com team page (…/organization/<id>/…/team/<id>/…)');

export const HudlTeamSchema = z.strictObject({
  /** The registry team (src/catalog/teams/teams.ts). */
  slug: slugId,
  url: hudlTeamUrl,
  /** Hudl's organization (school) id and team id, as in `url`. */
  hudlOrganizationId: hudlId,
  hudlTeamId: hudlId,
  /** The school's and the team's names on Hudl ("Lynbrook High School", "Girls Varsity Soccer"), for maintainers. Never rendered. */
  hudlOrganization: text,
  hudlTeam: text,
  /** What the match rests on when it is not plain (a city Hudl files the school under, one of two teams), for maintainers. Never rendered. */
  note: text.optional(),
  checkedOn: calendarDateKey,
});

export type HudlTeam = z.infer<typeof HudlTeamSchema>;

/** A team searched for on Hudl and not linked, with the reason. Never rendered. */
export const UnmatchedHudlTeamSchema = z.strictObject({
  slug: slugId,
  why: text,
  checkedOn: calendarDateKey,
});

export type UnmatchedHudlTeam = z.infer<typeof UnmatchedHudlTeamSchema>;

export const HudlTeamsFileSchema = z.strictObject({
  /** How the file was made. */
  builtBy: text,
  capturedAt: calendarDateKey,
  /** Method and rules, in words. */
  notes: z.array(text),
  teams: z.array(HudlTeamSchema),
  unmatched: z.array(UnmatchedHudlTeamSchema),
});

export type HudlTeamsFile = z.infer<typeof HudlTeamsFileSchema>;

/**
 * Parse `raw` and check what the schema cannot see: invariants 1 to 3. Throws
 * `data/<sport>/hudl-teams.json: <list> <slug>: <what>` on the first failure. The tests call it on files built in memory.
 */
export function loadHudlTeams(raw: unknown): HudlTeamsFile {
  const file = validateData(`${DATA_DIR}/hudl-teams.json`, HudlTeamsFileSchema, raw);
  const teamSlugs = new Set<string>(TEAMS.map((t) => t.slug));
  const fail = (list: string, slug: string, what: string): never => {
    throw new Error(`${DATA_DIR}/hudl-teams.json: ${list} ${slug}: ${what}`);
  };
  const seen = new Set<string>();
  const hudlOwner = new Map<string, string>();
  for (const t of file.teams) {
    if (!teamSlugs.has(t.slug)) fail('teams', t.slug, 'not a registry team');
    if (seen.has(t.slug)) fail('teams', t.slug, 'listed twice');
    seen.add(t.slug);
    const [, org, team] = TEAM_PAGE.exec(t.url)!;
    if (org !== t.hudlOrganizationId || team !== t.hudlTeamId) {
      fail('teams', t.slug, `url names organization ${org} and team ${team}, not ${t.hudlOrganizationId} and ${t.hudlTeamId}`);
    }
    const other = hudlOwner.get(t.hudlTeamId);
    if (other) fail('teams', t.slug, `Hudl team ${t.hudlTeamId} is already ${other}'s`);
    hudlOwner.set(t.hudlTeamId, t.slug);
  }
  for (const u of file.unmatched) {
    if (!teamSlugs.has(u.slug)) fail('unmatched', u.slug, 'not a registry team');
    if (seen.has(u.slug)) fail('unmatched', u.slug, 'listed twice');
    seen.add(u.slug);
  }
  return file;
}

const FILE = loadHudlTeams(bundled);
const BY_TEAM = new Map(FILE.teams.map((t) => [t.slug, t]));

export function getHudlTeamsFile(): HudlTeamsFile {
  return FILE;
}

/** A team's page on Hudl's fan site, when the file has one. */
export function getTeamHudl(slug: string): HudlTeam | null {
  return BY_TEAM.get(slug) ?? null;
}
