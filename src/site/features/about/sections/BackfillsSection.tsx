import { ALLOWS_TIES } from '../../../words/score-words';
import SectionHeader from '../../../ui/SectionHeader';
import { plural } from '../../../../core/words';
import type { BackfillRowView } from '../views/last-run';
import { shootoutTeamsWho, type ShootoutSection } from '../views/shootouts';
import BackfillTable from '../BackfillTable';

/**
 * /about#backfills: the fixed rules under which a score is taken from si.com, and every score that was.
 */
export function BackfillsSection({
  backfilled,
  shootoutSections,
}: {
  backfilled: readonly BackfillRowView[];
  shootoutSections: readonly ShootoutSection[];
}) {
  return (
    <section id="backfills" className="sx-section">
      <SectionHeader
       
        kicker="Scores taken from si.com"
        meta={plural(backfilled.length, 'score', 'scores')}
      />
      <div className="sx-prose">
        <p>
          We publish a score from High School on SI (si.com) only when si.com has the game as final,
          with both teams matched by si.com&rsquo;s own team ids (not by name), within a day of the
          official date, and one of these holds:
        </p>
        <ul className="list-disc">
          <li>MaxPreps has no contest at all for a game on the league&rsquo;s official schedule;</li>
          <li>MaxPreps lists the game, its date has passed, and it has no score;</li>
          <li>
            {`MaxPreps’ row is clearly wrong in a way we can check mechanically: its own win/loss flags contradict its score${
              ALLOWS_TIES ? ',' : ' or'
            } the official schedule shows the game was not played on MaxPreps’ date${
              ALLOWS_TIES ? ', or it shows a scoreless tie that si.com reports as decided in a league that plays no overtime' : ''
            }.`}
          </li>
        </ul>
        <p>
          {shootoutSections.map((g) => (
            <span key={g.section.id}>
              A level si.com score between two {shootoutTeamsWho(g)}{' '}
              teams is not used: a varsity game there
              {/* The San Diego procedures do not cover invitational tournaments (coversTournaments false),
                  where level finals stand: seven San Diego pairs' tournament games are 0-0. */}
              {g.section.shootout!.coversTournaments ? '' : ' outside a tournament'} is decided on{' '}
              {g.section.shootout!.words}, and si.com does not say
              who won {g.section.shootout!.words.endsWith('s') ? 'them' : 'it'}.{' '}
            </span>
          ))}
          Any other disagreement keeps MaxPreps&rsquo; score and is listed in the cross-check log.
          A score taken from si.com counts in the standings like any other final score.
        </p>
      </div>
      <div className="mt-4">
        <BackfillTable rows={backfilled} />
      </div>
    </section>
  );
}

export default BackfillsSection;
