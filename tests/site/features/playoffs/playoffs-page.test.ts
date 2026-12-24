/**
 * /playoffs as it is rendered (SPEC §6.3, §10.7): the blocks and their order, the league row, each region's block, and the
 * page before and after the CCS seeding meeting.
 *
 * Values are asserted on the all-2026-10-02 corpus snapshot (SPEC §13.6), loaded by pointing SCVAL_SNAPSHOT at it
 * before src/store/season/ is imported, so a live refresh cannot break them.
 */

import { readFileSync } from 'node:fs';

import { renderToStaticMarkup } from 'react-dom/server';
import type { ReactElement } from 'react';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { gameHref } from '../../../../src/domain/games/game-id';
import type { Snapshot } from '../../../../src/model/snapshot';
import { ccsGames2025, ccsSeeds2025 } from '../../../fixtures/ccs/bracket-2025';
import { corpusSnapshotPath, writeTempSnapshot } from '../../../support/helpers';
import { elementById } from '../../../../scripts/checks/lib/copy-rules';
import { textOf } from '../../../support/html-text';

const PAGE = 'app/playoffs/page.tsx';

const priorEnv = process.env.SCVAL_SNAPSHOT;
let leagues: typeof import('../../../../src/catalog/leagues/leagues');
let html = '';

beforeAll(async () => {
  process.env.SCVAL_SNAPSHOT = corpusSnapshotPath('all-2026-10-02');
  vi.resetModules();
  leagues = await import('../../../../src/catalog/leagues/leagues');
  const Page = (await import('../../../../app/playoffs/page')).default;
  html = renderToStaticMarkup(Page() as ReactElement);
}, 600_000);

afterAll(() => {
  if (priorEnv === undefined) delete process.env.SCVAL_SNAPSHOT;
  else process.env.SCVAL_SNAPSHOT = priorEnv;
  vi.resetModules();
});

