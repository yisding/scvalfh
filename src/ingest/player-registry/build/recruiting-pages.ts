/**
 * Each person's recruiting pages (data/player-accounts.json), filed under her id: their class years are statements about her.
 *
 * A page goes on her latest stint (in the page's sport where she has one there, varsity first), so that it speaks for the
 * season it was read in. It is no row's, so every build adds it afresh. An id no previous player had or retired is
 * somebody nobody knows, and stops the build.
 */

import type { Observation, Player, Stint } from '../registry-schema';
import type { Identities } from './assign-ids';
import type { Draft } from './draft-players';
import { latestFirst } from './keys';
import type { AccountsInput } from './sightings';
import { resolveStint } from './stints';

export interface RecruitingPages {
  accounts: readonly AccountsInput[];
  /** The ids of the club people, whose pages ../club-people.ts reads, whatever this build makes of the school rows. */
  clubIds: ReadonlySet<string>;
}

export function addRecruitingPages(drafts: readonly Draft[], ids: Identities, previous: readonly Player[], { accounts, clubIds }: RecruitingPages): void {
  const holderOf = holders(drafts, ids);
  const previousById = new Map(previous.flatMap((p) => [p.id, ...p.formerIds].map((id) => [id, p] as const)));
  for (const { playerId, accounts: pages } of accounts) {
    if (clubIds.has(playerId)) continue;
    const before = previousById.get(playerId);
    // Her record is the one that now holds the id, or holds it as a former id (a join), else the heir of the previous
    // player it named: after a join is undone the id goes back to the person it was founded under, and so do her pages.
    const player = holderOf.get(playerId) ?? (before && ids.heirOf.get(before.id));
    if (!player && !before) throw new Error(`registry: data/player-accounts.json files pages under ${playerId}, which is no player of the registry`);
    if (!player || player.stints.length === 0) continue;
    for (const page of pages) addPage(player.stints, page);
  }
}

/** Each id → the draft that has it, now or as a former id. */
function holders(drafts: readonly Draft[], { idOf, formerIdsOf }: Identities): Map<string, Draft> {
  const out = new Map(drafts.map((d) => [idOf.get(d) as string, d]));
  for (const d of drafts) for (const id of formerIdsOf.get(d) ?? []) if (!out.has(id)) out.set(id, d);
  return out;
}

function addPage(stints: Stint[], page: AccountsInput['accounts'][number]): void {
  const elsewhere = (s: Stint) => Number(!(page.sports ?? []).includes(s.sport));
  const latest = [...stints].sort((a, b) => (a.season === b.season ? elsewhere(a) - elsewhere(b) : 0) || latestFirst(a, b))[0];
  const { season, sport, team, level, gone } = latest;
  // A class year the registry's schema would refuse is not a statement: the page is filed without one.
  const classOf = page.classOf !== null && page.classOf >= 2020 && page.classOf <= 2040 ? { classOf: page.classOf } : {};
  const statement: Observation = { src: 'profile', kind: page.platform, url: page.url, ...classOf };
  stints[stints.indexOf(latest)] = { ...resolveStint({ season, sport, team, level }, [...latest.observations, statement]), ...(gone ? { gone: true as const } : {}) };
}
