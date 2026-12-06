import ExternalLink from '../ui/ExternalLink';
import { mapsSearchHref } from '../../lib/format';
import { schoolAddress } from '../../lib/schools/schools';
import type { Team } from '../../lib/types';

/**
 * The team page's School block, in the rail before Other sports and Elsewhere: the school's campus street address
 * (lib/schools/table, the one the game pages' Directions links read: lib/schools/schools.ts) on two lines,
 * then a Map link to it (Google Maps, as every Directions link is). Every registry school has an address
 * (lib/teams.ts throws at import on one without), so every team page has the block.
 *
 * It is the campus, not necessarily where the team plays (a school can play off campus), so the heading names the
 * school, not the field.
 */
export function TeamSchool({ team }: { team: Pick<Team, 'slug' | 'name'> }) {
  const address = schoolAddress(team.slug);
  return (
    <section id="school" className="sx-section" aria-labelledby="school-heading">
      <h2 id="school-heading">School</h2>
      <address className="not-italic">
        <span className="block">{address.street}</span>
        {' '}
        <span className="block">{`${address.city}, ${address.region} ${address.postalCode}`}</span>
      </address>
      <ul className="sx-linkrow">
        <li>
          <ExternalLink href={mapsSearchHref(address)} className="sx-action">
            <span className="sr-only">{team.name} </span>
            Map
          </ExternalLink>
        </li>
      </ul>
    </section>
  );
}

export default TeamSchool;
