import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import FestivalChrome from '../FestivalChrome';
import FestivalPoolTable from '../FestivalPoolTable';
import FollowButton from '../FollowButton';
import { NowOrNext } from '../LiveWords';
import PlacementPath from '../PlacementPath';
import TeamGameList from '../TeamGameList';
import { opponentWords } from '../event-model';
import { buildTeamView } from '../event-team-view';
import { OG_BASE, ROOT_OG_IMAGE } from '../../../../metadata/site';
import ExternalLink from '../../../../ui/ExternalLink';
import SectionHeader from '../../../../ui/SectionHeader';
import { plural } from '../../../../../core/words';
import { placementNouns } from '../../../../../domain/tournaments/live-events';
import {
  festivalInfo,
  festivalTeamSlugs,
  getFestival,
} from '../../../../../store/tournaments/live-event-files';
import { festivalEventOf, type FestivalKey } from '../../../../../domain/tournaments/event-keys';
import { HAS_FESTIVAL } from '../../../../../catalog/sports/features';
import { festivalModel } from '../event-model';

/**
 * Shared by every event (DESIGN §37): app/festival/teams/[team]/page.tsx and its /shootingstar twin render this with their
 * event; what follows describes the festival's, and Shooting Star's differs only where its data does (no finals,
 * two sites, no California teams) or its rules do (its club packet's tiebreak order and 8-goal difference cap).
 *
 * /festival/teams/[team] — one team at the National Hockey Festival (DESIGN §35): its record, points and pool
 * place, its next game, every game it plays with result chips, its pool table with the team marked, and where its
 * final pool place sends it on Saturday; links to its club, its division and TourneyMachine.
 *
 * One static page per team of data/field-hockey/festival.json (`<division>-<name>` slugs: team names repeat
 * across divisions). Heading outline: h1 → h2 Games → h2 the pool → h2 Placement. The division's tab is lit
 * (`aria-current="true"`). Field hockey's alone; takes the root OG card. Under the header, the club's hometown,
 * description and website, as on the club's page (club-view.ts clubProfile).
 */

export function teamStaticParams(event: FestivalKey): { team: string }[] {
  return HAS_FESTIVAL ? festivalTeamSlugs(event).map((team) => ({ team })) : [];
}

export function teamMetadata(event: FestivalKey, team: string): Metadata {
  const m = festivalModel(event);
  const view = HAS_FESTIVAL ? buildTeamView(team, m) : null;
  // No notFound() here: the page itself 404s.
  if (!view) return { title: 'Team not found' };
  const info = festivalInfo(event);
  const { card } = view;
  const title = `${card.team.name} (${card.team.divisionShort}) at the ${info.short}`;
  const standing = card.record ? `${card.record}${card.place ? `, ${card.place.words} in ${card.team.poolName}` : ''}` : `${card.team.poolName}, no result yet`;
  const finals = m.file.games.some((g) => g.kind === 'placement') ? `, the pool table and the ${placementNouns(info).many}` : ' and the pool table';
  const description = `${card.team.name} of ${card.team.clubName}, ${view.divisionName}, at the ${getFestival(event).tournament.name}: ${standing}. Every game with time and field${finals}. Unofficial.`;
  return {
    title,
    description,
    alternates: { canonical: `${info.base}/teams/${team}` },
    openGraph: { ...OG_BASE, ...ROOT_OG_IMAGE, title, description, url: `${info.base}/teams/${team}` },
  };
}

