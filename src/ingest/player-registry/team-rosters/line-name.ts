/**
 * What a line calls its player: the person's official name (data/players.json `name`: what data/player-identity.json
 * decides, else the fullest spelling of any source), wherever the list spells her otherwise, so that one person is one
 * name on every page. The list's own spelling stays as `listedAs`, what a stat line filed under it joins by.
 */

import { nameKey } from '../../../domain/names/name-compare';
import { isPlaceholderName } from '../../../domain/names/placeholder-name';
import type { Cite } from '../../../domain/players/team-rosters-schema';
import { SQUAD_LIST_SOURCES } from '../build/keys';
import type { Observation } from '../registry-schema';
import { citeOf, citeWithList, srcOf, type LineSources } from './line-sources';
import { lastWord, type ListRow } from './list-rows';
import type { Placed } from './people';

export interface LineName {
  name: string;
  firstName: string | null;
  lastName: string | null;
  /** The page that spells it so; null for the registry's own word, and for a stand-in nobody named. */
  from: Cite | null;
  /** The list's spelling, where the line shows another. */
  listedAs: string | null;
}

export function nameOfLine(row: ListRow, sources: LineSources, recordCite: Cite): LineName {
  const line = withOfficialName(row.placeholder ? namedStandIn(row) : asListed(row, recordCite), row, sources);
  const { placed } = row;
  // The person's first and last names are the site's own, part by part (src/domain/names/name-parts.ts).
  if (placed && line.name === placed.player.name && placed.player.nameParts.last !== null) {
    const { first, middle, last } = placed.player.nameParts;
    return { ...line, firstName: [first, middle].filter((w) => w !== null).join(' '), lastName: last };
  }
  return line.lastName === null && sources.record.source === 'school' ? { ...line, lastName: lastWord(line.name) } : line;
}

const asListed = ({ name, firstName, lastName }: ListRow, from: Cite | null): LineName => ({ name, firstName, lastName, from, listedAs: null });

/** MaxPreps' stand-in names nobody; the overlay's name for it is the registry's name for the stint. */
function namedStandIn(row: ListRow): LineName {
  const named = (row.placed?.stint.observations ?? []).find((o) => o.src === 'enrichment' && o.name !== undefined && o.kind !== undefined && o.rejected !== true);
  if (named?.name === undefined) return asListed(row, null);
  return { name: named.name, ...splitName(named.name, null), from: citeOf(named), listedAs: row.name };
}

/** The line under the person's official name. A stand-in nobody named takes it too: the registry knows who wears the number. */
function withOfficialName(line: LineName, row: ListRow, sources: LineSources): LineName {
  const official = row.placed?.player.name;
  if (row.placed === null || official === undefined || official === line.name || isPlaceholderName(official)) return line;
  return { name: official, ...splitName(official, line.lastName), from: pageThatSpells(official, row.placed, sources), listedAs: row.name };
}

/**
 * The page of this season that spells the official name so. Any roster page of the season counts, not only this squad's
 * other list: a row the overlay moves to JV keeps the varsity page it was read from, and a varsity row the list writes
 * "Robin M" reads her name off the JV page that writes it whole. null for a name decided across seasons or by a person,
 * which no page of the season gives: that name is the registry's own, and so is a spelling the overlay records with no page.
 */
function pageThatSpells(official: string, { player, stint }: Placed, sources: LineSources): Cite | null {
  const recordSrc = srcOf(sources.record, sources.level);
  // A list put together here is no page of its own: its spelling is copied from the page that places the player, a page of
  // no kind the pages can name, so where it is not the list of record it cites nothing.
  const isPage = (o: Observation) =>
    o.src === 'enrichment' ? o.kind !== undefined : SQUAD_LIST_SOURCES.has(o.src) && o.src !== recordSrc && o.src !== 'assembled-roster';
  const sameSeason = player.stints.filter((s) => s !== stint && s.sport === stint.sport && s.team === stint.team && s.season === stint.season);
  const page = [stint, ...sameSeason].flatMap((s) => s.observations).find((o) => o.name === official && o.rejected !== true && isPage(o));
  return page === undefined ? null : citeWithList(page, sources);
}

/**
 * A name's first and last names: the list's last name where the name ends in it ("Ana Maria" / "Lopez" for "Ana Maria
 * Lopez"), else the first word and the rest ("Ana" / "Lopez Marin").
 */
function splitName(name: string, listLast: string | null): { firstName: string | null; lastName: string | null } {
  const words = name.trim().split(/\s+/);
  const n = listLast === null ? 0 : listLast.trim().split(/\s+/).length;
  if (listLast !== null && n > 0 && n < words.length && nameKey(words.slice(-n).join(' ')) === nameKey(listLast)) {
    return { firstName: words.slice(0, -n).join(' '), lastName: words.slice(-n).join(' ') };
  }
  return { firstName: words[0], lastName: words.length > 1 ? words.slice(1).join(' ') : null };
}
