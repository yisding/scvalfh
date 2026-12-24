/**
 * The si.com team ids and page addresses found on its standings and team pages: how the registry's ids were found, and
 * how a changed one is noticed.
 */

import type { TeamSlug } from '../../../model/ids';
import { resolveSbliveSide, sbliveIdFromWebPath, type SbliveResolution } from './identity';
import { StandingsPropsSchema, TeamGamesPropsSchema } from './payload';
import { requireBlock } from './react-props';

export interface SbliveTeamRef {
  sbliveTeamId: string;
  name: string;
  webPath: string;
  slug: TeamSlug | null;
  via?: SbliveResolution['via'];
}

/**
 * Harvest `{id, name, webPath}` from a league standings page. The RECORDS on that page are
 * deliberately ignored — only the web paths are usable, because SBLive's league buckets are wrong
 * (DATA-SOURCES §1.2 caveat 1). This is how the si.com team slugs are recovered instead of guessed.
 */
export function parseStandingsTeamRefs(html: string, url = ''): SbliveTeamRef[] {
  const props = StandingsPropsSchema.parse(requireBlock(html, 'organizations/Standings', url));
  const out: SbliveTeamRef[] = [];
  for (const row of props.query.organization.teamStandings) {
    const webPath = row.team.webPath ?? null;
    const id = sbliveIdFromWebPath(webPath) ?? (row.team.id === undefined ? null : String(row.team.id));
    if (!id || !webPath) continue;
    const r = resolveSbliveSide({ name: row.team.name, webPath, rawId: row.team.id, image: row.team.image });
    out.push({ sbliveTeamId: id, name: row.team.name, webPath, slug: r.slug, via: r.via });
  }
  return out;
}

/** Every opponent web path a team page mentions — the other half of the slug harvest. */
export function harvestTeamWebPaths(html: string, url = ''): SbliveTeamRef[] {
  const props = TeamGamesPropsSchema.parse(requireBlock(html, 'teams/Games', url));
  const seen = new Map<string, SbliveTeamRef>();
  const add = (name: string | undefined, webPath: string | null | undefined, image: string | null | undefined) => {
    const id = sbliveIdFromWebPath(webPath);
    if (!id || !name || !webPath) return;
    if (!seen.has(id)) {
      const r = resolveSbliveSide({ name, webPath, image });
      seen.set(id, { sbliveTeamId: id, name, webPath, slug: r.slug, via: r.via });
    }
  };
  add(props.query.team.name, props.query.team.webPath, props.query.team.image);
  for (const node of props.query.team.games.nodes) {
    add(node.featured.team?.name, node.featured.team?.webPath, node.featured.team?.image);
    add(node.opponent.team.name, node.opponent.team.webPath, node.opponent.team.image);
  }
  return [...seen.values()];
}
