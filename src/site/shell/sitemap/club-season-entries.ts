import { getClubsLastChecked } from '../../../store/clubs/clubs';
import { dayParams } from '../../features/club-season/league/day-view';
import { ageGroupParams, leagueEntries, roundParams, teamParams } from '../../features/club-season/league/entries';
import { entry, latestOf, type SitemapEntry } from './entry';

/**
 * The NCVA league's URLs (volleyball's, DESIGN §41): each age group's and each round's page with a public result, each
 * day of play's page (DESIGN §41.7) and each club team's season page. None in another sport's build, where
 * `leagueEntries()` is [].
 *
 * An age group or round page takes its event file's `fetchedAt`; a day's page, which covers every event of its season
 * played that day, the latest read of the season's files; a team page the later of that and the clubs file's day, since
 * its players come from clubs.json.
 */
export function clubSeasonEntries(): SitemapEntry[] {
  const leagues = leagueEntries();
  const eventStamp = (season: string, key: string) =>
    new Date(leagues.find((e) => e.season === season && e.info.key === key)!.file.fetchedAt);
  const seasonReads = (season: string) => leagues.filter((e) => e.season === season).map((e) => Date.parse(e.file.fetchedAt));
  const rounds = roundParams();
  return [
    ...ageGroupParams().flatMap((p) => [
      entry(`/club-season/${p.season}/${p.key}/${p.ageGroup}`, eventStamp(p.season, p.key), 'weekly', 0.5),
      ...rounds
        .filter((r) => r.season === p.season && r.key === p.key && r.ageGroup === p.ageGroup)
        .map((r) => entry(`/club-season/${r.season}/${r.key}/${r.ageGroup}/${r.round}`, eventStamp(r.season, r.key), 'weekly', 0.4)),
    ]),
    ...dayParams().map((p) => entry(`/club-season/${p.season}/day/${p.date}`, latestOf(seasonReads(p.season)), 'weekly', 0.4)),
    ...teamParams().map((p) =>
      entry(`/clubs/${p.slug}/${p.season}/${p.team}`, latestOf([Date.parse(getClubsLastChecked()), ...seasonReads(p.season)]), 'weekly', 0.3),
    ),
  ];
}
