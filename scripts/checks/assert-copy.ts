/**
 * Copy honesty over the BUILT HTML (SPEC §10.9, §12.3): what a reader can actually be served.
 *
 *   pnpm build && pnpm assert:copy
 *   pnpm build:cloudflare && pnpm assert:copy --vinext
 *
 * Over every `.next/server/app/**\/*.html`, or with `--vinext` every page of the vinext prerender
 * (scripts/checks/lib/built-pages.ts), visible markup AND the inline RSC payload. vinext writes that payload into the page in
 * pieces cut wherever its stream was flushed, so a word can be split between two of its scripts; with `--vinext` the
 * checks that read the payload (every one of this first list, and the clubs and commitments leaks below) also read the
 * page's whole payload, the `.rsc` file beside it, so no split hides a match:
 *  - no case-sensitive "Gabilan" (field hockey, where it is only MaxPreps' name for the PCAL's one table; the winter
 *    builds' PCAL has a Gabilan division of its own). The only allowed trace of the MaxPreps table name is the
 *    lowercase slug inside a MaxPreps URL (`…/pacific-coast--gabilan/…`), so every maxpreps.com URL
 *    is removed first and then no "gabilan" in any case may remain;
 *  - no /eliminat/i, outside the tournaments' own team and club names (Shooting Star's "SOMD Eliminators", its pages'
 *    words and its slugs: a club's name, not this site's copy; EVENT_NAMES, DESIGN §37; the NCVA league's team and
 *    club names and team slugs are held the same way, DESIGN §41);
 *  - no division label on a single-division league ("PCAL Division", "MCAL Division",
 *    "Marin County Division", "EAL Division").
 * Inside the `<main>` element only (the site-wide footer, Attribution, is outside it and exempt) of
 * every page of a league outside the Central Coast Section (MCAL: `standings/mcal`,
 * `schedule/mcal`, `playoffs/mcal`, its nine team pages; EAL: `standings/eal`, `schedule/eal`, its
 * six team pages), and inside the EAL's card on `/playoffs` (`id="eal"`, the page's only non-CCS
 * part outside a pointer link): no "automatic qualifier", "at-large", "CCS Division",
 * "CCS picture", no BerthMeter label ("holds <n> of 16"), and "CCS" only in the
 * `CCS playoffs (SCVAL, BVAL, PCAL)` link.
 * The visible text of every page (`visibleText`: no scripts, so not the RSC payload; the footer
 * included), and its `<title>`, description metas and `title`, `aria-label` and `alt` attributes
 * (`attributeText`: what a link preview prints and assistive technology reads), make none of the
 * EAL claims of scripts/checks/lib/copy-rules.ts (DESIGN §22.5): no sentence calls the umpires' grid
 * official, no clause calls Davis or Bella Vista a Northern Section school, Red Bluff is never
 * cancelled, withdrawn, dropped or without a program, and nothing says "EAL school(s)" or "EAL
 * member(s)". The EAL's pages (`standings/eal`, `schedule/eal`, its team pages and the `/playoffs`
 * card) print no seed word ("top seed", "No. 2 seed", "the sixth seed", "#1 seed", "seeded
 * third"), in their text or their attributes: its seeding is quoted, never applied.
 * The same text of every page never says "Sunset League" in a sentence without "all-sports" (the
 * Sunset is a field hockey grouping of ten Southern Section schools, not the all-sports league) and
 * never "Sunset school(s)" or "Sunset member(s)" (DESIGN-socal §2.4).
 * The SoCal leagues are non-CCS leagues: their pages' `<main>` get the same bans (no "automatic
 * qualifier", no "at-large"; the San Diego copy says "by selection" / "placed by the Section"). Every
 * league with no bracket or page of its own has a `<div id="<league>">` card on `/playoffs`: the EAL
 * ('unbracketed-tournament'), City, North County and Metro ('section-playoffs') and the Sunset
 * ('no-postseason'); each card gets the non-CCS bans, and it and its league's pages the seed-word
 * ban. The pages and card of a league whose table order is this site's own (`orderScope 'site'`:
 * every SoCal league) never say "rules require".
 * The San Diego Section's own brackets (`#sds-bracket`, drawn inside the `#sds-playoffs` block once
 * data/field-hockey/sds-brackets-2026.json is filled; plan final-08, 2026-10-30) sit outside the three conference
 * cards, so this script's card checks do not read them: tests/site/shared/brackets/sds-bracket.test.ts holds them to the
 * same rules over the rendered section (SEED_CLAIM and no seed word at all, no "eliminat", no champion
 * named, no CCS word), and on the committed placeholder nothing is drawn.
 * On every page: no claim that rosters or player stats are SCVAL-only (both now cover every
 * league), e.g. "rosters are SCVAL-only" or "player stats (SCVAL only)".
 * On every page, too: nothing data/field-hockey/clubs.json keeps but never renders (DESIGN §17.2, SPEC §1.1j2) —
 * no affiliation's `basis` and no fragment of a source's verbatim `quote`, whole or excerpted, beyond
 * the public names scripts/checks/lib/public-terms.ts lists (`affiliationLeaks` in scripts/checks/lib/copy-rules.ts, which
 * reads past tags, entities and the RSC payload's JSON escapes). Both
 * can name people who are not on the tracked rosters, so a hit is a privacy failure; the line
 * names the page and whose record leaked. One coincidence is not a leak: a quote is verbatim public
 * text, and a page that is NOT built from the clubs file can print the same document from a source
 * of its own and cite it (/history/2025-26 prints the SCVAL all-league PDF, which four quotes copy
 * a line of). On such a page a quote from a document the page itself links is not reported. On
 * /history/2025-26, too, a quote that only restates one of the all-league award lines the page
 * prints (its title, player, school, position and grade, in any order: a club's "Freshman of the
 * Year - Quinley McCarroll, Los Altos" for SCVAL's "Freshman of the Year: Los Altos- Quinley
 * McCarroll") is that official line in other words, not a leak (ARCHIVE_LINES). On the
 * pages built from the clubs file — /clubs, /clubs/<slug>, every /teams/<slug> (the club line) and
 * /about — nothing is excused, since they link the very sources the quotes come from.
 * The same rule covers data/commitments.json (DESIGN §21.2, `commitmentLeaks`): no commitment's `basis`
 * and no fragment of a source's `quote` on any page, nothing excused on /commits, every
 * /teams/<slug> (the commitment line) and /about.
 * `history/2025-26.html` (the archive covers SCVAL and BVAL, and marks PCAL, MCAL and EAL unavailable):
 *  - never says the archive is SCVAL-only (it was, once);
 *  - has one section per league of src/catalog/leagues/leagues.ts (`id="scval"` ... `id="eal"`), the division
 *    anchors of every available league, and the line "No standings available", with the reason, in the section of
 *    every league the data marks unavailable;
 *  - an unavailable league's section has no table and names no champion, winner or award, so
 *    nothing is shown for it that we could not read from an official source;
 *  - an available league's tables are the data's: every varsity row's league record is on the page.
 * `leaders.html` (the site-wide leaderboards, one half per region):
 *  - has `id="schools"`, then `id="players"` (SoCal: `schools-socal`, `players-socal`; Teams first),
 *    and the anchor of every board the view model builds;
 *  - links /about#ratings, and `about.html`'s `#ratings` section names every team that has entered no
 *    player stats, so no player board reads as if it covered every team (the boards carry no notes
 *    of their own any more; the sentence lives once, on /about).
 * And: each `playoffs/<league>.html` names its league's section (`playoffs/mcal.html`: "North Coast
 * Section"); `standings.html` keeps the old anchors `id="de-anza"` and `id="el-camino"`.
 *
 * League, division and team ids come from src/catalog/leagues/leagues.ts and the snapshot, never from the build.
 */

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

