import Link from 'next/link';

import { DATA_CORRECTIONS_URL } from '../../metadata/site';
import ExternalLink from '../../ui/ExternalLink';
import { ordinal } from '../../../core/words';
import { getHistorySeason } from '../../../store/history/history';
import { getTeamInstagram } from '../../../store/links/instagram';
import { instagramUrl } from '../../../domain/links/instagram';
import { getTeamHudl } from '../../../store/links/hudl-teams';
import type { Team } from '../../../model/team';
import type { TeamPageParts } from './team-page-view';
import { ARCHIVE_PATH } from '../../../catalog/sports/current-season';

/**
 * The team page's Elsewhere block, last in the rail (DESIGN §33): one row of links to the team's
 * pages on MaxPreps, si.com and Hudl's fan site (data/<sport>/hudl-teams.json, src/store/links/hudl-teams.ts), its program's official Instagram account and its JV team's where
 * data/field-hockey/instagram.json has them (src/store/links/instagram.ts), its league's official
 * schedule where the league publishes one, and the way to report an error; then last season in one line.
 */
export function TeamElsewhere({
  team,
  sblive,
  history,
  historySize,
  historyScope,
  historyTied,
  officialSchedule,
}: {
  team: Team;
  /** The division's own official schedule and the league's short name; a league that publishes none (the EAL) has no link. */
  officialSchedule?: { href: string; leagueShort: string } | null;
  /** @deprecated The page has one column and a rail; ignored. */
  logOutweighs?: boolean;
} & Pick<TeamPageParts, 'sblive' | 'history' | 'historySize' | 'historyScope' | 'historyTied'>) {
  const hudl = getTeamHudl(team.slug);
  const instagram = getTeamInstagram(team.slug);
  const jvInstagram = getTeamInstagram(team.slug, 'jv');
  return (
    <section className="sx-section" aria-labelledby="elsewhere-heading">
      <h2 id="elsewhere-heading">Elsewhere</h2>
      <ul className="sx-linkrow mt-0">
        {team.external.maxprepsTeamUrl ? (
          <li>
            <ExternalLink href={team.external.maxprepsTeamUrl} className="sx-action">
              MaxPreps
            </ExternalLink>
          </li>
        ) : null}
        {team.external.maxprepsScheduleUrl ? (
          <li>
            <ExternalLink href={team.external.maxprepsScheduleUrl} className="sx-action">
              MaxPreps schedule
            </ExternalLink>
          </li>
        ) : null}
        {sblive ? (
          <li>
            <ExternalLink href={sblive} className="sx-action">
              SI.com
            </ExternalLink>
          </li>
        ) : null}
        {hudl ? (
          <li>
            <ExternalLink href={hudl.url} className="sx-action">
              Hudl
            </ExternalLink>
          </li>
        ) : null}
        {instagram ? (
          <li>
            <ExternalLink href={instagramUrl(instagram.handle)} className="sx-action">
              Instagram
            </ExternalLink>
          </li>
        ) : null}
        {jvInstagram ? (
          <li>
            <ExternalLink href={instagramUrl(jvInstagram.handle)} className="sx-action">
              JV Instagram
            </ExternalLink>
          </li>
        ) : null}
        {officialSchedule ? (
          <li>
            <ExternalLink href={officialSchedule.href} className="sx-action">
              Official {officialSchedule.leagueShort} schedule
            </ExternalLink>
          </li>
        ) : null}
        <li>
          <ExternalLink href={DATA_CORRECTIONS_URL} className="sx-action">
            Report an error
          </ExternalLink>
        </li>
      </ul>
      {/* Last season in one line, record exactly as the league's standings printed it ("1-13":
          SCVAL's PDF drops a zero tie count on some rows). */}
      {history ? (
        <p className="sx-note">
          Last season ({getHistorySeason()}): {historyTied ? 'tied for ' : ''}{ordinal(history.row.place)} of {historySize} in {historyScope},{' '}
          <span className="whitespace-nowrap">{history.row.leagueRecord}.</span>{' '}
          <Link href={`${ARCHIVE_PATH}#${history.division}`} prefetch={false} className="sx-link whitespace-nowrap">
            {getHistorySeason()} standings
          </Link>
        </p>
      ) : null}
    </section>
  );
}

export default TeamElsewhere;