describe('/playoffs (rendered)', () => {
  it('has the league anchors, key dates and bracket anchors, each id once', () => {
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    for (const id of [
      'scval', 'bval', 'pcal', 'eal', 'key-dates', 'bracket', 'de-anza', 'el-camino', 'mt-hamilton', 'santa-teresa',
      'norcal', 'socal', 'sunset', 'city', 'north-county', 'metro',
    ]) {
      expect(ids.filter((x) => x === id), `${PAGE}: #${id}`).toHaveLength(1);
    }
    expect(new Set(ids).size, `${PAGE}: unique ids`).toBe(ids.length);
  });

  it('orders the NorCal block bracket-first (spec §5.6): bracket, leagues, at-large, key dates, MCAL, EAL', () => {
    const at = (id: string) => {
      const i = html.indexOf(` id="${id}"`);
      expect(i, `${PAGE}: #${id}`).toBeGreaterThan(-1);
      return i;
    };
    const order = ['norcal', 'bracket', 'scval', 'bval', 'pcal', 'at-large', 'key-dates', 'mcal', 'eal', 'socal'];
    const positions = order.map(at);
    expect(positions, PAGE).toEqual([...positions].sort((a, b) => a - b));
    // The bracket is the first thing in the block: nothing readable sits between the block's start and it but
    // the jump to each division.
    const lead = html.slice(html.indexOf('>', at('norcal')) + 1, html.lastIndexOf('<', at('ccs-division-1')));
    expect(textOf(lead).replace(/\s+/g, ' ').trim(), PAGE).toMatch(/^(Division 1 Division 2)?$/);
    // Inside a CCS league, the deciding games come before the tables.
    expect(at('scval-pairings'), PAGE).toBeLessThan(at('de-anza'));
    expect(at('bval-pairings'), PAGE).toBeLessThan(at('mt-hamilton'));
    // Every league section is headed the same way: an h2 that is the league's short name (the one the league row uses).
    for (const [id, heading] of [['scval', 'SCVAL'], ['bval', 'BVAL'], ['pcal', 'PCAL'], ['mcal', 'MCAL'], ['eal', 'EAL']]) {
      expect(html, `${PAGE}: #${id}`).toMatch(new RegExp(`<section[^>]*\\sid="${id}"[^>]*>(?:<div[^>]*>)*<h2 [^>]*>${heading}</h2>`));
    }
  });

  it('reaches every league from the league row, and states each postseason once', () => {
    const text = textOf(html);
    const row = /<div class="sx-scope [^"]*">([\s\S]*?)<\/nav>/.exec(html)?.[1] ?? '';
    for (const id of ['scval', 'bval', 'pcal', 'mcal', 'eal', 'city', 'north-county', 'metro', 'sunset', 'independents']) {
      expect(row, `${PAGE}: tab #${id}`).toContain(`href="#${id}"`);
    }
    // The row carries the region switch and the short Updated stamp, and the title has no line under it.
    expect(html, PAGE).toMatch(/<span class="sx-scope-util">/);
    expect(html, PAGE).toContain('sx-stamp');
    expect(html.match(/<h1[\s>]/g)?.length, PAGE).toBe(1);
    // Each league's share of the field is a fact beside its heading.
    expect(text, PAGE).toContain('7 of 16 CCS berths');
    expect(text, PAGE).toContain('4 of 16 CCS berths');
    expect(text, PAGE).toContain('2 of 16 CCS berths');
    expect(text, PAGE).not.toContain('No section playoffs');
  });

  it('renders no "This week" strip and no Super Regional results block on Oct 2, far from any postseason game', () => {
    // The "This week" strip is no longer on the page; the EAL card's results block waits for the Super Regional's
    // first day (Oct 30).
    expect(html, PAGE).not.toContain('id="this-week-norcal"');
    expect(html, PAGE).not.toContain('id="this-week-socal"');
    expect(textOf(html), PAGE).not.toContain('This week in the postseason');
    expect(textOf(html), PAGE).not.toContain('No Super Regional game is on MaxPreps yet');
  });

  it('carries the MCAL section, the whole tournament drawn in it under prefixed ids', () => {
    const text = textOf(html);
    // The league tournament has its own section like every other league (DESIGN §32.2), with the whole tournament
    // drawn in it (since 2026-11-03) and its rules one link away.
    expect(html, PAGE).toMatch(/<section[^>]*\sid="mcal"/);
    expect(text, PAGE).toContain('The North Coast Section holds no field hockey championship, so the MCAL tournament is the MCAL postseason.');
    expect(text, PAGE).toContain('How the MCAL tournament works');
    expect(html, PAGE).toContain('href="/playoffs/mcal#how-it-works"');
    const mcal = html.slice(html.search(/<section[^>]*\sid="mcal"/), html.search(/<section[^>]*\sid="eal"/));
    for (const id of ['mcal-seeds', 'mcal-bracket']) expect(mcal, PAGE).toContain(`id="${id}"`);
    // Its ids are prefixed, so the CCS #bracket stays the page's only one; its headings sit under the section's h2.
    expect(html.match(/\sid="bracket"/g)?.length, PAGE).toBe(1);
    expect(mcal, PAGE).not.toMatch(/<h2[^>]*>(Seeds|Bracket)<\/h2>/);
    expect(mcal, PAGE).toMatch(/<h3[^>]*>Seeds<\/h3>/);
    expect(html, PAGE).toContain('href="#mcal"');
  });

  it('says each league’s share of the field beside its heading, and draws each division’s qualification as a table', () => {
    const text = textOf(html);
    // Each league's share of the field is said once, beside its heading (a fact, not a sentence); the at-large
    // berths are the paragraph's below.
    for (const [id, line] of [['scval', '7 of 16 CCS berths'], ['bval', '4 of 16 CCS berths'], ['pcal', '2 of 16 CCS berths']]) {
      expect(html, `${PAGE}: #${id}`).toMatch(new RegExp(`id="${id}-heading"><div><h2 [^>]*>[A-Z]+</h2><span [^>]*>${line}</span>`));
    }
    // Before CCS seeds its field each division's qualification is a table under its strip, the ladder
    // line its labelled qualification line, every status a plain word.
    const scval = html.slice(html.search(/<section[^>]*\sid="scval"/), html.search(/<section[^>]*\sid="bval"/));
    expect(scval.match(/<table[\s>]/g)?.length, PAGE).toBe(2);
    expect(scval, PAGE).toMatch(/<tr class="sx-cutline"><td colSpan="5"><span>Automatic-berth line<\/span><\/td><\/tr>/);
    expect(scval, PAGE).toMatch(/<section[^>]*id="de-anza">(?:<div[^>]*>)*<h3 [^>]*>De Anza<\/h3>/);
    expect(text, PAGE).toContain('Automatic-berth line');
    expect(text, PAGE).toContain('Play-in host');
  });

  it('carries the verbatim at-large paragraph and the league pairings', () => {
    const text = textOf(html);
    expect(text, PAGE).toContain(
      'Three at-large berths are the CCS committee’s call. SCVAL submits its play-in loser and both fifth-place teams (Article VII §2); PCAL teams placed 3rd or lower may apply (PCAL By-laws §23.4); BVAL’s by-laws do not say whom it submits.',
    );
    expect(text, PAGE).toContain('SCVAL crossover and 4th-place play-in');
    expect(text, PAGE).toContain('the semifinals and the final are at neutral sites set by CCS');
    expect(text, PAGE).toContain('BVAL play-in');
    expect(text, PAGE).toContain('11 AM PT');
    expect(text, PAGE).toContain('(host)');
    expect(text, PAGE).toContain('Santa Teresa co-champions: BVAL By-Laws §6b-f decide who hosts.');
  });

  it('carries the EAL section: the Super Regional note, its rule and the Guidelines, the #eal target once', () => {
    const text = textOf(html);
    expect(html, PAGE).toMatch(/id="eal-heading"><div><h2 [^>]*>EAL<\/h2><span [^>]*>Super Regional<\/span>/);
    expect(text, PAGE).toContain(
      'The Northern Section’s field hockey postseason was the Super Regional, on Sat Oct 31: all six EAL teams played, the top two with byes into the semifinals.',
    );
    expect(text, PAGE).toContain(
      'CIF Northern Section Field Hockey Guidelines 2026-28 §III.E.1 and §IV (the top six EAL/SRL schools compete; varsity only). Northern Section Field Hockey Guidelines (PDF)',
    );
    expect(html, PAGE).toContain(
      'href="https://www.cifns.org/guidelines-playoffs-Divisions-archives/26-28_Guidelines/Field_Hockey_Guidelines_26-28.pdf"',
    );
    // The chip and the jump link both land on the card, the one element with that id.
    expect([...html.matchAll(/\sid="eal"/g)], `${PAGE}: #eal`).toHaveLength(1);
    expect(html, PAGE).toContain('href="#eal"');
    expect(html, PAGE).not.toContain('href="/playoffs/eal"');
    // The card carries no CCS concept and no seed word.
    const card = /<section[^>]*\sid="eal"[^>]*>([\s\S]*?)<\/section>/.exec(html)?.[1] ?? '';
    expect(card, PAGE).not.toBe('');
    expect(textOf(card), PAGE).not.toMatch(/\bCCS\b|at-large|automatic qualifier|\b(\d+(st|nd|rd|th)|No\. ?\d+|top|first|second) seed(ed)?\b/i);
  });

  it('gives the Tournament of Champions its own section, its games first, then the Sunset’s and the LA independents’ own sections', () => {
    const text = textOf(html);
    expect(html.match(/id="toc"/g)?.length, PAGE).toBe(1);
    expect(html.match(/id="toc-games"/g)?.length, PAGE).toBe(1);
    // The heading carries the dates as its fact; whose postseason it is opens the event's note under the games.
    expect(html, PAGE).toMatch(/id="toc-heading"><div><h2 [^>]*>Tournament of Champions<\/h2><span [^>]*>Oct 22–29<\/span>/);
    expect(text, PAGE).toContain('The Tournament of Champions is the postseason for the Sunset and the LA independents');
    // Said once: the note is the event's own, with no sentence in front of it repeating whose postseason it is.
    expect(text.match(/postseason for the Sunset and the LA independents/g)?.length, PAGE).toBe(1);
    expect(text, PAGE).toContain('run by the Los Angeles Field Hockey Association, not by CIF');
    // The section opens on its heading and its games, and each league's own section follows it: neither league owns it.
    const toc = html.indexOf('id="toc"');
    const sunset = html.indexOf('id="sunset"');
    const la = html.indexOf('id="independents"');
    const games = html.indexOf('id="toc-games"');
    expect(toc, PAGE).toBeGreaterThan(0);
    expect([toc < games, games < sunset, sunset < la], PAGE).toEqual([true, true, true]);
    // The tournament's section closes before the leagues' sections open: they are siblings, not its children.
    expect(elementById(html, 'toc', 'section'), PAGE).not.toMatch(/id="(sunset|independents)"/);
    const sunsetNote = leagues.getLeague('sunset').postseason;
    const laNote = leagues.getLeague('independents').postseason;
    if (sunsetNote.kind !== 'no-postseason' || laNote.kind !== 'no-postseason') throw new Error('no-postseason');
    expect(text, PAGE).toContain(sunsetNote.note);
    expect(text, PAGE).toContain(laNote.note);
    expect(text, PAGE).toContain('Five of the eight Sunset teams play in it: Edison, Great Oak, Huntington Beach, Newport Harbor and Temecula Valley. Not in it: Chaparral, Fountain Valley and Marina.');
    expect(text, PAGE).toContain('Three of the five LA independents play in it: Bonita, Glendora and Harvard-Westlake. Not in it: Chaminade and Thousand Oaks.');
    expect(html.match(/href="#toc-games"/g)?.length, PAGE).toBe(2);
    expect(text, PAGE).not.toMatch(/No section playoffs|No playoffs -/);
  });

  it('never renders a missing record as 0-0-0', () => {
    expect(textOf(html), PAGE).not.toContain('0-0-0');
  });
});

