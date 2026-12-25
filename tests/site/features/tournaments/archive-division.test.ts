/**
 * What an archived division's page says (DESIGN §74.2, §74.5), over every archived edition and division: each game once
 * outside the teams' own runs, under what it decided; a bracket only where the games make a tree and the event plays for
 * a title; "Champion" and "won" only where the source states first place; a level game a tie in a pool and in every
 * record, with a knockout winner only where the source or a later game proves one; each team's finish, and an anchor of
 * its own. Then the 2026 National Club Championship's U14 Girls in full, and the cases a source leaves half told.
 *
 * What is expected is read off the files here, not taken from the code under test. The rounds and places themselves are
 * tests/domain/tournaments/knockout.test.ts'; the pages' routes, tabs and links are tests/site/routes/archive-pages.test.ts'.
 */

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import EditionRoute from '../../../../app/tournaments/[series]/[edition]/page';
import { ordinal } from '../../../../src/core/words';
import type { PastDivision, PastEdition, PastGame } from '../../../../src/domain/tournaments/past-results-schema';
import { buildDivisionView, type DivisionView, type RunGameModel, type TeamRowView } from '../../../../src/site/features/tournaments/archive/division-view';
import { ageWords, divisionWords } from '../../../../src/site/features/tournaments/archive/division-words';
import { buildEditionView } from '../../../../src/site/features/tournaments/archive/edition-view';
import { roundHeading, spanName } from '../../../../src/site/features/tournaments/archive/game-names';
import DivisionBody from '../../../../src/site/features/tournaments/archive/pages/DivisionBody';
import { clockWords, resultLine, sharedVenue, type ResultLineModel } from '../../../../src/site/features/tournaments/archive/result-line';
import { currentRound } from '../../../../src/site/shared/brackets/Bracket';
import { archiveEditions } from '../../../../src/store/tournaments/archive';
import { textOf } from '../../../support/html-text';
import { params } from '../../../support/tournament-routes';

interface Archived {
  id: string;
  e: PastEdition;
  d: PastDivision;
  view: DivisionView;
}

const archived: Archived[] = archiveEditions().flatMap(({ archiveId, file: e }) =>
  e.divisions.map((d) => ({ id: `${archiveId}/${d.slug}`, e, d, view: buildDivisionView(e, d) })),
);

const at = (id: string): Archived => archived.find((x) => x.id === id)!;

const bodies = new Map<string, string>();
/** The division's part of its page, as HTML. */
function body({ id, view }: Archived): string {
  if (!bodies.has(id)) bodies.set(id, renderToStaticMarkup(createElement(DivisionBody, { view })));
  return bodies.get(id)!;
}

/** The page's text without the sentence the edition's file gives for the division: what the code words. */
const ownWords = (x: Archived) => textOf(body(x)).split(x.d.note ?? '\0').join(' ');

const level = (g: PastGame) => g.score !== null && g.score[0] === g.score[1];
const forfeit = (g: PastGame) => /forfeit$/i.test(g.label ?? '');
/** A game of an event that is over whose source gives neither a score nor a winner. */
const unposted = (e: PastEdition, g: PastGame) => g.score === null && g.winner === null && !forfeit(g) && e.capturedOn > (e.end ?? e.start);
const statedChampion = (d: PastDivision) => d.placements.find((p) => p.place === 1)?.team ?? null;
/** The National Hockey Festival and the Indoor Tournament Qualifiers: one game after the pools, for a place. */
const untitled = (e: PastEdition) => /^(nitq|national-hockey-festival)-/.test(e.id);

const teamRows = (v: DivisionView): TeamRowView[] => [...(v.teams?.rows ?? []), ...(v.teams?.more ?? [])];
/** Every list of games on the page but the bracket's. */
const lines = (v: DivisionView): ResultLineModel[] => [
  ...v.pools.flatMap((p) => p.games),
  ...v.after.flatMap((g) => g.games),
  ...v.between.flatMap((g) => g.games),
  ...(v.placing?.games ?? []),
  ...v.days.flatMap((x) => x.games),
  ...v.undated,
];
const tieKeys = (v: DivisionView): string[] => (v.bracket ?? []).flatMap((r) => [...r.ties, ...(r.extra ?? []).flatMap((x) => x.ties)]).map((t) => t.key);
/** Each team's games as the page lists them: the champion's at the top, every other's under its row. */
const runs = (v: DivisionView): Array<{ team: string; record: string | null; run: RunGameModel[] }> => {
  const champion = v.outcome?.champion;
  return [
    ...(champion ? [{ team: champion.anchor.slice(2), record: champion.record, run: champion.run }] : []),
    ...teamRows(v).flatMap((t) => (champion?.anchor === t.anchor ? [] : [{ team: t.key, record: t.record, run: t.run }])),
  ];
};

