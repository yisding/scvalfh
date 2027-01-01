import Link from 'next/link';
import { Fragment } from 'react';

import { plural } from '../../../../core/words';
import OpenAtHash from '../../../ui/OpenAtHash';
import SectionHeader from '../../../ui/SectionHeader';
import ClubTeamRows from '../event/ClubTeamRows';
import ClubNextSection from './ClubNextSection';
import type { ClubEventView, ClubLinkModel, NationalClubView } from './club-page-view';
import { clubFollowCss } from './club-follow-css';

/**
 * A club at the tournaments (DESIGN §74.3): whose teams are listed with its own, what its teams play next, the titles they
 * have won, then every tournament by season, the newest open and the others folded. It is most of a club's page at
 * /national-clubs (NationalClubPage.tsx) and part of one at /clubs (src/site/features/clubs/pages/ClubPage.tsx, §75.1), and
 * every club and archived team name at a tournament leads to it, opened there (`#ncc-2026`). A club with no team here
 * (DESIGN §82) has a line that says so in place of it all.
 *
 * No player's name and no rating (§17.2, §44.1, §51.8). Heading outline, under the page's h1: h2 Next
 * (ClubNextSection.tsx) → h2 Titles → h2 per season → h3 per tournament.
 */
export function ClubTournaments({ view }: { view: NationalClubView }) {
  const [newest, ...earlier] = view.seasons;
  const css = clubFollowCss(view);
  if (view.teams + view.next.events.length + view.next.undated.length === 0) {
    return (
      <>
        <Together view={view} />
        <p className="mt-6 mb-0 max-w-prose text-body text-ink-2">None of this club’s tournaments are on this page yet.</p>
      </>
    );
  }
  return (
    <>
      {css ? <style dangerouslySetInnerHTML={{ __html: css }} /> : null}
      <OpenAtHash />
      <Together view={view} />

      <ClubNextSection next={view.next} club={view.name} />

      {view.titles.length > 0 ? (
        <section aria-labelledby="titles" className="sx-section">
          <SectionHeader id="titles" kicker="Titles" />
          <ul className="m-0 list-none p-0">
            {view.titles.map((t) => (
              <li key={t.name} className="border-t border-hairline py-1.5 text-body first:border-t-0">
                <span className="font-semibold text-ink">{t.name}</span>
                {t.years.map((y) => (
                  <Fragment key={y.year}>
                    {' '}
                    <span className="block text-cell text-ink-2">
                      {y.year}:{' '}
                      {y.titles.map((x, i) => (
                        <Fragment key={x.href}>
                          {i > 0 ? ', ' : null}
                          <Link href={x.href} prefetch={false} className="sx-link">
                            {x.age}
                          </Link>
                        </Fragment>
                      ))}
                    </span>
                  </Fragment>
                ))}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {newest ? (
        <section aria-labelledby={`season-${newest.season}`} className="sx-section">
          <SectionHeader id={`season-${newest.season}`} kicker={`${newest.season} season`} meta={plural(newest.events.length, 'tournament')} />
          {newest.events.map((e) => (
            <EventBlock key={e.key} event={e} />
          ))}
        </section>
      ) : null}
      {earlier.map((s) => (
        <section key={s.season} aria-labelledby={`season-${s.season}`} className="sx-section">
          <SectionHeader id={`season-${s.season}`} kicker={`${s.season} season`} />
          <details className="sx-disclosure">
            <summary>
              <span data-when="closed">Show {plural(s.events.length, 'tournament')}</span>{' '}
              <span data-when="open">Hide them</span>
              <span className="sr-only"> of the {s.season} season</span>
            </summary>
            {s.events.map((e) => (
              <EventBlock key={e.key} event={e} />
            ))}
          </details>
        </section>
      ))}
    </>
  );
}

/** What is listed here with the club's own teams, and a joint squad that is a club of its own (DESIGN §52.2). */
function Together({ view }: { view: NationalClubView }) {
  return (
    <>
      {view.jointOf ? (
        <p className="mt-3 mb-0 max-w-prose text-body text-ink-2">
          A joint squad of <ClubList clubs={view.jointOf} />. {view.jointListed ? 'Its teams are listed on their pages too.' : 'Their own teams are on their own pages.'}
        </p>
      ) : null}
      {view.squads.map((q) => (
        <p key={q.href} className="mt-3 mb-0 max-w-prose text-body text-ink-2">
          Its teams with {q.with.join(' and ')} play as{' '}
          <Link href={q.href} prefetch={false} className="sx-link">
            {q.name}
          </Link>
          {q.listed ? ' and are listed here too.' : ', which has a page of its own.'}
        </p>
      ))}
      {view.programs.length > 0 ? (
        <p className="mt-3 mb-0 max-w-prose text-body text-ink-2">
          Teams that play as {view.programs.join(' and ')}, {view.programs.length === 1 ? 'a program' : 'programs'} of {view.name}, are listed with its own.
        </p>
      ) : null}
    </>
  );
}

function ClubList({ clubs }: { clubs: readonly ClubLinkModel[] }) {
  return clubs.map((m, i) => (
    <Fragment key={m.name}>
      {i === 0 ? null : i === clubs.length - 1 ? ' and ' : ', '}
      {m.href ? (
        <Link href={m.href} prefetch={false} className="sx-link">
          {m.name}
        </Link>
      ) : (
        m.name
      )}
    </Fragment>
  ));
}

function EventBlock({ event: e }: { event: ClubEventView }) {
  return (
    <div id={e.anchor} data-fest-event={e.event ?? undefined} className="sx-target mt-4 scroll-mt-24">
      {/* A heading that is a link is a standalone target: 24px tall (WCAG 2.5.8, scripts/checks/a11y-axe.mjs). */}
      <h3 className="m-0 text-body font-semibold">
        <Link href={e.href} prefetch={false} className="sx-link inline-flex min-h-6 items-center">
          {e.name}
        </Link>
      </h3>
      <p className="m-0 mb-1 text-cell text-ink">{[e.when, e.place, e.underWay ? 'under way' : null].filter(Boolean).join(' · ')}</p>
      <ClubTeamRows teams={e.teams} />
    </div>
  );
}

export default ClubTournaments;
