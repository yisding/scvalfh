import { Fragment, createElement } from 'react';
import type { ReactElement, ReactNode } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { SCHOOL_LINK, SchoolFace } from '../../../shared/players/SchoolFace';
import { rostersWords } from '../../../shared/clubs/tie-words';
import { OG_BASE, ROOT_OG_IMAGE } from '../../../metadata/site';
import { JerseyNumber } from '../../../ui/JerseyNumber';
import TeamMonogram from '../../../ui/TeamMonogram';
import SectionHeader from '../../../ui/SectionHeader';
import { plural } from '../../../../core/words';
import { FactLine, LeagueHead, TeamName } from '../league/LeagueParts';
import { Profiles } from '../../../shared/players/RecruitingLines';
import { buildTeamView } from '../league/team-season-view';
import type { TeamEventView, TeamView } from '../league/team-season-view';
import type { TeamCommitView, TeamPlayerView } from '../league/team-players';
import type { TeamRowSchoolView } from '../league/team-season-roster';

/**
 * /clubs/<club>/<season>/<team> — one club team's season in an NCVA league (DESIGN §41): its standing in each age group
 * it is entered in, its matches day by day (the pool or bracket, the opponent, the sets and points from its side, the
 * court and site, the start in Pacific time), and its roster: every player the NCVA's league roster of the team names,
 * each with her high school where a club link on this site's tracked rosters cites the team. One page per team with a
 * club record in the event file; a team without one has no page and is plain text wherever it is named.
 *
 * Privacy (DESIGN §43, an owner decision, which on this page replaces §17.2's "only tracked rows are named" and §41.4's
 * "never called the team's roster"): a player of the league roster is her two names as the NCVA
 * publishes them and her jersey number there (no birth date, no class; the kept copy holds none); a tracked player is
 * her row of this site, by its own spelling, with what the school's team page already shows (school, grade, position:
 * her school roster's, §43.5; her recruiting pages and commitment, §43.6). A player of no tracked roster also shows her own public SportsRecruits profile and the college it says
 * she has committed to, where her club's public player list names her (src/store/clubs/club-recruiting.ts), and the
 * evidence of a school link (its status and sources) is left to the club's page. Such a player is a person of the registry (a club person, src/ingest/player-registry/club-people.ts; §47) and her row also
 * shows the high school her own recruiting pages name, a school this site covers linking its page and any other by
 * name and town, with her recruiting pages, one a site (src/store/clubs/club-player-index.ts). The
 * title and description name no player. No coach, official or staff member and no work assignment is shown.
 *
 * The page carries a Follow control (DESIGN §41.8: the team's slug in this browser's list, which the hub and the day pages
 * read), and each day of its matches links that day's page.
 *
 * Heading outline: h1 (the team) → h2 Standing → h2 Matches (→ h3 per day) → h2 Roster. A team in two events of one
 * season (one team: one code, one page) has an h2 per event instead, each with its h3 Standing and h3 Matches (→ h4
 * per day); the roster is the union over the events. Takes the root OG card.
 * Volleyball's alone (HAS_CLUB_LEAGUE).
 */
export function teamSeasonMetadata(slug: string, season: string, team: string): Metadata {
  const view = buildTeamView(slug, season, team, rostersWords());
  if (!view) return { title: 'Page not found' };
  const title = `${view.name}, ${view.event}`;
  // What the page has, and nothing it does not: its matches, its standing, or why they are not shown. The standing is
  // said by `hasStanding` alone (one event can publish it while another's matches are all held back).
  const has =
    view.matchCount > 0
      ? `${plural(view.matchCount, 'match', 'matches')} day by day with sets, courts and times${view.hasStanding ? ', and its standing' : ''}`
      : view.anyHidden
        ? view.hasStanding
          ? 'its standing; its matches are not shown until the NCVA makes the results public'
          : 'its matches and standing are not shown until the NCVA makes the results public'
        : `on the NCVA’s team list, with no match${view.hasStanding ? '; its standing' : ''}`;
  const description = `${view.name} of ${view.club.name} in the ${view.event} (${view.ageGroups.map((a) => a.name).join(', ')}): ${has}. Unofficial.`;
  return {
    title,
    description,
    alternates: { canonical: view.canonical },
    openGraph: { ...OG_BASE, ...ROOT_OG_IMAGE, title, description, url: view.canonical },
  };
}

