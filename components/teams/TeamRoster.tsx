import Link from 'next/link';
import { Fragment } from 'react';

import ExternalLink from '../ui/ExternalLink';
import { JerseyNumber } from '../ui/JerseyNumber';
import ClubTeamSummary from './ClubTeamSummary';
import type { RosterFact, RosterRow, RosterView } from './roster-view';

/**
 * The team page's roster (SPEC §1.1j): every varsity player the team's list of record names (MaxPreps'
 * roster page, or the school's own list where MaxPreps lists nobody or a person chose the school's), with
 * whatever number, grade, position and height somebody published.
 *
 * A list, not a table (DESIGN §33): a five-column table cannot reflow at 320px without a scroller,
 * and for many programs most columns would be empty. Each item is the number (when the team
 * publishes numbers at all), the name, and one line holding only the facts that exist, each its
 * own element; a blank is never printed as a guess or a placeholder. The items sit in `sx-auto`
 * columns with a hairline under each: one column on a phone, two in the team page's main column.
 * Reading order is DOM order: left to right, then down.
 *
 * Provenance is visible: a value that did not come from that list carries a † that the ONE legend
 * line under the list explains and the Sources row links; where a source disagrees with what is
 * shown, the disagreement is listed with a link to it. How clubs, commitments and profile links are
 * collected is said once, on /about.
 *
 * A player with a recruiting page of their own gets a line of links under the facts; a player a
 * public page says has committed to a college gets a commitment line linking their row on /commits;
 * a player a public page ties to a club gets a club line linking /clubs/<slug>. Each link's
 * accessible name starts with the player's name (sr-only), so a links list does not read "NCSA
 * profile" eleven times. The three lines are shared with /recruiting.
 */
function ElsewhereMark() {
  return (
    <>
      <span aria-hidden="true" className="text-ink-3">
        &dagger;
      </span>
      <span className="sr-only"> (other source)</span>
    </>
  );
}

function Facts({ facts }: { facts: RosterFact[] }) {
  return (
    <span className="flex flex-wrap gap-x-3 text-cell text-ink-2">
      {facts.map((fact, i) => (
        <Fragment key={i}>
          {/* For the page's plain text (a search snippet): "Junior Midfield", never "JuniorMidfield". The
              line is a flex box, which draws no space between its items. */}
          {' '}
          <span className="whitespace-nowrap">
            {fact.text}
            {fact.elsewhere ? <ElsewhereMark /> : null}
          </span>
        </Fragment>
      ))}
    </span>
  );
}

/**
 * The three recruiting lines of a row: shared with /recruiting (components/recruiting/RecruitingList.tsx),
 * which shows the same rows of every school's roster, so the two pages say the same thing.
 */
export type RecruitingLineRow = Pick<RosterRow, 'name' | 'commitment' | 'clubs' | 'profiles'>;

export function Profiles({ row }: { row: Pick<RecruitingLineRow, 'name' | 'profiles'> }) {
  return (
    <span className="flex flex-wrap gap-x-4 text-cell text-ink-2">
      {row.profiles.map((profile) => (
        <Fragment key={profile.url}>
          {/* A space between the links, for the page's plain text; the flex line draws none. */}
          {' '}
          <ExternalLink href={profile.url} className="sx-action whitespace-nowrap">
            {/* Wrapped: `.sx-action` is inline-flex, which would trim the space after the sr-only
                name if it and the label were separate flex items ("Storey Lewis'sNCSA profile"). */}
            <span>
              <span className="sr-only">{row.name}&rsquo;s </span>
              {profile.label}
            </span>
          </ExternalLink>
        </Fragment>
      ))}
    </span>
  );
}

/**
 * A roster item's lines under the name: the facts (a caller's own), then the commitment, club and profile lines,
 * each a block. A space goes before each, for the page's plain text (a search snippet, a copied list): the lines
 * are blocks, so the space is never drawn, but without it a crawler that reads the text without the layout runs
 * one line into the next ("SophomoreDefenseDahlia Stanford's Hudl profile").
 */
export function RecruitingLines({ row, facts }: { row: RecruitingLineRow; facts: React.ReactNode }) {
  return (
    <>
      {facts ? (
        <>
          {' '}
          {facts}
        </>
      ) : null}
      {row.commitment ? (
        <>
          {' '}
          <Commitment row={row} />
        </>
      ) : null}
      {row.clubs.length > 0 ? (
        <>
          {' '}
          <Clubs row={row} />
        </>
      ) : null}
      {row.profiles.length > 0 ? (
        <>
          {' '}
          <Profiles row={row} />
        </>
      ) : null}
    </>
  );
}

