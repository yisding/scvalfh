import Link from 'next/link';

import { plural } from '../../../core/words';
import LeagueHealthNote from '../../ui/LeagueHealthNote';
import SectionHeader from '../../ui/SectionHeader';
import LeaguePairings from './LeaguePairings';
import PlayoffProjection from './PlayoffProjection';
import type { CcsLeagueView } from './playoffs-page-view';

/**
 * One CCS league's section of /playoffs (`#scval`): the league's name with its share of the field beside it, its
 * deciding games first (`#scval-pairings`: DESIGN §32.3), then each division's qualification table under its strip
 * (`#de-anza`).
 *
 * After the seeding meeting (`met`) the bracket is the answer, so no table is drawn; while the league's table is too
 * young to speak for its postseason, one sentence stands in place of the tables.
 */
export default function CcsLeagueSection({ league, met, ladderNote }: { league: CcsLeagueView; met: boolean; ladderNote: string }) {
  const { summary, divisions, pairings, pairingDate, pictureNote, berths } = league;
  return (
    <section id={summary.id} className="sx-section sx-target" aria-labelledby={`${summary.id}-heading`}>
      <SectionHeader
        kicker={summary.shortName}
        id={`${summary.id}-heading`}
        meta={berths.of === null ? plural(berths.auto, 'automatic CCS berth') : `${berths.auto} of ${berths.of} CCS berths`}
      />
      <LeagueHealthNote leagueId={summary.id} className="mb-3" />
      {pairings.length > 0 ? (
        <div id={`${summary.id}-pairings`} className="sx-target">
          <SectionHeader
            strip
            kicker={pairings.some((p) => !p.isPlayIn) ? 'Crossover and play-in' : 'Play-in'}
            meta={pairingDate ?? undefined}
          />
          <LeaguePairings pairings={pairings} />
          {league.pairingsMove ? (
            <p className="sx-note">Pairings follow the current league standings, so they move with every result.</p>
          ) : null}
        </div>
      ) : null}
      {met ? null : pictureNote ? (
        <p className="sx-empty mt-4">{pictureNote}</p>
      ) : (
        <>
          <div className="sx-two mt-4">
            {divisions.map((d) => (
              <PlayoffProjection
                key={d.id}
                id={d.anchor}
                className="min-w-0 pb-4"
                heading={d.heading}
                projection={d.projection}
                asOfLabel={d.asOf}
                standingsHref={`/standings/${summary.id}#${d.id}`}
              />
            ))}
          </div>
          <p className="sx-note">{ladderNote}</p>
        </>
      )}
      <p className="sx-linkrow">
        <Link href={`/about#rules-${summary.id}`} prefetch={false} className="sx-action">
          {`How ${summary.shortName} qualifies`}
        </Link>
      </p>
    </section>
  );
}
