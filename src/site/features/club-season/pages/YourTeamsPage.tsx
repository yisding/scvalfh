import type { ReactNode } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { buildClubFollowCss } from '../follow/follow-css';
import { CLUB_YOUR_TEAMS_PATH } from '../../../shared/clubs/club-season-paths';
import { yourTeamsView } from '../league/your-teams-view';
import { LeagueHead } from '../league/LeagueParts';
import SectionHeader from '../../../ui/SectionHeader';
import { plural } from '../../../../core/words';

/**
 * /club-season/your-teams — the club teams the reader follows (DESIGN §41.8). One page for the one list a browser keeps
 * (its entries, each a team in a season, across seasons), so one address per reader. A card for every team with a page
 * ships hidden, and a stylesheet generated from the teams (aliases included) shows the followed ones before first
 * paint; the page is the same HTML for every reader. A list that holds only teams this build has no card for (stale
 * entries) shows a line saying so in place of the cards. Two client pieces: PruneFollows renders nothing (it drops
 * stored entries this build does not have and rewrites a former slug's entry to its team's current one), and
 * FindClubTeam is "Find a team" (DESIGN §46.1), a search over the page's own cards with a Follow control on each
 * result. `noindex` and not in the sitemap: it is a view of one browser's list, with nothing of its own for a search
 * engine. Volleyball's alone (HAS_CLUB_LEAGUE): another build renders a 404, as the hub does.
 *
 * A card says only what the team's page shows and where its next or most recent day is: the name (with its code when a
 * club-mate of the season shares it), the age groups, the club (and the season when the build has several), the day.
 */
export function yourTeamsMetadata(): Metadata {
  if (!yourTeamsView()) return { title: 'Page not found' };
  const title = 'Your teams: club volleyball';
  return {
    title,
    description: 'The club volleyball teams you follow, saved in this browser only.',
    robots: { index: false, follow: false },
    alternates: { canonical: CLUB_YOUR_TEAMS_PATH },
  };
}

/**
 * The pruning piece, the page's only client module. It is imported inside a branch the bundler folds on the literal
 * `process.env.SCVAL_SPORT`, so the other builds, whose copy of this route renders a 404, carry no client chunk for it
 * (the pattern of TeamSeasonPage's Follow control).
 */
async function pruneControl(): Promise<ReactNode> {
  if (process.env.SCVAL_SPORT === 'volleyball') {
    const { default: PruneFollows } = await import('../follow/PruneFollows');
    return <PruneFollows />;
  }
  return null;
}

/** The team finder (DESIGN §46.1), a client module of this page alone, imported the same way. */
async function findControl(): Promise<ReactNode> {
  if (process.env.SCVAL_SPORT === 'volleyball') {
    const { default: FindClubTeam } = await import('../follow/FindClubTeam');
    return <FindClubTeam />;
  }
  return null;
}

export async function YourTeamsPage() {
  const view = yourTeamsView();
  if (!view) notFound();
  const prune = await pruneControl();
  const find = await findControl();
  const css = buildClubFollowCss(view.teams, { marks: false, cards: true, empty: true, stale: true });
  return (
    <div className="pb-section-lg">
      <LeagueHead
        title="Your teams"
        meta="Club volleyball · saved in this browser only"
        crumbs={[{ label: 'Club season', href: '/club-season' }]}
        stamp={view.stamp}
      />
      <style dangerouslySetInnerHTML={{ __html: css }} />
      {prune}
      <section aria-labelledby="followed" className="sx-section">
        <SectionHeader id="followed" kicker="Teams you follow" />
        <p data-club-empty="" className="sx-empty max-w-prose">
          You follow no team. Find a team below, or follow one from its page, and it is listed here with its next or most
          recent day of play when the scores were read. The list is saved in this browser only; following needs
          JavaScript.
        </p>
        <p hidden data-club-stale="" className="sx-empty max-w-prose">
          None of the teams saved in this browser has a page on this site. Find a team below, or follow one from its
          page, and it is listed here.
        </p>
        <ul className="m-0 list-none p-0">
          {view.cards.map((c) => (
            <li key={c.entry} hidden data-club-card={c.entry} data-club-former={c.former.length > 0 ? c.former.join(' ') : undefined} className="border-t border-hairline py-2">
              <Link href={c.href} prefetch={false} className="sx-link text-body font-semibold">
                {c.name}
              </Link>{' '}
              <span data-club-facts="" className="text-cell text-ink-2">{c.facts}</span>
              {c.day ? ' ' : null}
              {c.day ? (
                <span className="block text-cell text-ink-2">
                  {c.day.label}{' '}
                  <Link href={c.day.link.href!} prefetch={false} className="sx-link">
                    {c.day.link.label}
                  </Link>
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="find" className="sx-section">
        <SectionHeader id="find" kicker="Find a team" meta={plural(view.cards.length, 'team')} />
        {find}
        <p className="sx-note max-w-prose">
          Every team with a page is also on its club’s page, under{' '}
          <Link href="/clubs" prefetch={false} className="sx-link">
            Clubs
          </Link>
          .
        </p>
      </section>
    </div>
  );
}

export default YourTeamsPage;
