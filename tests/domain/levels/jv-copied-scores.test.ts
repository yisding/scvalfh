/**
 * JV scores that may be the varsity game's (src/domain/levels/jv-copied-scores.ts): a MaxPreps JV final scored exactly
 * like the same day's varsity final of the pair is withheld, another source fills it where it has the game, a score
 * many JV games end with comes back where none does, and the note says what MaxPreps had and what is shown.
 */
import { describe, expect, it } from 'vitest';

import {
  COMMON_SCORE_SHARE,
  jvCopiedScoreNote,
  restoreCommonScores,
  withholdCopiedScores,
} from '../../../src/domain/levels/jv-copied-scores';
import { getJvCopiedScoreNote, getJvCopiedScores, getJvGames } from '../../../src/store/levels/jv';
import { getSnapshot } from '../../../src/store/season/snapshot';
import { game } from '../../support/game-builder';

// A MaxPreps JV row: the builder's games are 'derived'-scored, which the rule leaves alone.
const jvOf = (g: ReturnType<typeof game>) => ({ ...g, countsFor: null, postseason: null, provenance: { ...g.provenance, scores: 'maxpreps-api' as const } });

/** Other JV finals, on a day with no varsity game: `hs`-`as` in `n` of them. */
const others = (n: number, hs: number, as: number) =>
  Array.from({ length: n }, () => jvOf(game({ home: 'fremont', away: 'saratoga', date: '2026-10-01', hs, as })));

describe('withholdCopiedScores', () => {
  const varsity = game({ home: 'los-gatos', away: 'santa-clara', date: '2026-09-15', hs: 7, as: 2 });

  it('withholds a MaxPreps JV final scored exactly like the varsity final of the pair that day', () => {
    const jv = jvOf(game({ home: 'los-gatos', away: 'santa-clara', date: '2026-09-15', hs: 7, as: 2 }));
    const { games, withheld } = withholdCopiedScores([jv], [varsity]);
    expect(games[0].status).toBe('score-pending');
    expect(games[0].home.score).toBeNull();
    expect(withheld.get(jv.contestId)).toEqual({ varsityContestId: varsity.contestId, row: jv, common: false });
  });

  it('reads the pair either way round, and leaves another score, another day and a non-MaxPreps score alone', () => {
    const swapped = jvOf(game({ home: 'santa-clara', away: 'los-gatos', date: '2026-09-15', hs: 2, as: 7 }));
    const other = jvOf(game({ home: 'los-gatos', away: 'santa-clara', date: '2026-09-15', hs: 12, as: 0 }));
    const later = jvOf(game({ home: 'los-gatos', away: 'santa-clara', date: '2026-09-16', hs: 7, as: 2 }));
    const row = jvOf(game({ home: 'los-gatos', away: 'santa-clara', date: '2026-09-15', hs: 7, as: 2 }));
    const site = { ...row, provenance: { ...row.provenance, scores: 'school-site' as const } };
    const { withheld } = withholdCopiedScores([swapped, other, later, site], [varsity]);
    expect([...withheld.keys()]).toEqual([swapped.contestId]);
  });

  it('leaves a double forfeit alone: its 0-0 is nobody’s score', () => {
    const forfeit = { home: 'los-gatos', away: 'santa-clara', date: '2026-09-15', hs: 0, as: 0, forfeit: true };
    const jv = jvOf(game(forfeit));
    const { games, withheld } = withholdCopiedScores([jv], [game(forfeit)]);
    expect(games).toEqual([jv]);
    expect(withheld.size).toBe(0);
  });

  it('leaves a score alone that a side’s own JV box score adds up to, and no other', () => {
    const jv = jvOf(game({ home: 'los-gatos', away: 'santa-clara', date: '2026-09-15', hs: 7, as: 2 }));
    const withBox = (slug: string, goals: number) =>
      withholdCopiedScores([jv], [varsity], new Map([[jv.contestId, new Map([[slug, { goals }]])]])).withheld.size;
    expect(withBox('los-gatos', 7)).toBe(0);
    expect(withBox('santa-clara', 2)).toBe(0);
    expect(withBox('los-gatos', 5)).toBe(1);
  });

  it('calls a score common by its share of MaxPreps’ other JV finals, whichever side won', () => {
    const won = game({ home: 'los-gatos', away: 'santa-clara', date: '2026-09-15', hs: 1, as: 0 });
    const jv = jvOf(won);
    const common = (same: number, rest: number) =>
      withholdCopiedScores([jv, ...others(same, 0, 1), ...others(rest, 4, 2)], [won]).withheld.get(jv.contestId)!.common;
    expect(COMMON_SCORE_SHARE).toBe(0.03);
    expect(common(3, 97)).toBe(true);
    expect(common(2, 98)).toBe(false);
    // Alone in its file, a score has no share to go by.
    expect(common(0, 0)).toBe(false);
  });
});