/** The divisions a rule fails in, each with what is wrong: [] when it holds. */
const broken = (check: (x: Archived) => string[]): string[] => archived.flatMap((x) => check(x).map((what) => `${x.id}: ${what}`));

describe('every game of a division', () => {
  it('is listed once outside the teams’ runs', () => {
    expect(archived.length).toBeGreaterThan(200);
    expect(
      broken(({ d, view }) => {
        const seen = [...lines(view).map((g) => g.key), ...tieKeys(view)].map(Number).sort((a, b) => a - b);
        return seen.join() === d.games.map((_, i) => i).join() ? [] : [`${seen.length} lines of ${new Set(seen).size} games, for ${d.games.length}`];
      }),
    ).toEqual([]);
  });

  it('is on the page once, but for the final’s and the 3rd-place game’s sentences at its top', () => {
    expect(
      broken((x) => {
        const page = body(x).replace(/<ul class="sx-run">.*?<\/ul>/g, '');
        const scored = page.match(/<span class="sx-num font-semibold">\d+–\d+<\/span>/g)?.length ?? 0;
        const unscored = page.match(/<span class="text-ink-2">v<\/span>/g)?.length ?? 0;
        const ties = page.match(/class="sx-tie"/g)?.length ?? 0;
        const sentences = [x.view.outcome?.final, x.view.outcome?.third].filter(Boolean).length;
        const printed = scored + unscored + ties - sentences;
        return printed === x.d.games.length ? [] : [`${printed} printed of ${x.d.games.length}`];
      }),
    ).toEqual([]);
  });

  it('of a pool with a table is under it, and no other is', () => {
    expect(
      broken(({ d, view }) =>
        view.pools.flatMap((p, n) => {
          const own = d.games.flatMap((g, i) => (g.stage === 'pool' && g.pool === d.pools[n]!.name ? [i] : []));
          const listed = p.games.map((g) => Number(g.key)).sort((a, b) => a - b);
          return listed.join() === own.join() ? [] : [p.name];
        }),
      ),
    ).toEqual([]);
  });

  it('is in both its teams’ runs, in the order played, with the team’s own goals first', () => {
    expect(
      broken(({ d, view }) =>
        runs(view).flatMap(({ team, run }) => {
          const wrong: string[] = [];
          const own = d.games.flatMap((g, i) => (g.sides.some((s) => s.team === team) ? [i] : []));
          const listed = run.map((g) => Number(g.key));
          if ([...listed].sort((a, b) => a - b).join() !== own.join()) wrong.push(`${team} lists ${listed.length} games of ${own.length}`);
          const clock = listed.map((i) => `${d.games[i]!.date ?? ''} ${d.games[i]!.time ?? ''}`);
          if (clock.some((t, i) => i > 0 && t < clock[i - 1]!)) wrong.push(`${team}'s games are out of order`);
          for (const g of run) {
            const game = d.games[Number(g.key)]!;
            const side = game.sides[0].team === team ? 0 : 1;
            if (g.score !== (game.score ? `${game.score[side]}–${game.score[1 - side]}` : null)) wrong.push(`${team}: ${g.score}`);
          }
          return wrong;
        }),
      ),
    ).toEqual([]);
  });

  it('is named by what it was, never by TourneyMachine’s number for it', () => {
    expect(
      broken(({ view }) => {
        const names = [...lines(view).map((g) => g.label), ...runs(view).flatMap((t) => t.run.map((g) => g.label)), ...view.after.map((g) => g.heading)];
        return names.filter((n) => n !== null && (n.trim() === '' || /\b[A-Z]\d+\b|^\d+$/.test(n))).map(String);
      }),
    ).toEqual([]);
    // One game after the pools for each pair of places: named by the places that met.
    expect(at('nitq-collegeville-2025/u16-girls').view.after.map((g) => g.heading)).toEqual(['1st v 1st', '2nd v 3rd', '4th v 4th']);
  });

  it('between two pools says whether their tables count it, as their figures say', () => {
    const tableOf = (d: PastDivision, team: string | null) => d.pools.flatMap((p) => p.rows.map((row) => ({ p, row }))).find(({ row }) => row.team === team);
    const headings = new Set<string | null>();
    expect(
      broken(({ d, view }) =>
        view.between.flatMap((group) => {
          headings.add(group.heading);
          return group.games.flatMap((line) => {
            const sides = d.games[Number(line.key)]!.sides.map((s) => {
              const at = tableOf(d, s.team);
              if (!at || at.row.w === null || at.row.l === null) return 'unknown';
              const scored = (g: PastGame) => g.score !== null && g.sides.some((x) => x.team === s.team);
              const inPool = d.games.filter((g) => g.stage === 'pool' && g.pool === at.p.name && scored(g)).length;
              const n = at.row.w + at.row.l + (at.row.t ?? 0);
              return n === inPool ? 'not counted' : n > inPool ? 'counted' : 'unknown';
            });
            if (group.heading === 'Counted in neither pool’s table') return sides.every((s) => s === 'not counted') ? [] : [`game ${line.key}: ${sides}`];
            if (group.heading === 'Counted in both pools’ tables') return sides.every((s) => s === 'counted') ? [] : [`game ${line.key}: ${sides}`];
            return group.heading === null ? [] : [`${group.heading}`];
          });
        }),
      ),
    ).toEqual([]);
    expect([...headings]).toEqual(expect.arrayContaining(['Counted in neither pool’s table', 'Counted in both pools’ tables']));
  });
});

