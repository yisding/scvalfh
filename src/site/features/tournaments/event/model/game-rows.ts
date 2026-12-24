/**
 * A game as a neutral row, and rows by venue day and start time; the latest slot with a result and the next one up, from
 * the file's statuses and never the clock.
 */
import type { FestivalFile, FestivalGame } from '../../../../../domain/tournaments/event-file-schema';
import { festivalSlots } from '../../../../../domain/tournaments/event-slots';
import { placementNouns } from '../../../../../domain/tournaments/live-events';
import { bothClocks, clockET, dayKeyET, dayLabelET, slotHeading } from '../event-time';
import type { EventModel } from './event-model';
import { divisionHref, fieldName, gameAnchor } from './event-model';
import { finalLabel } from './placement-bracket';
import type { SideModel } from './sides';
import { SHOOTOUT_WORDS, gameTeamSlugs, isShootoutTie, sidesOf } from './sides';

export interface GameRowModel {
  key: number;
  /** 'P9', 'B3'. */
  number: string;
  kind: FestivalGame['kind'];
  status: FestivalGame['status'];
  startUtc: string;
  /** '8:00 AM' (ET). */
  time: string;
  /** 'Field 7', without the site (in a two-site event the site is in `note`). */
  field: string;
  divisionSlug: string;
  divisionShort: string;
  /** 'Pool K', or null for a placement or crossover game. */
  poolName: string | null;
  sides: [SideModel, SideModel];
  /** 'Final', 'Live', or '' for a game not started (the slot heading carries its time). */
  statusWords: string;
  /** 'U16 · Pool K · P9' ('… · River City' at a two-site event), with 'Tied — shoot-out' or 'Exhibition' appended. */
  note: string;
  /** The teams in it, for `data-fest-game`. */
  teamSlugs: string[];
  /** A placement game's place on its division page. */
  bracketHref: string | null;
  /** The link's word: 'Finals', or the NITQ's 'Crossovers' (src/domain/tournaments/live-events.ts placementNouns). */
  placementTitle: string;
}

/**
 * A crossover game's pools, its first side's first: 'Pool H v Pool L' (Shooting Star's pool-stage games between two
 * pools of a division, which count in neither table).
 */
export function crossoverLabel(m: EventModel, game: FestivalGame): string {
  return game.sides.map((s) => m.poolById.get(m.teamById.get(s.teamId!)!.poolId)!.name).join(' v ');
}

/** What a game row says it is beside its division: its pool, its crossover pools, or its final. */
function stageLabel(m: EventModel, game: FestivalGame, poolName: string | null): string {
  if (poolName) return poolName;
  return game.kind === 'crossover' ? crossoverLabel(m, game) : finalLabel(game, m.event.placementWord);
}

export function gameRow(m: EventModel, game: FestivalGame): GameRowModel {
  const division = m.divisionByKey.get(game.divisionKey)!;
  const sides = sidesOf(m, game);
  const poolName = game.poolId ? m.poolById.get(game.poolId)!.name : null;
  const field = m.fieldById.get(game.fieldId);
  const note = [
    division.short,
    stageLabel(m, game, poolName),
    game.number,
    // The site rides on the note line: the status slot is 4.25rem (3.25rem on a 320px phone) and does not wrap, so
    // "River City Field 12" there ran into the team names on a phone. "Field 12" alone fits.
    field?.site ?? null,
    isShootoutTie(m, game) ? SHOOTOUT_WORDS : null,
    game.exhibition ? 'Exhibition' : null,
  ]
    .filter(Boolean)
    .join(' · ');
  return {
    key: game.key,
    number: game.number,
    kind: game.kind,
    status: game.status,
    startUtc: game.startUtc,
    time: clockET(game.startUtc),
    field: field?.name ?? fieldName(m, game.fieldId),
    divisionSlug: division.slug,
    divisionShort: division.short,
    poolName,
    sides,
    statusWords: game.status === 'final' ? 'Final' : game.status === 'live' ? 'Live' : '',
    note,
    teamSlugs: gameTeamSlugs(sides),
    bracketHref: game.kind === 'placement' ? `${divisionHref(division.slug, m.base)}#${gameAnchor(game.number)}` : null,
    placementTitle: placementNouns(m.event).title,
  };
}

export interface SlotModel<R> {
  /** 't-2026112608': the anchor. */
  id: string;
  startUtc: string;
  /** '8:00 AM ET · 5:00 AM PT'. */
  clocks: string;
  /** 'Thu Nov 26 · 8:00 AM ET · 5:00 AM PT'. */
  heading: string;
  rows: R[];
}

export interface DayModel<R> {
  /** '2026-11-26'. */
  key: string;
  /** 'd-2026-11-26'. */
  id: string;
  /** 'Thu Nov 26'. */
  label: string;
  slots: SlotModel<R>[];
  games: number;
}

/** Games (already in file order: time, then field) grouped by venue day, then start time. */
export function byDayAndSlot<R>(games: readonly FestivalGame[], row: (g: FestivalGame) => R): DayModel<R>[] {
  const days: DayModel<R>[] = [];
  for (const g of games) {
    const key = dayKeyET(g.startUtc);
    let day = days.at(-1);
    if (!day || day.key !== key) {
      day = { key, id: `d-${key}`, label: dayLabelET(g.startUtc), slots: [], games: 0 };
      days.push(day);
    }
    let slot = day.slots.at(-1);
    if (!slot || slot.startUtc !== g.startUtc) {
      slot = {
        id: `t-${g.start.slice(0, 13).replace(/\D/g, '')}`,
        startUtc: g.startUtc,
        clocks: bothClocks(g.startUtc),
        heading: slotHeading(g.startUtc),
        rows: [],
      };
      day.slots.push(slot);
    }
    slot.rows.push(row(g));
    day.games += 1;
  }
  return days;
}

/**
 * The latest time slot with any final game, and the first slot after it with no final and no live game: "Latest
 * results" and "Up next". From the data's statuses, never the clock: a slot played but not yet entered is not
 * "latest", and a slot is "up next" only once nothing after the latest result has started.
 */
export function latestAndNext(file: Pick<FestivalFile, 'games'>): { latest: string | null; next: string | null } {
  const slots = festivalSlots(file);
  const statusOf = new Map<string, { final: boolean; live: boolean }>();
  for (const g of file.games) {
    const s = statusOf.get(g.startUtc) ?? { final: false, live: false };
    if (g.status === 'final') s.final = true;
    if (g.status === 'live') s.live = true;
    statusOf.set(g.startUtc, s);
  }
  let latestIndex = -1;
  slots.forEach((slot, i) => {
    if (statusOf.get(slot.startUtc)?.final) latestIndex = i;
  });
  const next = slots.slice(latestIndex + 1).find((slot) => {
    const s = statusOf.get(slot.startUtc);
    return !s?.final && !s?.live;
  });
  return { latest: latestIndex >= 0 ? slots[latestIndex].startUtc : null, next: next?.startUtc ?? null };
}

/** How many of `games` have a final score. */
export function finalsOf(games: readonly FestivalGame[]): number {
  return games.filter((g) => g.status === 'final').length;
}