describe('restoreCommonScores', () => {
  const varsity = game({ home: 'los-gatos', away: 'santa-clara', date: '2026-09-15', hs: 1, as: 0 });
  const jv = jvOf(varsity);

  it('gives a common score back where no source filled it, and leaves a rare one withheld', () => {
    const commonly = withholdCopiedScores([jv, ...others(5, 1, 0)], [varsity]);
    expect(restoreCommonScores(commonly.games, commonly.withheld)[0]).toEqual(jv);
    const rarely = withholdCopiedScores([jv, ...others(5, 4, 2)], [varsity]);
    expect(restoreCommonScores(rarely.games, rarely.withheld)[0].status).toBe('score-pending');
  });

  it('leaves another source’s score', () => {
    const { withheld } = withholdCopiedScores([jv, ...others(5, 1, 0)], [varsity]);
    const filled = { ...jv, home: { ...jv.home, score: 3 }, provenance: { ...jv.provenance, scores: 'sblive' as const } };
    expect(restoreCommonScores([filled], withheld)).toEqual([filled]);
  });
});

describe('jvCopiedScoreNote', () => {
  it('says what MaxPreps had and what is shown', () => {
    const varsity = game({ home: 'los-gatos', away: 'santa-clara', date: '2026-09-15', hs: 7, as: 2 });
    const jv = jvOf(varsity);
    const { games, withheld } = withholdCopiedScores([jv], [varsity]);
    const entry = withheld.get(jv.contestId)!;
    expect(jvCopiedScoreNote(games[0], entry)).toMatch(/^MaxPreps’ JV score \(Santa Clara 2, Los Gatos 7\) .* no other source has this JV game, so it is not shown\.$/);
    expect(jvCopiedScoreNote(jv, entry)).toMatch(/Many JV games end with this score, so it is shown\.$/);
    const filled = { ...jv, home: { ...jv.home, score: 12 }, away: { ...jv.away, score: 0 }, provenance: { ...jv.provenance, scores: 'sblive' as const } };
    expect(jvCopiedScoreNote(filled, entry)).toMatch(/si\.com’s JV page has Santa Clara 0, Los Gatos 12, which is shown\.$/);
    expect(jvCopiedScoreNote({ ...jv, provenance: { ...jv.provenance, scores: 'sblive' } }, entry)).toMatch(/the same score, which is shown\.$/);
  });
});

describe('over the bundled files', () => {
  it('a listed JV final keeps a MaxPreps score that is its varsity game’s only when it is common or the JV team’s own', () => {
    const v = getSnapshot().games.filter((g) => g.status === 'final');
    const key = (g: { dateKey: string; home: { teamId: string | null; score: number | null }; away: { teamId: string | null; score: number | null } }) =>
      `${g.dateKey}|${[`${g.home.teamId}:${g.home.score}`, `${g.away.teamId}:${g.away.score}`].sort().join('|')}`;
    const varsity = new Set(v.map(key));
    const matches = getJvGames().filter((g) => g.status === 'final' && !g.isForfeit && g.provenance.scores === 'maxpreps-api' && varsity.has(key(g)));
    for (const g of matches) {
      const entry = getJvCopiedScores().get(g.contestId);
      if (entry) expect(entry.common, g.contestId).toBe(true);
    }
    for (const [id, entry] of getJvCopiedScores()) {
      const g = getJvGames().find((x) => x.contestId === id)!;
      if (g.status === 'final' && g.provenance.scores === 'maxpreps-api') expect(entry.common, id).toBe(true);
      else if (g.status !== 'final') expect(entry.common, id).toBe(false);
      expect(getJvCopiedScoreNote(g), id).toMatch(g.status === 'final' ? /shown\.$/ : /not shown\.$/);
    }
  });
});