describe('a division with no pools', () => {
  it('is not said to have any (a league’s, DESIGN §68.3)', () => {
    const none = (d: PastDivision) => d.pools.length === 0 && !d.games.some((g) => g.stage === 'pool' || g.pool);
    expect(archived.filter((x) => none(x.d)).length).toBeGreaterThan(10);
    expect(broken((x) => (none(x.d) ? (ownWords(x).match(/.{0,30}\bpools?\b.{0,10}/gi) ?? []) : []))).toEqual([]);
  });
});

describe('who won', () => {
  it('is said only where the source states first place, of the team it states', () => {
    expect(
      broken(({ d, view }) => {
        const champion = view.outcome?.champion ?? null;
        const stated = statedChampion(d);
        const wrong = (champion ? champion.anchor.slice(2) : null) === stated ? [] : [`says ${champion?.team.name ?? 'nobody'}, the source ${stated ?? 'nobody'}`];
        const final = view.outcome?.final;
        if (champion && final?.decided && final.sides[0].name !== champion.team.name) wrong.push('the final’s winner is not the champion');
        return wrong;
      }),
    ).toEqual([]);
  });

  it('is on an edition’s page by the same rule', () => {
    const wrong = archiveEditions().flatMap(({ file: e }) =>
      buildEditionView(e).divisions.flatMap((row, i) => {
        const stated = statedChampion(e.divisions[i]!);
        const name = e.divisions[i]!.teams.find((t) => t.key === stated)?.name ?? null;
        return (row.outcome?.champion?.team.name ?? null) === name ? [] : [`${e.id}/${row.slug}`];
      }),
    );
    expect(wrong).toEqual([]);
  });

  it('heads the page “How <the champion> won”, and no other page says “Champion”', () => {
    expect(
      broken((x) => {
        const text = ownWords(x);
        const key = statedChampion(x.d);
        if (key) {
          const name = x.d.teams.find((t) => t.key === key)!.name;
          const own = name.replaceAll('&', '&amp;');
          // No game of its own to show: only that it won.
          const words = x.d.games.length > 0 ? `<h2>How ${own} won</h2>` : `<h2>Winner</h2> <p>${own} won.</p>`;
          return text.includes(textOf(words).trim()) ? [] : [`does not say how ${name} won`];
        }
        const said = text.replaceAll('No champion is named', '').match(/.{0,30}(\bchampions?\b|\bHow \S.{0,40} won\b).{0,10}/gi);
        return said ?? [];
      }),
    ).toEqual([]);
  });

  it('names no champion where the source’s final is level and its first two places are left open', () => {
    // Region 6's U19 final of 2026 ended 0–0, and USA Field Hockey lists both sides first.
    const x = at('rcc-region-6-u19-2026/u19-girls');
    expect(x.view.outcome).toMatchObject({ champion: null, final: { decided: false, score: '0–0', how: 'Level, no winner posted' } });
    expect(textOf(body(x))).toContain('No champion is named');
    const finalists = teamRows(x.view).filter((t) => t.finish === 'Played in the final');
    expect(finalists.map((t) => t.place)).toEqual([null, null]);
  });

  it('calls no team “Champion” for a final worked out from the results', () => {
    // Two semifinals and a final, whose winner is a California club's; the source states no place.
    const game = (time: string, a: string, b: string, score: [number, number]): PastGame => ({
      number: null,
      date: '2026-05-02',
      time,
      field: null,
      stage: 'bracket',
      label: null,
      pool: null,
      sides: [
        { team: a, label: a, seed: null },
        { team: b, label: b, seed: null },
      ],
      score,
      winner: score[0] > score[1] ? 0 : 1,
    });
    const team = (key: string, club: string | null = null) => ({ key, name: `Team ${key}`, club });
    const row = (key: string) => ({ team: key, w: null, l: null, t: null, pts: null, gd: null, gf: null, ga: null });
    const d: PastDivision = {
      slug: 'u16',
      name: 'U16',
      format: null,
      teams: [team('a1', 'sf-hawks'), team('a2'), team('b1'), team('b2')],
      pools: [
        { name: 'Pool A', rows: [row('a1'), row('a2')] },
        { name: 'Pool B', rows: [row('b1'), row('b2')] },
      ],
      games: [game('09:00', 'a1', 'b2', [2, 0]), game('09:00', 'b1', 'a2', [2, 0]), game('12:00', 'a1', 'b1', [1, 0])],
      placements: [],
      note: null,
    };
    const e: PastEdition = { ...at('cal-cup-2026/u14-girls').e, divisions: [d] };
    const view = buildDivisionView(e, d, () => null);
    expect(view.outcome).toMatchObject({ champion: null, final: { decided: true, score: '1–0' } });
    expect(teamRows(view).find((t) => t.key === 'a1')).toMatchObject({ place: 1, workedOut: true });
    expect(view.california.map((t) => t.name)).toEqual(['Team a1']);
    const text = textOf(renderToStaticMarkup(createElement(DivisionBody, { view })));
    expect(text).toContain('No champion is named');
    expect(text).not.toMatch(/\bChampion\b/);
  });

  it('denies a final only where the source has none', () => {
    const seen = new Set<string>();
    expect(
      broken((x) => {
        const text = ownWords(x);
        const finals = x.d.games.filter((g) => g.stage === 'final');
        // A game after the pools with no result posted may be one, but where the event has none: the file cannot say it was not played.
        const open = x.d.games.filter((g) => !['pool', 'crossover', 'league'].includes(g.stage) && g.score === null && g.winner === null && !forfeit(g));
        const says = /names no final|with no final/.exec(text)?.[0];
        if (says) seen.add(says);
        if (says && finals.length > 0) return [`"${says}", but it names ${finals.map((g) => g.label).join(', ')}`];
        if (says !== 'with no final') return [];
        // A round robin: every two teams met, each pair as often as any other.
        const met = new Map<string, number>();
        for (const g of x.d.games) met.set(g.sides.map((s) => s.team).sort().join(), (met.get(g.sides.map((s) => s.team).sort().join()) ?? 0) + 1);
        const pairs = (x.d.teams.length * (x.d.teams.length - 1)) / 2;
        return [
          ...open.map((g) => `"${says}", but ${g.sides[0].label} v ${g.sides[1].label} has no result posted`),
          ...(met.size === pairs && new Set(met.values()).size === 1 ? [] : [`"${says}", but not every two teams met as often`]),
        ];
      }),
    ).toEqual([]);
  });
});

