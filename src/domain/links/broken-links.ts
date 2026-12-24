/**
 * The contract of data/broken-links.json, the stream and ticket links that do not open their game, and how a list of
 * games takes its links after it. src/store/broken-links.ts holds the file and says how it is made.
 *
 * A link is known by its event, never by its game alone, so a new address from MaxPreps is shown at once:
 *
 *   dead          the event's page is gone: no game shows it
 *   otherGame     the page is another game's: this contest does not show it, the other game does
 *   replacements  the game's own event: shown where the contest has no working link of that kind
 *
 * Held by tests/data/broken-links-file.test.ts.
 */

import { z } from 'zod';
import { calendarDateKey, httpsUrl, validateData } from '../../core/schema-primitives';
import type { Game } from '../../model/game';

const text = z.string().trim().min(1);

const STREAM_EVENT = /^gam[0-9a-f]+$/;
const TICKET_EVENT = /^[0-9]+$/;

/** An NFHS Network event's id (`gam…`), the last segment of its address. */
const streamEvent = z.string().regex(STREAM_EVENT, 'expected an NFHS Network event id (gam…)');
/** A GoFan event's number. */
const ticketEvent = z.string().regex(TICKET_EVENT, 'expected a GoFan event number');

/** The NFHS Network event an address opens, or null. */
export function streamEventOf(url: string | null): string | null {
  return /^https:\/\/www\.nfhsnetwork\.com\/events\/[^/?#]+\/(gam[0-9a-f]+)(?:[/?#]|$)/.exec(url ?? '')?.[1] ?? null;
}

/** The GoFan event an address opens, or null. */
export function ticketEventOf(url: string | null): string | null {
  return /^https:\/\/gofan\.co\/(?:app\/)?event\/([0-9]+)(?:[/?#]|$)/.exec(url ?? '')?.[1] ?? null;
}

/** What a person read at the address on a day: `page` is the page's own subject, for maintainers. Never rendered. */
const reading = { contestId: text, page: text, read: calendarDateKey };

const SportLinksSchema = z.strictObject({
  /** Event ids by the day a person last found their pages gone. */
  dead: z.strictObject({
    streams: z.record(calendarDateKey, z.array(streamEvent).min(1)),
    tickets: z.record(calendarDateKey, z.array(ticketEvent).min(1)),
  }),
  otherGame: z.array(z.strictObject({ ...reading, event: z.union([streamEvent, ticketEvent]) })),
  replacements: z.array(
    z.strictObject({
      ...reading,
      url: httpsUrl.refine((v) => streamEventOf(v) !== null || ticketEventOf(v) !== null, 'expected an NFHS Network or a GoFan event'),
    }),
  ),
});

export type SportLinks = z.infer<typeof SportLinksSchema>;

export const BrokenLinksFileSchema = z
  .strictObject({
    /** How the file was made. */
    builtBy: text,
    /** Method and rules, in words. */
    notes: z.array(text),
    /** By `Sport.id`; a sport with no entry has none. */
    sports: z.record(z.string(), SportLinksSchema),
  })
  .superRefine((file, ctx) => {
    const issue = (path: (string | number)[], message: string) => ctx.addIssue({ code: 'custom', path: ['sports', ...path], message });
    for (const [sport, links] of Object.entries(file.sports)) {
      const dead = new Set<string>();
      for (const id of deadEvents(links)) {
        if (dead.has(id)) issue([sport, 'dead'], `event ${id} appears twice`);
        dead.add(id);
      }
      const others = new Set<string>();
      links.otherGame.forEach((e, i) => {
        const key = pairKey(e.contestId, e.event);
        if (others.has(key)) issue([sport, 'otherGame', i], `event ${e.event} appears twice on contest ${e.contestId}`);
        if (dead.has(e.event)) issue([sport, 'otherGame', i], `event ${e.event} is dead, so it is no other game's`);
        others.add(key);
      });
      const replaced = new Set<string>();
      links.replacements.forEach((e, i) => {
        const stream = streamEventOf(e.url);
        const event = stream ?? (ticketEventOf(e.url) as string);
        const key = pairKey(e.contestId, stream === null ? 'ticket' : 'stream');
        if (replaced.has(key)) issue([sport, 'replacements', i], `contest ${e.contestId} has two replacements of one kind`);
        if (dead.has(event) || others.has(pairKey(e.contestId, event))) issue([sport, 'replacements', i], `event ${event} is a link the file drops`);
        replaced.add(key);
      });
    }
  });

export type BrokenLinksFile = z.infer<typeof BrokenLinksFileSchema>;

const NO_LINKS: SportLinks = { dead: { streams: {}, tickets: {} }, otherGame: [], replacements: [] };

/** A broken-links file parsed and checked (the committed one at module scope; a test passes its own). */
export function loadBrokenLinks(raw: unknown): BrokenLinksFile {
  return validateData('broken-links', BrokenLinksFileSchema, raw);
}

/** One sport's entries; none for a sport the file does not name. */
export function brokenLinksOf(file: BrokenLinksFile, sport: string): SportLinks {
  return file.sports[sport] ?? NO_LINKS;
}

function deadEvents(links: SportLinks): string[] {
  return [...Object.values(links.dead.streams), ...Object.values(links.dead.tickets)].flat();
}

function pairKey(contestId: string, event: string): string {
  return `${contestId} ${event}`;
}

/** What a game shows of each kind, and which entries decided it. */
interface Decided {
  game: Game;
  used: string[];
}

function deciderOf(links: SportLinks): (game: Game) => Decided {
  const dead = new Set(deadEvents(links));
  const others = new Set(links.otherGame.map((e) => pairKey(e.contestId, e.event)));
  const streams = new Map<string, string>();
  const tickets = new Map<string, string>();
  for (const e of links.replacements) (streamEventOf(e.url) === null ? tickets : streams).set(e.contestId, e.url);
  return (game) => {
    const used: string[] = [];
    const decide = (url: string | null, event: string | null, replacements: ReadonlyMap<string, string>): string | null => {
      if (event !== null && dead.has(event)) used.push(event);
      else if (event !== null && others.has(pairKey(game.contestId, event))) used.push(pairKey(game.contestId, event));
      else if (url !== null) return url;
      const own = replacements.get(game.contestId) ?? null;
      if (own !== null) used.push(pairKey(game.contestId, own));
      return own;
    };
    const nfhsStream = decide(game.urls.nfhsStream, streamEventOf(game.urls.nfhsStream), streams);
    const goFan = decide(game.urls.goFan, ticketEventOf(game.urls.goFan), tickets);
    if (nfhsStream === game.urls.nfhsStream && goFan === game.urls.goFan) return { game, used };
    return { game: { ...game, urls: { ...game.urls, nfhsStream, goFan } }, used };
  };
}

/**
 * Each game with no link that is dead or another game's, and with its own event's where the file gives one. A game
 * whose links stand is the same object. Pure: no I/O, no clock.
 */
export function withWorkingLinks(games: readonly Game[], links: SportLinks): Game[] {
  const decide = deciderOf(links);
  return games.map((g) => decide(g).game);
}

/**
 * The entries that change no link of `games`, the sport's stored games at every level: a dead event no game carries, a
 * contest that no longer carries the other game's event, a replacement for a contest MaxPreps gives a working link.
 * In the file's order, each as its event, or as its contest and event.
 */
export function unusedBrokenLinks(games: readonly Game[], links: SportLinks): string[] {
  const decide = deciderOf(links);
  const used = new Set(games.flatMap((g) => decide(g).used));
  return [
    ...deadEvents(links),
    ...links.otherGame.map((e) => pairKey(e.contestId, e.event)),
    ...links.replacements.map((e) => pairKey(e.contestId, e.url)),
  ].filter((key) => !used.has(key));
}
