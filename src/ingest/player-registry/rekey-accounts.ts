/** Keying data/player-accounts.json, each person's own recruiting pages, to the registry. */

import type { Account, AccountsFile } from '../../domain/players/accounts-schema';
import { AccountsFileSchema, accountGroups } from '../../domain/players/accounts-schema';
import { PLAYER_ACCOUNTS_FILE } from './registry-file';
import { currentPlayers, playerOfRecord } from './registry-rekey';
import type { PlayersFile } from './registry-schema';

/**
 * data/player-accounts.json keyed to the registry as it now is: a person filed under an id the registry has
 * since retired is filed under the id that stayed (her pages merged with any already there, a page once, the pages
 * filed under the id that stayed first), and every `name` is the person's official one. Two records found to be one
 * person may each have a page on one platform in one sport: both are kept, and `settlePrimaries` says which is
 * primary, so a merge never stops a build. Throws on an id the registry never gave.
 */
export function rekeyAccounts(accounts: AccountsFile, file: PlayersFile): AccountsFile {
  const now = currentPlayers(file);
  const filed = new Map<string, AccountsFile['players'][number][]>();
  for (const person of accounts.players) {
    const p = playerOfRecord(person, file, now);
    if (!p) throw new Error(`${PLAYER_ACCOUNTS_FILE}: ${person.playerId} (${person.name}) is no player of the registry`);
    filed.set(p.id, [...(filed.get(p.id) ?? []), person]);
  }
  const merged = [...filed].map(([id, people]): AccountsFile['players'][number] => {
    const p = now.get(id)!;
    const stayed = [...people].sort((a, b) => Number(b.playerId === id) - Number(a.playerId === id));
    const list: Account[] = [];
    for (const person of stayed) for (const a of person.accounts) if (!list.some((b) => b.url === a.url)) list.push(a);
    return { playerId: p.id, name: p.name, accounts: people.length > 1 ? settlePrimaries(list) : list };
  });
  const out = { ...accounts, players: merged.sort((a, b) => (a.playerId < b.playerId ? -1 : 1)) };
  const parsed = AccountsFileSchema.safeParse(out);
  if (!parsed.success) {
    const at = parsed.error.issues.map((i) => {
      const person = typeof i.path[1] === 'number' ? out.players[i.path[1]] : undefined;
      return `  ${person ? `${person.name} (${person.playerId}${now.get(person.playerId)?.formerIds.length ? `, formerly ${now.get(person.playerId)!.formerIds.join(', ')}` : ''})` : i.path.join('.')}: ${i.message}`;
    });
    throw new Error(`${PLAYER_ACCOUNTS_FILE}: keyed to the registry as it now is, the file no longer holds:\n${at.join('\n')}\nMark one page of each platform primary by hand.`);
  }
  return parsed.data;
}

/**
 * Two records' pages made one person's (rekeyAccounts): where a platform in a sport now has several pages, exactly one
 * is primary, and a page is primary in every sport it names. The choice searched for keeps as many pages already
 * marked primary as it can, and after that prefers pages earlier in the list (the id that stayed first; a person may
 * move the mark to the page she keeps up). A mark on a page alone on its platform goes. When no choice gives every
 * such group exactly one primary (three pages on two sports each, each pair sharing one), the pages are returned
 * unmarked and the caller's schema check reports it, for a person to settle.
 */
export function settlePrimaries(accounts: readonly Account[]): Account[] {
  const groups = [...accountGroups(accounts).values()].filter((g) => g.length > 1);
  const groupsOf = new Map<Account, Account[][]>();
  for (const g of groups) for (const a of g) groupsOf.set(a, [...(groupsOf.get(a) ?? []), g]);
  // A choice's cost: first the pages already marked primary it unmarks, then how late in the list its pages are.
  const cost = (chosen: ReadonlySet<Account>) =>
    accounts.filter((a) => a.primary && groupsOf.has(a) && !chosen.has(a)).length * (accounts.length * accounts.length + 1) +
    [...chosen].reduce((n, a) => n + accounts.indexOf(a), 0);
  let best: { chosen: Set<Account>; cost: number } | null = null;
  const search = (i: number, chosen: Set<Account>): void => {
    if (i === groups.length) {
      const c = cost(chosen);
      if (best === null || c < best.cost) best = { chosen: new Set(chosen), cost: c };
      return;
    }
    const group = groups[i];
    const has = group.filter((a) => chosen.has(a)).length;
    if (has > 1) return;
    if (has === 1) return search(i + 1, chosen);
    for (const a of group) {
      // A page is primary in every group it is in: none of them may hold a primary already.
      if ((groupsOf.get(a) ?? []).some((g) => g.some((b) => chosen.has(b)))) continue;
      chosen.add(a);
      search(i + 1, chosen);
      chosen.delete(a);
    }
  };
  search(0, new Set());
  const chosen: Set<Account> = (best as { chosen: Set<Account> } | null)?.chosen ?? new Set();
  return accounts.map((a) => {
    const rest: Account = { ...a };
    delete rest.primary;
    return chosen.has(a) ? { ...rest, primary: true as const } : rest;
  });
}
