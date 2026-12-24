/**
 * data/field-hockey/history-brackets-2025-26.json — the 2025 CCS and San Diego Section brackets and the 2025
 * Tournament of Champions on /history/2025-26 — and its contract, src/domain/history/history-brackets-schema.ts.
 *
 * The file is a hand transcription of the sources its `notes` name (the CCS bracket pages and Field Hockey History
 * PDF; the San Diego Section's "2025 Championship Brackets" sheet and Record Book; for the Tournament of Champions,
 * the Harvard-Westlake Chronicle and MaxPreps' 2025-26 schedules, which data/field-hockey/prior-season.json holds).
 * It is the record, so its games are not repeated here one by one. What is held: the shape of each bracket, the
 * champions, one game of each kind the page has words for (a shootout, overtime, a final with no posted score, a
 * level game with no reported tiebreak, a moved game, byes, a third-place game), the Tournament of Champions against
 * MaxPreps' schedules, the reads the pages make, and what the contract refuses.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  divisionChampion,
  finalLine,
  gameNote,
  gameSentence,
  gameSentenceTail,
  historyBracketView,
  roundByes,
  sideName,
} from '../../../src/site/features/history/bracket-view';
import { HistoryBracketsSchema, type HistoryBrackets } from '../../../src/domain/history/history-brackets-schema';
import {
  getHistoryBracketFor,
  getHistoryBrackets,
  getHistoryLastChecked,
  getHistoryTournamentFor,
  getHistoryTournaments,
} from '../../../src/store/history/history';
import { TOC } from '../../../src/catalog/leagues/config/sections';
import { getPriorSeason } from '../../../src/store/history/prior-season';
import { teamsInLeague } from '../../../src/catalog/teams/teams';
import { SEED_CLAIM } from '../../../scripts/checks/lib/copy/league-claims';
import { REPO } from '../../support/helpers';

const raw = JSON.parse(readFileSync(path.join(REPO, 'data', 'field-hockey', 'history-brackets-2025-26.json'), 'utf8')) as HistoryBrackets;
const brackets = HistoryBracketsSchema.parse(raw);
const ccs = brackets.sections.ccs;
const sds = brackets.sections.sds;
const toc = brackets.tournaments.toc;
const division = (s: typeof ccs, id: string) => s.divisions.find((d) => d.id === id)!;

/** Every game of a division as a "winner beat loser" sentence. */
const sentences = (s: typeof ccs, id: string) => division(s, id).rounds.flatMap((r) => r.games.map(gameSentence));

describe('the 2025 CCS bracket', () => {
  it('has the two divisions of eight, three rounds each', () => {
    expect(ccs.divisions.map((d) => d.label)).toEqual(['Division 1', 'Division 2']);
    for (const d of ccs.divisions) {
      expect(d.rounds.map((r) => r.name)).toEqual(['Quarterfinals', 'Semifinals', 'Final']);
      expect(d.rounds.map((r) => r.games.length)).toEqual([4, 2, 1]);
    }
  });

  it('says the games level after overtime were won in a shootout (both Division 2 semifinals), and every other game was won outright', () => {
    const shootouts = sentences(ccs, 'division-2').filter((x) => !/ beat .+ \d+-\d+\.$/.test(x));
    expect(shootouts.sort()).toEqual([
      'Valley Christian and Los Altos drew 0-0; Valley Christian won the shootout 4-2.',
      'Willow Glen and Stevenson drew 1-1; Willow Glen won the shootout 2-1.',
    ]);
    for (const x of sentences(ccs, 'division-1')) expect(x).toMatch(/^.+ beat .+ \d+-\d+\.$/);
  });

  it('crowns the champions the CCS Field Hockey History names, at its final sites', () => {
    const d1 = divisionChampion(division(ccs, 'division-1'));
    const d2 = divisionChampion(division(ccs, 'division-2'));
    expect([sideName(d1.champion), d1.final.site]).toEqual(['Los Gatos', 'Los Altos HS']);
    expect([sideName(d2.champion), d2.final.site]).toEqual(['Valley Christian', 'Gilroy HS']);
    expect(finalLine(d1.final)).toBe('Beat Saint Francis 3-0 in the final');
    expect(finalLine(d2.final)).toBe('Beat Willow Glen 1-0 in the final');
  });
});

