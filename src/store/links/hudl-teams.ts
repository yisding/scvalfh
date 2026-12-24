/**
 * data/<sport>/hudl-teams.json — each registry team's own page on Hudl's fan site (fan.hudl.com), where we found one. The
 * team page's Elsewhere row links it ("Hudl") beside MaxPreps and SI.com. Checked once at module scope
 * (src/domain/links/hudl-teams.ts), so a bad file fails at import.
 *
 * The page is the school's varsity team in this build's sport and gender on Hudl: its schedule, its livestreams and replays,
 * and its roster. Nothing on the site is read from it: Hudl's rosters carry over from one season to the next, so a page's
 * "2026-2027" roster can be last season's team (docs/links-and-mascots.md, "Hudl team pages").
 *
 * Each school was found through Hudl's public GraphQL endpoint (docs/DATA-SOURCES.md, "Hudl team pages"): the school by name
 * and city (`fanSearch`), its teams (`teamHeadersForSchool`), and the team's canonical address
 * (`teamHeader.teamProfileUrl`), which is the `url` here. A team that was searched for and not linked is listed in
 * `unmatched` with the reason, so a later round need not look again; a team in neither list was not searched. Research,
 * written by a script run by hand (`builtBy`); no data job rewrites it.
 */

import { loadHudlTeams } from '../../domain/links/hudl-teams';
import type { HudlTeam, HudlTeamsFile } from '../../domain/links/hudl-teams';
import { bundledHudlTeams } from '../bundled/hudl-teams';

const FILE = loadHudlTeams(bundledHudlTeams);

const BY_TEAM = new Map(FILE.teams.map((t) => [t.slug, t]));

export function getHudlTeamsFile(): HudlTeamsFile {
  return FILE;
}

/** A team's page on Hudl's fan site, when the file has one. */
export function getTeamHudl(slug: string): HudlTeam | null {
  return BY_TEAM.get(slug) ?? null;
}
