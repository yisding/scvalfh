import Link from 'next/link';

import { shortDate } from '../../../core/dates';
import SectionHeader from '../../ui/SectionHeader';
import TeamMonogram from '../../ui/TeamMonogram';
import YourTeamStar from '../../ui/YourTeamStar';
import type { Level, LevelRow } from './level';
import type { LevelHubView, TeamCard } from './level-list-view';
import { LevelGameList } from './LevelGameList';
import type { DayGroup } from './list-steps';

/**
 * One league's part of a level's hub (`/jv`, `/freshman`): the latest results beside the next games
 * (`LevelHubGames`), the link to the league's whole season (`LevelCalendarLink`), and its schools (`LevelTeamIndex`).
 * The hubs place them, and leave out a league with no listed game.
 */
export function LevelHubGames({ level, view, idPrefix }: { level: Level; view: LevelHubView; idPrefix: string }) {
  return (
    <div className="sx-two gap-y-4">
      {view.latest.length > 0 ? <HubDays level={level} id={`${idPrefix}-latest`} kicker="Latest results" days={view.latest} /> : null}
      {view.next.length > 0 ? <HubDays level={level} id={`${idPrefix}-next`} kicker="Next up" days={view.next} /> : null}
    </div>
  );
}

/** One list of the hub: each day's rows under a strip that names the list and, at its right end, the day. */
function HubDays({ level, id, kicker, days }: { level: Level; id: string; kicker: string; days: ReadonlyArray<DayGroup<LevelRow>> }) {
  return (
    <div className="min-w-0">
      {days.map((day, index) => (
        <div key={day.dateKey}>
          <div className="sx-strip" id={index === 0 ? id : undefined}>
            <h3 className="m-0 text-lead text-ink">{kicker}</h3>
            <div className="sx-strip-end">
              <span>
                <time dateTime={day.dateKey}>{shortDate(day.dateKey)}</time>
              </span>
            </div>
          </div>
          <LevelGameList level={level} rows={day.rows} />
        </div>
      ))}
    </div>
  );
}

export function LevelCalendarLink({ level, view, leagueShort }: { level: Level; view: LevelHubView; leagueShort: string }) {
  return (
    <p className="sx-linkrow">
      <Link href={view.scheduleHref} prefetch={false} className="sx-action">
        {leagueShort} {level.word} schedule
      </Link>
    </p>
  );
}

/**
 * The schools of a league as their teams at the level: the logo, the name and the record once there is one, each a
 * link to the level's section of the school's page (`/teams/<slug>#jv`). The place a parent who knows the school, not
 * the standings, starts from. An `sx-auto` list of ruled rows.
 */
export function LevelTeamIndex({ level, teams, id, leagueShort }: { level: Level; teams: readonly TeamCard[]; id: string; leagueShort: string }) {
  if (teams.length === 0) return null;
  return (
    <section aria-labelledby={id} className="mt-5">
      <SectionHeader strip id={id} kicker={`${leagueShort} ${level.word} teams`} />
      <ul className="sx-auto m-0 list-none p-0">
        {teams.map(({ team, href, record, slotName }) => (
          <li
            key={team.slug}
            data-team-slug={team.slug}
            className="sx-pinnable relative flex min-h-11 min-w-0 items-center gap-2 border-b border-divider px-2 text-body"
          >
            <TeamMonogram team={team} size={24} />
            <Link href={href} prefetch={false} className="sx-rowlink min-w-0 truncate font-medium">
              {team.shortName}
              <span className="sr-only">{level.indexSuffix()}</span>
            </Link>
            <YourTeamStar />
            <span className="sx-num ml-auto shrink-0 text-ink-2">{slotName ? `${slotName} ${level.word}` : (record ?? '')}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