describe('/playoffs by region (DESIGN-socal §2.4)', () => {
  it('a neutral header, then the NorCal block (CCS, MCAL pointer, EAL card) and the SoCal block', async () => {
    expect(html, PAGE).toMatch(/<h1[^>]*>Playoffs<\/h1>/);
    expect(html, PAGE).toContain('data-region-option="socal"');
    const norcal = html.indexOf('<div id="norcal" data-region-scope="norcal"');
    const socal = html.indexOf('<div id="socal" data-region-scope="socal"');
    expect(norcal, PAGE).toBeGreaterThan(0);
    expect(socal, PAGE).toBeGreaterThan(norcal);
    for (const id of ['scval', 'eal', 'bracket', 'at-large']) {
      const at = html.indexOf(`id="${id}"`);
      expect(at > norcal && at < socal, `${PAGE}: #${id} in the NorCal block`).toBe(true);
    }
    for (const id of ['sds-playoffs', 'city', 'north-county', 'metro', 'sunset', 'independents']) {
      expect(html.indexOf(`id="${id}"`), `${PAGE}: #${id} in the SoCal block`).toBeGreaterThan(socal);
    }
    // The title stands alone (spec §5: no sentence under a title); every league's postseason is named in the
    // metadata description, which is read by itself in a search result or a link preview.
    expect(textOf(html), PAGE).not.toContain('Where each league’s season leads');
    const page = await import('../../../../app/playoffs/page');
    const meta = await page.generateMetadata();
    expect(meta.description, `${PAGE}: generateMetadata`).toContain(
      'Every league’s postseason: the CCS championships (SCVAL, BVAL and PCAL), the MCAL tournament, the EAL’s Super Regional, the Tournament of Champions (the Sunset and the LA independents) and the San Diego Section playoffs (City, North and Metro).',
    );
  });

  it('the San Diego block states the Section’s rule from config and draws no bracket or seed', () => {
    const socal = html.slice(html.indexOf('<div id="socal" data-region-scope="socal"'));
    const text = textOf(socal);
    const city = leagues.getLeague('city').postseason;
    if (city.kind !== 'section-playoffs') throw new Error('city: section-playoffs');
    expect(text, PAGE).toContain(city.qualificationLine);
    expect(text, PAGE).toContain(city.citations.roundDates);
    // The Section's brackets are transcribed (data/field-hockey/sds-brackets-2026.json), so the block says they are drawn below.
    expect(text, PAGE).toContain('The Section has published its brackets; the brackets above are the Section’s, with results as MaxPreps posts them.');
    expect(socal, PAGE).toContain(`href="${city.powerRankingsUrl}"`);
    expect(socal, PAGE).toContain(`href="${city.calendarUrl}"`);
    expect(socal, PAGE).toContain(`href="${city.bracketsPageUrl}"`);
    expect(socal, PAGE).toContain('id="sds-round-dates"');
    for (const line of ['Round dates', 'Quarterfinals, Division II', 'Fri Nov 6', 'Final, Open Division', 'Sat Nov 14', '6 PM PT', '3:30 PM PT', 'La Jolla High School']) {
      expect(text, PAGE).toContain(line);
    }
    expect(text, PAGE).toContain(city.sourceLabel);
    // Each team's playoff division, per division, from config.
    expect(text, PAGE).toMatch(/City Western[\s\S]*Division I:/);
    expect(text, PAGE).toContain('Division II:');
    // The Sunset's card: its note and its source, labelled from config.
    const sunset = leagues.getLeague('sunset').postseason;
    if (sunset.kind !== 'no-postseason') throw new Error('sunset: no-postseason');
    expect(text, PAGE).toContain(sunset.note);
    expect(socal, PAGE).toContain(`href="${sunset.sourceUrl}"`);
    expect(text, PAGE).toContain(sunset.sourceLabel);
    // Copy rules for SoCal pages.
    expect(text, PAGE).not.toMatch(/at-large|automatic qualifier|lowest-seeded|\bseed(ed|s)?\b(?! ?ing meeting)/i);
    for (const sentence of text.split(/(?<=[.!?])\s+/)) {
      if (/\bSunset League\b/.test(sentence)) expect(sentence).toContain('all-sports');
      expect(sentence).not.toMatch(/\bSunset (school|member)s?\b/);
    }
    // No CCS path is drawn in the SoCal block (the Section's own brackets, `#sds-bracket`, are).
    expect(socal, PAGE).not.toMatch(/PlayoffBracket|ccs-division/);
  });
});

