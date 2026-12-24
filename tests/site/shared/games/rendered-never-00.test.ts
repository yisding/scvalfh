/**
 * DESIGN §10.9(e) at ROUTE level: "no rendered route emits 0-0 for a non-final game".
 *
 * tests/site/shared/games/render-score.test.ts already walks the §5.2 table at helper level. This file closes
 * the other half by rendering the real components a route is built from, over the real snapshot,
 * with `react-dom/server` — no browser, no `next build`. Four page stages each verified this from
 * a scratchpad script and asked for it to be committed (see scratchpad/notes/page-{home,teams,
 * schedule,game}.md); this is that test.
 *
 * Since the 2026-11-12 refresh (DESIGN §33) a game with no score renders NO score cell at all (the
 * two en dashes are gone with the old row), which makes the first direction stricter, not looser.
 *
 * It asserts the rule in BOTH directions, which is the only way it means anything: a non-final
 * game renders no numeric score anywhere, AND a genuine 0-0 final still renders two zeros. A
 * component that suppressed every zero would pass the first assertion and be wrong.
 *
 * Multi-league (SPEC §10.4, §13.6): every walk covers every configured league. The rule runs twice.
 * Over the bundled data/field-hockey/snapshot.json (replaced twice a day by the data cron) it asserts
 * per-game INVARIANTS only — loops that pass trivially when a set is empty, because a day with no
 * score-pending game (every score entered, or backfilled by D2 rule 3) or no 0-0 final is a normal day.
 * The two-direction PROOF — that the sets exist and the rule bites on them — runs over the offline
 * all-2026-10-02 corpus, which has score-pending games, scheduled games and 0-0 finals (src/store/season/
 * is re-imported after SCVAL_SNAPSHOT points at it). Every assertion message names the module
 * that produced the value.
 */

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { buildGameViewOf } from '../../../../src/site/features/game/game-view';
import { gameDescription, gameKicker, gameTitle } from '../../../../src/site/features/game/game-sentences';
import { GameLogRow } from '../../../../src/site/shared/games/GameLogRow';
import { GameRow } from '../../../../src/site/shared/games/GameRow';
import { getGames } from '../../../../src/store/season/games';
import { getLeagueSummaries } from '../../../../src/store/season/leagues';
import { getTeamBySlug } from '../../../../src/catalog/teams/teams';
import type { Game } from '../../../../src/model/game';
import { corpusSnapshotPath, type CorpusName } from '../../../support/helpers';
import { importSeason } from '../../../support/season';

interface Rendered {
  games: Game[];
  buildGameViewOf: typeof buildGameViewOf;
  gameTitle: typeof gameTitle;
  gameDescription: typeof gameDescription;
  gameKicker: typeof gameKicker;
  GameRow: typeof GameRow;
  GameLogRow: typeof GameLogRow;
}

const live: Rendered = {
  games: getGames(),
  buildGameViewOf,
  gameTitle,
  gameDescription,
  gameKicker,
  GameRow,
  GameLogRow,
};

/** Every score glyph in the markup, with the size class it was rendered at. */
function scoreGlyphs(html: string): string[] {
  return [
    ...html.matchAll(
      /class="sx-num [^"]*text-(?:score|meta|\[2rem\])[^"]*"><span(?: aria-hidden="true")?>([^<]{1,4})<\/span>/g,
    ),
  ].map((m) => m[1]);
}

function textOf(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x2013;|&ndash;/g, '–')
    .replace(/\s+/g, ' ');
}

/** A score-like pair; a W-L-T record (0-4-0) is three groups, so the lookarounds exclude it. */
const SCORE_PAIR = /(?<![\d-])\d{1,2}\s*[–-]\s*\d{1,2}(?![\d-])/;

/**
 * The never-0-0 rule over one snapshot. `proof` adds the existence checks that make the rule mean
 * something (a non-final, a score-pending game and a 0-0 final are all present); it is set only for
 * the fixed corpus, never for the live snapshot.
 */
