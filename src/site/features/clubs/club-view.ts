/**
 * One club's page (/clubs/[slug], DATA-SOURCES §1.1j2, DESIGN §17), derived from src/store/clubs/clubs.ts. Pure, so
 * tests/site/features/clubs/club-view.test.ts can assert it over the real files.
 *
 * What the page promises, and this module enforces:
 *   - only rows on the tracked rosters are named: a row is an affiliation, and every affiliation joined a varsity row of
 *     data/<sport>/rosters.json, or a JV row (`jvAffiliations`: the overlay's, or the school's MaxPreps JV list), at load
 *     (src/store/clubs/clubs.ts), under that row's own spelling. A JV player is marked JV wherever she is listed. A
 *     club's own roster names many more players; it is linked, never copied;
 *   - every player row links the pages it rests on, each URL once.
 *
 * What a view may hold is src/site/shared/clubs/club-page.ts; the words for a tie and a source are tie-words.ts and
 * source-words.ts beside it.
 */

import { dateWithYear } from '../../../core/dates';
import { clubDisplayName } from '../../../domain/clubs/clubs-schema';
import type { Club, ClubAffiliation } from '../../../domain/clubs/clubs-schema';
import { getAffiliatedPlayer, getClub, getClubAffiliations, getClubJvAffiliations } from '../../../store/clubs/clubs';
import { getRosters } from '../../../store/players/rosters';
import { clubTeamWords } from '../../shared/players/club-lines';
import { gradeWord } from '../../words/grade-word';
import { hostOf, numbered, schoolName } from '../../words/source-hosts';
import type { ClubPageView, ClubPlayerGroup, ClubPlayerRow, ClubProgramsSource } from '../../shared/clubs/club-page';
import { REGION_WORDS } from '../../shared/clubs/region-words';
import { placeOf, programSourceLabel, rosterPageLabel, sourceLabel } from '../../shared/clubs/source-words';
import { rostersWords, statusWords } from '../../shared/clubs/tie-words';

/**
 * The page the most programs were read from, when at least two were (a tie goes to the page cited
 * first). Every row it covers drops its own link, so Fly's eight rows do not each say "club site";
 * a row read from any other page keeps one. Its link text is the club record's name for the page
 * ("Programs overview"), else the host.
 */
function sharedProgramSource(club: Club): ClubProgramsSource | null {
  const counts = new Map<string, number>();
  for (const p of club.programs) counts.set(p.source, (counts.get(p.source) ?? 0) + 1);
  let url: string | null = null;
  for (const [u, n] of counts) if (n >= 2 && (url === null || n > counts.get(url)!)) url = u;
  if (url === null) return null;
  const where = placeOf(url, club);
  return {
    label: club.sources.find((s) => s.url === url)?.what ?? hostOf(url),
    url,
    lead:
      counts.get(url) === club.programs.length
        ? `Listed on ${where}`
        : `Programs without a link of their own are listed on ${where}`,
  };
}

function playerRow(a: ClubAffiliation, club: Club, jv: boolean): ClubPlayerRow {
  const row = getAffiliatedPlayer(a);
  const seen = new Set<string>();
  const sources = a.sources.filter((s) => (seen.has(s.url) ? false : (seen.add(s.url), true)));
  return {
    key: `${jv ? 'jv-' : ''}${a.teamSlug}-${a.playerId}`,
    name: row.shownName,
    school: { name: schoolName(a.teamSlug), href: `/teams/${a.teamSlug}#${jv ? 'jv-roster' : 'roster'}`, slug: a.teamSlug },
    facts: [jv ? 'JV' : null, row.grade !== null ? gradeWord(row.grade) : null, clubTeamWords(a)].filter((f): f is string => f !== null),
    status: statusWords(a, club),
    statusKind: a.status,
    sources: numbered(sources.map((s) => ({ label: sourceLabel(s, club), url: s.url }))),
  };
}

/** One club's page. null for a slug data/field-hockey/clubs.json does not hold. */
export function buildClubPageView(slug: string): ClubPageView | null {
  const club = getClub(slug);
  if (!club) return null;
  const name = clubDisplayName(club);

  // Varsity and JV players together, a JV player marked JV. By last name (the roster's own name order,
  // src/domain/players/roster-row.ts sortedPlayers' byName), then school, then varsity before JV.
  const ties = [
    ...getClubAffiliations(slug).map((a) => ({ a, jv: false })),
    ...getClubJvAffiliations(slug).map((a) => ({ a, jv: true })),
  ]
    .map((t) => ({ ...t, p: getAffiliatedPlayer(t.a), school: schoolName(t.a.teamSlug) }))
    .sort(
      (x, y) =>
        (x.p.lastName ?? x.p.fullName).localeCompare(y.p.lastName ?? y.p.fullName) ||
        x.p.fullName.localeCompare(y.p.fullName) ||
        x.school.localeCompare(y.school) ||
        Number(x.jv) - Number(y.jv),
    );
  const current = ties.filter((t) => t.a.status === 'current');
  const other = ties.filter((t) => t.a.status !== 'current');
  const groups: ClubPlayerGroup[] = [];
  if (current.length > 0) groups.push({ id: 'current', heading: 'Current', rows: current.map((t) => playerRow(t.a, club, t.jv)) });
  if (other.length > 0) {
    groups.push({
      id: 'other',
      heading: other.some((t) => t.a.status === 'unknown') ? 'Earlier, or not known to be current' : 'Earlier',
      rows: other.map((t) => playerRow(t.a, club, t.jv)),
    });
  }

  const region = REGION_WORDS[club.region].label;
  const shared = sharedProgramSource(club);
  return {
    slug: club.slug,
    name,
    fullName: club.shortName !== null ? club.name : null,
    regionLabel: club.region === 'elsewhere' || region === club.city ? null : region,
    facts: [club.city, club.founded !== null ? `Founded ${club.founded}` : null].filter((f): f is string => f !== null),
    website: club.website,
    description: club.description,
    groups,
    playerCount: ties.length,
    programs: club.programs.map((p, i) => ({
      key: `${i}-${p.name}`,
      name: p.name,
      detail: p.detail,
      source: p.source === shared?.url ? null : { label: programSourceLabel(p.source, club), url: p.source },
    })),
    programsSource: shared,
    rosterPages: numbered(club.rosterPages.map((url) => ({ label: rosterPageLabel(url, club), url, host: hostOf(url) }))),
    rosters: rostersWords(),
    sources: club.sources
      .filter((s) => !club.rosterPages.includes(s.url))
      .map((s) => ({ label: s.what, url: s.url, host: hostOf(s.url) })),
    trackedTeams: getRosters().teams.length,
    checkedOn: dateWithYear(club.checkedOn),
  };
}