describe('the bracket', () => {
  it('halves round by round to one final, the champion through every round it played', () => {
    const drawn = archived.filter((x) => x.view.bracket);
    expect(drawn.length).toBeGreaterThan(50);
    expect(
      broken(({ d, view }) => {
        if (!view.bracket) return [];
        const wrong: string[] = [];
        const sizes = view.bracket.map((r) => r.ties.length);
        if (sizes.at(-1) !== 1) wrong.push(`ends on ${sizes.at(-1)} games`);
        sizes.slice(0, -1).forEach((n, i) => {
          const full = 2 ** (sizes.length - 1 - i);
          // A round with fewer games than places names the teams that came past it.
          if (n > full || (n < full && !view.bracket![i]!.byes && i > 0)) wrong.push(`${view.bracket![i]!.name} has ${n} games`);
        });
        const names = view.bracket.map((r) => r.name);
        if (names.at(-1) !== 'Final' || new Set(names).size !== names.length) wrong.push(names.join(', '));
        const champion = d.teams.find((t) => t.key === statedChampion(d))?.name;
        const final = view.bracket.at(-1)!.ties[0]!;
        if (champion && final.lines.find((l) => l.result === 'won')?.name !== champion) wrong.push('its final’s winner is not the champion');
        return wrong;
      }),
    ).toEqual([]);
  });

  it('says how the division was played only where the results fit the sentence', () => {
    const said = archived.filter((x) => x.view.format.length > 1);
    expect(said.length).toBeGreaterThan(10);
    expect(
      broken(({ d, view }) => {
        const top = /^The top (\w+) in each pool played/.exec(view.format[1] ?? '')?.[1];
        const n = { two: 2, three: 3, four: 4 }[top ?? ''] ?? (/^Each pool’s winner played/.test(view.format[1] ?? '') ? 1 : null);
        if (n === null) return [];
        const inBracket = new Set(tieKeys(view).flatMap((k) => d.games[Number(k)]!.sides.map((s) => s.team)));
        const entrants = d.pools.flatMap((p) => p.rows.slice(0, n).map((r) => r.team));
        return entrants.length === inBracket.size && entrants.every((t) => inBracket.has(t)) ? [] : [view.format[1]!];
      }),
    ).toEqual([]);
  });

  it('names as a bye only a team the file has an earlier game of', () => {
    // Without one, how the team came to the round is not known: its games are missing, not skipped.
    expect(
      broken(({ d, view }) =>
        (view.bracket ?? []).flatMap((round, i) => {
          if (!round.byes) return [];
          const here = new Set(round.ties.flatMap((t) => d.games[Number(t.key)]!.sides.map((s) => s.team)));
          const next = view.bracket![i + 1]!.ties.map((t) => d.games[Number(t.key)]!);
          return next.flatMap((g) =>
            g.sides.flatMap((s) => (here.has(s.team) || d.games.some((x) => x !== g && (x.date ?? '') <= (g.date ?? '') && x.sides.some((y) => y.team === s.team)) ? [] : [s.label])),
          );
        }),
      ),
    ).toEqual([]);
  });
});

