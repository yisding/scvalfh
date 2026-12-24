/**
 * Writes data/volleyball/club-player-index.json (src/store/clubs/club-player-index.ts is its contract and its reader)
 * from the registry `pnpm build-players` has just built: each club person (a player of a club's league roster on no
 * school's list, src/ingest/player-registry/club-people.ts) with something to show, by the rows of hers a roster lists
 * today. Internal: run by the build script only, so the registry's modules never reach a page.
 */

import { primaryFirst, type AccountsFile } from '../../domain/players/accounts-schema';
import type { ClubPeopleFile } from './club-people-schema';
import {
  ClubPlayerIndexFileSchema,
  type ClubPlayerIndexFile,
} from '../../domain/clubs/club-player-index';
import { nameKey } from '../../domain/names/name-compare';
import type { PlayersFile } from './registry-schema';
import type { SportId } from '../../catalog/sports/current';

// Written into the file word for word: a path in a note is the path when the file's format was set, and stays, since a
// changed note is a changed file.
export const CLUB_PLAYER_INDEX_NOTES = [
  'What a club team\'s season page shows of a club person (a player of a club\'s league roster on no school\'s list of this site; lib/players/club-people.ts): her high school as her own pages give it (data/volleyball/club-people.json), the college her own page says she has committed to, her class as her pages give it (data/players.json `classOf`), and her own recruiting pages (data/player-accounts.json). Written by pnpm build-players from the registry; never edited by hand.',
  '`rows` finds her by a league roster\'s address and her name\'s nameKey on it. A person with nothing to show is not listed.',
];

/** The index for `sport`'s club people, from a registry and the files filed under them. Pure. */
export function buildClubPlayerIndex(
  file: PlayersFile,
  sport: SportId,
  builtBy: string,
  accounts: AccountsFile | null,
  people: ClubPeopleFile | null,
): ClubPlayerIndexFile {
  const accountsOf = new Map((accounts?.players ?? []).map((p) => [p.playerId, p.accounts] as const));
  const recordOf = new Map((people?.players ?? []).map((p) => [p.playerId, p] as const));
  const rows: Record<string, Record<string, string>> = {};
  const shown: ClubPlayerIndexFile['people'] = {};
  const club = file.players.filter((p) => p.stints.some((s) => s.level === 'club' && s.sport === sport && !s.gone));
  for (const p of [...club].sort((a, b) => (a.id < b.id ? -1 : 1))) {
    const record = recordOf.get(p.id);
    const pages = primaryFirst(accountsOf.get(p.id) ?? []).filter((a) => a.sports === undefined || (a.sports as readonly string[]).includes(sport));
    const school = record?.school ?? null;
    const commitment = record?.commitment?.college ?? null;
    if (school === null && commitment === null && pages.length === 0) continue;
    shown[p.id] = {
      school: school === null ? null : [school.name, school.city, school.state, school.team],
      commitment,
      classOf: p.classOf ?? null,
      accounts: pages.map((a) => [a.platform, a.url]),
    };
    for (const s of p.stints) {
      if (s.level !== 'club' || s.sport !== sport || s.gone) continue;
      for (const o of s.observations) {
        if (o.src !== 'club-roster' || !o.url || !o.name) continue;
        (rows[o.url] ??= {})[nameKey(o.name)] = p.id;
      }
    }
  }
  const sortedRows = Object.fromEntries(
    Object.keys(rows)
      .sort()
      .map((url) => [url, Object.fromEntries(Object.entries(rows[url]).sort(([a], [b]) => (a < b ? -1 : 1)))]),
  );
  return ClubPlayerIndexFileSchema.parse({ builtBy, notes: CLUB_PLAYER_INDEX_NOTES, rows: sortedRows, people: shown });
}

/** The file as committed: the header as JSON.stringify writes it, then one roster and one person per line. */
export function formatClubPlayerIndex(f: ClubPlayerIndexFile): string {
  const { rows, people, ...head } = f;
  const top = JSON.stringify(head, null, 2).replace(/\n}$/, '');
  const r = Object.entries(rows).map(([url, m]) => `    ${JSON.stringify(url)}: ${JSON.stringify(m)}`).join(',\n');
  const p = Object.entries(people).map(([id, v]) => `    ${JSON.stringify(id)}: ${JSON.stringify(v)}`).join(',\n');
  return `${top},\n  "rows": {${r ? `\n${r}\n  ` : ''}},\n  "people": {${p ? `\n${p}\n  ` : ''}}\n}\n`;
}