function defineRule(name: string, get: () => Rendered, proof: boolean) {
  const sets = () => {
    const r = get();
    const finals = r.games.filter((g) => g.status === 'final');
    return {
      r,
      nonFinal: r.games.filter((g) => g.status !== 'final'),
      pending: r.games.filter((g) => g.status === 'score-pending'),
      finals,
      goalless: finals.filter((g) => g.home.score === 0 && g.away.score === 0),
    };
  };
  const renderAllVariants = (r: Rendered, game: Game): string =>
    [
      renderToStaticMarkup(createElement(r.GameRow, { game })),
      renderToStaticMarkup(createElement(r.GameLogRow, { game })),
    ].join('\n');

  describe(`${name}: a non-final game never renders a score`, () => {
    if (proof) {
      it('has non-final and score-pending games to check', () => {
        expect(sets().nonFinal.length).toBeGreaterThan(0);
        expect(sets().pending.length).toBeGreaterThan(0);
      });
    }

    it('renders no numeric score glyph in any GameRow variant', () => {
      const { r, nonFinal } = sets();
      const offenders: string[] = [];
      for (const game of nonFinal) {
        for (const glyph of scoreGlyphs(renderAllVariants(r, game))) {
          if (/^\d/.test(glyph)) {
            offenders.push(`${game.dateKey} ${game.away.name} at ${game.home.name}: "${glyph}"`);
          }
        }
      }
      expect(offenders).toEqual([]);
    });

    it('renders no digit-dash-digit pair in the visible text', () => {
      const { r, nonFinal } = sets();
      const offenders: string[] = [];
      for (const game of nonFinal) {
        const text = textOf(renderAllVariants(r, game));
        const hit = text.match(SCORE_PAIR);
        if (hit) offenders.push(`${game.contestId} ${game.status}: ${hit[0]} in "${text.slice(0, 120)}"`);
      }
      expect(offenders).toEqual([]);
    });

    it('gives every score-pending game NO score cell and the words: not zeros, and not dashes either', () => {
      // DESIGN §33: the score column holds scores and nothing else, so a game with no score has no
      // cell at all (the two en dashes are gone). What it says instead: "No score" in the status
      // slot, and "score not reported" in the row link's name.
      const { r, pending } = sets();
      for (const game of pending) {
        const html = renderToStaticMarkup(createElement(r.GameRow, { game }));
        expect(scoreGlyphs(html)).toEqual([]);
        expect(html).not.toContain('sx-game-score');
        expect(textOf(html)).toContain('No score');
        expect(html).toMatch(/aria-label="[^"]*score not reported/);
        expect(textOf(html)).not.toMatch(/[–—]/);
      }
    });

    it('keeps the rule in the <title>, the description and the kicker of every game page', () => {
      const { r, nonFinal } = sets();
      const offenders: string[] = [];
      for (const game of nonFinal) {
        const model = r.buildGameViewOf(game.contestId);
        expect(model).toBeDefined();
        for (const line of [r.gameTitle(model!), r.gameDescription(model!), r.gameKicker(model!)]) {
          if (SCORE_PAIR.test(line)) offenders.push(`${game.contestId}: ${line}`);
        }
      }
      expect(offenders).toEqual([]);
    });
  });

  describe(`${name}: a real zero is still a zero`, () => {
    if (proof) {
      it('has a genuine 0-0 final to check', () => {
        expect(sets().goalless.length).toBeGreaterThan(0);
      });
    }

    it('renders both zeros of every genuine 0-0 final', () => {
      const { r, goalless } = sets();
      for (const game of goalless) {
        const html = renderToStaticMarkup(createElement(r.GameRow, { game }));
        expect(scoreGlyphs(html)).toEqual(['0', '0']);
        expect(html).not.toContain('score not reported');
      }
    });

    it('renders the real score of every final', () => {
      const { r, finals } = sets();
      for (const game of finals) {
        const glyphs = scoreGlyphs(renderToStaticMarkup(createElement(r.GameRow, { game })));
        expect(glyphs).toEqual([String(game.away.score), String(game.home.score)]);
      }
    });
  });
}

defineRule('bundled snapshot (invariants)', () => live, false);

/**
 * The rule over one offline corpus, with src/store/season/ re-imported after SCVAL_SNAPSHOT points at it.
 * `proof` is set for the corpus that holds a score-pending game and a 0-0 final.
 */