describe('an event with no title game (the National Hockey Festival, a qualifier)', () => {
  const played = archived.filter((x) => untitled(x.e));

  it('has no bracket, no final and no game or finish named as one', () => {
    expect(played.length).toBeGreaterThan(40);
    const title = /\b(?:final|semifinal|quarterfinal|champion|bracket|round of \d+)\b/i;
    for (const { id, view } of played) {
      expect([view.bracket, view.outcome, view.placing], id).toEqual([null, null, null]);
      const words = [
        view.teams?.heading ?? null,
        ...view.after.map((g) => g.heading),
        ...lines(view).map((g) => g.label),
        ...teamRows(view).flatMap((t) => [t.finish, ...t.run.map((g) => g.label)]),
      ];
      expect(words.filter((w) => w !== null && title.test(w)), id).toEqual([]);
      expect(teamRows(view).filter((t) => t.place !== null), id).toEqual([]);
    }
  });

  it('prints none of those words on its pages, but where it quotes its sources', async () => {
    const pages = played.map((x) => ownWords(x));
    for (const { series, edition } of archiveEditions().filter((x) => untitled(x.file) && x.file.divisions.length > 1)) {
      const html = renderToStaticMarkup(await EditionRoute(params({ series, edition })));
      // "About these results" has the organizer's own sentences.
      pages.push(textOf(html.slice(0, html.indexOf('aria-labelledby="about"'))));
    }
    const said = pages.flatMap((text) => text.match(/[^.]{0,40}\b(?:(?:semi|quarter)-?)?(?:finals?|champions?|brackets?)\b[^.]*\./gi) ?? []);
    expect([...new Set(said.map((w) => w.trim()))]).toEqual([]);
  });
});

