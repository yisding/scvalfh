import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import ClubName from '../ClubName';
import FollowButton from '../FollowButton';
import { NowOrNext } from '../LiveWords';
import PlacementPath from '../PlacementPath';
import TeamGameList from '../TeamGameList';
import { NOTHING_AHEAD, aheadWords } from '../ahead-words';
import { withAge } from '../team-row';
import { buildTeamView } from '../event-team-view';
import { OG_BASE, ROOT_OG_IMAGE } from '../../../../metadata/site';
import ClubLogo from '../../../../ui/ClubLogo';
import ExternalLink from '../../../../ui/ExternalLink';
import SectionHeader from '../../../../ui/SectionHeader';
import { plural } from '../../../../../core/words';
import { placementNouns } from '../../../../../domain/tournaments/live-events';
import { festivalInfo, festivalTeamSlugs } from '../../../../../store/tournaments/live-event-files';
import { festivalEventOf } from '../../../../../domain/tournaments/event-keys';
import type { FestivalKey } from '../../../../../domain/tournaments/event-keys';
import { HAS_FESTIVAL } from '../../../../../catalog/sports/features';
import EventChrome from '../EventChrome';
import { eventHeading, statusLine } from '../event-hub-view';
import EventPoolTable from '../EventPoolTable';
import { opponentWords } from '../model/sides';
import { eventModel } from '../model/build-model';

/**
 * /tournaments/<series>/<edition>/teams/<team>: one team at a live event (DESIGN §35, §37): its record, points and pool
 * place, its next game, every game it plays with result chips, its pool table with the team marked, and, until it is in
 * that game, where its final pool place sends it. The line under its name leads to its division and its club's one page (DESIGN §74.1); under the
 * header, the club's hometown, description and website, as on that page (../club-profile.ts).
 *
 * One static page per team of the event's file (`<division>-<name>` slugs: team names repeat across divisions). Heading
 * outline: h1 → h2 Games → h2 the pool → h2 Placement. The division's tab is lit (`aria-current="true"`). Field
 * hockey's alone; takes the root OG card.
 */

export function teamStaticParams(event: FestivalKey): { team: string }[] {
  return HAS_FESTIVAL ? festivalTeamSlugs(event).map((team) => ({ team })) : [];
}

export function teamMetadata(event: FestivalKey, team: string): Metadata {
  const m = eventModel(event);
  const view = HAS_FESTIVAL ? buildTeamView(team, m) : null;
  // No notFound() here: the page itself 404s.
  if (!view) return { title: 'Team not found' };
  const info = festivalInfo(event);
  const { card } = view;
  const title = `${withAge(card.team.name, card.team.divisionShort)} at the ${eventHeading(m)}`;
  const standing = card.record ? `${card.record}${card.place ? `, ${card.place.words} in ${card.team.poolName}` : ''}` : `${card.team.poolName}, no result yet`;
  const finals = m.file.games.some((g) => g.kind === 'placement') ? `, the pool table and the ${placementNouns(info).many}` : ' and the pool table';
  const description = `${card.team.name} of ${card.team.clubName}, ${view.divisionName}, at the ${eventHeading(m)}: ${standing}. Every game with time and field${finals}. Unofficial.`;
  return {
    title,
    description,
    alternates: { canonical: `${info.base}/teams/${team}` },
    openGraph: { ...OG_BASE, ...ROOT_OG_IMAGE, title, description, url: `${info.base}/teams/${team}` },
  };
}

export function TeamPage({ event, team }: { event: FestivalKey; team: string }) {
  const m = eventModel(event);
  const view = HAS_FESTIVAL ? buildTeamView(team, m) : null;
  if (!view) notFound();
  const { card } = view;
  const ahead = aheadWords(card);
  // A game after the pools that has the team in it is among its games: what is left to say is where its place may send it.
  const openPath = card.placementAhead || card.fedAhead !== null || (view.path.entries.length === 0 && card.next !== null);
  const summary = [
    card.record ?? 'No result yet',
    card.place ? `${card.place.words} in ${card.team.poolName}${card.place.final ? ', final' : ''}` : null,
  ].filter(Boolean);

  return (
    <div className="pb-section-lg">
      <EventChrome
        event={event}
        title={card.team.name}
        lead={view.logo ? <ClubLogo logo={view.logo} name={card.team.clubName} size={64} /> : undefined}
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
              <ClubName club={{ name: card.team.clubName, href: card.team.clubHref }} className={card.team.clubHref ? 'sx-link inline-flex min-h-6 items-center' : undefined} />
            </span>
            {view.club.region ? <span>{view.club.region}</span> : null}
          </>
        }
      />
      {/* The club's one-sentence description, as on its club page. */}
      {view.club.description ? <p className="mt-3 mb-0 max-w-prose text-body text-ink-2">{view.club.description}</p> : null}
      <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-1">
        <FollowButton slug={card.team.slug} name={withAge(card.team.name, card.team.divisionShort)} event={festivalEventOf(event)} />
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
        {statusLine(m).complete && ahead === NOTHING_AHEAD ? null : (
          <>
            <dt className="text-ink-2">
              <NowOrNext live={card.next?.status === 'live'} />
            </dt>
            <dd className="m-0 text-ink">{card.next ? `${card.next.when}, ${card.next.field} v ${opponentWords(card.next.opponent)}` : ahead}</dd>
          </>
        )}
        {card.qualify ? (
          <>
            <dt className="text-ink-2">Qualifying</dt>
            <dd className="m-0 text-ink" data-nit-qualify={card.qualify.state}>
              {card.qualify.state === 'qualified' ? (
                <>
                  <strong className="font-semibold text-win-ink">Qualified for the National Indoor Tournament</strong> · {card.qualify.how}
                </>
              ) : card.qualify.state === 'out' ? (
                `Did not qualify for the National Indoor Tournament · ${card.qualify.how}`
              ) : (
                (card.qualify.how ?? 'Decided by the crossovers: each pool’s winner and each 2nd v 3rd crossover’s winner qualify for the National Indoor Tournament')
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
        <EventPoolTable pool={view.pool} />
      </section>

      {m.file.games.some((g) => g.kind === 'placement') && openPath ? (
        <section aria-labelledby="placement" className="sx-section">
          <SectionHeader
            id="placement"
            kicker={placementNouns(m.event).title}
            action={view.path.entries.length > 0 ? { href: view.path.bracketHref, label: `All ${placementNouns(m.event).many}` } : undefined}
          />
          <PlacementPath path={view.path} teamName={card.team.name} />
        </section>
      ) : null}

    </div>
  );
}
