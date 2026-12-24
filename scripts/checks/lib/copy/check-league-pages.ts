/**
 * What a league's own pages and its card on /playoffs may not say, by the league's section and postseason:
 *  - outside the Central Coast Section, no CCS concept inside `<main>` (the footer is outside it), but for the one link
 *    to the CCS playoffs;
 *  - with no bracket of its own, no seed word: its seeding is quoted or described, never applied, or it has no
 *    playoffs;
 *  - where the table's order is this site's own, never "rules require" (DESIGN §24.5): no document says so.
 */
import {
  ALL_DIVISIONS,
  LEAGUES,
  NO_POSTSEASON_LEAGUE_IDS,
  SECTION_PLAYOFFS_LEAGUE_IDS,
  TOURNAMENT_LEAGUE_IDS,
  UNBRACKETED_LEAGUE_IDS,
  getLeague,
  getSection,
} from '../../../../src/catalog/leagues/leagues';
import type { LeagueId } from '../../../../src/model/ids';
import { getSnapshot } from '../../../../src/store/season/snapshot';
import { elementById, withoutLink } from '../built-html';
import { RULES_REQUIRE_CLAIM, SEED_CLAIM } from './league-claims';
import { readPage, readableText, type CopyReport } from './report';

/** Each league's own pages: its standings and schedule, its tournament page if it has one, its team pages. */
const leaguePages = (id: LeagueId): string[] => [
  `standings/${id}.html`,
  `schedule/${id}.html`,
  ...(TOURNAMENT_LEAGUE_IDS.includes(id) ? [`playoffs/${id}.html`] : []),
  ...getSnapshot().teams.filter((x) => x.league === id).map((t) => `teams/${t.slug}.html`),
];

/** The text of the one link such a page may name the CCS in: app/playoffs/[league]/page.tsx's pointer to /playoffs. */
const ALLOWED_CCS = 'CCS playoffs (SCVAL, BVAL, PCAL)';

function forbidCcs(report: CopyReport, file: string, part: string, where: string): void {
  report.forbid(file, part, /automatic qualifier/i, `${where} says "automatic qualifier"`);
  report.forbid(file, part, /at-large/i, `${where} says "at-large"`);
  report.forbid(file, part, /CCS Division/i, `${where} says "CCS Division"`);
  report.forbid(file, part, /CCS picture/i, `${where} says "CCS picture"`);
  report.forbid(file, part, /holds \d+ of 16/i, `${where} carries a CCS berth meter`);
  report.forbid(file, withoutLink(part, ALLOWED_CCS), /\bCCS\b/, `${where} names CCS outside the "${ALLOWED_CCS}" link`);
}

/** The pages of the leagues outside the CCS; how many there are. */
function checkNonCcsPages(report: CopyReport): number {
  const leagues = LEAGUES.filter((l) => l.sectionId !== 'ccs');
  const files = leagues.flatMap((l) => leaguePages(l.id));
  for (const file of files) {
    const html = readPage(file);
    if (html === null) report.fail(file, 'not prerendered');
    else forbidCcs(report, file, report.mainOf(file, html), '<main> of a non-CCS page');
  }
  for (const league of leagues) {
    if (!TOURNAMENT_LEAGUE_IDS.includes(league.id)) continue;
    const file = `playoffs/${league.id}.html`;
    const html = readPage(file);
    const section = getSection(league.sectionId).name;
    if (html !== null && !html.includes(section)) report.fail(file, `does not say "${section}"`);
  }
  return files.length;
}

/**
 * The leagues with no bracket or page of their own, each with a card on /playoffs its chip and jump link resolve to.
 */
const CARD_LEAGUE_IDS: readonly LeagueId[] = [...UNBRACKETED_LEAGUE_IDS, ...SECTION_PLAYOFFS_LEAGUE_IDS, ...NO_POSTSEASON_LEAGUE_IDS];

/** A card is a `<div>`, or its own `<section>` when it has nothing above it to sit inside (the Sunset's). */
const cardOf = (playoffs: string, id: LeagueId) => elementById(playoffs, id, 'div') || elementById(playoffs, id, 'section');