describe('a level game', () => {
  it('of a pool is a tie: no shoot-out, and nobody went through', () => {
    expect(
      broken(({ e, d, view }) => {
        const own = new Set(d.games.flatMap((g, i) => ((g.stage === 'pool' || g.stage === 'league') && !unposted(e, g) ? [`${i}`] : [])));
        const said = lines(view).filter((g) => own.has(g.key));
        const listed = runs(view).flatMap((t) => t.run.filter((g) => own.has(g.key)));
        return [
          ...said.filter((g) => g.how !== null && g.how !== 'Forfeit').map((g) => `game ${g.key}: ${g.how}`),
          ...said.filter((g) => level(d.games[Number(g.key)]!) && g.decided).map((g) => `game ${g.key} has a winner`),
          ...listed.filter((g) => g.note !== null && g.note !== 'forfeit').map((g) => `game ${g.key}: ${g.note}`),
        ];
      }),
    ).toEqual([]);
    expect(broken((x) => (/went through/i.test(ownWords(x)) ? ['went through'] : []))).toEqual([]);
  });

  it('after the pools names a shoot-out’s winner only where the source does, and says when nobody is known to have won', () => {
    const seen = new Set<string | null>();
    expect(
      broken(({ e, d, view }) => {
        const nameOf = (team: string | null) => d.teams.find((t) => t.key === team)?.name ?? null;
        const cells = (view.bracket ?? []).flatMap((r) => [...r.ties, ...(r.extra ?? []).flatMap((x) => x.ties)]);
        const said = [
          ...lines(view).map((g) => ({ key: g.key, how: g.how, winner: g.decided ? g.sides[0].name : null })),
          ...cells.map((t) => ({ key: t.key, how: t.note ?? null, winner: t.lines.find((l) => l.result === 'won')?.name ?? null })),
        ];
        return said.flatMap(({ key, how, winner }) => {
          const g = d.games[Number(key)]!;
          if (unposted(e, g)) return how === 'No score posted' && winner === null ? [] : [`game ${key}, no score: ${how}`];
          if (!level(g)) return how === null || how === 'Forfeit' ? [] : [`game ${key}, not level: ${how}`];
          if (g.stage === 'pool' || g.stage === 'league') return [];
          seen.add(how as string | null);
          const named = g.winner === null ? null : g.sides[g.winner].team;
          if (named !== null) return how === 'Won on a shoot-out' && winner === nameOf(named) ? [] : [`game ${key}: ${how}`];
          // One of a round robin for places, whose every team meets every other: a level one is a tie.
          const opponents = g.sides.map((s) => d.games.flatMap((x) => (x !== g && x.stage === 'placement' && x.sides.some((y) => y.team === s.team) ? [x.sides.find((y) => y.team !== s.team)!.team] : [])));
          if (g.stage === 'placement' && opponents[0]!.some((t) => opponents[1]!.includes(t))) return how === null && winner === null ? [] : [`game ${key}: ${how}, ${winner}`];
          if (winner === null) return how === 'Level, no winner posted' || (how === null && !['bracket', 'final', 'placement'].includes(g.stage)) ? [] : [`game ${key}: ${how}`];
          // Nobody posted the winner: a side that played on, or a final place the source states, says who it was.
          const place = (team: string | null) => d.placements.find((p) => p.team === team)?.place;
          const [a, b] = [place(g.sides[0].team), place(g.sides[1].team)];
          const later = d.games.some((x) => `${x.date} ${x.time}` > `${g.date} ${g.time}` && x.sides.some((s) => g.sides.some((y) => y.team === s.team)));
          const higher = a === undefined || b === undefined ? null : nameOf(g.sides[a < b ? 0 : 1].team);
          return how === 'Level, won the tie-break' && (higher === null ? later : higher === winner) ? [] : [`game ${key}: ${how}, ${winner}`];
        });
      }),
    ).toEqual([]);
    expect([...seen]).toEqual(expect.arrayContaining(['Won on a shoot-out', 'Level, won the tie-break', 'Level, no winner posted']));
  });

  it('counts as a tie in a record, which counts every game with a score', () => {
    expect(
      broken(({ d, view }) =>
        runs(view).flatMap(({ team, record, run }) => {
          const tally = { W: 0, L: 0, T: 0 };
          for (const g of d.games) {
            const side = g.sides.findIndex((s) => s.team === team);
            if (side < 0 || g.score === null) continue;
            const goals = g.score[side]! - g.score[1 - side]!;
            tally[goals > 0 ? 'W' : goals < 0 ? 'L' : 'T'] += 1;
          }
          const wrong: string[] = [];
          const words = `${tally.W}-${tally.L}-${tally.T}`;
          if (record !== (words === '0-0-0' ? null : words)) wrong.push(`${team} is ${record}, not ${words}`);
          // The chips beside the team's games add up to its record.
          const chips = (kind: string) => run.filter((g) => g.score !== null && g.chip === kind).length;
          if (['W', 'L', 'T'].map(chips).join('-') !== words) wrong.push(`${team}'s chips`);
          return wrong;
        }),
      ),
    ).toEqual([]);
  });
});

describe('the teams', () => {
  it('are all listed, each by its stated place, and by a worked-out one only with its mark', () => {
    expect(
      broken((x) => {
        const { d, view } = x;
        const rows = teamRows(view);
        if (!view.teams) return d.games.every((g) => g.stage === 'pool') && d.teams.every((t) => d.pools.some((p) => p.rows.some((r) => r.team === t.key)) || (d.teams.length === 1 && t.key === statedChampion(d))) ? [] : ['has no list of teams'];
        const wrong: string[] = [];
        if (rows.map((t) => t.key).sort().join() !== d.teams.map((t) => t.key).sort().join()) wrong.push('leaves a team out');
        for (const t of rows) {
          const stated = d.placements.find((p) => p.team === t.key)?.place ?? null;
          if (stated !== null && (t.place !== stated || t.workedOut)) wrong.push(`${t.key} is ${t.place}, stated ${stated}`);
          if (stated === null && t.place !== null && !t.workedOut) wrong.push(`${t.key}'s place is not marked as worked out`);
          if (t.place !== null && d.placements.some((p) => p.place === t.place && p.team !== t.key) && stated === null) wrong.push(`${t.key} is given a place the source gives another`);
        }
        const places = view.teams.rows.flatMap((t) => (t.place === null ? [] : [t.place]));
        if (places.some((p, i) => i > 0 && p < places[i - 1]!)) wrong.push('is out of order');
        if (rows.some((t) => t.workedOut) !== (view.teams.note !== null)) wrong.push('does not explain its marks');
        return wrong;
      }),
    ).toEqual([]);
  });

  it('each have one anchor, no id is on a page twice, and every link within a page has its target', () => {
    expect(
      broken((x) => {
        const html = body(x);
        const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]!);
        const targets = [...html.matchAll(/ href="#([^"]+)"/g)].map((m) => m[1]!);
        return [
          ...new Set(ids.filter((id, i) => ids.indexOf(id) !== i).map((id) => `#${id} twice`)),
          ...x.d.teams.filter((t) => !ids.includes(`t-${t.key}`)).map((t) => `#t-${t.key} missing`),
          ...new Set(targets.filter((id) => !ids.includes(id)).map((id) => `a link to #${id}`)),
        ];
      }),
    ).toEqual([]);
  });

  it('finish where the last game they played left them, when no place is stated', () => {
    // Out in a round of the bracket; a pool place with the one game after it; a pool place alone.
    const finish = (id: string, key: string) => teamRows(at(id).view).find((t) => t.key === key)!;
    expect(finish('cal-cup-2025/u19-women', 'htc-ca-burritos')).toMatchObject({ place: null, finish: 'Lost in the semifinals' });
    expect(finish('national-hockey-festival-2025/u14-co-ed', 'hayward-hawks-u14').finish).toBe('1st in Pool F, won the 1st v 2nd crossover');
    expect(finish('nit-u14-2026/wave-2', 'sf-hawks-u14-coed').finish).toBe('6th in Pool QQ');
  });
});

