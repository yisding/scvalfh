/**
 * Each varsity player's anchor on their team page: the `id` of their roster row, so a link can open
 * the team page on that one player (`/teams/mitty#player-jane-doe`). /leaders links a player's row
 * to it, and the team page's own stats tables link each name to it and print the row's grade and
 * position under it (`rosterEntries`), as /leaders does (`playerFacts`).
 *
 * The id is the player's name, not MaxPreps' athleteId, which MaxPreps reissues every season: a
 * link someone shares keeps working across a roster refresh as long as the name does. Two varsity
 * players of one team with the same name (a roster MaxPreps lists twice) take `-2`, `-3` in the
 * roster file's order, which does not move when the page's display order does. The ids the team
 * page already uses for its sections are never handed out.
 *
 * Keyed by the row's own key and by every MaxPreps athleteId the row answers to (a player MaxPreps lists twice
 * is one row): a stat line carries the athleteId of its player's roster row. A JV player has no row on the
 * varsity roster, so no anchor.
 */

import { gradeWord } from '../../words/grade-word';
import type { MergedPlayer } from '../../../domain/players/roster-row';
import { positionFromText, positionWords } from '../../words/position-words';

export type AnchorPlayer = Pick<MergedPlayer, 'key' | 'athleteIds' | 'fullName'>;

/** The team page's own `player-…` ids, which no player's anchor may take. */
const RESERVED = ['player-stats', 'player-stats-heading'];

/** "Chloé (CJ) O'Neil" → "chloe-cj-o-neil": ASCII letters and digits, runs of anything else one hyphen. */
function nameSlug(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * The grade and position(s) the team page's roster prints for a player ("Senior", "Forward / Midfield"), only those it
 * has.
 */
export function playerFacts(p: Pick<MergedPlayer, 'grade' | 'positions' | 'positionsInWords'>): string[] {
  const facts: string[] = [];
  if (p.grade !== null) facts.push(gradeWord(p.grade));
  const position = rowPositionWords(p);
  if (position !== null) facts.push(position);
  return facts;
}

/**
 * A row's position(s) in the site's words: MaxPreps' codes, or a school list's own words read through the same
 * vocabulary.
 */
export function rowPositionWords(p: Pick<MergedPlayer, 'positions' | 'positionsInWords'>): string | null {
  if (p.positions.length === 0) return null;
  return p.positionsInWords ? (positionFromText(p.positions.join(' / ')) ?? p.positions.join(' / ')) : positionWords(p.positions);
}

/**
 * What a stat line joined to a varsity roster row reads from it: the row's `id`, its grade and position, and the name
 * it shows.
 */
export interface RosterEntry {
  anchor: string;
  facts: string[];
  /** The row's `shownName`: the stat line names the player as her roster row does (src/store/players/rosters.ts). */
  shownName: string;
}

/** athleteId → the roster row's anchor and facts, for every varsity player of one team MaxPreps lists. */
export function rosterEntries(players: readonly (AnchorPlayer & Pick<MergedPlayer, 'grade' | 'positions' | 'positionsInWords' | 'shownName'>)[]): ReadonlyMap<string, RosterEntry> {
  const anchors = playerAnchors(players);
  return new Map(
    players.flatMap((p) => {
      const anchor = anchors.get(p.key);
      return anchor === undefined ? [] : p.athleteIds.map((id) => [id, { anchor, facts: playerFacts(p), shownName: p.shownName }] as const);
    }),
  );
}

/** The roster row's `id` for every varsity player of one team, by the row's key and by each of its athleteIds. */
export function playerAnchors(players: readonly AnchorPlayer[]): ReadonlyMap<string, string> {
  const used = new Set(RESERVED);
  const anchors = new Map<string, string>();
  for (const p of players) {
    if (anchors.has(p.key)) continue;
    const base = `player-${nameSlug(p.fullName) || 'unnamed'}`;
    let id = base;
    for (let n = 2; used.has(id); n += 1) id = `${base}-${n}`;
    used.add(id);
    anchors.set(p.key, id);
    for (const athleteId of p.athleteIds) if (!anchors.has(athleteId)) anchors.set(athleteId, id);
  }
  return anchors;
}