/**
 * The seed words of the card leagues' cards and pages ("seeding meeting" and "power rankings" pass); the pages read.
 */
function checkCards(report: CopyReport, playoffs: string): number {
  let pages = 0;
  for (const id of CARD_LEAGUE_IDS) {
    const card = cardOf(playoffs, id);
    if (!card) report.fail('playoffs.html', `no <div id="${id}"> or <section id="${id}"> card (the /playoffs#${id} chip and jump link resolve to it)`);
    // A group inside the CCS (the basketball build's CCS independents) may name its own section.
    if (getLeague(id).sectionId !== 'ccs') forbidCcs(report, 'playoffs.html', card, `the #${id} card`);
    report.forbid('playoffs.html', readableText(card), SEED_CLAIM, `the #${id} card prints a seed word`);
    for (const file of leaguePages(id)) {
      const html = readPage(file);
      if (html === null) continue; // Reported with the other non-CCS pages.
      report.forbid(file, readableText(html), SEED_CLAIM, `a page of a ${id} league with no bracket of its own prints a seed word`);
      pages += 1;
    }
  }
  return pages;
}

/** A league tournament's section on /playoffs (DESIGN §32.2): its seeds are its own, so it may print them. */
function checkTournamentSections(report: CopyReport, playoffs: string): void {
  for (const id of TOURNAMENT_LEAGUE_IDS) {
    const section = elementById(playoffs, id, 'section');
    if (!section) report.fail('playoffs.html', `no <section id="${id}"> (the /playoffs#${id} chip and jump link resolve to it)`);
    forbidCcs(report, 'playoffs.html', section, `the #${id} section`);
  }
}

const siteOrderedLeagues = LEAGUES.filter((l) => l.rules.orderScope === 'site');

/** The leagues this site orders by its own 3-1-0 points; how many of their pages were read. */
function checkSiteOrdered(report: CopyReport, playoffs: string): number {
  let pages = 0;
  for (const league of siteOrderedLeagues) {
    const card = cardOf(playoffs, league.id);
    if (card) report.forbid('playoffs.html', readableText(card), RULES_REQUIRE_CLAIM, `the #${league.id} card says "rules require" (no ${league.shortName} rule orders the table)`);
    for (const file of leaguePages(league.id)) {
      const html = readPage(file);
      if (html === null) continue; // Reported with the other non-CCS pages.
      report.forbid(file, readableText(html), RULES_REQUIRE_CLAIM, `says "rules require" on a page of ${league.shortName}, whose table order is this site's own`);
      pages += 1;
    }
  }
  return pages;
}

/** Runs all four; returns the run's line of the summary. */
export function checkLeaguePages(report: CopyReport): string {
  const nonCcsPages = checkNonCcsPages(report);
  const html = readPage('playoffs.html');
  const playoffs = html === null ? '' : report.mainOf('playoffs.html', html);
  const cardPages = checkCards(report, playoffs);
  checkTournamentSections(report, playoffs);
  const siteOrderedPages = checkSiteOrdered(report, playoffs);
  return (
    `${nonCcsPages} non-CCS pages checked inside <main>; ${CARD_LEAGUE_IDS.length} /playoffs card(s) ` +
    `and ${cardPages} pages of their leagues checked for seed words; ` +
    `${siteOrderedPages} pages of the ${siteOrderedLeagues.length} site-ordered leagues checked for "rules require"`
  );
}

/** SCVAL's two divisions, in every build that has them: old /standings#de-anza links must resolve. */
export function checkOldAnchors(report: CopyReport): void {
  const standings = readPage('standings.html') ?? '';
  for (const id of ['de-anza', 'el-camino'].filter((d) => ALL_DIVISIONS.some((x) => x.id === d))) {
    if (!standings.includes(`id="${id}"`)) report.fail('standings.html', `no id="${id}" (old /standings#${id} links must resolve)`);
  }
}
