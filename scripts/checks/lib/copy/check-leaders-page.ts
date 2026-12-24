/**
 * The leaderboards, /leaders: a half per region, Teams before Players, an anchor for every board; and no board that
 * reads as if it covered every team. The boards carry no notes: who has no player stats is said once, in
 * /about#ratings, which the page links.
 */
import { regionOf } from '../../../../src/catalog/leagues/leagues';
import { LISTS_PLAYERS } from '../../../../src/catalog/sports/features';
import { buildLeadersView } from '../../../../src/site/features/leaders/leaders-view';
import { getPlayerStats } from '../../../../src/store/players/player-stats';
import { getSnapshot } from '../../../../src/store/season/snapshot';
import { sectionById } from '../built-html';
import { readPage, type CopyReport } from './report';

const FILE = 'leaders.html';

type RegionView = ReturnType<typeof buildLeadersView>['regions'][number];

/**
 * The view model says a half's ids: NorCal's are `players`, `schools` and the boards', SoCal's the same with `-socal`.
 */
function checkRegion(report: CopyReport, main: string, region: RegionView): void {
  const playersIds = LISTS_PLAYERS ? [region.playersId] : [];
  if (!LISTS_PLAYERS && main.includes(`id="${region.playersId}"`)) report.fail(FILE, `a Players section in a build that lists no players`);
  for (const id of [...playersIds, region.schoolsId, ...[...region.players, ...region.schools].map((b) => b.id)]) {
    if (!main.includes(`id="${id}"`)) report.fail(FILE, `no id="${id}" (anchor /leaders#${id})`);
  }
  if (!LISTS_PLAYERS) return;
  const players = sectionById(main, region.playersId);
  const schools = sectionById(main, region.schoolsId);
  if (!players) report.fail(FILE, `no <section id="${region.playersId}">`);
  if (!schools) report.fail(FILE, `no <section id="${region.schoolsId}">`);
  if (players && schools && main.indexOf(schools) > main.indexOf(players)) {
    report.fail(FILE, `the ${region.shortName} Teams section does not come before its Players section`);
  }
}

/** Every team with no player stats is named in /about#ratings, in a build that has player boards to be missing from. */
function checkMissingTeams(report: CopyReport, regions: readonly RegionView[]): void {
  const about = readPage('about.html');
  const ratings = about === null ? null : sectionById(report.mainOf('about.html', about), 'ratings');
  if (!ratings) {
    report.fail('about.html', 'no <section id="ratings"> (the anchor /leaders links)');
    return;
  }
  // `&amp;` last, so an escaped `&amp;#39;` decodes once (to `&#39;`), never twice.
  const text = ratings.replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, '&');
  const withStats = new Set(getPlayerStats().teams.filter((t) => t.players.length > 0).map((t) => t.slug));
  for (const region of LISTS_PLAYERS ? regions : []) {
    for (const team of getSnapshot().teams) {
      if (regionOf(team.league) !== region.region || withStats.has(team.slug)) continue;
      if (!text.includes(team.name)) report.fail('about.html', `${team.name} has no player stats, and #ratings does not say so`);
    }
  }
}

export function checkLeadersPage(report: CopyReport): void {
  const html = readPage(FILE);
  if (html === null) {
    report.fail(FILE, 'not prerendered');
    return;
  }
  const main = report.mainOf(FILE, html);
  const { regions } = buildLeadersView();
  for (const region of regions) checkRegion(report, main, region);
  if (!main.includes('href="/about#ratings"')) report.fail(FILE, 'does not link /about#ratings');
  checkMissingTeams(report, regions);
}