function defineCorpus(title: string, corpusName: CorpusName, proof: boolean) {
  describe(title, () => {
    const priorEnv = process.env.SCVAL_SNAPSHOT;
    let corpus: Rendered | undefined;

    beforeAll(async () => {
      process.env.SCVAL_SNAPSHOT = corpusSnapshotPath(corpusName);
      vi.resetModules();
      const data = await importSeason();
      const model = await import('../../../../src/site/features/game/game-view');
      const sentences = await import('../../../../src/site/features/game/game-sentences');
      const row = await import('../../../../src/site/shared/games/GameRow');
      const log = await import('../../../../src/site/shared/games/GameLogRow');
      corpus = {
        games: data.getGames(),
        buildGameViewOf: model.buildGameViewOf,
        gameTitle: sentences.gameTitle,
        gameDescription: sentences.gameDescription,
        gameKicker: sentences.gameKicker,
        GameRow: row.GameRow,
        GameLogRow: log.GameLogRow,
      };
    }, 600_000);

    afterAll(() => {
      if (priorEnv === undefined) delete process.env.SCVAL_SNAPSHOT;
      else process.env.SCVAL_SNAPSHOT = priorEnv;
      vi.resetModules();
    });

    defineRule(`corpus ${corpusName}`, () => corpus!, proof);
  });
}

defineCorpus('offline corpus (proof)', 'all-2026-10-02', true);

const games = live.games;
const finals = games.filter((g) => g.status === 'final');

describe('every league, rendered', () => {
  it('walks games of every configured league', () => {
    for (const league of getLeagueSummaries()) {
      const mine = games.filter((g) =>
        [g.home.slug, g.away.slug].some((slug) => slug !== null && getTeamBySlug(slug)?.league === league.id),
      );
      expect(mine.length, `src/store/season/snapshot.ts: games with a ${league.shortName} side`).toBeGreaterThan(0);
    }
  });

  it('marks every si.com score with the † and its words, and no other score', () => {
    for (const game of finals) {
      const html = renderToStaticMarkup(createElement(GameRow, { game }));
      expect(html.includes('Score via si.com'), `src/site/shared/games/StatusLabel.tsx ${game.contestId}`).toBe(
        game.provenance.scores === 'sblive',
      );
    }
  });

  it('says a non-league game is non-league, in the note and in the row’s name; a counted game names its league', () => {
    // DESIGN §33: a league game is the default and carries no visible label; a game that does NOT
    // count is the one that is marked ("Non-league" in the note line). The row link's name says
    // the kind in words either way.
    for (const game of games) {
      const html = renderToStaticMarkup(createElement(GameRow, { game }));
      const note = /<span class="sx-game-note"[^>]*>([\s\S]*?)<\/span>/.exec(html)?.[1] ?? '';
      const label = /aria-label="([^"]*)"/.exec(html)?.[1] ?? '';
      if (game.countsFor === null && game.postseason === null) {
        expect(note, `src/site/shared/games/GameRow.tsx NL note ${game.contestId}`).toContain('Non-league');
        expect(label, `src/site/shared/games/GameRow.tsx NL name ${game.contestId}`).toContain(' Non-league.');
      } else if (game.countsFor !== null) {
        expect(label, `src/site/shared/games/GameRow.tsx league name ${game.contestId}`).toMatch(/ \S[^.]* league game\./);
        expect(note, `src/site/shared/games/GameRow.tsx league note ${game.contestId}`).not.toContain('Non-league');
      }
    }
  });

  it('under a competition’s own strip (showChips false) the row repeats neither', () => {
    for (const game of games.slice(0, 200)) {
      const html = renderToStaticMarkup(createElement(GameRow, { game, showChips: false }));
      expect(html).not.toContain('Non-league');
      expect(html).not.toContain('league game.');
    }
  });

  it('links every game through gameHref: its slug, never its id', () => {
    for (const game of games) {
      const html = renderToStaticMarkup(createElement(GameRow, { game }));
      expect(html, `src/site/shared/games/GameRow.tsx ${game.contestId}`).toContain(
        `href="/game/${game.slug}"`,
      );
    }
  });
});
