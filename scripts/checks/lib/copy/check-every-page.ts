/**
 * What no built page may say, whatever it is about. On the raw markup, the inline RSC payload included:
 *  - no "Gabilan" (field hockey: MaxPreps' name for the PCAL's one table, allowed only as the slug of a MaxPreps URL);
 *  - no "eliminat…", outside a tournament's own team and club names;
 *  - no division label on a league with one division ("MCAL Division"), and no claim that rosters or stats are SCVAL's
 *    only;
 *  - nothing the clubs and commitments files keep but never render (private-quotes.ts).
 * On what a reader sees or is read out: the league claims (league-claims.ts), the sources and the cadence a build may not
 * claim (source-claims.ts), and another sport's words where the sport cannot end level (other-sport-words.ts).
 */
import { ALL_DIVISIONS, LEAGUES, isSingleDivision } from '../../../../src/catalog/leagues/leagues';
import { divisionLabel } from '../../../../src/catalog/leagues/league-names';
import { SPORT } from '../../../../src/catalog/sports/current';
import { ARCHIVE_SEASON } from '../../../../src/catalog/sports/current-season';
import { getClubsFile } from '../../../../src/store/clubs/clubs';
import { getCommitsFile } from '../../../../src/store/players/commits';
import { around, attributeText, elementById, visibleText } from '../built-html';
import { VINEXT } from '../built-pages';
import { ARCHIVE_LINES, PUBLIC_TERMS } from '../public-terms';
import {
  EAL_SCHOOL_CLAIM,
  RED_BLUFF_STATUS_CLAIM,
  SCVAL_ONLY_CLAIM,
  SUNSET_SCHOOL_CLAIM,
  nonMemberSectionClaims,
  sunsetLeagueClaims,
  umpireOfficialClaims,
} from './league-claims';
import { noTiesSportClaims } from './other-sport-words';
import { printedNames, withoutEventNames } from './printed-names';
import { affiliationLeaks, commitmentLeaks } from './private-quotes';
import { readPage, type CopyReport } from './report';
import { SOURCE_CLAIMS } from './source-claims';

/**
 * A page and, in the vinext prerender, its whole RSC payload after it. vinext writes the payload into the page in
 * pieces cut wherever its stream was flushed, so a word can be split between two scripts; the `.rsc` file beside it is
 * whole.
 */
function withPayload(file: string, html: string): string {
  const rsc = VINEXT ? readPage(file.replace(/\.html$/, '.rsc')) : null;
  return rsc === null ? html : `${html}\n${rsc}`;
}

/** True in a build where Gabilan is a division of the league's own (the winter builds' PCAL has four): copy there. */
const GABILAN_IS_A_DIVISION = ALL_DIVISIONS.some((d) => d.label === 'Gabilan');

/** The labels a league with one division would have if it had several. */
const BANNED_DIVISION_LABELS = new Set(
  LEAGUES.filter((l) => isSingleDivision(l.id)).flatMap((l) => [`${l.shortName} Division`, ...l.divisions.map((d) => `${divisionLabel(d.id)} Division`)]),
);

