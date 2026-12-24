/**
 * The read API for the JV rosters: one list per school.
 *
 * A school's JV squad is one of data/<sport>/team-rosters.json's (src/store/players/rosters.ts): the file
 * `pnpm build-players` writes from the player registry, which reads two JV sources:
 *
 *   - data/<sport>/jv-rosters.json is each registry school's MaxPreps JV roster page (`<team URL>jv/roster/`,
 *     the JV sport season), rebuilt by `pnpm fetch-rosters --level jv` with the varsity roster's own
 *     parser and the same file contract (src/domain/players/roster-capture-schema.ts RostersSchema).
 *   - data/<sport>/jv-rosters-school-sites.json is the JV lists the schools' own athletics sites (or the page
 *     a school links as its roster) publish for 2026-27, transcribed by hand with the date each was read
 *     and the evidence for its season (the posture of src/domain/levels/jv-school-sites.ts for JV results). Its contract is
 *     src/domain/levels/school-site-rosters-schema.ts; neither file is bundled, and nothing here reads one
 *     (src/ingest/player-registry/roster-captures.ts does, for the scripts and the tests).
 *
 * A player on the school's varsity squad is not repeated on its JV list, and the list counts them (`onVarsity`):
 * several MaxPreps JV pages carry the whole program (Marin Academy's lists all 18 varsity players with
 * their varsity numbers), and a player on both lists may be a swing player or a copy, which nothing
 * published tells apart. The two lists' rows are matched as people (data/players.json), so a player the
 * two spell differently is still one.
 *
 * Which list a team page shows, when both sources have one: the one that lists more JV players once
 * the varsity players are taken out, and the school's own on a tie, unless a person chose one
 * (data/<sport>/rosters-enrichment.json `listOfRecord`). Neither source is reliably the
 * fuller one (Palo Alto's MaxPreps list has 23 to its site's 22; Los Gatos' MaxPreps JV page lists one
 * player, because its MaxPreps varsity page carries the whole program, to its site's 32). A row's blanks are
 * filled from the other list, whose count is kept (`other`) and the page names it. A school with neither has
 * no JV roster here: the team page shows no JV roster section, rather than an empty state on dozens of pages
 * that would say only that nobody published one.
 *
 * York, which plays Santa Catalina's PCAL JV slot (src/domain/levels/jv-teams.ts JV_OUTSIDE_TEAMS), has no list on
 * either: MaxPreps' York JV roster page lists nobody and york.org's field hockey page has a schedule
 * only (both read 2026-11-06).
 */

import type { JvRoster } from '../../domain/levels/level-roster';
import { squadRoster } from '../../domain/levels/level-roster';
import type { TeamSlug } from '../../model/ids';
import { getJvSquad } from '../players/rosters';

/**
 * A school's JV roster (see the module comment for which source), less the players on its varsity
 * roster; null when no source lists its JV players. A list whose every player is on the varsity roster
 * is still returned (with no players), so the page can say so rather than drop the section silently.
 */
export function getJvRoster(slug: TeamSlug): JvRoster | null {
  return squadRoster(slug, getJvSquad(slug), 'JV');
}