describe('/playoffs seeded (a stubbed snapshot: the 2025 championship on 2026’s dates, with 2025’s seeds)', () => {
  // The Oct 2 corpus with the fourteen 2025 CCS games on 2026's dates added (tests/fixtures/ccs/bracket-2025.ts),
  // the MaxPreps page's answer set to both divisions posted, and the snapshot's day moved to Tue Nov 3, the day
  // after the seeding meeting. `playoffs.games` rebuilds itself on load (src/domain/snapshot/snapshot-migrate.ts
  // needsPlayoffGames). The seeds come through src/store/postseason/ccs-bracket.ts getCcsSeeds, mocked to the 2025 field the
  // way a filled owner file would answer; the committed file is the placeholder and must stay so.
  let seededHtml = '';
  let seededDescription = '';
  const seeds = ccsSeeds2025();
  const games = ccsGames2025();

  beforeAll(async () => {
    const snap = JSON.parse(readFileSync(corpusSnapshotPath('all-2026-10-02'), 'utf8')) as Snapshot;
    snap.games.push(...games);
    snap.counts = { ...snap.counts, games: snap.games.length };
    snap.playoffs!.bracketPublished = true;
    snap.playoffs!.divisionsPublished = { 'Division 1': true, 'Division 2': true };
    snap.playoffs!.games = [];
    snap.fetchedAt = '2026-11-03T12:00:00.000Z';
    process.env.SCVAL_SNAPSHOT = writeTempSnapshot(snap, 'playoffs-seeded');
    vi.resetModules();
    vi.doMock('../../../../src/store/postseason/ccs-bracket', async (importOriginal) => {
      const actual = await importOriginal<typeof import('../../../../src/store/postseason/ccs-bracket')>();
      return { ...actual, getCcsSeeds: () => seeds };
    });
    const page = await import('../../../../app/playoffs/page');
    seededHtml = renderToStaticMarkup(page.default() as ReactElement);
    const meta = await page.generateMetadata();
    seededDescription = typeof meta.description === 'string' ? meta.description : '';
  }, 600_000);

  afterAll(() => {
    vi.doUnmock('../../../../src/store/postseason/ccs-bracket');
    process.env.SCVAL_SNAPSHOT = corpusSnapshotPath('all-2026-10-02');
    vi.resetModules();
  });

  it('draws two CCS division paths under their own h2s, with seeds, first in the NorCal block, and drops the not-seeded sentences', () => {
    const bracket = seededHtml.slice(seededHtml.indexOf('id="bracket"'), seededHtml.search(/<section[^>]*\sid="scval"/));
    const text = textOf(bracket);
    expect(bracket.match(/<h2[^>]*>CCS Division 1<\/h2>/g)?.length, PAGE).toBe(1);
    expect(bracket.match(/<h2[^>]*>CCS Division 2<\/h2>/g)?.length, PAGE).toBe(1);
    // Each round is an h3 with its day; the day of the seeding meeting is in the key dates, not beside a heading.
    expect(bracket.match(/<h3>Quarterfinals, Sat Nov 7<\/h3>/g)?.length, PAGE).toBe(2);
    expect(text, PAGE).not.toContain('seeded Mon Nov 2');
    expect(seededHtml.indexOf('id="bracket"'), PAGE).toBeLessThan(seededHtml.indexOf('id="key-dates"'));
    expect(text, PAGE).toContain('CCS numbers each division’s eight teams 1-8; CCS Division 2 holds the committee’s overall seeds 9-16.');
    expect(text, PAGE).not.toContain('Our data does not say which division');
    expect(text, PAGE).not.toContain('no games posted yet');
    expect(text, PAGE).not.toContain('CCS has posted');
    // Every game card links its game page; the seed digits are on the cards.
    for (const g of games) expect(bracket, `${PAGE}: ${g.contestId}`).toContain(`href="${gameHref(g)}"`);
    expect(bracket, PAGE).toMatch(/<span class="sx-seed sx-num">#(?:<!-- -->)?8<\/span>/);
    const whole = textOf(seededHtml);
    expect(whole, PAGE).not.toContain('Not seeded yet');
    expect(whole, PAGE).not.toContain('not yet posted');
    expect(whole, PAGE).not.toContain('every status below is a written word');
    // After the meeting the bracket is the answer: no projection table, no at-large paragraph, no "nothing here
    // is official" (spec §5.6). Each league keeps its section, its share of the field and its deciding games.
    expect(whole, PAGE).toContain('7 of 16 CCS berths');
    expect(whole, PAGE).not.toContain('nothing here is official');
    expect(whole, PAGE).not.toContain('Ordered by league points');
    for (const id of ['de-anza', 'el-camino', 'mt-hamilton', 'santa-teresa', 'at-large']) {
      expect(seededHtml, `${PAGE}: #${id}`).not.toContain(` id="${id}"`);
    }
    for (const id of ['scval', 'bval', 'pcal', 'key-dates', 'mcal', 'eal']) expect(seededHtml, `${PAGE}: #${id}`).toContain(` id="${id}"`);
    expect(seededHtml, PAGE).not.toContain('Automatic-berth line');
    expect(seededDescription, `${PAGE}: generateMetadata`).toContain('The CCS field hockey bracket: quarterfinals Sat Nov 7');
  });

  it('keeps "CCS Division" inside the NorCal block only, and the SoCal block free of any bracket', () => {
    const socalAt = seededHtml.indexOf('<div id="socal" data-region-scope="socal"');
    expect(socalAt, PAGE).toBeGreaterThan(0);
    expect(textOf(seededHtml.slice(socalAt)), PAGE).not.toMatch(/CCS Division/i);
    expect(textOf(seededHtml.slice(0, seededHtml.indexOf('<div id="norcal"'))), PAGE).not.toMatch(/CCS Division/i);
    expect(seededHtml.slice(socalAt), PAGE).not.toMatch(/PlayoffBracket|ccs-division|href="\/game\//);
  });

  it('the Oct 2 corpus page is unchanged: not seeded, the bracket "not yet posted", nothing official until the meeting', async () => {
    // The committed seed file (filled Nov 3) would draw a bracket on any snapshot; the corpus is from before the
    // meeting, so the placeholder file is what this page had.
    process.env.SCVAL_SNAPSHOT = corpusSnapshotPath('all-2026-10-02');
    vi.resetModules();
    vi.doMock('../../../../src/store/postseason/ccs-bracket', async (importOriginal) => {
      const actual = await importOriginal<typeof import('../../../../src/store/postseason/ccs-bracket')>();
      return { ...actual, getCcsSeeds: () => null };
    });
    const unseeded = renderToStaticMarkup((await import('../../../../app/playoffs/page')).default() as ReactElement);
    vi.doUnmock('../../../../src/store/postseason/ccs-bracket');
    const html = unseeded;
    const text = textOf(html);
    expect(text, PAGE).toContain(
      'Not seeded yet: CCS seeds CCS Division 1 and CCS Division 2 at the Mon Nov 2 meeting; the games appear here as MaxPreps lists them, after the next update. The official bracket is not yet posted.',
    );
    expect(text, PAGE).toContain('Official CCS bracket (opens in a new tab)');
    // One plain line under the heading, never a card; no bracket is drawn.
    expect(html, PAGE).toMatch(/<section id="bracket"[^>]*>.*?<h2 [^>]*>CCS playoffs<\/h2>.*?<p class="sx-empty">Not seeded yet:/);
    expect(html.slice(0, html.search(/<section[^>]*\sid="scval"/)), PAGE).not.toContain('sx-bracket');
    expect(text, PAGE).toContain('7 of 16 CCS berths');
    expect(text, PAGE).toContain('Ordered by league points; nothing here is official until Mon Nov 2.');
    expect(text, PAGE).not.toContain('every status below is a written word');
    expect(text, PAGE).not.toContain('CCS has posted');
    expect(html, PAGE).not.toMatch(/<h[23][^>]*>CCS Division/);
  });
});
