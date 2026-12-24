/**
 * src/site/shared/brackets/published-brackets-view.ts: the published brackets as the drawer's rounds, read off the
 * pages the volleyball corpus captured (tests/fixtures/corpus/volleyball-2026-11-14: the CCS championship and three
 * of the CIF State divisions it holds, as they stood on Nov 14, 2026, when the corpus was recaptured with the WCAL
 * and the WBAL). A volleyball build's registry decides which
 * teams are ours, so this file sets the switch before importing anything that reads it (tests/catalog/sports/volleyball.test.ts).
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { beforeAll, describe, expect, it, vi } from 'vitest';

import type { Game } from '../../../../src/model/game';
import type { TournamentBracket } from '../../../../src/model/postseason';
import type { TournamentBracketsView } from '../../../../src/site/shared/brackets/published-brackets-view';
import { REPO } from '../../../support/helpers';

const CORPUS = path.join(REPO, 'tests/fixtures/corpus/volleyball-2026-11-14');
const CCS_URL = 'https://www.maxpreps.com/tournament/TPozgxV2DkGkNEbD5cAlqA/volleyball-26/2026-central-coast-section-girls-volleyball-championship.htm';
const CIF = [
  ['cc4e6cc2-b002-46c5-bcd6-767e314cb33f', 'i'],
  ['03154bfd-27dc-46b2-ae38-ebc9c4311de6', 'ii'],
  ['f16579ea-d6ea-422e-97f9-fd758faf1069', 'iii'],
] as const;
const TODAY = '2026-11-13';

let view: typeof import('../../../../src/site/shared/brackets/published-brackets-view');
let brackets: TournamentBracket[];
let drawn: TournamentBracketsView;

beforeAll(async () => {
  vi.stubEnv('SCVAL_SPORT', 'volleyball');
  vi.resetModules();
  const { parseTournamentBrackets } = await import('../../../../src/ingest/sources/maxpreps-tournament');
  view = await import('../../../../src/site/shared/brackets/published-brackets-view');
  const read = (rel: string) => readFileSync(path.join(CORPUS, rel), 'utf8');
  brackets = [
    ...parseTournamentBrackets(read('ccs/bracket.html')).brackets.map((b): TournamentBracket => ({ event: 'ccs', url: CCS_URL, ...b })),
    ...CIF.flatMap(([id, n]) =>
      parseTournamentBrackets(read(`maxpreps/tournament/${id}.html`)).brackets.map(
        (b): TournamentBracket => ({ event: 'cif', url: `https://www.maxpreps.com/tournament/x/y/volleyball-26/division-${n}.htm`, ...b }),
      ),
    ),
  ];
  drawn = view.tournamentBracketsView(brackets, [], TODAY);
});

const bracket = (id: string) => {
  const found = drawn.brackets.find((b) => b.id === id);
  if (!found) throw new Error(`no bracket ${id}`);
  return found;
};

describe('which brackets are drawn', () => {
  it('draws every division, the CIF State ones first', () => {
    expect(drawn.brackets.map((b) => [b.id, b.name, b.nav, b.meta])).toEqual([
      ['cif-division-i', 'CIF State Division I', 'CIF Division I', 'NorCal regional, 15 teams'],
      ['cif-division-ii', 'CIF State Division II', 'CIF Division II', 'NorCal regional, 16 teams'],
      ['cif-division-iii', 'CIF State Division III', 'CIF Division III', 'NorCal regional, 16 teams'],
      ['ccs-open-division', 'CCS Open Division', 'CCS Open', '8 teams'],
      ['ccs-division-1', 'CCS Division 1', 'CCS Division 1', '13 teams'],
      ['ccs-division-2', 'CCS Division 2', 'CCS Division 2', '10 teams'],
      ['ccs-division-3', 'CCS Division 3', 'CCS Division 3', '13 teams'],
      ['ccs-division-4', 'CCS Division 4', 'CCS Division 4', '10 teams'],
      ['ccs-division-5', 'CCS Division 5', 'CCS Division 5', '10 teams'],
    ]);
  });

  it('draws nothing from no brackets', () => {
    expect(view.tournamentBracketsView(undefined, [], TODAY)).toEqual({ brackets: [] });
  });

  // A division none of our teams plays in (2026-11-29: every CCS division and every NorCal regional is drawn). The
  // registry decides "ours", so these brackets keep their shape and give every school an id the registry lacks.
  const stranger = (b: TournamentBracket, name: string, swap = false): TournamentBracket => {
    const ids = new Map<string, string>();
    const fake = (id: string | null) => {
      if (id === null) return null;
      if (!ids.has(id)) ids.set(id, `00000000-0000-4000-8000-${String(ids.size + 1).padStart(12, '0')}`);
      return ids.get(id) as string;
    };
    const matchups = b.matchups.map((m) => {
      const sides = m.sides.map((s) => ({ ...s, teamId: fake(s.teamId) })) as typeof m.sides;
      return { ...m, sides: swap && m.next === null ? ([sides[1], sides[0]] as typeof m.sides) : sides };
    });
    return { ...b, name, bracketId: `${b.bracketId.slice(0, 30)}ffffff`, matchups };
  };
  const cifIII = () => {
    const found = brackets.find((b) => b.event === 'cif' && b.name === 'Division III');
    if (!found) throw new Error('no CIF Division III');
    return found;
  };
  const teamsOf = (v: TournamentBracketsView, id: string) =>
    new Set(v.brackets.find((b) => b.id === id)?.rounds[0].ties.flatMap((t) => t.lines.map((l) => l.name)));
  // A stranger's schools all print by MaxPreps' name; ours print by the registry's, which for Lincoln (in the
  // volleyball build with the AAA since 2026-12-13) adds the city.
  const byMaxPrepsName = (names: Set<string>) => new Set([...names].map((n) => (n === 'Lincoln SF' ? 'Lincoln' : n)));

  it('draws a CIF division with none of ours: the half MaxPreps puts first, the NorCal regional', () => {
    const other = view.tournamentBracketsView([stranger(cifIII(), 'Division IV')], [], TODAY);
    expect(other.brackets.map((b) => [b.id, b.meta])).toEqual([['cif-division-iv', 'NorCal regional, 16 teams']]);
    // The same NorCal half as Division III's own, whose first round holds Los Altos.
    expect(teamsOf(other, 'cif-division-iv')).toEqual(byMaxPrepsName(teamsOf(drawn, 'cif-division-iii')));
  });

  it('finds the NorCal half by a school it knows, wherever the page puts it', () => {
    const swapped = stranger(cifIII(), 'Division IV', true);
    // Page order alone now draws the other half.
    expect(teamsOf(view.tournamentBracketsView([swapped], [], TODAY), 'cif-division-iv')).not.toEqual(teamsOf(drawn, 'cif-division-iii'));
    // A Northern California school it knows (a CCS bracket's, or one passed in) puts it right.
    const losAltos = swapped.matchups.flatMap((m) => m.sides).find((side) => side.name === 'Los Altos')?.teamId;
    if (!losAltos) throw new Error('Los Altos is in Division III');
    const known = view.tournamentBracketsView([swapped], [], TODAY, 'NorCal', [losAltos]);
    expect(teamsOf(known, 'cif-division-iv')).toEqual(byMaxPrepsName(teamsOf(drawn, 'cif-division-iii')));
  });

  it('draws a NorCal-only division whole: its last game is the regional final, not a state final', () => {
    // Division III's NorCal half alone: eight teams, quarterfinals to the regional final.
    const whole = cifIII();
    const byId = new Map(whole.matchups.map((m) => [m.id, m]));
    const final = whole.matchups.find((m) => m.next === null);
    const norcalFinal = final?.sides[0].from ? byId.get(final.sides[0].from) : undefined;
    if (!norcalFinal) throw new Error('Division III has a NorCal regional final');
    const keep = new Set<string>();
    const walk = (id: string | null) => {
      if (id === null || keep.has(id)) return;
      keep.add(id);
      byId.get(id)?.sides.forEach((s) => walk(s.from));
    };
    walk(norcalFinal.id);
    const regional = {
      ...stranger(whole, 'NorCal Division VI'),
      matchups: stranger(whole, 'NorCal Division VI').matchups.filter((m) => keep.has(m.id)).map((m) => (m.id === norcalFinal.id ? { ...m, next: null } : m)),
    };
    const v = view.tournamentBracketsView([regional], [], TODAY);
    expect(v.brackets.map((b) => [b.id, b.meta, b.rounds.map((r) => r.ties.length)])).toEqual([['cif-norcal-division-vi', 'NorCal regional, 16 teams', [8, 4, 2, 1]]]);
  });

  it('leaves out a SoCal-only division and draws a NorCal-only one whole', () => {
    const v = view.tournamentBracketsView(
      [stranger(cifIII(), 'SoCal Division VI'), { ...stranger(cifIII(), 'NorCal Division VI'), bracketId: 'ffffffff-ffff-4fff-8fff-ffffffffffff' }],
      [],
      TODAY,
    );
    expect(v.brackets.map((b) => [b.id, b.name, b.nav])).toEqual([['cif-norcal-division-vi', 'CIF State NorCal Division VI', 'CIF NorCal Division VI']]);
  });
});

describe('a CCS division', () => {
  it('is its rounds in the site’s words, each round half the one before once the byes are set aside', () => {
    expect(bracket('ccs-open-division').rounds.map((r) => [r.name, r.dateLabel, r.ties.length, r.byes])).toEqual([
      ['Quarterfinals', 'Sat Oct 31', 4, null],
      ['Semifinals', 'Wed Nov 4', 2, null],
      ['Final', 'Sat Nov 7', 1, null],
    ]);
    expect(bracket('ccs-division-1').rounds.map((r) => [r.name, r.dateLabel, r.ties.length, r.byes])).toEqual([
      ['First round', 'Sat Oct 31', 5, 'Salinas (1), M-A (2), Homestead (3)'],
      ['Quarterfinals', 'Tue Nov 3', 4, null],
      ['Semifinals', 'Thu Nov 5', 2, null],
      ['Final', 'Sat Nov 7', 1, null],
    ]);
    expect(bracket('ccs-division-2').rounds[0].byes).toBe('Aragon (1), Burlingame (2), San Mateo (3), Christopher (4), Gunn (5), Monta Vista (6)');
  });

  it('orders each round so two neighbours feed one game of the next', () => {
    const [, quarters, semis, final] = bracket('ccs-division-1').rounds;
    const names = (r: typeof quarters) => r.ties.map((t) => t.lines.map((l) => l.name));
    expect(names(quarters)).toEqual([['Sequoia', 'Homestead'], ['Mountain View', 'M-A'], ['Carlmont', 'Milpitas'], ['Los Altos', 'Salinas']]);
    expect(names(semis)).toEqual([['Homestead', 'Mountain View'], ['Milpitas', 'Los Altos']]);
    expect(names(final)).toEqual([['Homestead', 'Milpitas']]);
  });

  it('prints a decided game: seeds, sets won, the winner, a registry team by its slug', () => {
    const final = bracket('ccs-division-1').rounds[3].ties[0];
    expect(final).toMatchObject({
      state: 'final', time: null, note: null, href: null,
      sentence: 'Homestead (3) beat Milpitas (4) 3–2.',
      lines: [
        { slug: 'homestead', name: 'Homestead', seed: 3, score: 3, result: 'won', open: false },
        { slug: 'milpitas', name: 'Milpitas', seed: 4, score: 2, result: 'lost', open: false },
      ],
    });
    // The Open Division final was between two WCAL teams, in the registry since 2026-11-14.
    expect(bracket('ccs-open-division').rounds[2].ties[0].lines.map((l) => [l.slug, l.name])).toEqual([['saint-francis', 'Saint Francis'], ['mitty', 'Mitty']]);
    // A school outside the build's leagues prints by MaxPreps' name, with no slug: since 2026-12-13
    // the whole CCS is in the volleyball build, so it is a CIF State bracket's Sac-Joaquin school.
    const outside = drawn.brackets.flatMap((b) => b.rounds.flatMap((r) => r.ties.flatMap((t) => t.lines))).find((l) => l.name === 'Nevada Union');
    expect(outside).toMatchObject({ slug: null, name: 'Nevada Union' });
  });
});

describe('a CIF State division', () => {
  it('is the regional our teams are in, then the state final', () => {
    expect(bracket('cif-division-iii').rounds.map((r) => [r.name, r.dateLabel, r.ties.length])).toEqual([
      ['First round', 'Tue Nov 10', 8],
      ['Quarterfinals', 'Thu Nov 12', 4],
      ['Semifinals', 'Sat Nov 14', 2],
      ['Regional final', 'Tue Nov 17', 1],
      ['State final', 'Sat Nov 21', 1],
    ]);
    expect(bracket('cif-division-i').rounds[0]).toMatchObject({ byes: 'St. Francis (1)' });
    expect(bracket('cif-division-i').rounds[0].ties).toHaveLength(7);
  });

  it('prints a game still to play with its start, and a place nobody has reached by who can reach it', () => {
    const [, , semis, regional, state] = bracket('cif-division-iii').rounds;
    expect(semis.ties[0]).toMatchObject({
      state: 'upcoming', time: '6 PM',
      sentence: 'Los Altos (8) plays Burlingame (5), Sat Nov 14, 6 PM PT.',
      lines: [{ slug: 'los-altos', name: 'Los Altos', seed: 8 }, { slug: 'burlingame', name: 'Burlingame', seed: 5 }],
    });
    expect(semis.ties[0].lines[0].score).toBeUndefined();
    expect(regional.ties[0]).toMatchObject({
      state: null,
      lines: [{ name: 'Los Altos or Burlingame', open: true, seed: null }, { name: 'Ripon or Nevada Union', open: true, seed: null }],
    });
    expect(state.ties[0]).toMatchObject({ state: null, note: 'At Santiago Canyon College', lines: [{ name: 'TBD' }, { name: 'TBD' }] });
  });

  it('says so when a game’s day has passed with no result', () => {
    const late = view.tournamentBracketsView(brackets, [], '2026-11-16');
    const semi = late.brackets.find((b) => b.id === 'cif-division-iii')?.rounds[2].ties[0];
    expect(semi).toMatchObject({
      state: null, time: null, note: 'No result posted yet',
      sentence: 'Los Altos (8) and Burlingame (5) were to play Sat Nov 14; no result is posted yet.',
    });
  });
});

describe('a game the snapshot holds', () => {
  it('links to its game page and carries its seeds by the game’s own sides', () => {
    const d1 = brackets.find((b) => b.name === 'Division 1');
    const final = d1?.matchups.find((m) => m.next === null);
    if (!final?.contestId) throw new Error('the Division 1 final has a contest');
    // Milpitas at Homestead, as the snapshot has it: the page lists Homestead first.
    const game = {
      contestId: final.contestId, slug: '2026-11-07-milpitas-at-homestead',
      dateLocal: '2026-11-07T18:00:00', dateKey: '2026-11-07', isDateTba: false, isTimeTba: false,
      home: { teamId: final.sides[0].teamId }, away: { teamId: final.sides[1].teamId }, venue: { text: '@ Santa Clara HS' },
      urls: { goFan: null, nfhsStream: null },
    } as unknown as Game;
    const tie = view.tournamentBracketsView(brackets, [game], TODAY).brackets.find((b) => b.id === 'ccs-division-1')?.rounds[3].ties[0];
    expect(tie).toMatchObject({
      id: `ccs-division-1-${final.id.slice(0, 8)}`,
      href: '/game/2026-11-07-milpitas-at-homestead',
      contestId: final.contestId,
      gameSeeds: { home: 3, away: 4 },
    });
  });
});

describe('when the tournament page is behind the snapshot', () => {
  // The Division III semifinal, Los Altos v Burlingame: the page of Nov 13 has no result for it.
  const semifinal = () => {
    const d3 = brackets.find((b) => b.event === 'cif' && b.name === 'Division III');
    const m = d3?.matchups.find((x) => x.round === 'Semifinals' && x.sides.some((s) => s.name === 'Los Altos'));
    if (!m?.contestId) throw new Error('the Division III semifinal has a contest');
    return m;
  };
  const final = (m: ReturnType<typeof semifinal>): Game =>
    ({
      contestId: m.contestId, slug: '2026-11-14-los-altos-at-burlingame', status: 'final',
      dateLocal: '2026-11-14T18:00:00', dateKey: '2026-11-14', isDateTba: false, isTimeTba: false,
      home: { teamId: m.sides[1].teamId, score: 1, result: 'L' }, away: { teamId: m.sides[0].teamId, score: 3, result: 'W' },
      venue: { text: null }, urls: { goFan: null, nfhsStream: null },
    }) as unknown as Game;

  it('prints the snapshot’s own final, and sends its winner on to the next round', () => {
    const m = semifinal();
    const rounds = view.tournamentBracketsView(brackets, [final(m)], '2026-11-15').brackets.find((b) => b.id === 'cif-division-iii')?.rounds;
    expect(rounds?.[2].ties[0]).toMatchObject({
      state: 'final', note: null,
      sentence: 'Los Altos (8) beat Burlingame (5) 3–1.',
      lines: [{ name: 'Los Altos', score: 3, result: 'won' }, { name: 'Burlingame', score: 1, result: 'lost' }],
    });
    expect(rounds?.[3].ties[0].lines).toMatchObject([{ slug: 'los-altos', name: 'Los Altos', seed: 8, open: false }, { name: 'Ripon or Nevada Union', open: true }]);
  });

  it('leaves the CCS games no bracket holds to the by-round paths', () => {
    const d1 = brackets.find((b) => b.name === 'Division 1');
    const held = { contestId: d1?.matchups.find((x) => x.contestId !== null)?.contestId } as Game;
    const loose = { contestId: '11111111-1111-4111-8111-111111111111' } as Game;
    expect(view.uncoveredBracketGames({ games: [held, loose], brackets })).toEqual([loose]);
    expect(view.uncoveredBracketGames({ games: [held, loose], brackets: brackets.filter((b) => b.event === 'cif') })).toEqual([held, loose]);
    expect(view.uncoveredBracketGames({ games: [held, loose] })).toEqual([held, loose]);
  });
});

describe('roundName', () => {
  it('turns MaxPreps’ round names into the site’s', () => {
    const names = ['1st round', 'Round I', 'Quarter Finals', 'Quarterfinals', 'Semi Finals', 'Finals', 'Regional Finals', 'State Final', 'Consolation'];
    expect(names.map((n) => view.roundName(n, 1))).toEqual([
      'First round', 'First round', 'Quarterfinals', 'Quarterfinals', 'Semifinals', 'Final', 'Regional final', 'State final', 'Consolation',
    ]);
    expect(view.roundName('Regional Finals', 2)).toBe('Regional finals');
    expect(view.roundName('Regional Semifinals', 2)).toBe('Regional semifinals');
  });
});
