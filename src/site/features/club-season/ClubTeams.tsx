import { Fragment } from 'react';
import Link from 'next/link';

import SectionHeader from '../../ui/SectionHeader';
import { plural } from '../../../core/words';
import type { ClubLeagueSeason } from './club-league-view';

/**
 * A club page's teams in one season of the NCVA league (DESIGN §17.7; docs/MULTI-SPORT.md, "One club page", item
 * 6): one section per season the build's event files hold, each team once, newest first, headed by the season ("2025-26 teams": a team
 * is last season's until this season's file holds it), with the event and the read's stamp under it, then one strip per
 * age group, oldest first, linking the age group's standings. Each team is an entry in the roster's grid card (the
 * players' and programs' layout): its name (its page's title) linking its season page, its standing in each age group it is entered in, its
 * next day of play when one is to come, and how many of this site's tracked players its page lists (and, in a season
 * of two events, which it is in); when the club's
 * players are grouped by team, their names follow, each linking her row on her school's team page, with the school.
 * The grade, the status words and the sources are on the team's page. Never called the team's roster.
 *
 * A team's name link is at least 24px tall (`min-h-6`): a team with no place, no day to come and no tracked player
 * holds it alone in its entry, which axe counts as a standalone target (Vibe 15's-5 on the first run).
 *
 * Heading outline: h2 (the season) → h3 per age group. Server component; every class was already in the stylesheet.
 */
export function ClubTeams({ season }: { season: ClubLeagueSeason }) {
  return (
    <section aria-labelledby={season.id} className="sx-section">
      <SectionHeader id={season.id} kicker={season.heading} meta={`${season.event} · ${plural(season.teamCount, 'team')}`} />
      <p className="mt-0 mb-2 text-cell text-ink-2" data-league-stamp="">
        {season.stamp}
      </p>
      {season.ageGroups.map((ag) => (
        <div key={ag.key} className="mt-4">
          <SectionHeader strip id={`${season.id}-${ag.key}`} kicker={ag.title} action={{ href: ag.href, label: `${ag.title} standings` }} />
          <ul className="sx-auto m-0 list-none p-0">
            {ag.teams.map((team) => (
              <li key={team.key} className="min-w-0 border-b border-hairline py-1.5">
                <Link href={team.href} prefetch={false} className="inline-flex min-h-6 items-center text-body font-semibold">
                  {team.name}
                </Link>{' '}
                <span className="flex flex-wrap gap-x-3 text-cell text-ink-2">
                  {team.events ? <span>{team.events}</span> : null}
                  {team.events ? ' ' : null}
                  {/* By position: a team's two rows in one age group may share a name and a line. */}
                  {team.places.map((p, i) => (
                    <Fragment key={i}>
                      <span>{p}</span>{' '}
                    </Fragment>
                  ))}
                  {team.next ? <span>{team.next}</span> : null}
                  {team.next ? ' ' : null}
                  {team.playerCount > 0 ? <span>{plural(team.playerCount, 'tracked player')}</span> : null}
                </span>
                {team.players && team.players.length > 0 ? (
                  <>
                    {' '}
                    <span className="block text-cell text-ink-2">
                      {team.players.map((p, i) => (
                        <Fragment key={p.key}>
                          {i > 0 ? ', ' : null}
                          <Link href={p.href} prefetch={false} className="sx-link">
                            {p.name}
                          </Link>{' '}
                          ({p.school}
                          {p.jv ? ', JV' : null})
                        </Fragment>
                      ))}
                    </span>
                  </>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

export default ClubTeams;