function checkNames(report: CopyReport, file: string, html: string): void {
  if (!GABILAN_IS_A_DIVISION) {
    report.forbid(file, html, /Gabilan/, 'contains "Gabilan"');
    const withoutMaxprepsUrls = html.replace(/https?:(?:\/|\\\/){2}(?:www\.)?maxpreps\.com[^\s"'<>\\]*/g, '');
    report.forbid(file, withoutMaxprepsUrls, /gabilan/i, '"gabilan" outside a MaxPreps URL');
  }
  report.forbid(file, withoutEventNames(html), /eliminat/i, 'contains "eliminat…"');
  report.forbid(file, html, SCVAL_ONLY_CLAIM, 'claims rosters or player stats are SCVAL-only');
  for (const label of BANNED_DIVISION_LABELS) {
    const i = html.indexOf(label);
    if (i >= 0) report.fail(file, `single-division league labelled as a division ("${label}") — “…${around(html, i)}…”`);
  }
}

const clubsFile = getClubsFile();
const commitsFile = getCommitsFile();
const sourceUrls = (records: readonly { sources: readonly { url: string }[] }[]) => [...new Set(records.flatMap((r) => r.sources.map((s) => s.url)))];
const clubSourceUrls = sourceUrls(clubsFile.affiliations);
const commitSourceUrls = sourceUrls(commitsFile.commitments);

/** The pages whose code reads the clubs file or the commitments file. They link the sources the quotes come from. */
const readsEither = (file: string) => file.startsWith('teams/') || file === 'recruiting.html' || file === 'about.html';
const builtFromClubs = (file: string) => file === 'clubs.html' || file.startsWith('clubs/') || readsEither(file);
const builtFromCommits = (file: string) => file === 'commits.html' || readsEither(file);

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
 * The source URLs of `urls` a page links (an href is HTML-escaped: `&` is `&amp;`). One quotedUrls can read is looked
 * up in its set; any other ("HTTPS://…") is searched for in the page as written, so every URL is matched exactly.
 */
function linked(urls: readonly string[], html: string, quoted: ReadonlySet<string>): Set<string> {
  const isLinked = (form: string) => (/^http[^"]*$/.test(form) ? quoted.has(form) : html.includes(`"${form}"`));
  return new Set(urls.filter((url) => isLinked(url) || isLinked(url.replace(/&/g, '&amp;'))));
}

/**
 * The private records, on every page. A page not built from the file can print the same document from a source of its
 * own and link it (/history/2025-26 prints the SCVAL all-league PDF, which four quotes copy a line of): a quote from a
 * document it links is not a leak there. Nor, on the archive page, is a quote that only restates an award line it
 * prints (ARCHIVE_LINES). A page built from the file is excused nothing.
 */
function checkPrivateQuotes(report: CopyReport, file: string, html: string): void {
  const quoted = builtFromClubs(file) && builtFromCommits(file) ? new Set<string>() : quotedUrls(html);
  const shared = { publicTerms: PUBLIC_TERMS, restatedLines: file === `history/${ARCHIVE_SEASON}.html` ? ARCHIVE_LINES : undefined };
  const clubSources = builtFromClubs(file) ? undefined : linked(clubSourceUrls, html, quoted);
  for (const leak of affiliationLeaks(html, clubsFile, { ...shared, printsItself: clubSources })) {
    report.fail(file, `shows what data/field-hockey/clubs.json never renders: ${leak}`);
  }
  const commitSources = builtFromCommits(file) ? undefined : linked(commitSourceUrls, html, quoted);
  for (const leak of commitmentLeaks(html, commitsFile, { ...shared, printsItself: commitSources })) {
    report.fail(file, `shows what data/commitments.json never renders: ${leak}`);
  }
}

/** A page's two texts, each with where a match in it is: the body, then the title, descriptions and attributes. */
const texts = (page: string) => [[visibleText(page), ''], [attributeText(page), ' (in a title, description or attribute)']] as const;

function checkLeagueClaims(report: CopyReport, file: string, page: string): void {
  for (const [text, where] of texts(page)) {
    for (const s of umpireOfficialClaims(text)) report.fail(file, `calls the umpires' grid official${where} — “${s}”`);
    for (const c of nonMemberSectionClaims(text)) report.fail(file, `calls Davis or Bella Vista a Northern Section school${where} — “${c}”`);
    report.forbid(file, text, RED_BLUFF_STATUS_CLAIM, `says more about Red Bluff than "not fielding a varsity team in 2026"${where}`);
    report.forbid(file, text, EAL_SCHOOL_CLAIM, `says "EAL school(s)" or "EAL member(s)"${where} (the field hockey EAL is not the all-sports league; say "EAL teams")`);
    for (const c of sunsetLeagueClaims(text)) {
      report.fail(file, `says "Sunset League" without setting it apart as the all-sports league${where} — “${c}”`);
    }
    report.forbid(file, text, SUNSET_SCHOOL_CLAIM, `says "Sunset school(s)" or "Sunset member(s)"${where} (say "Sunset teams")`);
  }
}

function checkSourceClaims(report: CopyReport, file: string, page: string): void {
  for (const [text, where] of texts(page)) {
    for (const { what, pattern } of SOURCE_CLAIMS) report.forbid(file, text, pattern, `${what}${where}`);
  }
}

/**
 * The links to the other sport sites, by id and tag: the footer's row (src/site/shell/Attribution.tsx) and a team
 * page's block (src/site/features/teams/TeamOtherSports.tsx). They name the other programs on purpose.
 */
const OTHER_SPORTS_BLOCKS = [
  ['site-sports', 'nav'],
  ['other-sports', 'section'],
] as const;

const PRINTED_NAMES = SPORT.scoring.allowsTies ? [] : printedNames();

function checkOtherSportWords(report: CopyReport, file: string, page: string): void {
  if (SPORT.scoring.allowsTies) return;
  let scoped = page;
  for (const [id, tag] of OTHER_SPORTS_BLOCKS) {
    const block = elementById(scoped, id, tag);
    if (block) scoped = scoped.replace(block, '');
  }
  for (const [text, where] of texts(scoped)) {
    for (const claim of noTiesSportClaims(text, PRINTED_NAMES)) report.fail(file, `${claim}${where}`);
  }
}

export function checkEveryPage(report: CopyReport, files: readonly string[]): void {
  for (const file of files) {
    const page = readPage(file)!;
    const html = withPayload(file, page);
    checkNames(report, file, html);
    checkPrivateQuotes(report, file, html);
    checkLeagueClaims(report, file, page);
    checkSourceClaims(report, file, page);
    checkOtherSportWords(report, file, page);
  }
}

/** How many private records were looked for on every page. */
export const PRIVATE_RECORDS = { affiliations: clubsFile.affiliations.length, commitments: commitsFile.commitments.length };
