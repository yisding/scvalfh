/**
 * The name of a postseason pairing, the next game of a team in one, and its page's link, on the frozen 2026 snapshot
 * (tests/fixtures/field-hockey-2026-final) set back to Fri Oct 30 with the CCS leagues' own postseason games set by the
 * test: Archbishop Mitty 2-0 St. Ignatius in the #1 v #1 crossover (final, Thu Oct 29), Santa Clara at Los Altos in the
 * SCVAL 4th-place play-in (scheduled, Fri Oct 30), and no BVAL play-in game listed (MaxPreps had none on Oct 30). The
 * snapshot's own copies of those games, its CCS games and every game dated after Oct 30 are dropped, so the cases here
 * are the test's own. The standings are the season's final ones: Prospect is Santa Teresa #1 (the BVAL play-in's host)
 * and Willow Glen Mt. Hamilton #4 (its visitor), each alone in its seat.
 *
 * - The SCVAL play-in reads "SCVAL play-in" (chip, game page), the crossover "SCVAL crossover"
 *   (src/store/season/postseason-round-label.ts through describe-game postseasonTagOf).
 * - A team seated in a play-in MaxPreps has not listed gets that game as Next on its team page, never "no more
 *   games", even with a later game listed (the test gives Willow Glen a non-league game on Tue Nov 3); the empty
 *   state names the seeding meeting's day and the team's own played crossover.
 * - The team page's "CCS playoffs →" goes to `/playoffs#<league>-pairings` while the team has a pairing to play.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { loadSnapshot } from '../../../../src/domain/snapshot/snapshot-load';
import { game, withGames } from '../../../support/game-builder';
import { final2026SnapshotRaw, writeTempSnapshot } from '../../../support/helpers';
import { importSeason, type Season } from '../../../support/season';

type Data = Season;
type TeamView = typeof import('../../../../src/site/features/teams/team-view');
type Describe = typeof import('../../../../src/site/shared/games/describe-game') & typeof import('../../../../src/site/shared/games/game-kind');
type GameView = typeof import('../../../../src/site/features/game/game-view');

const priorEnv = process.env.SCVAL_SNAPSHOT;
let data: Data;
let teamView: TeamView;
let describeGame: Describe;
let gameView: GameView;

const PLAY_IN_ID = '0000feed-0000-4000-8000-00000000a1a1';
const CROSSOVER_ID = '0000feed-0000-4000-8000-00000000c1c1';
const LATER_ID = '0000feed-0000-4000-8000-00000000d1d1';
/** The BVAL play-in's two seats in the season's final tables: Santa Teresa #1 hosts Mt. Hamilton #4. */
const BVAL_HOST = 'Prospect';
const BVAL_VISITOR = 'willow-glen';

beforeAll(async () => {
  const base = loadSnapshot(final2026SnapshotRaw());
  const crossover = { kind: 'scval-crossover', leagueId: 'scval', via: 'config-pairing' } as const;
  const set = [
    game({ contestId: CROSSOVER_ID, home: 'mitty', away: 'st-ignatius', hs: 2, as: 0, date: '2026-10-29', league: false, postseason: crossover, official: null }),
    game({ contestId: PLAY_IN_ID, home: 'los-altos', away: 'santa-clara', date: '2026-10-30', status: 'scheduled', league: false, postseason: crossover, official: null }),
    // A non-league game AFTER the visitor's unlisted Oct 31 play-in: the play-in must still be its Next.
    game({ contestId: LATER_ID, home: BVAL_VISITOR, away: 'carmel', date: '2026-11-03', status: 'scheduled', league: false, official: null }),
  ];
  const pairs = new Set(set.map((g) => [g.home.slug, g.away.slug].sort().join('|')));
  // Back to Fri Oct 30: nothing dated after it, no BVAL play-in or CCS game, and the test's two SCVAL pairings in
  // place of the snapshot's own.
  const games = [
    ...base.games.filter(
      (g) =>
        g.dateKey <= '2026-10-30' &&
        g.postseason?.kind !== 'bval-play-in' &&
        g.postseason?.kind !== 'ccs' &&
        !(g.postseason?.kind === 'scval-crossover' && pairs.has([g.home.slug, g.away.slug].sort().join('|'))),
    ),
    ...set,
  ];
  const next = withGames(base, games, { fetchedAt: '2026-10-30T19:00:00.000Z' });
  process.env.SCVAL_SNAPSHOT = writeTempSnapshot(next, 'postseason-next');
  vi.resetModules();
  data = await importSeason();
  teamView = await import('../../../../src/site/features/teams/team-view');
  describeGame = {
    ...(await import('../../../../src/site/shared/games/describe-game')),
    ...(await import('../../../../src/site/shared/games/game-kind')),
  };
  gameView = await import('../../../../src/site/features/game/game-view');
}, 600_000);

