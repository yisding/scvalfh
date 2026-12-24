import Link from 'next/link';

import type { SummaryGroup } from '../../../domain/clubs/club-team-summary';
import { plural } from '../../../core/words';

/**
 * A school's players by club and team, after the roster's list and its legend (volleyball's build; DESIGN §17.8;
 * docs/MULTI-SPORT.md, "Ready to build", item 7). One line of links per group: "2025-26 teams", newest season first, each
 * team linking its page with how many of the roster's players are on it, then "Clubs with no team page": the clubs of
 * players whose current tie has no team with a page here, linking the club's page. The season heads its group, so last
 * season's team is never worded as this season's; the rule and the counts are src/domain/clubs/club-team-summary.ts. A team's
 * name and a count only, never a place, a score or a schedule. Server component; every class was already in the stylesheet.
 *
 * Its own `<section aria-labelledby>`, so the h3 holds the summary and nothing that follows it (the Recruiting link,
 * the coaches, the sources): the legend that explains the list's marks stays directly under the list, and this follows it.
 *
 * The links are `sx-action` (28px, 44px on touch), as the roster rows' own, in the `sx-linkrow` flex line; `whitespace-normal`
 * lets a long team name (41 characters) wrap inside its link on a 320px screen.
 */
export function ClubTeamSummary({ groups }: { groups: readonly SummaryGroup[] }) {
  return (
    <section aria-labelledby="club-team-summary" className="mt-4">
      <h3 id="club-team-summary" className="m-0 mb-1 text-lead text-ink">
        Players by club team
      </h3>
      <ul className="m-0 list-none p-0">
        {groups.map((group) => (
          <li key={group.id} className="mb-1" data-club-team-group={group.id}>
            <span className="text-cell text-ink-2">{group.heading}</span>
            <ul className="sx-linkrow mt-0">
              {group.lines.map((line) => (
                <li key={line.href} className="min-w-0">
                  <Link href={line.href} prefetch={false} className="sx-action whitespace-normal">
                    {line.label}
                  </Link>{' '}
                  <span className="text-cell text-ink-2">{plural(line.count, 'player')}</span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default ClubTeamSummary;