import { buildLeadersView } from '../../src/site/features/leaders/leaders-view';
import { getClubsFile } from '../../src/store/clubs/clubs';
import { everyAccount } from '../../src/store/players/player-index';
import { profileLabel } from '../../src/site/shared/players/profile-links';
import { SPORT_WORDS } from '../../src/site/shared/players/commit-line';
import { getCommitsFile } from '../../src/store/players/commits';
import { getSnapshot } from '../../src/store/season/snapshot';
import { festivalClubs, getFestival, nitqSites } from '../../src/store/tournaments/live-event-files';
import { type FestivalKey } from '../../src/domain/tournaments/event-keys';
import { readPastEditions } from '../../src/store/tournaments/past-results';
import { readRankingEditions } from '../../src/store/tournaments/ranking-results';
import { ncvaEvents } from '../../src/store/club-season/ncva';
import { gameSentence } from '../../src/site/features/history/bracket-view';
import {
  getHistoryBrackets,
  getHistoryLeagues,
  getHistoryTournaments,
} from '../../src/store/history/history';
import { type HistoryBracketDivision } from '../../src/domain/history/history-brackets-schema';
import { getPlayerStats } from '../../src/store/players/player-stats';
import {
  ALL_DIVISIONS,
  LEAGUES,
  NO_POSTSEASON_LEAGUE_IDS,
  SECTION_PLAYOFFS_LEAGUE_IDS,
  TOURNAMENT_LEAGUE_IDS,
  UNBRACKETED_LEAGUE_IDS,
  getLeague,
  getSection,
  isSingleDivision,
  regionOf,
} from '../../src/catalog/leagues/leagues';
import { divisionLabel } from '../../src/catalog/leagues/league-names';
import type { LeagueId } from '../../src/model/ids';
import {
  EAL_SCHOOL_CLAIM,
  RED_BLUFF_STATUS_CLAIM,
  RULES_REQUIRE_CLAIM,
  SCVAL_ONLY_CLAIM,
  SEED_CLAIM,
  SUNSET_SCHOOL_CLAIM,
  affiliationLeaks,
  around,
  attributeText,
  commitmentLeaks,
  elementById,
  historyPageProblems,
  mainElement,
  noTiesSportClaims,
  nonMemberSectionClaims,
  sectionById,
  sunsetLeagueClaims,
  umpireOfficialClaims,
  visibleText,
  withoutLink,
} from './lib/copy-rules';
import { ARCHIVE_LINES, PUBLIC_TERMS } from './lib/public-terms';
import { SPORT } from '../../src/catalog/sports/current';
import {
  HAS_CLUB_RESULTS,
  HAS_RECRUITING,
  LISTS_PLAYERS,
  HAS_NATIONAL_CLUBS,
} from '../../src/catalog/sports/features';
// ---- national clubs (DESIGN §59)
import { getNationalClubs } from '../../src/store/tournaments/national-clubs';
import { getInstagramFile } from '../../src/store/links/instagram';
// ---- end national clubs
import { ARCHIVE_SEASON } from '../../src/catalog/sports/current-season';
import { BUILD_COMMAND, PAGES_DIR as APP, VINEXT } from './lib/built-pages';