afterAll(() => {
  if (priorEnv === undefined) delete process.env.SCVAL_SNAPSHOT;
  else process.env.SCVAL_SNAPSHOT = priorEnv;
  vi.resetModules();
});

const byId = (id: string) => data.getGames().find((g) => g.contestId === id)!;

describe('the round label of a CCS league crossover-day game', () => {
  it('the 4th-place play-in reads "SCVAL play-in"; a crossover "SCVAL crossover"', () => {
    expect(describeGame.postseasonTagOf(byId(PLAY_IN_ID)), 'game-kind postseasonTagOf').toBe('SCVAL play-in');
    expect(describeGame.describeGame(byId(PLAY_IN_ID)).postseasonTag, 'GameRow chip').toBe('SCVAL play-in');
    expect(describeGame.postseasonTagOf(byId(CROSSOVER_ID))).toBe('SCVAL crossover');
    expect(gameView.buildGameViewOf(PLAY_IN_ID)?.contextLabel, 'src/site/features/game/game-view.ts').toBe('SCVAL play-in');
    expect(gameView.buildGameViewOf(CROSSOVER_ID)?.contextLabel).toBe('SCVAL crossover');
  });
});

describe('Next for a team seated in a play-in MaxPreps has not listed', () => {
  it('the team page shows the BVAL play-in, not "no more games"', () => {
    const v = teamView.buildTeamPageView(BVAL_VISITOR)!;
    expect(v.nextCard.kind, 'src/site/features/teams/next-card.ts buildNextCard').toBe('pairing');
    if (v.nextCard.kind !== 'pairing') return;
    expect(v.nextCard.pairing).toMatchObject({
      kindLabel: 'BVAL play-in',
      purpose: 'Play-in for BVAL’s 4th automatic CCS berth',
      dateKey: '2026-10-31',
      timeLabel: '11 AM PT',
      versus: 'at',
      seats: 'Mt. Hamilton #4 at Santa Teresa #1',
      href: '/playoffs#bval-pairings',
    });
    expect(v.nextCard.dateLabel).toBe('Sat Oct 31');
    // The Santa Teresa champion.
    expect(v.nextCard.opponentName).toBe(BVAL_HOST);
  });

  it('the empty state names the seeding meeting and the team’s own played crossover', () => {
    const v = teamView.buildTeamPageView('mitty')!;
    expect(v.nextCard).toEqual({
      kind: 'none',
      heading: 'No more games on Archbishop Mitty’s published schedule.',
      body:
        'The SCVAL league season ended Wed Oct 28 and Archbishop Mitty played the SCVAL crossover Thu Oct 29. ' +
        'CCS seeds the field on Mon Nov 2; we list each CCS game as MaxPreps posts it.',
    });
    const text = JSON.stringify(v.nextCard);
    expect(text).not.toMatch(/as soon as CCS publishes the bracket/);
  });
});

describe('the team page’s CCS playoffs link', () => {
  it('goes to the pairing cards while the team has a crossover or play-in to play', () => {
    const href = (slug: string) => teamView.buildTeamPageView(slug)!.postseasonLine?.href;
    expect(href(BVAL_VISITOR)).toBe('/playoffs#bval-pairings');
    expect(href('los-altos')).toBe('/playoffs#scval-pairings');
    expect(href('santa-clara')).toBe('/playoffs#scval-pairings');
    // Mitty's crossover is final; Cupertino has no pairing.
    expect(href('mitty')).toBe('/playoffs#scval');
    expect(href('cupertino')).toBe('/playoffs#scval');
  });
});