describe('the words', () => {
  it('name every division by its age as the live events do, no two of an edition alike', () => {
    for (const { file: e } of archiveEditions()) {
      const names = e.divisions.map((d) => divisionWords(d.name));
      expect(new Set(names).size, e.id).toBe(names.length);
      for (const n of names) expect(n, e.id).not.toMatch(/U-\d|GIRLS|COED|Co-ed|Division$|RCC$/);
    }
    expect(['U-14 Girls 11v11', 'Girls U-14', 'U14 7v7 GIRLS Team Division', 'Co-Ed U-10', 'Adults Women', 'OPEN DIVISION', 'U10 (7v7)', 'U14 Division', 'OPEN', 'U14 - C', 'U19- F'].map(divisionWords)).toEqual([
      'U14 Girls 11v11',
      'U14 Girls',
      'U14 7v7 Girls',
      'U10 Co-Ed',
      'Women',
      'Open',
      'U10 7v7',
      'U14',
      'Open',
      'U14 C',
      'U19 F',
    ]);
    expect(['U-16 Girls', 'U16 Boys', 'U-14 Girls 7v7'].map(ageWords)).toEqual(['U16', 'U16 Boys', 'U14 Girls 7v7']);
  });

  it('name a round by the games it has, and one some teams came past “First round”', () => {
    const full = { rounds: [Array.from({ length: 16 }, (_, game) => ({ game, winner: 0 as const })), [], [], [], []] };
    expect([0, 1, 2].map((r) => roundHeading(r, null))).toEqual(['Final', 'Semifinals', 'Quarterfinals']);
    expect(roundHeading(4, full)).toBe('Round of 32');
    expect(roundHeading(4, { rounds: [[{ game: 0, winner: 0 }, null], [], [], [], []] })).toBe('First round');
    expect([spanName([5, 6]), spanName([9, 16])]).toEqual(['5th-place game', '9th to 16th place']);
  });

  it('put a game’s winner first with its goals first, and leave out the venue every field opens with', () => {
    const [a, b] = ['Team a', 'Team b'].map((name) => ({ name, href: null, california: false }));
    const game = { ...at('cal-cup-2026/u14-girls').d.games[0]!, date: '2026-06-26', time: '14:30', field: 'Regional Center - Field 4', label: null, score: [1, 3] as [number, number], winner: 1 as const };
    const venue = sharedVenue([game, { field: 'Regional Center - Field 1' }, { field: null }]);
    expect(resultLine({ key: '0', label: null, game, winner: 1, knockout: true, past: true, venue, name: (side) => (side === 0 ? a! : b!) })).toMatchObject({
      sides: [b, a],
      decided: true,
      score: '3–1',
      how: null,
      where: 'Fri Jun 26, 2:30 PM · Field 4',
    });
    expect(sharedVenue([game, { field: 'North Park - Field 1' }])).toBe('');
    expect(['00:05', '12:00', '13:09'].map(clockWords)).toEqual(['12:05 AM', '12:00 PM', '1:09 PM']);
  });
});