export function TeamPage({ event, team }: { event: FestivalKey; team: string }) {
  const m = festivalModel(event);
  const view = HAS_FESTIVAL ? buildTeamView(team, m) : null;
  if (!view) notFound();
  const hasFinals = m.file.games.some((g) => g.kind === 'placement');
  const { card } = view;
  const summary = [
    card.record ? `${card.record}, ${plural(card.pts, 'pt')}` : 'No result yet',
    card.place ? `${card.place.words} in ${card.team.poolName}${card.place.final ? ', final' : ''}` : null,
  ].filter(Boolean);

  return (
    <div className="pb-section-lg">
      <FestivalChrome
        event={event}
        title={card.team.name}
        current={card.team.divisionSlug}
        exact={false}
        meta={
          <>
            <span>
              <Link href={view.divisionHref} prefetch={false} className="sx-link inline-flex min-h-6 items-center">
                {card.team.divisionShort}
              </Link>
            </span>
            <span>{card.team.poolName}</span>
            <span>
              <Link href={card.team.clubHref} prefetch={false} className="sx-link inline-flex min-h-6 items-center">
                {card.team.clubName}
              </Link>
            </span>
            {view.club.region ? <span>{view.club.region}</span> : null}
          </>
        }
      />
      {/* The club's one-sentence description, as on its club page (owner ask, 2026-11-26: every team page). */}
      {view.club.description ? <p className="mt-3 mb-0 max-w-prose text-body text-ink-2">{view.club.description}</p> : null}
      <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-1">
        <FollowButton slug={card.team.slug} name={`${card.team.name} (${card.team.divisionShort})`} event={festivalEventOf(event)} />
        {view.club.website ? (
          <ExternalLink href={view.club.website} className="sx-action">
            Club website
          </ExternalLink>
        ) : null}
        {view.club.website && view.club.instagram ? ' ' : null}
        {view.club.instagram ? (
          <ExternalLink href={view.club.instagram} className="sx-action">
            Club Instagram
          </ExternalLink>
        ) : null}
      </div>
      <dl className="mt-3 mb-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-body">
        <dt className="text-ink-2">Record</dt>
        <dd className="m-0 text-ink">{summary.join(' · ')}</dd>
        <dt className="text-ink-2">
          <NowOrNext live={card.next?.status === 'live'} />
        </dt>
        <dd className="m-0 text-ink">
          {card.next
            ? `${card.next.when}, ${card.next.field} v ${opponentWords(card.next.opponent)}`
            : card.placementAhead
              ? `A ${event === 'festival' ? 'Saturday ' : ''}${placementNouns(m.event).one}, set by its place in the pool (below)`
              : card.fedAhead
                ? `A ${placementNouns(m.event).one}, set by its result in ${card.fedAhead} (below)`
                : card.last
                  ? 'No more games on the schedule'
                  : 'No games on the schedule'}
        </dd>
        {card.qualify ? (
          <>
            <dt className="text-ink-2">NIT</dt>
            <dd className="m-0 text-ink" data-nit-qualify={card.qualify.state}>
              {card.qualify.state === 'qualified' ? (
                <>
                  <strong className="font-semibold text-win-ink">Qualified</strong> · {card.qualify.how}
                </>
              ) : card.qualify.state === 'out' ? (
                `Did not qualify · ${card.qualify.how}`
              ) : (
                'Decided by the crossovers: each pool’s winner and each 2nd v 3rd crossover’s winner qualify'
              )}
            </dd>
          </>
        ) : null}
      </dl>
      {card.note ? <p className="sx-note">{card.note}</p> : null}

      <section aria-labelledby="games" className="sx-section">
        <SectionHeader id="games" kicker="Games" meta={`${plural(view.games.length, 'game')} · times ET`} />
        <TeamGameList games={view.games} />
      </section>

      <section aria-labelledby="pool" className="sx-section">
        <SectionHeader id="pool" kicker={view.pool.name} meta={view.pool.status} action={{ href: `${view.divisionHref}#${view.pool.anchor}`, label: `All ${card.team.divisionShort} pools` }} />
        <FestivalPoolTable pool={view.pool} />
      </section>

      {hasFinals ? (
        <section aria-labelledby="placement" className="sx-section">
          <SectionHeader
            id="placement"
            kicker={placementNouns(m.event).title}
            action={view.path.entries.length > 0 ? { href: view.path.bracketHref, label: `All ${placementNouns(m.event).many}` } : undefined}
          />
          <PlacementPath path={view.path} teamName={card.team.name} />
        </section>
      ) : null}

      <ul className="sx-linkrow mt-6">
        <li>
          <Link href={card.team.clubHref} prefetch={false} className="sx-action">
            {card.team.clubName} at the {event === 'festival' ? 'festival' : 'tournament'}
          </Link>
        </li>
        <li>
          <Link href={view.divisionHref} prefetch={false} className="sx-action">
            {card.team.divisionShort} division
          </Link>
        </li>
        <li>
          <ExternalLink href={view.resultsUrl} className="sx-action">
            TourneyMachine
          </ExternalLink>
        </li>
      </ul>
    </div>
  );
}