describe('the 2025 San Diego Section brackets', () => {
  it('has the Open Division and Divisions I and II', () => {
    expect(sds.divisions.map((d) => d.label)).toEqual(['Open Division', 'Division I', 'Division II']);
    expect(sds.divisions.map((d) => d.rounds.map((r) => r.name))).toEqual([
      ['Quarterfinals', 'Semifinals', 'Final'],
      ['First round', 'Quarterfinals', 'Semifinals', 'Final'],
      ['Play-in', 'First round', 'Quarterfinals', 'Semifinals', 'Final'],
    ]);
  });

  it('takes the Open Division final’s score from the Record Book', () => {
    expect(sentences(sds, 'open').at(-1)).toBe("Bishop's beat Canyon Hills 3-0.");
    expect(division(sds, 'open').rounds[2].games[0].scoreSource).toBe('record-book');
  });

  it('Division I: overtime in a game’s sentence, the top four’s byes, the quarterfinal moved to Nov 6, a final won in a shootout', () => {
    const d = division(sds, 'division-1');
    expect(d.rounds.map((r) => r.games.length)).toEqual([4, 4, 2, 1]);
    expect(sentences(sds, 'division-1')).toContain('Clairemont beat La Jolla Country Day 1-0 in overtime.');
    expect(roundByes(d, 0).map((s) => `${s.seed} ${sideName(s)}`)).toEqual([
      '1 Mt. Carmel',
      '2 Rancho Bernardo',
      '3 San Dieguito Academy',
      '4 Cathedral Catholic',
    ]);
    const moved = d.rounds[1].games[3];
    expect(gameNote(moved, d.rounds[1])).toBe('Played Thu Nov 6');
    expect(gameSentenceTail(moved, d.rounds[1])).toBe(' Played Thu Nov 6.');
    expect(finalLine(d.rounds[3].games[0])).toBe('Drew 2-2 with La Costa Canyon in the final and won the shootout 3-2');
  });

  it('Division II: the play-in, the byes after it, double overtime, and a final with no posted score', () => {
    const d = division(sds, 'division-2');
    expect(d.rounds.map((r) => r.games.length)).toEqual([1, 4, 4, 2, 1]);
    expect(sentences(sds, 'division-2')).toContain('Rancho Buena Vista beat Olympian 1-0 in double overtime.');
    expect(sentences(sds, 'division-2').at(-1)).toBe('Eastlake beat Del Norte; no score was posted.');
    // The play-in is no round of byes; the four top seeds skipped the first round.
    expect(roundByes(d, 0)).toEqual([]);
    expect(roundByes(d, 1).map((s) => s.seed)).toEqual([1, 2, 3, 4]);
    const final = d.rounds[4].games[0];
    expect(gameNote(final, d.rounds[4])).toBe('No score posted · At La Jolla HS');
    expect(finalLine(final)).toBe('Beat Del Norte in the final; no score was posted');
  });
});

describe('the 2025 Tournament of Champions', () => {
  const d = toc.divisions[0];

  it('is the Los Angeles Field Hockey Association’s eight-team bracket, three rounds, no seeds', () => {
    expect(toc.organizer).toBe('Los Angeles Field Hockey Association');
    expect(d.rounds.map((r) => r.name)).toEqual(['First round', 'Semifinals', 'Final']);
    expect(d.rounds.map((r) => r.games.length)).toEqual([4, 2, 1]);
    const sides = d.rounds.flatMap((r) => r.games.flatMap((g) => [g.top, g.bottom]));
    expect(new Set(d.rounds[0].games.flatMap((g) => [g.top.slug, g.bottom.slug])).size).toBe(8);
    expect(sides.every((s) => s.seed === null)).toBe(true);
  });

  it('crowns Harvard-Westlake, says a level game with no reported tiebreak went through, and draws the third-place game', () => {
    expect(d.rounds[0].games.map(gameSentence)).toContain('Newport Harbor and Bonita drew 1-1; Newport Harbor went through.');
    const { champion, final } = divisionChampion(d);
    expect(sideName(champion)).toBe('Harvard-Westlake');
    expect(finalLine(final)).toBe('Beat Newport Harbor 4-0 in the final');
    expect(gameNote(final, d.rounds[2])).toBe('At Ted Slavin Field, Harvard-Westlake');
    expect(gameNote(d.rounds[0].games[3], d.rounds[0])).toBe('Tiebreak not reported');
    // The third-place game is a card under the final, as /playoffs draws the 2026 event's.
    const finalRound = historyBracketView(d).rounds.at(-1)!;
    expect(finalRound.extra?.map((e) => [e.name, e.cards.map((c) => c.sentence.join(''))])).toEqual([
      ['Third place', ['Huntington Beach beat Edison 1-0.']],
    ]);
    expect(historyBracketView(d).rounds.slice(0, -1).every((r) => r.extra === undefined)).toBe(true);
  });

  it('is every game between two Southern Section teams of Oct 21-25, 2025 in MaxPreps’ schedules, home team on top', () => {
    // Every team of the leagues whose postseason it is, not only the eight: a ninth team's game in that week
    // would be a game the bracket left out.
    const ss: ReadonlySet<string> = new Set(getHistoryTournaments()[0].leagues.flatMap((l) => teamsInLeague(l).map((t) => t.slug)));
    const prior = getPriorSeason().games.filter(
      (g) => g.date >= '2025-10-21' && g.date <= '2025-10-25' && ss.has(g.homeSlug) && ss.has(g.awaySlug),
    );
    const games = [
      ...d.rounds.flatMap((r) => r.games.map((g) => ({ g, date: r.date }))),
      ...(d.thirdPlace ? [{ g: d.thirdPlace.game, date: d.thirdPlace.date }] : []),
    ];
    const asFile = games.map(({ g, date }) => `${date} ${g.top.slug} ${g.score![0]}-${g.score![1]} ${g.bottom.slug}`).sort();
    const asMaxPreps = prior.map((g) => `${g.date} ${g.homeSlug} ${g.homeScore}-${g.awayScore} ${g.awaySlug}`).sort();
    expect(asFile).toEqual(asMaxPreps);
  });

  it('draws no seed: no number on a line, no seed word, no byes', () => {
    const view = historyBracketView(d);
    for (const round of view.rounds) {
      expect(round.byes).toBeNull();
      for (const card of round.cards) {
        for (const side of [card.top, card.bottom]) expect('seed' in side ? side.seed : null).toBeNull();
        expect(card.sentence.join('')).not.toMatch(SEED_CLAIM);
      }
    }
  });
});

