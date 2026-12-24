import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { OG_BASE, ROOT_OG_IMAGE } from '../../../metadata/site';
import SectionHeader from '../../../ui/SectionHeader';
import { plural } from '../../../../core/words';
import { buildDayView } from '../league/day-view';
import { buildClubFollowCss } from '../follow/follow-css';
import { DayMatchList } from '../league/DayParts';
import { LeagueHead } from '../league/LeagueParts';

/**
 * /club-season/<season>/day/<date> — one Pacific day of play (DESIGN §41.7; docs/MULTI-SPORT.md, "Ready to build", item
 * 5b): the matches of the local clubs' teams, by event, age group and site, in the order played. One page covers every
 * event of the season played that day. It says plainly that it lists the teams that have a page on this site and links
 * the age groups' pages, which hold every match; each team links to its page and each match's round and pool to the
 * round's page.
 *
 * Followed teams (DESIGN §41.8): a card per team playing that day ships hidden, in a section that is hidden until a followed team is stamped
 * (so a reader who follows nothing sees none of it), and a stylesheet generated for the day's teams reveals a card for a followed one, before first paint (src/site/features/club-season/follow); a followed team's name in a
 * row is starred and bold the same way. The page is the same HTML for every reader and holds no client module.
 *
 * Heading outline: h1 (the day) → h2 Teams you follow (shown once a team is followed) → h2 per event → h3 per age group → h4 per site. Takes the root
 * OG card. Volleyball's alone (HAS_CLUB_LEAGUE).
 */
export function dayMetadata(season: string, date: string): Metadata {
  const view = buildDayView(season, date);
  if (!view) return { title: 'Page not found' };
  return {
    title: view.title,
    description: view.description,
    alternates: { canonical: view.canonical },
    openGraph: { ...OG_BASE, ...ROOT_OG_IMAGE, title: view.title, description: view.description, url: view.canonical },
  };
}

export function DayPage({ season, date }: { season: string; date: string }) {
  const view = buildDayView(season, date);
  if (!view) notFound();
  const css = buildClubFollowCss(view.follow, { marks: true, cards: true, yours: true });
  return (
    <div className="pb-section-lg">
      <LeagueHead
        title={view.heading}
        meta={`Club volleyball · ${plural(view.matchCount, 'match', 'matches')} of local clubs’ teams · times Pacific`}
        crumbs={[{ label: 'Club season', href: '/club-season' }]}
        stamp={view.stamp}
      />
      <style dangerouslySetInnerHTML={{ __html: css }} />

      <section hidden data-club-yours="" aria-labelledby="your-teams" className="sx-section">
        <SectionHeader id="your-teams" kicker="Teams you follow" />
        <p className="sx-note mt-0 mb-2 max-w-prose">
          Teams you follow that play on this day are listed here with their times, each linking to its first match below; none
          is listed when none of them plays. The list is saved in this browser only.
        </p>
        <ul className="m-0 list-none p-0">
          {view.teams.map((t) => (
            <li key={t.entry} hidden data-club-card={t.entry} className="min-w-0 border-t border-hairline py-2">
              <a href={t.href} className="sx-link text-body font-semibold">
                {t.name}
              </a>{' '}
              <span className="text-cell text-ink-2">
                {t.ageGroups} · {t.times}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {view.events.map((e) => (
        <section key={e.key} aria-labelledby={`event-${e.key}`} className="sx-section">
          <SectionHeader id={`event-${e.key}`} kicker={e.title} meta={e.counts} />
          <p className="sx-note mt-0 mb-2 max-w-prose">{e.note}</p>
          {e.ageGroupLinks.length > 0 ? (
            <nav aria-label={`${e.title}: every match, by age group`} className="sx-print-hide">
              <ul className="sx-linkrow">
                {e.ageGroupLinks.map((a) => (
                  <li key={a.href}>
                    <Link href={a.href} prefetch={false} className="sx-action whitespace-normal">
                      {a.name} standings and rounds
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}
          {e.ageGroups.length > 1 ? (
            // The day is long (the busiest is 535 matches): a way down to each age group's matches on this page (DESIGN §46.4).
            <nav aria-label={`${e.title}: this day’s matches, by age group`} className="sx-print-hide">
              <p className="sx-note mt-3 mb-0">On this page:</p>
              <ul className="sx-linkrow">
                {e.ageGroups.map((g) => (
                  <li key={g.key}>
                    <a href={`#ag-${e.key}-${g.key}`} className="sx-action whitespace-normal">
                      {g.title}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}
          {e.ageGroups.map((g) => (
            <div key={g.key} className="mt-4">
              <SectionHeader strip as="h3" id={`ag-${e.key}-${g.key}`} kicker={g.title} meta={plural(g.count, 'match', 'matches')} action={{ href: g.href, label: 'Every match' }} />
              {g.sites.map((s) => (
                <div key={s.key} className="mt-3">
                  <SectionHeader strip as="h4" kicker={s.name} meta={plural(s.matches.length, 'match', 'matches')} />
                  <DayMatchList matches={s.matches} />
                </div>
              ))}
            </div>
          ))}
        </section>
      ))}

      {view.prev || view.next ? (
        <nav aria-label="Other days of play" className="sx-print-hide sx-section">
          <ul className="sx-linkrow">
            {view.prev ? (
              <li>
                <Link href={view.prev.href} prefetch={false} className="sx-action whitespace-normal">
                  Earlier day: {view.prev.heading}
                </Link>
              </li>
            ) : null}
            {view.next ? (
              <li>
                <Link href={view.next.href} prefetch={false} className="sx-action whitespace-normal">
                  Later day: {view.next.heading}
                </Link>
              </li>
            ) : null}
          </ul>
        </nav>
      ) : null}
    </div>
  );
}

export default DayPage;
