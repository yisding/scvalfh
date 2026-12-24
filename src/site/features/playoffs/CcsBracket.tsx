import Link from 'next/link';

import PlayoffBracket from '../../shared/brackets/PlayoffBracket';
import PublishedBrackets from '../../shared/brackets/PublishedBrackets';
import RoundRobin from '../../shared/brackets/RoundRobin';
import ExternalLink from '../../ui/ExternalLink';
import SectionHeader from '../../ui/SectionHeader';
import { spaced } from '../../ui/spaced';
import type { CcsBracketModel } from './ccs-bracket-view';

/** Sentences for the divisions CCS has posted that no game or seed has reached yet. */
function postedNotes(names: readonly string[]) {
  return names.map((name) => (
    <p key={name} className="sx-note">{`CCS has posted CCS ${name}; its games appear here after the next update.`}</p>
  ));
}

/**
 * The CCS bracket (`#bracket`), the first thing under the league row (spec §5.6), in the form the snapshot gives
 * (ccs-bracket-view.ts): the brackets MaxPreps publishes whole; else one section per division, or per path while a game's
 * division is unproven, each drawn by the site's one bracket drawer; else one section saying the field is not seeded yet.
 *
 * A division's own id is the anchor its games link to (src/site/shared/brackets/bracket-link.ts).
 */
export default function CcsBracket({ bracket, today }: { bracket: CcsBracketModel; today: string }) {
  const { paths, roundRobins } = bracket;
  const officialLink = (
    <ExternalLink href={bracket.official.href} className="sx-action">
      {bracket.official.label}
    </ExternalLink>
  );

  if (bracket.drawsPublished) {
    return (
      <PublishedBrackets
        view={bracket.published}
        readOn={today}
        extra={
          roundRobins.length > 0 || paths.length > 0 ? (
            <>
              {roundRobins.map((view) => (
                <RoundRobin key={view.id} view={view} />
              ))}
              {paths.map((path) => (
                <section key={path.id} id={path.id} aria-labelledby={`${path.id}-heading`} className="sx-section sx-target min-w-0">
                  <SectionHeader id={`${path.id}-heading`} kicker={path.name === 'CCS bracket' ? 'Other CCS games' : path.name} />
                  <PlayoffBracket path={path} />
                </section>
              ))}
              {paths.length > 0 ? (
                <p className="sx-note">MaxPreps’ bracket for these CCS games could not be read whole, so they are grouped by round.</p>
              ) : null}
            </>
          ) : null
        }
      >
        {officialLink}
        <Link href="/schedule" prefetch={false} className="sx-action">
          Scores
        </Link>
      </PublishedBrackets>
    );
  }

  if (!bracket.seeded) {
    const { dates, sentence, officialPosted } = bracket.unseeded;
    return (
      <section id="bracket" aria-labelledby="ccs-playoffs" data-first="" className="sx-section sx-target">
        <SectionHeader id="ccs-playoffs" kicker="CCS playoffs" meta={dates} />
        <p className="sx-empty">
          {sentence}
          {/* "not yet posted" only while the MaxPreps tournament page still says so (playoffs.bracketPublished). */}
          {officialPosted ? null : ' The official bracket is not yet posted.'}
        </p>
        {postedNotes(bracket.postedUnseen)}
        <p className="sx-linkrow">{officialLink}</p>
      </section>
    );
  }

  return (
    <div id="bracket" className="sx-target">
      {/* A jump to each division: the second starts a screen or two down. */}
      {paths.length > 1 ? (
        <nav aria-label="CCS divisions" className="sx-linkrow sx-print-hide">
          {spaced(
            paths.map((path) => (
              <a key={path.id} href={`#${path.id}`} className="sx-action">
                {path.name.replace(/^CCS /, '')}
              </a>
            )),
          )}
        </nav>
      ) : null}
      {roundRobins.map((view) => (
        <RoundRobin key={view.id} view={view} />
      ))}
      {paths.map((path, index) => (
        <section
          key={path.id}
          id={path.id}
          aria-labelledby={`${path.id}-heading`}
          data-first={index === 0 ? '' : undefined}
          className="sx-section sx-target min-w-0"
        >
          <SectionHeader id={`${path.id}-heading`} kicker={path.name} />
          <PlayoffBracket path={path} />
        </section>
      ))}
      {bracket.pendingNote !== null ? <p className="sx-note">{bracket.pendingNote}</p> : null}
      {postedNotes(bracket.postedUnseen)}
      {paths.length > 0 ? <p className="sx-note">{bracket.numberingNote}</p> : null}
      <p className="sx-linkrow">
        {officialLink}{' '}
        <Link href="/schedule" prefetch={false} className="sx-action">
          Scores
        </Link>
      </p>
    </div>
  );
}