describe('src/store/history/history bracket reads', () => {
  it('lists the CCS bracket, then the San Diego Section’s', () => {
    expect(getHistoryBrackets().map((b) => b.id)).toEqual(['ccs', 'sds']);
  });

  it('lists the Tournament of Champions as the postseason of the Sunset and the LA independents', () => {
    expect(getHistoryTournaments().map((t) => `${t.id}:${t.leagues.join('+')}`)).toEqual([`${TOC.id}:sunset+independents`]);
    expect(getHistoryTournamentFor('sunset')?.id).toBe('toc');
    expect(getHistoryTournamentFor('independents')?.id).toBe('toc');
    for (const id of ['scval', 'mcal', 'city', 'north-county', 'metro'] as const) expect(getHistoryTournamentFor(id)).toBeNull();
  });

  it('dates the archive by the latest read, the Tournament of Champions’ included', () => {
    expect(getHistoryLastChecked() >= toc.retrievedOn).toBe(true);
  });

  it('finds a league’s section bracket, and none for a section that held no playoffs', () => {
    expect(getHistoryBracketFor('scval')?.id).toBe('ccs');
    expect(getHistoryBracketFor('north-county')?.id).toBe('sds');
    for (const id of ['mcal', 'eal', 'sunset', 'independents'] as const) expect(getHistoryBracketFor(id)).toBeNull();
  });
});

describe('the bracket contract refuses a transcription slip', () => {
  const clone = (): HistoryBrackets => structuredClone(raw);
  const issues = (h: HistoryBrackets) => {
    const r = HistoryBracketsSchema.safeParse(h);
    return r.success ? [] : r.error.issues.map((i) => i.message);
  };

  it('accepts the committed file', () => {
    expect(issues(clone())).toEqual([]);
  });

  it('refuses a winner the score contradicts', () => {
    const h = clone();
    h.sections.ccs.divisions[0].rounds[2].games[0].winner = 'bottom';
    expect(issues(h).join('\n')).toMatch(/winner, score/);
  });

  it('refuses a level score with no shootout', () => {
    const h = clone();
    const g = h.sections.ccs.divisions[1].rounds[1].games[0];
    g.decidedBy = null;
    g.shootout = null;
    expect(issues(h).join('\n')).toMatch(/winner, score/);
  });

  it('refuses a winner who does not play the next round', () => {
    const h = clone();
    h.sections.ccs.divisions[0].rounds[1].games[0].top = { seed: 3, name: 'Leigh', slug: 'leigh' };
    expect(issues(h).join('\n')).toMatch(/does not advance/);
  });

  it('refuses a school outside the section’s leagues', () => {
    const h = clone();
    h.sections.sds.divisions[0].rounds[0].games[0].top.slug = 'los-gatos';
    expect(issues(h).join('\n')).toMatch(/not a registry slug of a sds league/);
  });

  it('refuses a seed in the Tournament of Champions, and a school outside its leagues', () => {
    const h = clone();
    (h.tournaments.toc.divisions[0].rounds[0].games[0].top as { seed: number | null }).seed = 1;
    expect(issues(h).length).toBeGreaterThan(0);
    const h2 = clone();
    h2.tournaments.toc.divisions[0].rounds[0].games[0].bottom.slug = 'eastlake';
    expect(issues(h2).join('\n')).toMatch(/not a registry slug of a Sunset or LA independents team/);
  });

  it('refuses a third-place game that is not between the beaten semifinalists', () => {
    const h = clone();
    h.tournaments.toc.divisions[0].thirdPlace!.game.top = { seed: null, name: 'Great Oak', slug: 'great-oak' };
    expect(issues(h).join('\n')).toMatch(/third-place game/);
  });

  it('refuses an unreported tiebreak on a game that was not level', () => {
    const h = clone();
    h.sections.ccs.divisions[0].rounds[0].games[0].decidedBy = 'tiebreak-unreported';
    expect(issues(h).join('\n')).toMatch(/winner, score/);
  });

  it('refuses a division that does not end in one final', () => {
    const h = clone();
    h.sections.sds.divisions[0].rounds.pop();
    expect(issues(h).join('\n')).toMatch(/single final/);
  });
});