export function Clubs({ row }: { row: RecruitingLineRow }) {
  return (
    <span className="block text-cell text-ink-2">
      {row.clubs.map((group, i) => (
        <span key={group.status}>
          {i > 0 ? ' ' : null}
          {/* Hidden from assistive technology: each link below says it in its own name. The no-break
              space keeps the label with its first club. */}
          <span aria-hidden="true" className="text-ink-3">
            {group.label}:
          </span>
          &nbsp;
          {group.clubs.map((club, j) => {
            // The comma, or the dot before the next group, inside the last link's nowrap span: the link is inline-flex,
            // an atomic inline, so a line could otherwise start with it.
            const punctuation = j < group.clubs.length - 1 ? ',' : i < row.clubs.length - 1 ? <>&nbsp;&middot;</> : null;
            const clubLink = (
              /* `prefetch={false}`: a link per row, to a static page (tests/ui/prefetch-policy). */
              /* `title`: hovering the club shows the player's team there ("ECNL G2008/09"), when a
                  source names one. It never gates a value: the club's page, which the link opens,
                  lists the team on the player's row. Not beside a team link (volleyball): the tie's free-text team
                  is often another season's than the one linked ("15-1" beside "2025-26: Panda 16-1"), and the
                  link says its own season. */
              <Link href={club.href} prefetch={false} title={club.teamLinks ? undefined : (club.team ?? undefined)} className="sx-action whitespace-nowrap">
                {/* One span, so inline-flex cannot trim the space after the sr-only name. */}
                <span>
                  <span className="sr-only">
                    {row.name}&rsquo;s {group.srLabel}:{' '}
                  </span>
                  {club.name}
                </span>
              </Link>
            );
            return (
              <span key={club.slug}>
                {j > 0 ? ' ' : null}
                {club.teamLinks ? (
                  /* Volleyball's build: the club's link, then each NCVA team her league roster cites, the season said in the
                      text ("(2025-26: Vision 17 Blue)": last season's team is never worded as this season's). Its own span,
                      so a line can break between the club and the team, and the link wraps in it (`whitespace-normal`): a
                      team's name runs to 41 characters, past a 320px row. The punctuation follows the last team, inside the
                      nowrap span, as the club link's does. */
                  <>
                    <span className="whitespace-nowrap">{clubLink}</span>
                    {club.teamLinks.map((team, k) => (
                      <Fragment key={team.href}>
                        {' '}
                        <span className="whitespace-nowrap">
                          (
                          <Link href={team.href} prefetch={false} className="sx-action whitespace-normal">
                            <span>
                              <span className="sr-only">{row.name}&rsquo;s club team in </span>
                              {`${team.season}: ${team.name}`}
                            </span>
                          </Link>
                          )
                          {k === club.teamLinks!.length - 1 ? punctuation : null}
                        </span>
                      </Fragment>
                    ))}
                  </>
                ) : (
                  <span className="whitespace-nowrap">
                    {clubLink}
                    {punctuation}
                  </span>
                )}
              </span>
            );
          })}
        </span>
      ))}
    </span>
  );
}

export function Commitment({ row }: { row: RecruitingLineRow }) {
  const line = row.commitment!;
  return (
    <span className="block text-cell text-ink-2">
      {/* Hidden from assistive technology: the link says it in its own name. The no-break space
          keeps the label with the college. */}
      <span aria-hidden="true" className="text-ink-3">
        {line.label}:
      </span>
      &nbsp;
      {/* `prefetch={false}`: a link per row, to a static page (tests/ui/prefetch-policy). */}
      {/* Not nowrap, unlike a club name: a college without a short name shows its official one
          ("University of North Carolina at Chapel Hill"), which must wrap at 320px. */}
      <Link href={line.college.href} prefetch={false} className="sx-action">
        {/* One span, so inline-flex cannot trim the space after the sr-only name. */}
        <span>
          <span className="sr-only">
            {row.name}&rsquo;s {line.srLabel}:{' '}
          </span>
          {line.college.name}
          {/* Another sport is named after the college; field hockey goes without saying here. */}
          {line.sport ? <span aria-hidden="true"> ({line.sport})</span> : null}
        </span>
      </Link>
    </span>
  );
}