/** A tracked player's line under her name, as her school's roster words it: her school, then her grade and position on its roster. */
function SchoolLine({ row }: { row: TeamPlayerView }) {
  return (
    <span className="flex flex-wrap items-center gap-x-3 text-cell text-ink-2">
      <Link href={row.school.href} prefetch={false} className={SCHOOL_LINK}>
        <SchoolFace school={row.school} />
      </Link>
      {row.facts.map((fact, i) => (
        <Fragment key={i}>
          {' '}
          <span>{fact}</span>
        </Fragment>
      ))}
    </span>
  );
}

/**
 * A club person's high school as her own recruiting pages name it (DESIGN §47): a school this site covers links its
 * page, with its logo; any other is its name, then its city and state where her pages give them.
 */
function PageSchoolLine({ school }: { school: TeamRowSchoolView }) {
  return (
    <span className="flex flex-wrap items-center gap-x-3 text-cell text-ink-2">
      <span className="text-ink-3">High school:</span>{' '}
      {school.href !== null && school.slug !== null ? (
        <Link href={school.href} prefetch={false} className={SCHOOL_LINK}>
          <TeamMonogram team={{ name: school.name, slug: school.slug }} size={24} /> <span>{school.name}</span>
        </Link>
      ) : (
        <span>
          {school.name}
          {school.place ? <span className="text-ink-3"> ({school.place})</span> : null}
        </span>
      )}
      {school.classOf !== null ? (
        <>
          {' '}
          <span className="text-ink-3">Class of {school.classOf}</span>
        </>
      ) : null}
    </span>
  );
}

/** A commitment line, worded and drawn as a school roster's (src/site/features/teams/TeamRoster.tsx `Commitment`). */
function CommitLine({ name, line }: { name: string; line: TeamCommitView }) {
  return (
    <span className="block text-cell text-ink-2">
      {line.college.href === null ? (
        // A player of no tracked roster has no row on /commits: the college is plain text, the label read with it.
        <>
          <span className="text-ink-3">{line.label}:</span>&nbsp;{line.college.name}
        </>
      ) : (
        <>
          {/* Hidden from assistive technology: the link says it in its own name. */}
          <span aria-hidden="true" className="text-ink-3">
            {line.label}:
          </span>
          &nbsp;
          <Link href={line.college.href} prefetch={false} className="sx-action">
            <span>
              <span className="sr-only">
                {name}&rsquo;s {line.srLabel}:{' '}
              </span>
              {line.college.name}
              {line.sport ? <span aria-hidden="true"> ({line.sport})</span> : null}
            </span>
          </Link>
        </>
      )}
    </span>
  );
}

/**
 * The team's roster (DESIGN §43, §43.6, §47), laid out as a school's (src/site/features/teams/TeamRoster.tsx): by jersey number,
 * each player her number and name, then, where this site has them, her high school with her grade and position there
 * (a club person's as her own pages name it), her college commitment and her own recruiting pages. What ties a player to her school is not shown here: the
 * club's page lists the pages behind each link.
 */
