import Link from 'next/link';

import { plural } from '../../../../core/words';
import ExternalLink from '../../../ui/ExternalLink';
import SectionHeader from '../../../ui/SectionHeader';
import EventFreshness from '../event/EventFreshness';
import EventLiveWindow from '../event/EventLiveWindow';
import FollowClubButton from '../event/FollowClubButton';
import TeamGameList from '../event/TeamGameList';
import type { DayModel } from '../event/model/game-rows';
import type { TeamGameModel } from '../event/model/team-games';
import type { ClubTeamRow } from '../event/team-row';
import ClubTeamRows, { FollowedName } from '../event/ClubTeamRows';
import { nextCounts, type ClubNext, type NextEvent, type NextTeam } from './club-next';

/**
 * What the club plays next (DESIGN §74.3): the soonest tournament's games by start time, the first day with one to play
 * open and the others folded, then a line a team for each tournament after it; and how its teams are doing at any that has
 * begun.
 *
 * Heading outline, under the page's h1: h2 Next → h3 per tournament → h4 per start time (→ h4 Results so far).
 */
export function ClubNextSection({ next, club }: { next: ClubNext; club: string }) {
  return (
    <section aria-labelledby="next" className="sx-section">
      <SectionHeader id="next" kicker="Next" />
      {next.events.length === 0 && next.undated.length === 0 ? <p className="m-0 text-body text-ink-2">No upcoming event found for this club’s teams.</p> : null}
      {next.events.map((e) => (
        <NextBlock key={e.key} event={e} club={club} />
      ))}
      {next.undated.length > 0 ? (
        <p className="mt-3 mb-0 max-w-prose text-body text-ink-2">
          No dates yet:{' '}
          {next.undated.map((e, i) => (
            <span key={e.href}>
              {i > 0 ? ', ' : null}
              <Link href={e.href} prefetch={false} className="sx-link">
                {e.name}
              </Link>
            </span>
          ))}
          .
        </p>
      ) : null}
      {next.datesRead ? <p className="sx-note">Plans and dates as the clubs and organizers listed them on {next.datesRead}.</p> : null}
    </section>
  );
}

function NextBlock({ event: e, club }: { event: NextEvent; club: string }) {
  return (
    <div
      id={e.kind === 'live' ? e.anchor : undefined}
      data-fest-event={e.kind === 'live' ? e.event : 'nitq'}
      className="sx-target mt-3 scroll-mt-24 border-t border-hairline pt-2 first-of-type:mt-0 first-of-type:border-t-0"
    >
      <h3 className="m-0 text-lead">
        <Link href={e.href} prefetch={false} className="sx-link inline-flex min-h-6 items-center">
          {e.name}
        </Link>
      </h3>
      <p className="m-0 text-cell text-ink">
        {[e.when, e.place, e.kind === 'live' && e.days ? nextCounts(e) : null].filter(Boolean).join(' · ')}
      </p>
      {e.kind === 'dated' && e.notes.length > 0 ? <p className="m-0 text-cell text-ink-2">{e.notes.join(' ')}</p> : null}
      {e.kind === 'live' && e.days ? (
        <>
          <p className="m-0 text-cell text-ink-2">{e.status}</p>
          <div className="mt-2">
            <FollowClubButton slugs={e.slugs} name={club} event={e.event} />
          </div>
          <Schedule days={e.days} />
          <ResultsSoFar rows={e.rows} />
          {e.fresh ? (
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
              <p className="m-0 text-cell text-ink-2" data-fest-stamp={e.fresh.stamp}>
                As of {e.fresh.read}, from{' '}
                <ExternalLink href={e.fresh.source} arrow={false}>
                  TourneyMachine
                </ExternalLink>
              </p>{' '}
              <EventFreshness complete={false} stamp={e.fresh.stamp} event={e.fresh.base} />
              {e.fresh.windows ? <EventLiveWindow windows={e.fresh.windows} /> : null}
            </div>
          ) : null}
        </>
      ) : (
        <>
          <TeamLines teams={e.teams} />
          {e.kind === 'live' ? <ResultsSoFar rows={e.rows} /> : null}
        </>
      )}
    </div>
  );
}

function ResultsSoFar({ rows }: { rows: readonly ClubTeamRow[] }) {
  if (rows.length === 0) return null;
  return (
    <div className="mt-4">
      <h4 className="m-0 mb-1 text-body font-semibold text-ink">Results so far</h4>
      <ClubTeamRows teams={rows} />
    </div>
  );
}

function Schedule({ days: [first, ...others] }: { days: ReadonlyArray<DayModel<TeamGameModel>> }) {
  return (
    <>
      {first ? <Day day={first} /> : null}
      {others.map((day) => (
        <details key={day.key} className="sx-disclosure">
          <summary>
            {day.label} · {plural(day.slots.reduce((n, s) => n + s.rows.length, 0), 'game')}
          </summary>
          <Slots day={day} />
        </details>
      ))}
    </>
  );
}

function Day({ day }: { day: DayModel<TeamGameModel> }) {
  return (
    <div className="mt-3">
      <p className="m-0 mb-1 text-body font-semibold text-ink">{day.label}</p>
      <Slots day={day} />
    </div>
  );
}

function Slots({ day }: { day: DayModel<TeamGameModel> }) {
  return (
    <>
      {day.slots.map((slot) => (
        <div key={slot.id} className="mt-1">
          <SectionHeader strip as="h4" kicker={slot.clocks} />
          <TeamGameList games={slot.rows} showTeam slotted />
        </div>
      ))}
    </>
  );
}

function TeamLines({ teams }: { teams: readonly NextTeam[] }) {
  if (teams.length === 0) return null;
  return (
    <ul className="m-0 mt-1 list-none p-0">
      {teams.map((t) => (
        <li key={t.key} className="py-1 text-body">
          <FollowedName slug={t.slug}>
            <Link href={t.href} prefetch={false} className="sx-link">
              {t.name}
            </Link>
          </FollowedName>{' '}
          <span className="text-cell text-ink-2">
            {t.age ? `(${t.age}) ` : null}
            {t.words}
          </span>
        </li>
      ))}
    </ul>
  );
}

export default ClubNextSection;
