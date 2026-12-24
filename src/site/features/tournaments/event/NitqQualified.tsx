import Link from 'next/link';

import { plural } from '../../../../core/words';
import SectionHeader from '../../../ui/SectionHeader';
import QualifiedTeams from './QualifiedTeams';
import type { QualifiedDivisionModel } from './qualify-view';

/**
 * "Qualified for the NIT" on a qualifier's page (DESIGN §49.7, §74.4): who has gone on to the National Indoor Tournament
 * from there, by age group, the games between pool winners first. Before a place is decided, one line on how a team gets
 * there. Once USA Field Hockey posts the site's list, the teams are that list's ("Official").
 */
export function NitqQualified({
  divisions,
  listUrl,
  season,
}: {
  divisions: readonly QualifiedDivisionModel[];
  listUrl: string;
  /** The season page's list of every site's qualified teams. */
  season: string;
}) {
  const places = divisions.reduce((n, d) => n + d.places, 0);
  const decided = divisions.reduce((n, d) => n + Math.min(d.teams.length, d.places), 0);
  const official = divisions.length > 0 && divisions.every((d) => d.official);
  const rule = `${divisions[0]?.places ?? 12} teams of each age group go on to the National Indoor Tournament in February: each pool’s winner and the winner of each 2nd v 3rd crossover.`;
  const everySite = (
    <Link href={season} prefetch={false} className="sx-link">
      Every site’s qualified teams
    </Link>
  );
  if (decided === 0) {
    return (
      <p className="mt-2 mb-0 max-w-prose text-body text-ink-2">
        {rule} {everySite}.
      </p>
    );
  }
  return (
    <section aria-labelledby="qualified" className="sx-section">
      <SectionHeader
        id="qualified"
        kicker="Qualified for the NIT"
        meta={decided === places ? plural(decided, 'team') : `${decided} of ${places} places decided`}
        action={{ href: listUrl, label: 'USA Field Hockey’s list', external: true }}
      />
      <p className="mt-0 mb-3 max-w-prose text-body text-ink-2">
        {rule} {everySite}.
      </p>
      <div className="sx-two">
        {divisions.map((d) => (
          <div key={d.slug} className="mt-2">
            <SectionHeader strip kicker={d.short} meta={[d.teams.length < d.places ? d.meta : null, d.official ? 'Official' : null].filter(Boolean).join(' · ') || undefined} />
            {d.teams.length === 0 ? <p className="sx-empty mt-2">None yet.</p> : <QualifiedTeams division={d} scores />}
          </div>
        ))}
      </div>
      {official ? null : <p className="sx-note">Read from the results until USA Field Hockey posts this site’s list.</p>}
    </section>
  );
}

export default NitqQualified;