function Roster({ view }: { view: TeamView }) {
  const { roster } = view;
  if (roster.rows.length === 0) {
    return (
      <p className="sx-empty max-w-prose">
        {roster.kept
          ? 'The NCVA’s roster of this team lists no player.'
          : 'This site has no copy of the NCVA’s roster of this team, so its players are not listed.'}
      </p>
    );
  }
  const showNumbers = roster.numberChars > 0;
  // Two digits fit 2rem (src/site/features/teams/TeamRoster.tsx); a longer number takes the wider column.
  const numberWidth = roster.numberChars > 2 ? 'w-11' : 'w-8';
  return (
    <>
      <p className="sx-note mt-0 mb-2 max-w-prose">
        {roster.stamp ? `${roster.stamp} ` : 'This site has no copy of the NCVA’s roster of this team: only players linked to it are listed. '}
        {showNumbers ? 'Numbers are that roster’s. ' : ''}
        {roster.withSchool > 0 ? (
          <>
            A high school is shown for a player on the {view.rosters} this site tracks, with her grade and position on that school&rsquo;s roster;{' '}
            <Link href={view.club.href} prefetch={false} className="sx-action">
              the club&rsquo;s page
            </Link>{' '}
            lists the public pages behind each link.
          </>
        ) : (
          `No player on the ${view.rosters} this site tracks is linked to this team.`
        )}{' '}
        {roster.withPageSchool > 0
          ? ' For any other player, a high school is the one her own public recruiting pages name, when they do; a school this site covers links its page.'
          : ''}{' '}
        A player with no school listed may still play for one, here or elsewhere.
        {roster.recruiting ? ' A recruiting page is the player’s own public profile, and a commitment is one a public page reports.' : ''}
      </p>
      <ul className="sx-auto m-0 list-none p-0">
        {roster.rows.map((row) => (
          <li key={row.key} className="flex min-w-0 items-baseline gap-3 border-b border-hairline py-1.5">
            {showNumbers ? (
              <span className={['sx-num shrink-0 text-right text-body text-ink-2', numberWidth].join(' ')}>
                <JerseyNumber number={row.number} />
              </span>
            ) : null}{' '}
            <span className="min-w-0 flex-1">
              <span className="block text-body font-medium text-ink">{row.name}</span>
              {row.player ? (
                <>
                  {' '}
                  <SchoolLine row={row.player} />
                </>
              ) : row.school ? (
                <>
                  {' '}
                  <PageSchoolLine school={row.school} />
                </>
              ) : null}
              {row.commitment ? (
                <>
                  {' '}
                  <CommitLine name={row.name} line={row.commitment} />
                </>
              ) : null}
              {row.profiles.length > 0 ? (
                <>
                  {' '}
                  <Profiles row={row} />
                </>
              ) : null}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

/** 'Won 25, lost 1': the matches with a winner, from the team's side; null when none has one (a split match has none). */
function recordWords(ev: TeamEventView): string | null {
  const results = ev.days.flatMap((d) => d.matches.map((m) => m.result));
  const won = results.filter((r) => r === 'Won').length;
  const lost = results.filter((r) => r === 'Lost').length;
  return won + lost > 0 ? `Won ${won}, lost ${lost}` : null;
}

/** The site every match of the day is at, or null when they are at more than one. */
function oneSite(day: TeamEventView['days'][number]): string | null {
  const sites = new Set(day.matches.map((m) => m.site));
  return sites.size === 1 ? day.matches[0].site : null;
}

/**
 * One event's standing and matches, as two sections. With one event (every committed season), they are the page's own
 * (h2, days h3, ids as they were); with several, each event's sit under its own h2, one level down, ids prefixed.
 * Returned as a pair, not a component or a fragment, so the one-event page's markup and payload are what they were.
 */
function eventSections(ev: TeamEventView, prefix: string, level: 2 | 3): [ReactElement, ReactElement] {
  const as = level === 3 ? { as: 'h3' as const } : {};
  const dayAs = level === 3 ? { as: 'h4' as const } : {};
  return [
    // eslint-disable-next-line react/jsx-key -- spread into createElement's arguments: unkeyed, as written inline before
      <section aria-labelledby={`${prefix}standing`} className="sx-section">
        <SectionHeader id={`${prefix}standing`} kicker="Standing" {...as} />
        <ul className="m-0 list-none p-0">
          {ev.standings.map((s) => (
            <li key={s.key} className="border-b border-hairline py-2">
              <Link href={s.ageGroupHref} prefetch={false} className="sx-link text-body font-semibold">
                {s.ageGroup}
              </Link>{' '}
              <span className="text-cell text-ink-2">as {s.name}</span> <span className="block text-body text-ink">{s.line}</span>{' '}
              {s.rounds.length > 0 ? (
                <span className="block text-cell text-ink-2">
                  <FactLine facts={s.rounds.map((r) => [r.name, r.finish, r.score === null ? null : `${r.score} points`].filter(Boolean).join(' '))} />
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      </section>,

    // eslint-disable-next-line react/jsx-key -- as above
      <section aria-labelledby={`${prefix}matches`} className="sx-section">
        <SectionHeader id={`${prefix}matches`} kicker="Matches" meta={ev.matchCount > 0 || !ev.hiddenNote ? [plural(ev.matchCount, 'match', 'matches'), recordWords(ev), 'times PT'].filter(Boolean).join(' · ') : undefined} {...as} />
        {ev.hiddenNote ? <p className="sx-note max-w-prose">{ev.hiddenNote}</p> : null}
        {ev.days.length === 0 && ev.noMatches ? <p className="sx-empty max-w-prose">{ev.noMatches}</p> : null}
        {ev.days.map((d) => {
          // A day at one site says it once, under the day's strip, and each match keeps its court (DESIGN §46.3).
          const site = oneSite(d);
          return (
            <div key={d.day} className="mt-4">
              <SectionHeader
                strip
                id={`${prefix}day-${d.day}`}
                kicker={d.heading}
                meta={plural(d.matches.length, 'match', 'matches')}
                action={{ href: d.href, label: 'Whole day' }}
                {...dayAs}
              />
              {site ? <p className="mt-1 mb-0 text-cell text-ink-2">At {site}</p> : null}
              <ul className="m-0 list-none p-0">
                {d.matches.map((m) => (
                  <li key={m.key} className="border-b border-hairline py-2">
                    <span className="flex flex-wrap items-baseline gap-x-2">
                      <time dateTime={m.dateTime} className="text-body font-semibold text-ink">
                        {m.time}
                      </time>{' '}
                      <span className="text-body text-ink">
                        {m.result ? <strong>{m.result}</strong> : null}
                        {m.result ? ' ' : null}
                        {m.sets ?? m.status}
                        {' vs '}
                        {m.opponent ? <TeamName team={m.opponent} /> : <span>{m.opponentSlot ?? 'To be decided'}</span>}
                      </span>
                    </span>{' '}
                    {m.points ? <span className="block text-cell text-ink-2">{m.points}</span> : null}{' '}
                    <span className="block text-cell text-ink-2">
                      {m.ageGroup ? `${m.ageGroup} · ` : null}
                      <Link href={m.whereHref} prefetch={false} className="sx-link">
                        {m.where}
                      </Link>
                      {site ? ` · ${m.court}` : ` · ${m.court}, ${m.site}`}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </section>,
  ];
}

/**
 * The Follow control (DESIGN §41.8), the page's only client module. It is imported inside a branch the bundler folds on
 * the literal `process.env.SCVAL_SPORT`, so the other builds, whose copy of this route has no params and renders a 404,
 * carry no client chunk for it (the pattern of app/schedule/page.tsx).
 */
async function followControl(view: TeamView): Promise<ReactNode> {
  if (process.env.SCVAL_SPORT === 'volleyball') {
    const { default: FollowTeamButton } = await import('../follow/FollowTeamButton');
    return <FollowTeamButton aliases={view.aliases} name={view.name} />;
  }
  return null;
}

export async function TeamSeasonPage({ slug, season, team }: { slug: string; season: string; team: string }) {
  const view = buildTeamView(slug, season, team, rostersWords());
  if (!view) notFound();
  const follow = await followControl(view);
  const head = (
    <LeagueHead
      title={view.name}
      meta={<span><FactLine facts={[view.club.name, view.event]} /></span>}
      crumbs={[
        { label: view.club.name, href: view.club.href },
        ...view.ageGroups.map((a) => ({ label: `${a.name} standings and rounds`, href: a.href })),
      ]}
      stamp={view.stamp}
    />
  );
  const body =
    view.events.length === 1
      ? eventSections(view.events[0], '', 2)
      : view.events.map((ev) =>
          createElement(
            'section',
            { key: ev.key, 'aria-labelledby': ev.key, className: 'sx-section' },
            <SectionHeader id={ev.key} kicker={ev.event} />,
            <p className="sx-note mt-0 mb-2 max-w-prose">{ev.stamp}</p>,
            ...eventSections(ev, `${ev.key}-`, 3),
          ),
        );
  const count = view.roster.rows.length;
  const players = (
    <section aria-labelledby="players" className="sx-section">
      <SectionHeader
        id="players"
        kicker="Roster"
        meta={
          count > 0
            ? [plural(count, 'player'), view.roster.withSchool + view.roster.withPageSchool > 0 ? `${view.roster.withSchool + view.roster.withPageSchool} with a high school listed` : null]
                .filter(Boolean)
                .join(' · ')
            : undefined
        }
      />
      <Roster view={view} />
    </section>
  );
  // The page's sections as the div's own children, one level, as the one-event page always had them.
  return createElement('div', { className: 'pb-section-lg' }, head, <div key="follow" className="sx-js-only mt-3">{follow}</div>, ...body, players);
}

export default TeamSeasonPage;
