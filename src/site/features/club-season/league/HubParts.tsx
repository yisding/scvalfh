import Link from 'next/link';

import SectionHeader from '../../../ui/SectionHeader';
import { plural } from '../../../../core/words';
import type { HubLeague } from './hub-view';
import { buildClubFollowCss } from '../follow/follow-css';
import { CLUB_FIND_TEAM_PATH, CLUB_YOUR_TEAMS_PATH } from '../../../shared/clubs/club-season-paths';
import { TeamName } from './LeagueParts';

/**
 * The hub's league block and its "Your teams" link (DESIGN §41.9, §41.8). Server components only.
 */

/**
 * "Your teams" on the hub (DESIGN §46.1): one sentence on following and a link to the team finder ("Find a club
 * team", for every reader), and, once the stylesheet below has seen a followed team (`html[data-club-follow]`, stamped
 * by the head script before first paint), a link to the page that lists them, first in the row, in the sentence's
 * place. All are in the HTML for everyone and the stylesheet swaps them (it hides `[data-club-empty]` and shows
 * `[data-club-yours]`), so the page is the same for every reader and nothing moves when the list is read. The cards
 * themselves are on that page, not here (DESIGN §41.8). The stamp says only that something is stored: a list of teams
 * the build has no page for shows the link too, and that page says so.
 */
export function HubYourTeams() {
  const css = buildClubFollowCss([], { marks: false, empty: true, yours: true });
  return (
    <section aria-labelledby="your-teams" className="sx-section">
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <SectionHeader id="your-teams" kicker="Your teams" />
      <p data-club-empty="" className="sx-note mt-0 mb-0 max-w-prose">
        Find your club team and follow it: its results and days of play are then one tap from this page. Saved in this
        browser only.
      </p>
      <ul className="sx-linkrow">
        <li hidden data-club-yours="">
          <Link href={CLUB_YOUR_TEAMS_PATH} prefetch={false} className="sx-action">
            Your teams
          </Link>
        </li>
        <li>
          <Link href={CLUB_FIND_TEAM_PATH} prefetch={false} className="sx-action">
            Find a club team
          </Link>
        </li>
      </ul>
    </section>
  );
}

/**
 * One NCVA league: where it stood when read, its next or most recent day, and the top of each age group's standings.
 * Its days of play follow the age groups (the days to look at are named above them): a list while the league is being
 * played, one line to open once it is finished (DESIGN §46.2).
 */
export function HubLeagueBlock({ league }: { league: HubLeague }) {
  const dayCount = league.days.length + league.upcoming.length;
  const days = (
    <>
      <ul className="sx-linkrow">
        {league.days.map((d) => (
          <li key={d.day}>
            <Link href={d.href!} prefetch={false} className="sx-action">
              {d.label}
            </Link>
          </li>
        ))}
        {league.upcoming.map((d) => (
          <li key={d.day} className="inline-flex items-center text-cell text-ink-2">
            {d.label}
          </li>
        ))}
      </ul>
      {league.emptyNote ? <p className="sx-note max-w-prose">{league.emptyNote}</p> : null}
    </>
  );
  return (
    <section aria-labelledby={`league-${league.key}`} className="sx-section" data-league-state={league.state}>
      <SectionHeader id={`league-${league.key}`} kicker={league.title} meta={league.dates ?? undefined} />
      <p className="mt-0 mb-0 text-cell text-ink-2" data-league-stamp="">
        {league.stamp}
      </p>
      {league.seasonNote ? <p className="mt-2 mb-0 max-w-prose text-body text-ink">{league.seasonNote}</p> : null}
      <p className="mt-2 mb-0 max-w-prose text-body text-ink">{league.status}</p>
      {league.focus.length > 0 ? (
        <ul className="m-0 mt-2 list-none p-0">
          {league.focus.map((f) => (
            <li key={f.label} className="py-1 text-body">
              <span className="text-ink-2">{f.label}</span>{' '}
              {f.day.href ? (
                <Link href={f.day.href} prefetch={false} className="sx-link font-semibold">
                  {f.day.heading}
                </Link>
              ) : (
                <span className="font-semibold text-ink">{f.day.heading}</span>
              )}
            </li>
          ))}
        </ul>
      ) : null}

      {league.ageGroups.length > 0 ? (
        <div className="mt-4">
          <SectionHeader strip as="h3" kicker="Age groups" meta="Standings, pools and brackets" />
          <ul className="m-0 list-none p-0">
            {league.ageGroups.map((a) => (
              <li key={a.key} className="border-b border-hairline py-2">
                <Link href={a.href} prefetch={false} className="sx-link text-body font-semibold">
                  {a.name}
                </Link>{' '}
                {a.top.length > 0 ? (
                  <span className="block text-cell text-ink-2">
                    {a.topLabel}:{' '}
                    {a.top.map((t, i) => (
                      <span key={t.key}>
                        {i > 0 ? ' · ' : null}
                        {t.place} <TeamName team={t.team} />
                        {t.score ? ` ${t.score}` : null}
                      </span>
                    ))}
                  </span>
                ) : (
                  <span className="block text-cell text-ink-2">{a.none}</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {dayCount > 0 ? (
        league.state === 'finished' ? (
          // A finished league's days are its record, not what a reader came for: one line to open (DESIGN §46.2).
          <details className="sx-disclosure mt-2">
            <summary>Days of play: {plural(dayCount, 'day')}</summary>
            {days}
          </details>
        ) : (
          <div className="mt-4">
            <SectionHeader strip as="h3" kicker="Days of play" meta={plural(dayCount, 'day')} />
            {days}
          </div>
        )
      ) : null}
    </section>
  );
}