if (!existsSync(APP)) {
  console.error(`assert-copy: ${APP} does not exist; run ${BUILD_COMMAND} first`);
  process.exit(1);
}

const problems: string[] = [];
const fail = (file: string, msg: string) => problems.push(`${file}: ${msg}`);

function forbid(file: string, text: string, pattern: RegExp, what: string): void {
  const m = pattern.exec(text);
  if (m) fail(file, `${what} — “…${around(text, m.index)}…”`);
}
/** The `<main>…</main>` element of a page (copy-rules mainElement), failing the page when it has none. */
function mainOf(file: string, html: string): string {
  const main = mainElement(html);
  if (!main) fail(file, 'no <main> element');
  return main;
}

const files = (readdirSync(APP, { recursive: true }) as string[])
  .map((f) => f.split(path.sep).join('/'))
  .filter((f) => f.endsWith('.html'))
  // A recruiting route is a 404 in a build without them (src/catalog/sports/features.ts HAS_RECRUITING: the VAL's): nothing to check.
  .filter((f) => HAS_RECRUITING || !/^(clubs|commits|recruiting)(\.html$|\/)/.test(f));

// The single-division labels that must never be printed ("PCAL Division", "Marin County Division").
const bannedDivisionLabels = new Set<string>();
for (const league of LEAGUES) {
  if (!isSingleDivision(league.id)) continue;
  bannedDivisionLabels.add(`${league.shortName} Division`);
  for (const d of league.divisions) bannedDivisionLabels.add(`${divisionLabel(d.id)} Division`);
}

const clubsFile = getClubsFile();
/** The pages whose code reads src/store/clubs/clubs.ts: app/clubs/**, the roster of app/teams/[slug], app/recruiting, app/about. */
const builtFromClubs = (file: string) =>
  file === 'clubs.html' ||
  file.startsWith('clubs/') ||
  file.startsWith('teams/') ||
  file === 'recruiting.html' ||
  file === 'about.html';
const clubSourceUrls = [...new Set(clubsFile.affiliations.flatMap((a) => a.sources.map((s) => s.url)))];
/**
 * Every `"http…"` string of a page, quotes stripped: what `html.includes(`"${url}"`)` finds, for a URL that
 * starts with http and holds no `"` (every source URL), read in one pass rather than one search per URL.
 */
function quotedUrls(html: string): Set<string> {
  const urls = new Set<string>();
  for (let at = html.indexOf('"http'); at !== -1; at = html.indexOf('"http', at + 1)) {
    const end = html.indexOf('"', at + 1);
    if (end === -1) break;
    urls.add(html.slice(at + 1, end));
  }
  return urls;
}
/**
 * The source URLs of `urls` a page links (an href is HTML-escaped: `&` is `&amp;`). A URL quotedUrls can read (it
 * starts with a lower-case "http" and holds no `"`) is looked up in its set; any other ("HTTPS://…") is searched
 * for in the page as written, so every URL is matched exactly as `html.includes(`"${url}"`)` would.
 */
