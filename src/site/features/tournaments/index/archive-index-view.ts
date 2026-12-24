/**
 * Last season's results on the tournaments index: the archived editions by region, the clubs with teams in them, and the
 * events no results were found for (DESIGN §44, §58).
 */
import { dateSpan } from '../../../../core/dates';
import { plural } from '../../../../core/words';
import type { PastEdition, PastMissingEvent, PastRegion } from '../../../../domain/tournaments/past-results-schema';
import { teamClubSlugs } from '../../../../domain/tournaments/past-results-schema';
import type { NextLink } from '../archive/archive-links';
import { editionHref, nextLink } from '../archive/archive-links';
import type { ClubLink, LocalTeamRow } from '../archive/club-ties';
import { clubLink, localTeams } from '../archive/club-ties';
import { editionWhen } from '../archive/edition-view';

export const REGION_HEADINGS: Readonly<Record<PastRegion, string>> = {
  norcal: 'Northern California',
  socal: 'Southern California',
  national: 'National events',
};

const REGION_ORDER: readonly PastRegion[] = ['norcal', 'socal', 'national'];

export interface EditionCard {
  id: string;
  name: string;
  href: string;
  when: string;
  place: string | null;
  organizer: string;
  counts: string;
  champions: Array<{ division: string; team: string }>;
  local: LocalTeamRow[];
  next: NextLink | null;
}

export interface HubView {
  regions: Array<{ id: PastRegion; heading: string; editions: EditionCard[] }>;
  clubs: Array<ClubLink & { teams: number; events: number }>;
  missing: Array<PastMissingEvent & { when: string | null; next: NextLink | null }>;
  capturedOn: string | null;
  editionCount: number;
}

function counts(e: PastEdition): string {
  const teams = e.divisions.reduce((n, d) => n + d.teams.length, 0);
  const games = e.divisions.reduce((n, d) => n + d.games.length, 0);
  const parts = [plural(e.divisions.length, 'division')];
  if (teams > 0) parts.push(plural(teams, 'team'));
  if (games > 0) parts.push(plural(games, 'game'));
  return parts.join(' · ');
}

function champions(e: PastEdition): EditionCard['champions'] {
  return e.divisions.flatMap((d) => {
    const champ = d.placements.find((p) => p.place === 1);
    const team = champ ? d.teams.find((t) => t.key === champ.team) : undefined;
    return team ? [{ division: d.name, team: team.name }] : [];
  });
}

export function editionCard(e: PastEdition): EditionCard {
  return {
    id: e.id,
    name: e.name,
    href: editionHref(e),
    when: editionWhen(e),
    place: e.place,
    organizer: e.organizer,
    counts: counts(e),
    champions: champions(e),
    local: localTeams(e),
    next: nextLink(e),
  };
}

/** Newest first within each region: the hub answers "how did it go last time" for the events coming up next. */
export function buildHubView(editions: readonly PastEdition[], missing: readonly PastMissingEvent[]): HubView {
  const regions = REGION_ORDER.map((id) => ({
    id,
    heading: REGION_HEADINGS[id],
    editions: editions
      .filter((e) => e.region === id)
      .sort((a, b) => b.start.localeCompare(a.start))
      .map(editionCard),
  })).filter((r) => r.editions.length > 0);

  const byClub = new Map<string, { teams: number; events: Set<string> }>();
  for (const e of editions) {
    for (const d of e.divisions) {
      for (const t of d.teams) {
        for (const slug of teamClubSlugs(t)) {
          const c = byClub.get(slug) ?? { teams: 0, events: new Set<string>() };
          c.teams += 1;
          c.events.add(e.id);
          byClub.set(slug, c);
        }
      }
    }
  }
  const clubs = [...byClub.entries()]
    .map(([slug, c]) => ({ ...clubLink(slug), teams: c.teams, events: c.events.size }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const capturedOn = editions.length > 0 ? editions.map((e) => e.capturedOn).sort().at(-1)! : null;
  return {
    regions,
    clubs,
    missing: [...missing]
      .sort((a, b) => (b.lastHeld ?? '').localeCompare(a.lastHeld ?? '') || a.name.localeCompare(b.name))
      .map((m) => ({
        ...m,
        when: m.lastHeld ? `${dateSpan(m.lastHeld, m.lastHeld)}, ${m.lastHeld.slice(0, 4)}` : null,
        next: m.calendarId ? { href: `/club-calendar#${m.calendarId}`, label: 'This year’s edition on the club calendar' } : null,
      })),
    capturedOn,
    editionCount: editions.length,
  };
}