function Coaches({ view }: { view: RosterView }) {
  if (view.coaches.length === 0) return null;
  return (
    <div className="mt-6">
      <h3 className="m-0 mb-1 text-lead text-ink">Coaches</h3>
      <ul className="m-0 flex list-none flex-wrap gap-x-6 gap-y-2 p-0">
        {view.coaches.map((coach) => (
          <li key={coach.key} className="min-w-0">
            <span className="block text-body text-ink">{coach.name}</span>
            {' '}
            {coach.role ? <span className="block text-cell text-ink-2">{coach.role}</span> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Sources({ view }: { view: RosterView }) {
  if (view.sources.length === 0) return null;
  return (
    <div className="mt-6">
      <h3 className="m-0 text-lead text-ink">Sources</h3>
      <ul className="sx-linkrow mt-0">
        {view.sources.map((s) => (
          <li key={s.url}>
            <ExternalLink href={s.url} className="sx-action">
              {s.label}
            </ExternalLink>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** What the file records about other rosters, for a team MaxPreps lists nobody for. */
function OtherRostersText({ view }: { view: RosterView }) {
  const other = view.otherRosters;
  if (other.status === 'none') return <>No other public source we checked has a current roster either.</>;
  if (other.status === 'partial' || other.status === 'listed') {
    return (
      <>
        {other.summary}{' '}
        <ExternalLink href={other.source} className="sx-link">
          See that list
        </ExternalLink>
      </>
    );
  }
  return <>We have not checked other public sources for this team.</>;
}

/**
 * What stands above a list read from the school's own source: that MaxPreps lists nobody (when it does not),
 * and the file's own sentence about the list shown, with a link to it.
 */
function SchoolListIntro({ view }: { view: RosterView }) {
  return (
    <>
      {view.maxprepsCount === 0 && view.status !== 'error' && view.status !== 'pending' ? (
        <p className="sx-empty">
          MaxPreps lists no players for {view.teamName}.
          {view.rosterUrl ? (
            <>
              {' '}
              <ExternalLink href={view.rosterUrl} className="sx-link">
                Check MaxPreps
              </ExternalLink>
            </>
          ) : null}
        </p>
      ) : null}
      <p className="sx-note mt-0">
        <OtherRostersText view={view} />
      </p>
    </>
  );
}

/** The link to the school's block on /recruiting, when a row has a line there. */
function RecruitingLink({ view }: { view: RosterView }) {
  if (!view.recruitingHref) return null;
  return (
    <ul className="sx-linkrow">
      <li>
        <Link href={view.recruitingHref} prefetch={false} className="sx-action">
          Recruiting
        </Link>
      </li>
    </ul>
  );
}

export interface TeamRosterProps {
  view: RosterView;
}

export function TeamRoster({ view }: TeamRosterProps) {
  const { rows, showNumbers, teamName } = view;

  if (rows.length === 0) {
    // Coaches and the sources come from the enrichment file, not a roster list, so a team
    // with no list still shows them (each renders nothing when it has nothing).
    return (
      <div>
        <p className="sx-empty">
          {view.status === 'error'
            ? `${teamName}'s roster could not be read.`
            : view.status === 'pending'
              ? `${teamName}'s roster has not been collected yet. It will appear once a run collects it.`
              : `MaxPreps lists no players for ${teamName}.`}
          {view.rosterUrl ? (
            <>
              {' '}
              <ExternalLink href={view.rosterUrl} className="sx-link">
                Check MaxPreps
              </ExternalLink>
            </>
          ) : null}
        </p>
        {view.status !== 'error' && view.status !== 'pending' ? (
          <p className="sx-note mt-0">
            <OtherRostersText view={view} />
          </p>
        ) : null}
        <RecruitingLink view={view} />
        <Coaches view={view} />
        <Sources view={view} />
      </div>
    );
  }

  const fromSchool = view.record === 'school';
  // A list this site put together from several sources (OtherRostersSchema's assembledHere) is not the school's.
  const assembled = fromSchool && view.otherRosters.status === 'listed' && view.otherRosters.assembledHere === true;
  const listAsOf = view.schoolListAsOf ? `, read ${view.schoolListAsOf}` : '';
  const hasCaptain = rows.some((r) => r.captain);
  // Two digits (and a †) fit 2rem; Valley Christian's "21/88" needs the wider column.
  const numberWidth = view.numberChars > 3 ? 'w-11' : 'w-8';

  // ONE legend line: where the list comes from and what its two marks mean.
  const legend = (
    <p className="sx-note">
      {assembled
        ? `A partial list put together by this site from the sources described above${listAsOf}.`
        : fromSchool
          ? `From the school’s list${listAsOf}.`
          : `From MaxPreps${view.asOf ? `, as of ${view.asOf}` : ''}.`}
      {hasCaptain ? ' C: captain.' : ''}
      {view.hasElsewhere ? (
        <>
          {' '}
          <span aria-hidden="true">&dagger;</span>: from another public source, linked under Sources.
        </>
      ) : null}
      {view.jvLeftOut > 0 ? ` The ${view.jvLeftOut} players the school lists as JV are not shown.` : ''}
      {!fromSchool && view.status === 'carried-forward' ? ' The latest roster update could not read MaxPreps.' : ''}
    </p>
  );

  return (
    <div>
      {fromSchool ? <SchoolListIntro view={view} /> : null}
      <ul
        className={['sx-auto m-0 list-none p-0', fromSchool ? 'mt-3' : ''].join(' ').trim()}
        aria-label={
          assembled
            ? `${teamName} players, a partial list put together by this site`
            : fromSchool
              ? `${teamName} players, from the school’s own list`
              : undefined
        }
      >
        {rows.map((row) => (
          <li
            key={row.key}
            id={row.anchor ?? undefined}
            className="sx-target flex min-w-0 items-baseline gap-3 border-b border-hairline py-1.5"
          >
            {showNumbers ? (
              <span className={['sx-num shrink-0 text-right text-body text-ink-2', numberWidth].join(' ')}>
                <JerseyNumber number={row.jersey?.text ?? null} after={row.jersey?.elsewhere ? <ElsewhereMark /> : null} />
              </span>
            ) : null}
            {/* The spaces between the item's parts and lines are for the page's plain text (a search
                snippet): "Dahlia Stanford Sophomore Defense", never "Dahlia StanfordSophomoreDefense".
                The item is a flex row and the lines are blocks, so none of them is drawn. */}{' '}
            <span className="min-w-0 flex-1">
              <span className="block text-body font-medium text-ink">
                {row.name}
                {row.nameElsewhere ? <ElsewhereMark /> : null}
                {row.captain ? (
                  <>
                    {' '}
                    <span className="text-cell font-semibold text-ink-2">
                      <span aria-hidden="true">C</span>
                      <span className="sr-only"> captain</span>
                    </span>
                  </>
                ) : null}
              </span>
              <RecruitingLines row={row} facts={row.facts.length > 0 ? <Facts facts={row.facts} /> : null} />
            </span>
          </li>
        ))}
      </ul>

      {/* Volleyball's build: the roster's players by club team, after the legend, which stays directly under the list it
          explains. In a fragment with the legend, so a build without it renders the legend alone, as before. */}
      {view.clubTeams ? (
        <>
          {legend}
          <ClubTeamSummary groups={view.clubTeams} />
        </>
      ) : (
        legend
      )}
      <RecruitingLink view={view} />

      <Coaches view={view} />

      {view.conflicts.length > 0 ? (
        <div className="mt-6">
          <h3 className="m-0 mb-1 text-lead text-ink">Where sources disagree</h3>
          <ul className="m-0 flex max-w-prose list-none flex-col gap-1 p-0 text-cell text-ink-2">
            {view.conflicts.map((c) => {
              const source = c.sourceUrl ? (
                <ExternalLink href={c.sourceUrl} className="sx-link">
                  {c.sourceLabel}
                </ExternalLink>
              ) : (
                c.sourceLabel
              );
              return c.listBehind ? (
                <li key={c.key}>
                  <span className="text-ink">{c.name}</span>: {c.field} {c.shown} here, from {source}; {c.listWords} still shows
                  last season’s grade, {c.other}.
                </li>
              ) : c.listTwice ? (
                <li key={c.key}>
                  <span className="text-ink">{c.name}</span>: {c.field} {c.shown === null ? 'not listed here' : `${c.shown} here`}; {source}{' '}
                  lists the player twice, and the other row says {c.other}.
                </li>
              ) : c.listOverruled ? (
                <li key={c.key}>
                  <span className="text-ink">{c.name}</span>: {c.field} {c.shown} here, from {source}; {c.listWords} shows {c.other}.
                </li>
              ) : (
                <li key={c.key}>
                  <span className="text-ink">{c.name}</span>: {c.field}{' '}
                  {c.shown === null ? 'not listed here' : `${c.shown} here`}, {c.other}
                  {c.derived ? ', worked out from ' : ' on '}
                  {source}
                  {c.now ? `, so ${c.now} now` : ''}.
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      <Sources view={view} />
    </div>
  );
}

export default TeamRoster;
