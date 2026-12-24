/**
 * Which of a squad's lists is the list of record, and the squad it makes. A list's rows, in its order, are the squad:
 *
 *   varsity   MaxPreps' page when it lists anyone at the level, else the school's list
 *   JV        whichever list names more players once those on the varsity squad are taken out, and the school's on a tie
 *             (neither source is reliably the fuller one; src/store/levels/jv-rosters.ts)
 *   freshman  the JV rule, once those on the varsity and JV squads are taken out
 *
 * unless a person has said which list is the better one for that team (the overlay's `listOfRecord`), which decides when
 * that list names anybody.
 */

import type { RosterListSource, Squad, SquadLevel, SquadList } from '../../../domain/players/team-rosters-schema';
import { lineOf } from './line';
import type { LineSources, ListInfo } from './line-sources';
import { entryKeys, personKey, spellingKey, type Entry } from './list-rows';

/** One list a squad could be read from. */
export interface Candidate {
  info: ListInfo;
  readAt: string | null;
  status?: SquadList['status'];
  /** The list's entries for this squad, those on another squad already taken out. */
  entries: Entry[];
  /** How many entries were taken out as being on another squad. */
  elsewhere: number;
}

export interface SquadOptions {
  /** The list a person chose. */
  curated?: RosterListSource;
  pageRow: LineSources['pageRow'];
  /** Told when the list a person chose names nobody. */
  onNobody: (curated: RosterListSource) => void;
}

export function squadOf(level: SquadLevel, candidates: readonly Candidate[], { curated, pageRow, onNobody }: SquadOptions): Squad {
  // A list that names anybody can be the list of record, a JV list whose every player is on the varsity squad included (and
  // a freshman list whose every player is on the varsity or JV squad): the squad is then empty and says why (`elsewhere`),
  // which is not the same as nobody listing it.
  const naming = candidates.filter((c) => c.entries.length + (level !== 'varsity' ? c.elsewhere : 0) > 0);
  const chosen = naming.find((c) => c.info.source === curated);
  if (curated !== undefined && chosen === undefined) onNobody(curated);
  const record = chosen ?? byRule(level, naming);
  const others = candidates.filter((c) => c !== record);
  const other = others.find((c) => c.entries.length > 0)?.info ?? null;
  const entries = record?.entries ?? [];

  const onSquad = new Set(entries.flatMap(entryKeys));
  const unlisted = (c: Candidate) => c.entries.filter((e) => !entryKeys(e).some((k) => onSquad.has(k))).length;
  const lists = [...(record ? [record] : []), ...others].map(
    (c): SquadList => ({
      source: c.info.source,
      url: c.info.url,
      ...(c.info.assembled === true ? { assembled: true as const } : {}),
      readAt: c.readAt,
      ...(c.status ? { status: c.status } : {}),
      count: c.entries.length,
      unlisted: c === record ? 0 : unlisted(c),
    }),
  );
  return {
    record: record?.info.source ?? null,
    chosenBy: chosen ? 'curated' : 'rule',
    lists,
    players: record ? entries.map((rows) => lineOf(rows, { level, record: record.info, other, pageRow })) : [],
    elsewhere: record?.elsewhere ?? 0,
  };
}

function byRule(level: SquadLevel, naming: readonly Candidate[]): Candidate | null {
  const maxpreps = naming.find((c) => c.info.source === 'maxpreps');
  const school = naming.find((c) => c.info.source === 'school');
  if (!maxpreps || !school) return maxpreps ?? school ?? null;
  return level !== 'varsity' && school.entries.length >= maxpreps.entries.length ? school : maxpreps;
}

/**
 * A list's entries less those on the squads above, which are counted: such a page carries the whole program, and a player
 * on both lists may be a swing player or a copy, which nothing published tells apart. Who a row is is the registry's to
 * say: a row of a known person is on a squad above when that person is, and only a row that is nobody the registry knows is
 * compared by name. A MaxPreps career id is not compared: MaxPreps has handed one career to two players of one school.
 */
export function lessThoseOn(above: readonly Squad[], entries: readonly Entry[]): Pick<Candidate, 'entries' | 'elsewhere'> {
  const keys = new Set(above.flatMap(lineKeys));
  const kept = entries.filter((e) => {
    const id = e[0].placed?.player.id;
    return id ? !keys.has(personKey(id)) : !entryKeys(e).some((k) => keys.has(k));
  });
  return { entries: kept, elsewhere: entries.length - kept.length };
}

/** The keys a squad's lines are found by on another squad's list: the person, and each spelling of the name. */
const lineKeys = (squad: Squad): string[] =>
  squad.players.flatMap((l) => [
    ...(l.playerId ? [personKey(l.playerId)] : []),
    // The list's own spelling too, where the line shows the official name: a row nobody is known as may give it.
    ...[l.name, l.listedAs, l.alsoSpelled].flatMap((name) => (name ? [spellingKey(name)] : [])),
  ]);
