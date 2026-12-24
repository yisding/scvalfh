import Link from 'next/link';

import { listWords, plural } from '../../../../core/words';
import SectionHeader from '../../../ui/SectionHeader';
import QualifiedTeams from './QualifiedTeams';
import type { QualifiedDivisionModel } from './qualify-view';

/**
 * How many teams go on, by age group: the rule of 12 where a division plays it (qualify-view.ts readsTwelve), the number on
 * USA Field Hockey's list where it does not, and that nobody has said before there is one.
 */
export function placesRule(divisions: readonly Pick<QualifiedDivisionModel, 'short' | 'places' | 'standard' | 'morePools'>[]): string {
  const twelve = divisions.filter((d) => d.standard);
  const listed = divisions.filter((d) => !d.standard && d.places !== null);
  const open = divisions.filter((d) => !d.standard && d.places === null);
  const ages = (of: typeof twelve) => (of.length === divisions.length ? '' : `${listWords(of.map((d) => d.short))} `);
  return [
    twelve.length === 0
      ? null
      : `12 ${ages(twelve) || 'teams of each age group'}${ages(twelve) ? 'teams' : ''} go on to the National Indoor Tournament in February: each pool’s winner and the winner of each 2nd v 3rd crossover.`,
    listed.length === 0 ? null : `USA Field Hockey’s list has ${listWords(listed.map((d) => `${d.places} ${d.short} teams`))} from this site going on to the National Indoor Tournament.`,
    open.length === 0 ? null : `USA Field Hockey has not said how many ${ages(open)}teams go on from this site to the National Indoor Tournament.`,
    open.length === divisions.length && open.every((d) => d.morePools) ? 'It has more pools than the sites that send 12.' : null,
  ]
    .filter(Boolean)
    .join(' ');
}

/**
 * "Qualified for the NIT" on a qualifier's page (DESIGN §49.7, §74.4): who has gone on to the National Indoor Tournament
 * from there, by age group, the games between pool winners first. Before a place is decided, one line on how a team gets
 * there. Once USA Field Hockey posts the site's list, the teams are that list's ("Official"). An age group no source says
 * the number for has its crossovers' results, and the line says so.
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
  const posted = divisions.some((d) => d.places !== null);
  const places = divisions.reduce((n, d) => n + (d.places ?? 0), 0);
  const decided = divisions.reduce((n, d) => n + Math.min(d.teams.length, d.places ?? 0), 0);
  const official = divisions.filter((d) => d.places !== null).every((d) => d.official);
  const rule = placesRule(divisions);
  const everySite = (
    <Link href={season} prefetch={false} className="sx-link">
      Every site’s qualified teams
    </Link>
  );
  if (divisions.every((d) => d.teams.length + d.winners.length + d.others.length === 0)) {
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
        kicker={posted ? 'Qualified for the NIT' : 'Crossover results'}
        meta={!posted ? undefined : decided === places ? plural(decided, 'team') : `${decided} of ${places} places decided`}
        action={{ href: listUrl, label: 'USA Field Hockey’s list', external: true }}
      />
      <p className="mt-0 mb-3 max-w-prose text-body text-ink-2">
        {rule} {everySite}.
      </p>
      <div className="sx-two">
        {divisions.map((d) => (
          <div key={d.slug} className="mt-2">
            <SectionHeader strip kicker={d.short} meta={[d.places !== null && d.teams.length < d.places ? d.meta : null, d.official ? 'Official' : null].filter(Boolean).join(' · ') || undefined} />
            {d.teams.length + d.winners.length + d.others.length === 0 ? <p className="sx-empty mt-2">None yet.</p> : <QualifiedTeams division={d} scores />}
          </div>
        ))}
      </div>
      {official || !posted ? null : <p className="sx-note">Read from the results until USA Field Hockey posts this site’s list.</p>}
    </section>
  );
}

export default NitqQualified;