describe('the National Club Championship 2026, U14 Girls', () => {
  const x = at('ncc-2026/u14-girls');
  const { view } = x;

  it('opens with the final’s result and the champion’s six games, each round named', () => {
    const { champion, final, third } = view.outcome!;
    expect(champion).toMatchObject({ team: { name: 'WC Eagles' }, record: '6-0-0' });
    expect(final).toMatchObject({ decided: true, score: '7–0', sides: [{ name: 'WC Eagles' }, { name: 'Texas Pride' }] });
    expect(third).toMatchObject({ decided: true, score: '1–0', sides: [{ name: 'AGH' }, { name: 'Mayhem' }] });
    expect(champion!.run.map((g) => `${g.label} ${g.chip} ${g.score} ${g.opponent.name}`)).toEqual([
      'Pool game W 18–0 Charlotte Ambush',
      'Pool game W 10–0 H2O',
      'Round of 16 W 7–0 Spirit of USA',
      'Quarterfinal W 6–1 IFHCK',
      'Semifinal W 5–0 AGH',
      'Final W 7–0 Texas Pride',
    ]);
    expect(view.format).toEqual([
      'Eight pools of three.',
      'The top two in each pool played a knockout for 1st to 16th place.',
      'The third-placed teams played for 17th to 24th.',
    ]);
    expect(textOf(body(x)).trim()).toMatch(/^How WC Eagles won 6-0-0 WC Eagles 7–0 Texas Pride in the final\. For 3rd place: AGH 1–0 Mayhem ?\./);
  });

  it('draws the bracket from the round of 16, with the 3rd-place game beside the final it opens on', () => {
    expect(view.bracket!.map((r) => [r.name, r.ties.length])).toEqual([
      ['Round of 16', 8],
      ['Quarterfinals', 4],
      ['Semifinals', 2],
      ['Final', 1],
    ]);
    expect(currentRound(view.bracket!)).toBe(3);
    expect(view.bracket!.at(-1)!.extra!.map((g) => [g.name, g.ties[0]!.lines.map((l) => l.name)])).toEqual([['Third place', ['AGH', 'Mayhem']]]);
    expect(view.placing!.heading).toBe('Games for 5th to 24th place');
    expect(view.placing!.games).toHaveLength(x.d.games.length - 24 - 16);
    expect(textOf(body(x))).toContain('are worked out from who played whom');
  });

  it('lists the 24 final places, and a team’s row opens on its games at its anchor', () => {
    expect(view.teams!.heading).toBe('Final places');
    expect(view.teams!.rows.map((t) => t.place)).toEqual(Array.from({ length: 24 }, (_, i) => i + 1));
    const html = body(x);
    const row = html.slice(html.indexOf('<li id="t-texas-pride"'), html.indexOf('<li id="t-agh"'));
    expect(row).toMatch(/^<li id="t-texas-pride" data-open-at-hash=""/);
    expect(row).toContain('<details');
    expect(textOf(row)).toMatch(/2 Texas Pride 5-1-0 6 games/);
    expect(row.match(/<li>/g)).toHaveLength(6);
    // The champion's games, and its anchor, are at the top.
    expect(html).toMatch(/<section aria-labelledby="won" id="t-wc-eagles"/);
    expect(html).toContain('<a href="#t-wc-eagles" class="sx-action">How they won</a>');
  });
});

describe('a division whose source states only part of it', () => {
  it('prints a forfeit’s winner without a score, and counts it in no record', () => {
    const x = at('jpol-2025/u16-region-6-new-jersey');
    const given = lines(x.view).filter((g) => forfeit(x.d.games[Number(g.key)]!));
    expect(given.length).toBeGreaterThan(0);
    for (const g of given) expect(g).toMatchObject({ decided: true, score: null, how: 'Forfeit' });
    const row = teamRows(x.view).find((t) => t.key === 'new-heights')!;
    expect(row).toMatchObject({ record: '3-4-0', place: 4 });
    expect(row.run.filter((g) => g.note === 'forfeit')).toHaveLength(1);
  });

  it('puts the source’s places beside the round a team without one went out in', () => {
    const x = at('cal-cup-2025/u19-women');
    expect(teamRows(x.view).slice(0, 3).map((t) => [t.place === null ? null : ordinal(t.place), t.finish])).toEqual([
      ['1st', null],
      ['2nd', null],
      [null, 'Lost in the semifinals'],
    ]);
  });

  it('says a season read while it is played is under way, and lists its games to come', () => {
    const open = archived.filter(({ e, d }) => e.capturedOn <= (e.end ?? e.start) && d.games.some((g) => g.score === null && g.winner === null && !forfeit(g)));
    for (const x of open) {
      const text = textOf(body(x));
      if (!x.view.outcome) expect(text, x.id).toContain('The season is under way: the scores posted by');
      expect(text, x.id).not.toContain('No final was played');
      const ahead = lines(x.view).filter((g) => g.score === null && g.how === null);
      expect(ahead.every((g) => !g.decided), x.id).toBe(true);
    }
  });
});
