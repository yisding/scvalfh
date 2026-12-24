/**
 * The JV players' own recruiting pages, as the team page's JV list links them (src/site/features/levels/level-roster-view.ts)
 * and the recruiting page counts them.
 *
 * A page is filed under its person (data/player-accounts.json, src/domain/players/accounts-schema.ts), never under a
 * row: a player who moves up from JV, or plays another sport, keeps it. A JV squad's row names its person
 * (src/store/players/rosters.ts), and shows that person's pages under the rule the JV lists always had, checked there
 * at load time (a page her varsity row already shows is not repeated: her pages are on one row):
 *   - a class year a page states agrees with the grade the JV list shows (a page that does not is roster drift,
 *     src/domain/players/roster-drift.ts: the JV list is rewritten by every roster refresh, so it is left out and
 *     reported, never thrown);
 *   - no MaxPreps career page: the claimed-page read of 2026-10-13 covered the varsity rows only, and a JV list's
 *     row is not always one of MaxPreps'.
 *
 * Commitments stay varsity-only: data/commitments.json's players are found on the varsity rows.
 */
import { getJvResearch } from '../players/player-index';
import { getRosterEnrichment, getRosterSeason, getRosters } from '../players/rosters';
import type { PlayerProfile } from '../../domain/players/player-profile';
import type { TeamSlug } from '../../model/ids';
import { getJvRoster } from './jv-rosters';

/** The JV round's record, for the JV list's footnote and the recruiting page, and the profiles it shows by team. */
export interface JvProfilesView {
  builtBy: string;
  /** When the JV lists' pages were looked for (data/player-accounts.json jvResearch), else the overlay's date. */
  capturedAt: string;
  /** A later day some pages were added without a full round, or null. */
  addedOn: string | null;
  notes: string[];
  season: string;
  /** Only the schools with a JV player who has a profile. */
  teams: Array<{ slug: TeamSlug; players: Array<{ key: string; name: string; profiles: PlayerProfile[] }> }>;
}

function load(): JvProfilesView {
  const research = getJvResearch();
  const teams: JvProfilesView['teams'] = [];
  for (const t of getRosters().teams) {
    const slug = t.slug as TeamSlug;
    const players = (getJvRoster(slug)?.players ?? []).flatMap((p) => (p.profiles.length > 0 ? [{ key: p.key, name: p.fullName, profiles: p.profiles }] : []));
    if (players.length > 0) teams.push({ slug, players });
  }
  return {
    builtBy: research?.builtBy ?? 'No JV round of its own: the JV lists show what the varsity rounds found.',
    capturedAt: research?.capturedAt ?? getRosterEnrichment().capturedAt,
    addedOn: research?.addedOn ?? null,
    notes: research?.notes ?? [],
    season: getRosterSeason(),
    teams,
  };
}

const view = load();

/** The JV round's record and every JV list row's profiles, by team. */
export function getJvProfilesFile(): JvProfilesView {
  return view;
}
