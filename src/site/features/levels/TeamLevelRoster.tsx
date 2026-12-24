import { Fragment } from 'react';

import { listWords } from '../../../core/words';
import { RecruitingLines } from '../../shared/players/RecruitingLines';
import ExternalLink from '../../ui/ExternalLink';
import { JerseyNumber } from '../../ui/JerseyNumber';
import type { LevelRosterView } from './level-roster-view';

/**
 * A team page's JV roster: the varsity roster's list (src/site/features/teams/TeamRoster.tsx: the same
 * `sx-auto` columns of hairline rows, number, name and one line of the facts that exist, a blank never printed as a guess).
 * Of its recruiting lines the club line and the profile links appear (the same Clubs and Profiles lines, from
 * data/<sport>/clubs.json's memberships, served as `jvAffiliations`, and data/player-accounts.json): commitments are for the varsity rosters. The footnote names the source
 * and when it was read, and a link under it goes there when the list has a public page (a school's own list that
 * no public page carries has none). A player on the varsity roster above is not repeated
 * (src/store/levels/jv-rosters.ts): the footnote counts them, and a list that is all varsity players says so in
 * place of the grid. Only a school some source lists JV players for gets this section
 * (src/site/features/levels/level-roster-view.ts returns null otherwise).
 *
 * The freshman roster section is this one at the freshman level (`view.level`): the same list and footnote in its
 * own words, a player on the varsity or JV roster above not repeated, and a heading over each of the school's
 * freshman teams where it fields two and names them.
 */
export function TeamLevelRoster({ view }: { view: LevelRosterView }) {
  const { rows, showNumbers } = view;
  const hasCaptain = rows.some((r) => r.captain);
  const level = view.level === 'freshman' ? 'freshman' : 'JV';
  const above = view.level === 'freshman' ? 'the varsity or JV roster above' : 'the varsity roster above';
  const sourceName =
    view.source === 'maxpreps'
      ? `MaxPreps’ ${level} roster`
      : view.sourceLabel === null
        ? `${view.teamName}’s own ${level} list`
        : `${view.teamName}’s ${level} list on ${view.sourceLabel}`;
  // A school's own list that no public page carries has nowhere to link.
  const pill =
    view.sourceUrl === null ? null : (
      <ul className="sx-linkrow">
        <li>
          <ExternalLink href={view.sourceUrl} className="sx-action">
            {view.source === 'maxpreps' ? `MaxPreps ${level} roster` : `${view.sourceLabel} ${level} roster`}
          </ExternalLink>
        </li>
      </ul>
    );
  if (rows.length === 0) {
    return (
      <div>
        <p className="sx-empty">
          Every player on {sourceName} is on {above}, so none is repeated here.
        </p>
        {pill}
      </div>
    );
  }
  return (
    <div>
      {view.sections.map((section) => (
        <Fragment key={section.name ?? ''}>
          {section.name !== null ? <h3 className="mt-4 mb-1 text-lead text-ink first:mt-0">{section.name}</h3> : null}
          <ul className="sx-auto m-0 list-none p-0">
            {section.rows.map((row) => (
              <li key={row.key} className="flex min-w-0 items-baseline gap-3 border-b border-hairline py-1.5">
                {showNumbers ? (
                  <span className={['sx-num shrink-0 text-right text-body text-ink-2', view.numberChars > 3 ? 'w-11' : 'w-8'].join(' ')}>
                    <JerseyNumber number={row.jersey ?? null} />
                  </span>
                ) : null}
                {/* The spaces between the parts and lines are for the page's plain text (a search snippet); the
                    item is a flex row and the lines are blocks, so none is drawn (RecruitingLines). */}{' '}
                <span className="min-w-0 flex-1">
                  <span className="block text-body font-medium text-ink">
                    {row.name}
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
                  <RecruitingLines
                    row={{ ...row, commitment: null }}
                    facts={
                      row.facts.length > 0 ? (
                        <span className="block text-meta text-ink-2">
                          {row.facts.map((fact, i) => (
                            <span key={i}>
                              {i > 0 ? ', ' : null}
                              <span className="whitespace-nowrap">{fact}</span>
                            </span>
                          ))}
                        </span>
                      ) : null
                    }
                  />
                </span>
              </li>
            ))}
          </ul>
        </Fragment>
      ))}

      <div className="sx-note">
        <p className="m-0">
          {view.source === 'maxpreps' ? (
            <>
              What the coach entered on MaxPreps&rsquo; {level} roster as of {view.asOf}.
            </>
          ) : view.sourceLabel === null ? (
            <>
              {view.teamName}&rsquo;s own {level} list, as of {view.asOf}.
            </>
          ) : (
            <>
              {view.teamName}&rsquo;s own {level} list on {view.sourceLabel}, as read {view.asOf}.
            </>
          )}{' '}
          Blanks in the source are left blank.
          {hasCaptain ? (
            <>
              {' '}
              C: captain.
            </>
          ) : null}
        </p>
        {view.other ? (
          <p className="mt-1 mb-0">
            The other list we found,{' '}
            {view.other.url === null ? view.other.words : <ExternalLink href={view.other.url}>{view.other.words}</ExternalLink>}, has{' '}
            {view.other.count === 1 ? 'one' : String(view.other.count)}
            {view.other.shown === 'fuller'
              ? '; the fuller list is shown.'
              : view.other.shown === 'tie'
                ? '; the two list as many, so the school’s own is shown.'
                : '; the list shown is the one we chose for this team.'}
          </p>
        ) : null}
        {view.profilePlatforms.length > 0 ? (
          view.profilesCheckedOn !== null ? (
            <p className="mt-1 mb-0">
              Profile links go to {level} players&rsquo; own recruiting pages on {listWords(view.profilePlatforms)},
              each matched to a player here by name, sport, and school or class year. They were looked for
              by hand on {view.profilesCheckedOn}
              {view.profilesAddedOn !== null ? ` (a later, partial search on ${view.profilesAddedOn} added to them)` : ''}, and recall is partial: a player with no link may still
              have a profile.
            </p>
          ) : (
            <p className="mt-1 mb-0">
              Profile links go to {level} players&rsquo; own recruiting pages on {listWords(view.profilePlatforms)},
              each matched to a player here by name, sport, and school or class year. Most {level} players have
              not been searched for one by one, so a player with no link may still have a profile.
            </p>
          )
        ) : null}
        {view.onVarsity > 0 ? (
          <p className="mt-1 mb-0">
            {view.onVarsity === 1 ? 'One more player' : `${view.onVarsity} more players`} on {sourceName}{' '}
            {view.onVarsity === 1 ? 'is' : 'are'} on {above} and{' '}
            {view.onVarsity === 1 ? 'is' : 'are'} not repeated here.
          </p>
        ) : null}
      </div>
      {pill}
    </div>
  );
}

export default TeamLevelRoster;
