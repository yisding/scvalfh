/** A club's teams in the archive, for its club page (DESIGN §44, §51.3). */
import type { PastDivision, PastEdition, PastTeam } from '../../../../domain/tournaments/past-results-schema';
import { divisionHref, editionHref, rosterAnchor, teamHref } from './archive-links';
import type { ClubLink } from './club-ties';
import { clubLink } from './club-ties';
import { editionWhen } from './edition-view';
import { finishWords, recordWords, teamRecord } from './team-results';

export interface ClubResultRow {
  key: string;
  edition: string;
  editionHref: string;
  when: string;
  division: string;
  team: string;
  teamHref: string;
  /** The team's roster on its division page, when one was published (DESIGN §45). */
  rosterHref: string | null;
  record: string | null;
  finish: string | null;
  /** A joint squad's other clubs (DESIGN §51.3), for "Joint squad with VCRD"; null for the club's own team. */
  jointWith: ClubLink[] | null;
}

/** A club's teams in the archive (its joint squads' among them), newest edition first, for its club page. */
export function buildClubResults(
  teams: ReadonlyArray<{ edition: PastEdition; division: PastDivision; team: PastTeam }>,
  club: string,
): ClubResultRow[] {
  return [...teams]
    .sort((a, b) => b.edition.start.localeCompare(a.edition.start) || a.division.name.localeCompare(b.division.name) || a.team.name.localeCompare(b.team.name))
    .map(({ edition, division, team }) => {
      const r = teamRecord(division, team.key);
      return {
        key: `${edition.id}/${division.slug}/${team.key}`,
        edition: edition.name,
        editionHref: editionHref(edition),
        when: editionWhen(edition),
        division: division.name,
        team: team.name,
        teamHref: teamHref(edition, division, team),
        rosterHref: division.rosters?.some((x) => x.team === team.key) ? `${divisionHref(edition, division)}#${rosterAnchor(team)}` : null,
        record: r.games > 0 ? recordWords(r) : null,
        finish: finishWords(division, team.key),
        jointWith: team.club === null && team.joint ? team.joint.filter((s) => s !== club).map(clubLink) : null,
      };
    });
}