const linked = (urls: readonly string[], html: string, quoted: ReadonlySet<string>) =>
  new Set(
    urls.filter((url) =>
      [url, url.replace(/&/g, '&amp;')].some((form) => (/^http[^"]*$/.test(form) ? quoted.has(form) : html.includes(`"${form}"`))),
    ),
  );
/** The clubs file's source documents a page links. */
const citedBy = (html: string, quoted: ReadonlySet<string>) => linked(clubSourceUrls, html, quoted);

const commitsFile = getCommitsFile();
/** The pages whose code reads src/store/players/commits.ts: app/commits, the roster of app/teams/[slug], app/recruiting, app/about. */
const builtFromCommits = (file: string) =>
  file === 'commits.html' || file.startsWith('teams/') || file === 'recruiting.html' || file === 'about.html';
const commitSourceUrls = [...new Set(commitsFile.commitments.flatMap((c) => c.sources.map((s) => s.url)))];
/** The commits file's source documents a page links, as `citedBy` finds the clubs file's. */
const commitCitedBy = (html: string, quoted: ReadonlySet<string>) => linked(commitSourceUrls, html, quoted);

/** The pages and blocks NO_TIES_SPORT_CLAIMS is not applied to yet (see the loop below). */
const NO_TIES_SKIPPED_FILES: ReadonlySet<string> = new Set<string>([]);
const NO_TIES_SKIPPED_BLOCKS: readonly string[] = [];
/** The links to the other sport sites, by id and tag: src/site/shell/Attribution.tsx, src/site/features/teams/TeamOtherSports.tsx. */
const OTHER_SPORTS_BLOCKS: ReadonlyArray<readonly [string, string]> = [
  ['site-sports', 'nav'],
  ['other-sports', 'section'],
];
/** Strings the snapshot prints verbatim, which are names and never this site's copy. */
const PROPER_NOUNS: string[] = [
  ...getSnapshot().games.flatMap((g) =>
    [g.venue.text, g.bracket?.tournament ?? null, g.home.name, g.away.name].filter((s): s is string => typeof s === 'string' && s.length > 0),
  ),
  // What a club's own site says of itself (data/field-hockey/clubs.json, printed on /clubs/<slug>): a club that also runs a
  // boys' program is a fact about the club, not this site naming another build's program.
  ...clubsFile.clubs.flatMap((c) => [
    c.description,
    ...c.programs.flatMap((p) => [p.name, p.detail]),
    ...c.sources.map((s) => s.what),
  ]).filter((s): s is string => typeof s === 'string' && s.length > 0),
  // A player's own profile in another sport ("NCSA basketball profile", data/player-accounts.json `sports`) is a fact
  // about the player, not this site naming another build's program.
  ...everyAccount()
    .filter((x) => x.sport !== undefined)
    .map((x) => profileLabel(x)),
  // A player's commitment in another sport (commits.json `sport`: a basketball player's soccer commitment) is a fact
  // about the player, printed as the sport's word on /commits, the roster line and /recruiting, not this site naming
  // another build's program.
  ...[...new Set(commitsFile.commitments.filter((c) => c.sport !== SPORT.id).map((c) => SPORT_WORDS[c.sport]))],
  // The NCVA league's names (volleyball's event files, DESIGN §41): its teams', clubs', sites', courts', age groups',
  // rounds', groups' and pools' names as the source prints them. A club called "… Boys and Girls Club", or a team named
  // for a tie-dye pattern, is the source's name, not this site's copy. [] outside the volleyball build.
  ...ncvaProperNouns(),
];

/**
 * Every name an NCVA event file prints verbatim (src/store/club-season/ncva.ts reads the files; [] outside the volleyball build)
 * that the rule would read as copy: only those are cut, so the thousands of names that hold no rule word cost the gate
 * nothing (none does on 2136's file).
 */
function ncvaProperNouns(): string[] {
  return [
    ...new Set(
      ncvaEvents().flatMap(({ file }) => [
        file.event.name,
        ...file.teams.flatMap((t) => [t.name, t.club, ...t.rows.flatMap((r) => [r.name, r.club])]),
        ...file.sites.map((x) => x.name),
        ...file.courts.map((x) => x.name),
        ...file.ageGroups.map((x) => x.name),
        ...file.rounds.map((x) => x.name),
        ...file.groups.map((x) => x.name),
        ...file.pools.map((x) => x.name),
      ]),
    ),
  ].filter((n): n is string => typeof n === 'string' && n.length > 0 && noTiesSportClaims(n).length > 0);
}

/**
 * The tournaments' team and club names (and slugs, a club website's host and its Instagram handle) that hold "eliminat" (src/domain/tournaments/live-events.ts:
 * Shooting Star's "SOMD Eliminators U12", club "SOMD Eliminators", /tournaments/shootingstar/2026/teams/u12-somd-eliminators,
 * somdeliminators.sportngin.com): proper nouns TourneyMachine and the club print, cut from a page before the /eliminat/i check, so only this site's own words are held to it.
 * Longest first, so a team name goes before its club's shorter one.
 */
const EVENT_NAMES: string[] = [
  ...(['festival', 'shootingstar', ...nitqSites().map((s) => s.key)] as FestivalKey[]).flatMap((event) => [
    ...getFestival(event).teams.flatMap((t) => [t.name, t.slug]),
    ...festivalClubs(event).flatMap((c) => [c.name, c.slug, ...(c.website ? [c.website.replace(/^https:\/\//, '')] : [])]),
  ]),
  // The NCVA league's team, club and team slug names (DESIGN §41), on the same footing: none holds "eliminat" today.
  ...ncvaEvents().flatMap(({ file }) => file.teams.flatMap((t) => [t.slug, t.name, t.club ?? '', ...t.rows.flatMap((r) => [r.name, r.club ?? ''])])).filter((n) => n !== ''),
  // The archive's editions (DESIGN §44, §58): last season's and the ranking-only ones print the same tournaments'
  // "SOMD Eliminators" and the NIT's "SoMd Eliminators" teams; each team's name, its source label on a game and its key
  // (an anchor's and a row's).
  ...(HAS_CLUB_RESULTS
    ? [...readPastEditions(path.resolve(import.meta.dirname, '..', '..')), ...readRankingEditions(path.resolve(import.meta.dirname, '..', '..'))]
    : []
  ).flatMap((e) =>
    e.divisions.flatMap((d) => [...d.teams.flatMap((t) => [t.name, t.key]), ...d.games.flatMap((g) => g.sides.map((x) => x.label))]),
  ),
  // ---- national clubs (DESIGN §59): a club page prints the registry's names, slugs and website hosts; the archive's
  // team names and keys it prints are the lines above.
  ...(HAS_NATIONAL_CLUBS ? getNationalClubs().clubs : []).flatMap((c) => [c.name, c.slug, ...(c.website ? [c.website.replace(/^https:\/\//, '')] : [])]),
  // The handles of the Instagram accounts their pages link (instagram.com/somdeliminators).
  ...getInstagramFile().national.map((a) => a.handle),
  // ---- end national clubs
]
  .filter((n) => /eliminat/i.test(n))
  .sort((a, b) => b.length - a.length);
/**
 * Next streams a page's RSC payload as one string cut into `self.__next_f.push` chunks wherever its buffer fills, so a
 * name can straddle two of them ("U19 SOMD Eliminat" | "ors Blue", on the National Indoor Festival's U19 page since
 * DESIGN §58). The seams are joined before the names are cut; nothing else of the page changes.
 */
const NEXT_FLIGHT_SEAM = /"\]\)<\/script><script>self\.__next_f\.push\(\[1,"/g;
const withoutEventNames = (html: string): string => EVENT_NAMES.reduce((h, n) => h.split(n).join(''), html.replace(NEXT_FLIGHT_SEAM, ''));

/** True in a build where Gabilan is a division of the league's own (the winter builds' PCAL). */
const GABILAN_IS_A_DIVISION = ALL_DIVISIONS.some((d) => d.label === 'Gabilan');

/**
 * A page and, in the vinext prerender, its whole RSC payload after it (see the header): what the checks of the raw
 * markup read. Never what visibleText and attributeText read, which is the page alone.
 */
function withPayload(file: string, html: string): string {
  if (!VINEXT) return html;
  const rsc = path.join(APP, file.replace(/\.html$/, '.rsc'));
  return existsSync(rsc) ? `${html}\n${readFileSync(rsc, 'utf8')}` : html;
}

for (const file of files) {
  const page = readFileSync(path.join(APP, file), 'utf8');
  const html = withPayload(file, page);
  // Field hockey's PCAL plays one division, and "Gabilan" is only MaxPreps' name for its table; in the winter builds the
  // Gabilan is one of the PCAL's own four divisions (2026-11-25), so its name is copy there.
  if (!GABILAN_IS_A_DIVISION) {
    forbid(file, html, /Gabilan/, 'contains "Gabilan"');
    const withoutMaxprepsUrls = html.replace(/https?:(?:\/|\\\/){2}(?:www\.)?maxpreps\.com[^\s"'<>\\]*/g, '');
    forbid(file, withoutMaxprepsUrls, /gabilan/i, '"gabilan" outside a MaxPreps URL');
  }
  forbid(file, withoutEventNames(html), /eliminat/i, 'contains "eliminat…"');
  forbid(
    file,
    html,
    SCVAL_ONLY_CLAIM,
    'claims rosters or player stats are SCVAL-only',
  );
  for (const label of bannedDivisionLabels) {
    const i = html.indexOf(label);
    if (i >= 0) fail(file, `single-division league labelled as a division ("${label}") — “…${around(html, i)}…”`);
  }
  const quoted = builtFromClubs(file) && builtFromCommits(file) ? new Set<string>() : quotedUrls(html);
  const printsItself = builtFromClubs(file) ? undefined : citedBy(html, quoted);
  const restatedLines = file === `history/${ARCHIVE_SEASON}.html` ? ARCHIVE_LINES : undefined;
  for (const leak of affiliationLeaks(html, clubsFile, { printsItself, publicTerms: PUBLIC_TERMS, restatedLines })) {
    fail(file, `shows what data/field-hockey/clubs.json never renders: ${leak}`);
  }
  const printsCommitSource = builtFromCommits(file) ? undefined : commitCitedBy(html, quoted);
  for (const leak of commitmentLeaks(html, commitsFile, {
    printsItself: printsCommitSource,
    publicTerms: PUBLIC_TERMS,
    restatedLines,
  })) {
    fail(file, `shows what data/commitments.json never renders: ${leak}`);
  }
  // The EAL claims (DESIGN §22.5), over what a reader sees or is read out: the body text, then the
  // title, description metas and title/aria-label/alt attributes.
  for (const [text, where] of [[visibleText(page), ''], [attributeText(page), ' (in a title, description or attribute)']]) {
    for (const s of umpireOfficialClaims(text)) fail(file, `calls the umpires' grid official${where} — “${s}”`);
    for (const c of nonMemberSectionClaims(text)) fail(file, `calls Davis or Bella Vista a Northern Section school${where} — “${c}”`);
    forbid(file, text, RED_BLUFF_STATUS_CLAIM, `says more about Red Bluff than "not fielding a varsity team in 2026"${where}`);
    forbid(file, text, EAL_SCHOOL_CLAIM, `says "EAL school(s)" or "EAL member(s)"${where} (the field hockey EAL is not the all-sports league; say "EAL teams")`);
    // The Sunset (DESIGN-socal §2.4): a field hockey grouping of ten, not the all-sports Sunset League.
    for (const c of sunsetLeagueClaims(text)) {
      fail(file, `says "Sunset League" without setting it apart as the all-sports league${where} — “${c}”`);
    }
    forbid(file, text, SUNSET_SCHOOL_CLAIM, `says "Sunset school(s)" or "Sunset member(s)"${where} (say "Sunset teams")`);
  }
  // A sport that scores points and cannot end level (basketball) prints no other sport's words
  // (NO_TIES_SPORT_CLAIMS). Not yet held to it, each a block another change owns: /leaders and /jv, and on the
  // other pages the #elo, #roster, #player-stats and #jv blocks. Remove an entry here as its copy is done.
  if (!SPORT.scoring.allowsTies && !NO_TIES_SKIPPED_FILES.has(file)) {
    // The links to the other sport sites (the footer's row and a team page's block) name the other programs on
    // purpose: they are those sites' names, not this site's copy.
    let scoped = page;
    for (const [id, tag] of OTHER_SPORTS_BLOCKS) {
      const block = elementById(scoped, id, tag);
      if (block) scoped = scoped.replace(block, '');
    }
    for (const id of NO_TIES_SKIPPED_BLOCKS) {
      for (const tag of ['section', 'div', 'details']) {
        const block = elementById(scoped, id, tag);
        if (block) scoped = scoped.replace(block, '');
      }
    }
    for (const [text, where] of [[visibleText(scoped), ''], [attributeText(scoped), ' (in a title, description or attribute)']]) {
      for (const claim of noTiesSportClaims(text, PROPER_NOUNS)) fail(file, `${claim}${where}`);
    }
  }
}

// ---------------------------------------------------------------- non-CCS (MCAL, EAL) pages, <main> only
const snapshot = getSnapshot();
const nonCcsLeagues = LEAGUES.filter((l) => l.sectionId !== 'ccs');
/** Each league's own pages: its standings and schedule, its tournament page if it has one, its team pages. */
const leaguePages = (id: LeagueId): string[] => [
  `standings/${id}.html`,
  `schedule/${id}.html`,
  ...(TOURNAMENT_LEAGUE_IDS.includes(id) ? [`playoffs/${id}.html`] : []),
  ...snapshot.teams.filter((x) => x.league === id).map((t) => `teams/${t.slug}.html`),
];
const nonCcsPages = nonCcsLeagues.flatMap((l) => leaguePages(l.id));
/** The text of the one link a non-CCS page may name CCS in: app/playoffs/[league]/page.tsx's pointer to /playoffs. */
/* The link is its words alone since the 2026-11-12 refresh (DESIGN §33: components/ui/Arrow renders nothing). */
const ALLOWED_CCS = 'CCS playoffs (SCVAL, BVAL, PCAL)';
/** The CCS concepts no part of a non-CCS league's pages may carry. */
function forbidCcs(file: string, part: string, where: string): void {
  forbid(file, part, /automatic qualifier/i, `${where} says "automatic qualifier"`);
  forbid(file, part, /at-large/i, `${where} says "at-large"`);
  forbid(file, part, /CCS Division/i, `${where} says "CCS Division"`);
  forbid(file, part, /CCS picture/i, `${where} says "CCS picture"`);
  forbid(file, part, /holds \d+ of 16/i, `${where} carries a CCS berth meter`);
  forbid(file, withoutLink(part, ALLOWED_CCS), /\bCCS\b/, `${where} names CCS outside the "${ALLOWED_CCS}" link`);
}
for (const file of nonCcsPages) {
  const p = path.join(APP, file);
  if (!existsSync(p)) {
    fail(file, 'not prerendered');
    continue;
  }
  forbidCcs(file, mainOf(file, readFileSync(p, 'utf8')), '<main> of a non-CCS page');
}
for (const league of nonCcsLeagues) {
  if (!TOURNAMENT_LEAGUE_IDS.includes(league.id)) continue;
  const file = `playoffs/${league.id}.html`;
  const p = path.join(APP, file);
  const section = getSection(league.sectionId).name;
  if (existsSync(p) && !readFileSync(p, 'utf8').includes(section)) fail(file, `does not say "${section}"`);
}

// ---------------------------------------------------------------- the /playoffs cards, and no seed words
// /playoffs keeps the CCS content in its NorCal block; every league with no bracket or page of its own
// gets a card there with its league id, which the league chip, the nav (components/layout/
// nav-targets.ts) and the jump link target: the EAL ('unbracketed-tournament'), the three San Diego
// leagues ('section-playoffs': City, North County, Metro) and the Sunset ('no-postseason'). Each card
// is that league's copy, so it gets the non-CCS bans; it, the league's own pages and its team pages get
// the seed-word ban (the EAL's and the San Diego Section's seeding is quoted or described, never
// applied; the Sunset has no playoffs to seed). "seeding meeting" and "power rankings" pass.
const playoffsMain = existsSync(path.join(APP, 'playoffs.html'))
  ? mainOf('playoffs.html', readFileSync(path.join(APP, 'playoffs.html'), 'utf8'))
  : '';
/** What a reader sees or is read out: the body text and the title, description and attribute text. */
const readableText = (html: string): string => `${visibleText(html)}\n${attributeText(html)}`;
const CARD_LEAGUE_IDS: readonly LeagueId[] = [
  ...UNBRACKETED_LEAGUE_IDS,
  ...SECTION_PLAYOFFS_LEAGUE_IDS,
  ...NO_POSTSEASON_LEAGUE_IDS,
];
let cardLeaguePages = 0;
for (const id of CARD_LEAGUE_IDS) {
  // A card is a <div> (the EAL's, the three San Diego sub-cards) or its own <section> (the Sunset's,
  // which has nothing above it to sit inside): either carries the league id.
  const card = elementById(playoffsMain, id, 'div') || elementById(playoffsMain, id, 'section');
  if (!card) fail('playoffs.html', `no <div id="${id}"> or <section id="${id}"> card (the /playoffs#${id} chip and jump link resolve to it)`);
  // A card of a group inside the CCS (the basketball build's CCS independents, 'no-postseason') is that group's own
  // copy, and the group is the CCS's: only the cards of leagues outside it get the non-CCS bans.
  if (getLeague(id).sectionId !== 'ccs') forbidCcs('playoffs.html', card, `the #${id} card`);
  forbid('playoffs.html', readableText(card), SEED_CLAIM, `the #${id} card prints a seed word`);
  for (const file of leaguePages(id)) {
    const p = path.join(APP, file);
    if (!existsSync(p)) continue; // reported above, with the other non-CCS pages
    forbid(file, readableText(readFileSync(p, 'utf8')), SEED_CLAIM, `a page of a ${id} league with no bracket of its own prints a seed word`);
    cardLeaguePages += 1;
  }
}

// A league tournament's section on /playoffs (MCAL, DESIGN §32.2): its chip lands there, so it must exist, and it
// is that league's copy, so it gets the non-CCS bans. Seeds are the tournament's own, so no seed-word ban.
for (const id of TOURNAMENT_LEAGUE_IDS) {
  const card = elementById(playoffsMain, id, 'section');
  if (!card) fail('playoffs.html', `no <section id="${id}"> (the /playoffs#${id} chip and jump link resolve to it)`);
  forbidCcs('playoffs.html', card, `the #${id} section`);
}

// ---------------------------------------------------------------- orderScope 'site': no "rules require"
// The Sunset and the San Diego leagues publish no rule that orders their tables; this site orders them
// by its own 3-1-0 points (DESIGN-socal §2.1.7). So none of their pages, nor their /playoffs card, may
// say "rules require" (the order sentence of a league that does publish one: "as SCVAL rules require").
const siteOrderedLeagues = LEAGUES.filter((l) => l.rules.orderScope === 'site');
let siteOrderedPages = 0;
for (const league of siteOrderedLeagues) {
  const card = elementById(playoffsMain, league.id, 'div') || elementById(playoffsMain, league.id, 'section');
  if (card) forbid('playoffs.html', readableText(card), RULES_REQUIRE_CLAIM, `the #${league.id} card says "rules require" (no ${league.shortName} rule orders the table)`);
  for (const file of leaguePages(league.id)) {
    const p = path.join(APP, file);
    if (!existsSync(p)) continue; // reported above, with the other non-CCS pages
    forbid(file, readableText(readFileSync(p, 'utf8')), RULES_REQUIRE_CLAIM, `says "rules require" on a page of ${league.shortName}, whose table order is this site's own`);
    siteOrderedPages += 1;
  }
}

// ---------------------------------------------------------------- /history/2025-26
const historyFile = `history/${ARCHIVE_SEASON}.html`;
const historyPath = path.join(APP, historyFile);
if (!existsSync(historyPath)) {
  fail(historyFile, 'not prerendered');
} else {
  const html = readFileSync(historyPath, 'utf8');
  const main = mainOf(historyFile, html);
  forbid(historyFile, main, /SCVAL[- ]only/i, 'says the archive is SCVAL-only');
  forbid(historyFile, main, /Only SCVAL/i, 'says only SCVAL has an archive');
  for (const msg of historyPageProblems(main, getHistoryLeagues())) fail(historyFile, msg);
  // Each 2025 section bracket, and the Tournament of Champions', is its own section, and every game of it
  // reads on the page.
  // A section's divisions are anchored `#ccs-division-1`; the Tournament of Champions' one bracket `#toc-bracket`,
  // as /playoffs anchors the 2026 event's.
  const blocks: ReadonlyArray<{ id: string; divisions: readonly HistoryBracketDivision[]; anchor: (d: HistoryBracketDivision) => string }> = [
    ...getHistoryBrackets().map(({ id, bracket }) => ({ id, divisions: bracket.divisions, anchor: (d: HistoryBracketDivision) => `${id}-${d.id}` })),
    ...getHistoryTournaments().map(({ id, bracket }) => ({ id, divisions: bracket.divisions, anchor: () => `${id}-bracket` })),
  ];
  for (const { id, divisions, anchor } of blocks) {
    const section = sectionById(main, id);
    if (!section) {
      fail(historyFile, `no <section id="${id}"> for the ${id} bracket`);
      continue;
    }
    const text = visibleText(section);
    for (const d of divisions) {
      if (!section.includes(`id="${anchor(d)}"`)) fail(historyFile, `${id}: no id="${anchor(d)}" division anchor`);
      for (const round of d.rounds) {
        for (const game of round.games) {
          const sentence = gameSentence(game);
          if (!text.includes(sentence)) fail(historyFile, `${id}/${d.id}: “${sentence}” is not on the page`);
        }
      }
      const third = 'thirdPlace' in d && d.thirdPlace ? gameSentence(d.thirdPlace.game) : null;
      if (third && !text.includes(third)) fail(historyFile, `${id}/${d.id}: the third-place game “${third}” is not on the page`);
    }
  }
  // The Tournament of Champions publishes no seeds, so its block prints no seed word (copy rule 5).
  for (const { id } of getHistoryTournaments()) {
    const section = sectionById(main, id);
    if (section) forbid(historyFile, visibleText(section), SEED_CLAIM, `the ${id} bracket prints a seed word`);
  }
}

// ---------------------------------------------------------------- /leaders
{
  const file = 'leaders.html';
  const p = path.join(APP, file);
  if (!existsSync(p)) {
    fail(file, 'not prerendered');
  } else {
    const main = mainOf(file, readFileSync(p, 'utf8'));
    // One half per region (DESIGN-socal §2.4 id rule): NorCal keeps `#schools`, `#players` and the
    // board ids, SoCal repeats them with the `-socal` suffix (the view model says which: playersId,
    // schoolsId and each board's id).
    for (const region of buildLeadersView().regions) {
      // A build that lists no players (the VAL) has no Players section at all, and nothing to say about one below.
      const playersIds = LISTS_PLAYERS ? [region.playersId] : [];
      if (!LISTS_PLAYERS && main.includes(`id="${region.playersId}"`)) fail(file, `a Players section in a build that lists no players`);
      for (const id of [...playersIds, region.schoolsId, ...[...region.players, ...region.schools].map((b) => b.id)]) {
        if (!main.includes(`id="${id}"`)) fail(file, `no id="${id}" (anchor /leaders#${id})`);
      }
      if (!LISTS_PLAYERS) continue;
      // Teams (`schoolsId`) first, then Players.
      const players = sectionById(main, region.playersId);
      const schools = sectionById(main, region.schoolsId);
      if (!players) fail(file, `no <section id="${region.playersId}">`);
      if (!schools) fail(file, `no <section id="${region.schoolsId}">`);
      if (players && schools && main.indexOf(schools) > main.indexOf(players)) {
        fail(file, `the ${region.shortName} Teams section does not come before its Players section`);
      }
    }
    // The boards carry no notes of their own: who is missing from the player boards is said once, on
    // /about#ratings, which /leaders links. A team with no stats can still be named on a team board,
    // which says nothing about its players, so the sentence is looked for in that section only.
    if (!main.includes('href="/about#ratings"')) fail(file, 'does not link /about#ratings');
    const aboutPath = path.join(APP, 'about.html');
    const ratings = existsSync(aboutPath) ? sectionById(mainOf('about.html', readFileSync(aboutPath, 'utf8')), 'ratings') : null;
    if (!ratings) {
      fail('about.html', 'no <section id="ratings"> (the anchor /leaders links)');
    } else {
      // `&amp;` last, so an escaped `&amp;#39;` decodes once (to `&#39;`), never twice.
      const ratingsText = ratings.replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, '&');
      const statSlugs = new Set(getPlayerStats().teams.filter((t) => t.players.length > 0).map((t) => t.slug));
      // Only a build that lists players has player boards to be missing from.
      for (const region of LISTS_PLAYERS ? buildLeadersView().regions : []) {
        for (const team of snapshot.teams) {
          if (regionOf(team.league) !== region.region || statSlugs.has(team.slug)) continue;
          if (!ratingsText.includes(team.name)) {
            fail('about.html', `${team.name} has no player stats, and #ratings does not say so`);
          }
        }
      }
    }
  }
}

// ---------------------------------------------------------------- old anchors
const standings = existsSync(path.join(APP, 'standings.html')) ? readFileSync(path.join(APP, 'standings.html'), 'utf8') : '';
// SCVAL's two divisions, in every build that has them (the VAL's middle school build has neither).
for (const id of ['de-anza', 'el-camino'].filter((d) => ALL_DIVISIONS.some((x) => x.id === d))) {
  if (!standings.includes(`id="${id}"`)) fail('standings.html', `no id="${id}" (old /standings#${id} links must resolve)`);
}

console.log(
  `assert-copy: ${files.length} HTML files scanned (the EAL claims over the visible and attribute text of each); ` +
    `${nonCcsPages.length} non-CCS pages checked inside <main>; ${CARD_LEAGUE_IDS.length} /playoffs card(s) ` +
    `and ${cardLeaguePages} pages of their leagues checked for seed words; ` +
    `${siteOrderedPages} pages of the ${siteOrderedLeagues.length} site-ordered leagues checked for "rules require"; ` +
    `the quotes and bases of ${clubsFile.affiliations.length} club affiliations and ${commitsFile.commitments.length} ` +
    `college commitments looked for on every page`,
);
if (problems.length) {
  for (const p of problems) console.error(`FAIL ${p}`);
  process.exit(1);
}
console.log('assert-copy: ok');
