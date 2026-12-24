/**
 * data/broken-links.json (src/store/broken-links.ts): the committed file loads and keeps its invariants, a bad
 * file is refused at load, the rule drops a dead link and another game's link by event and shows the game's own event
 * in its place, an entry no game needs is listed, and no page's games at any level carry a link the file drops.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { SPORT_ID, SPORT_IDS } from '../../src/catalog/sports/current';
import {
  brokenLinksOf,
  loadBrokenLinks,
  streamEventOf,
  ticketEventOf,
  unusedBrokenLinks,
  withWorkingLinks,
  type BrokenLinksFile,
  type SportLinks,
} from '../../src/domain/links/broken-links';
import type { Game } from '../../src/model/game';
import { getFreshmanGames } from '../../src/store/levels/freshman';
import { getJvGames } from '../../src/store/levels/jv';
import { getBrokenLinks } from '../../src/store/broken-links';
import { snapshot } from '../../src/store/season/snapshot';
import { REPO } from '../support/helpers';

const committed = (): BrokenLinksFile => JSON.parse(readFileSync(path.join(REPO, 'data/broken-links.json'), 'utf8')) as BrokenLinksFile;

const stream = (event: string) => `https://www.nfhsnetwork.com/events/a-school-town-ca/${event}?maxpreps=1&utm_medium=referral`;
const ticket = (event: string) => `https://gofan.co/event/${event}?utm_source=maxpreps`;
const DAY = '2026-12-24';

const LINKS: SportLinks = {
  dead: { streams: { [DAY]: ['gam0dead1', 'gam0dead2'] }, tickets: { [DAY]: ['1001', '1002'] } },
  otherGame: [
    { contestId: 'c3', event: 'gam0aaa3', page: 'Another game', read: DAY },
    { contestId: 'c3', event: '3003', page: 'Another game', read: DAY },
  ],
  replacements: [
    { contestId: 'c2', url: 'https://www.nfhsnetwork.com/events/a-school-town-ca/gam0bbb2', page: 'The game', read: DAY },
    { contestId: 'c2', url: 'https://gofan.co/event/2002', page: 'The game', read: DAY },
  ],
};

const fileOf = (links: SportLinks): BrokenLinksFile => ({ builtBy: 'test', notes: ['test'], sports: { basketball: links } });

function game(contestId: string, urls: Partial<Game['urls']>): Game {
  return {
    contestId,
    dateKey: '2027-01-05',
    status: 'scheduled',
    home: { teamId: 'h', slug: 'gunn', name: 'Gunn', score: null, result: null },
    away: { teamId: 'a', slug: 'saratoga', name: 'Saratoga', score: null, result: null },
    urls: { maxpreps: null, nfhsStream: null, goFan: null, ...urls },
  } as Game;
}

describe('the committed file', () => {
  it('loads, names only sports the site has, and the build reads its own sport’s entries', () => {
    const file = loadBrokenLinks(committed());
    for (const sport of Object.keys(file.sports)) expect(SPORT_IDS as readonly string[]).toContain(sport);
    expect(getBrokenLinks()).toEqual(brokenLinksOf(file, SPORT_ID));
  });

  it('a contest is in one sport’s entries only, and each page is said in words', () => {
    const seen = new Map<string, string>();
    for (const [sport, links] of Object.entries(committed().sports)) {
      for (const e of [...links.otherGame, ...links.replacements]) {
        expect(seen.get(e.contestId) ?? sport, e.contestId).toBe(sport);
        seen.set(e.contestId, sport);
        expect(e.page.length, e.contestId).toBeGreaterThan(20);
      }
    }
  });
});

describe('loadBrokenLinks refuses a bad file', () => {
  it.each<[string, SportLinks, RegExp]>([
    ['a dead event twice', { ...LINKS, dead: { ...LINKS.dead, tickets: { '2026-12-23': ['1001'], [DAY]: ['1001'] } } }, /event 1001 appears twice/],
    ['an address where an event goes', { ...LINKS, dead: { ...LINKS.dead, streams: { [DAY]: [stream('gam0dead1')] } } }, /NFHS Network event id/],
    ['a ticket number among the streams', { ...LINKS, dead: { ...LINKS.dead, streams: { [DAY]: ['1001'] } } }, /NFHS Network event id/],
    ['a day that is no day', { ...LINKS, dead: { ...LINKS.dead, streams: { '2026-02-30': ['gam0dead1'] } } }, /2026-02-30/],
    ['a contest and event twice', { ...LINKS, otherGame: [LINKS.otherGame[0], LINKS.otherGame[0]] }, /appears twice on contest c3/],
    ['a dead event as another game’s', { ...LINKS, otherGame: [{ ...LINKS.otherGame[0], event: 'gam0dead1' }] }, /is dead/],
    ['a dead event as a replacement', { ...LINKS, replacements: [{ ...LINKS.replacements[1], url: 'https://gofan.co/event/1002' }] }, /a link the file drops/],
    ['a replacement that opens no event', { ...LINKS, replacements: [{ ...LINKS.replacements[1], url: 'https://gofan.co/app/school/CA1' }] }, /expected an NFHS Network or a GoFan event/],
    ['two replacements of one kind', { ...LINKS, replacements: [LINKS.replacements[1], { ...LINKS.replacements[1], url: 'https://gofan.co/event/2003' }] }, /two replacements/],
  ])('%s', (_, links, message) => {
    expect(() => loadBrokenLinks(fileOf(links))).toThrow(message);
  });

  it('and takes the good one', () => {
    expect(brokenLinksOf(loadBrokenLinks(fileOf(LINKS)), 'basketball')).toEqual(LINKS);
    expect(withWorkingLinks([game('c1', { goFan: ticket('1001') })], brokenLinksOf(fileOf(LINKS), 'soccer'))[0].urls.goFan).toBe(ticket('1001'));
  });
});

describe('the event an address opens', () => {
  it('is read off the address, whatever follows it', () => {
    expect(streamEventOf(stream('gam0aaa1'))).toBe('gam0aaa1');
    expect(streamEventOf('https://www.nfhsnetwork.com/events/a-school-town-ca/gam0aaa1')).toBe('gam0aaa1');
    expect(ticketEventOf(ticket('1001'))).toBe('1001');
    expect(ticketEventOf('https://gofan.co/app/event/1001')).toBe('1001');
  });

  it('is null for no address, a school’s page and the other site', () => {
    for (const url of [null, 'https://www.nfhsnetwork.com/schools/a-school-town-ca', ticket('1001')]) expect(streamEventOf(url)).toBeNull();
    for (const url of [null, 'https://gofan.co/app/school/CA1', stream('gam0aaa1')]) expect(ticketEventOf(url)).toBeNull();
  });
});

describe('withWorkingLinks', () => {
  it('drops a dead link on every game that carries it, and leaves the game’s other link', () => {
    const live = ticket('9009');
    const [one, two] = withWorkingLinks([game('c1', { nfhsStream: stream('gam0dead1'), goFan: live }), game('c9', { nfhsStream: stream('gam0dead1') })], LINKS);
    expect(one.urls).toEqual({ maxpreps: null, nfhsStream: null, goFan: live });
    expect(two.urls.nfhsStream).toBeNull();
  });

  it('drops another game’s link from the contest named, and the other game keeps it', () => {
    const urls = { nfhsStream: stream('gam0aaa3'), goFan: ticket('3003') };
    const [wrong, right] = withWorkingLinks([game('c3', urls), game('c4', urls)], LINKS);
    expect(wrong.urls).toEqual({ maxpreps: null, nfhsStream: null, goFan: null });
    expect(right.urls).toEqual({ maxpreps: null, ...urls });
  });

  it('shows the game’s own event in place of a dead link, or where MaxPreps gives none', () => {
    for (const urls of [{ nfhsStream: stream('gam0dead2'), goFan: ticket('1002') }, {}]) {
      expect(withWorkingLinks([game('c2', urls)], LINKS)[0].urls).toEqual({ maxpreps: null, nfhsStream: LINKS.replacements[0].url, goFan: LINKS.replacements[1].url });
    }
  });

  it('shows a new address from MaxPreps at once, over an entry of the same contest', () => {
    const games = [game('c2', { nfhsStream: stream('gam0ccc2'), goFan: ticket('2009') }), game('c3', { nfhsStream: stream('gam0ccc3'), goFan: ticket('3009') })];
    const out = withWorkingLinks(games, LINKS);
    expect(out[0]).toBe(games[0]);
    expect(out[1]).toBe(games[1]);
  });
});

describe('unusedBrokenLinks', () => {
  const used = [
    game('c1', { nfhsStream: stream('gam0dead1'), goFan: ticket('1001') }),
    game('c2', { nfhsStream: stream('gam0dead2'), goFan: ticket('1002') }),
    game('c3', { nfhsStream: stream('gam0aaa3'), goFan: ticket('3003') }),
  ];

  it('is empty while every entry changes a game', () => {
    expect(unusedBrokenLinks(used, LINKS)).toEqual([]);
  });

  it('lists an event no game carries, a contest with a new address, and a replacement not shown', () => {
    const later = [used[0], game('c2', { nfhsStream: stream('gam0dead2'), goFan: ticket('2009') }), game('c3', { goFan: ticket('3009') })];
    expect(unusedBrokenLinks(later, LINKS)).toEqual(['1002', 'c3 gam0aaa3', 'c3 3003', 'c2 https://gofan.co/event/2002']);
  });
});

describe('the site’s games', () => {
  it('carry no link the file drops, at any level or in the bracket', () => {
    const links = getBrokenLinks();
    const dead = new Set([...Object.values(links.dead.streams), ...Object.values(links.dead.tickets)].flat());
    const wrong = new Set(links.otherGame.map((e) => `${e.contestId} ${e.event}`));
    const games = [...snapshot.games, ...(snapshot.playoffs?.games ?? []), ...getJvGames(), ...getFreshmanGames()];
    const bad = games.flatMap((g) =>
      [streamEventOf(g.urls.nfhsStream), ticketEventOf(g.urls.goFan)].flatMap((event) => (event !== null && (dead.has(event) || wrong.has(`${g.contestId} ${event}`)) ? [`${g.contestId} ${event}`] : [])),
    );
    expect(bad).toEqual([]);
  });
});
