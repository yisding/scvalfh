/**
 * The record the registry holds for each draft: her official name and every other spelling, the class year her sources
 * agree on and every statement that implies another, her identifiers and her stints.
 */

import { nameKey } from '../../../domain/names/name-compare';
import { namesWithParts, settleNameParts } from '../../../domain/names/name-parts';
import { chooseNames, type SpellingSeen } from '../../../domain/names/official-name';
import type { ClassOfConflict, Observation, Player, PlayerIdentity, Stint } from '../registry-schema';
import type { Identities } from './assign-ids';
import { classClaims, resolveClassOf, type ClassClaim } from './class-years';
import type { ReportDrift } from './decisions';
import type { Draft } from './draft-players';
import { latestFirst, teamKey } from './keys';
import { isShortFor, isShortName } from './name-rules';

type NamesEntry = PlayerIdentity['names'][number];

/** One record a draft, in the drafts' order. */
export function playerRecords(
  drafts: readonly Draft[],
  { idOf, formerIdsOf }: Identities,
  previous: readonly Player[],
  identity: PlayerIdentity,
  drift: ReportDrift,
): Player[] {
  const decided = new DecidedNames(identity.names);
  const before = new Map(previous.map((p) => [p.id, p]));
  const players = drafts.map((d): Player => {
    const claims = classClaims(d.stints);
    const classOf = resolveClassOf(claims);
    return {
      id: idOf.get(d) as string,
      formerIds: [...(formerIdsOf.get(d) ?? [])].sort(),
      ...namesOf(d.stints, before.get(idOf.get(d) as string), decided),
      classOf,
      classOfConflicts: classOfConflicts(claims, classOf),
      identifiers: d.identifiers,
      stints: d.stints,
    };
  });
  decided.assertEachFitsOne(drift);
  return players;
}

type Names = Pick<Player, 'name' | 'nameParts' | 'names' | 'aliases'>;

/** The official name, part by part, and what every other spelling is (src/domain/names/official-name.ts, name-parts.ts). */
function namesOf(stints: readonly Stint[], was: Player | undefined, decided: DecidedNames): Names {
  const listed = spellingsInOrder(stints);
  if (was !== undefined && keepsNames(was, stints, listed)) return namesKept(was, stints, decided);
  const entry = decided.forPlayer(listed, stints);
  const seenAs = stints.flatMap((s) => s.observations.flatMap((o) => (o.name ? [seen(s, o, o.name)] : [])));
  const choice = chooseNames(listed, seenAs, entry);
  const nameParts = settleNameParts(choice.name, seenAs, choice.aliases, entry?.parts);
  return { nameParts, ...namesWithParts(choice.name, choice.aliases, nameParts) };
}

/**
 * Whether a player keeps the names she had: a team of her latest season has her by an initial alone (its stat sheet lists
 * her and its roster does not), which could be one of them, and no row spells her a way they do not.
 */
function keepsNames(was: Player, stints: readonly Stint[], listed: readonly string[]): boolean {
  const { season } = [...stints].sort(latestFirst)[0];
  const had = new Set(was.names.map(nameKey));
  const byInitialAlone = (s: Stint) => {
    const lines = s.observations.flatMap((o) => o.name ?? []);
    return lines.length > 0 && lines.every((n) => isShortName(n) && was.names.some((full) => isShortFor(n, full)));
  };
  return stints.some((s) => s.season === season && !s.gone && byInitialAlone(s)) && listed.every((n) => isShortName(n) || had.has(nameKey(n)));
}

/** The names a player had, or, where a person has decided one, what the decision makes of them. */
function namesKept({ name, nameParts, names, aliases }: Player, stints: readonly Stint[], decided: DecidedNames): Names {
  const entry = decided.forPlayer(names, stints);
  if (entry === undefined) return { name, nameParts, names, aliases };
  const choice = chooseNames(names, [], entry);
  const lastName = nameParts.last === null ? [] : [{ name, src: 'registry', season: '', lastName: nameParts.last }];
  const parts = settleNameParts(choice.name, lastName, choice.aliases, entry.parts);
  return { nameParts: parts, ...namesWithParts(choice.name, choice.aliases, parts) };
}

const seen = (s: Stint, o: Observation, name: string): SpellingSeen & { lastName?: string } => ({
  name,
  src: o.src,
  season: s.season,
  ...(o.lastName !== undefined ? { lastName: o.lastName } : {}),
  ...(o.src === 'assembled-roster' && o.url ? { url: o.url } : {}),
});

/**
 * A player's spellings, her latest stint's name first. A stat sheet's rebuilt name comes last, and is listed only when no
 * other source spells that name; its abbreviated one is listed only when no spelling could be the name in full.
 */
function spellingsInOrder(stints: readonly Stint[]): string[] {
  const latest = [...stints].sort(latestFirst);
  const observations = latest.flatMap((s) => s.observations);
  const onSheet = (o: Observation) => o.src === 'maxpreps-stats';
  const onlyOnSheets = (s: Stint) => s.observations.every((o) => o.name === undefined || onSheet(o));
  const spelled = new Set([(latest.find((s) => !onlyOnSheets(s)) ?? latest[0]).name]);
  for (const o of observations) if (o.name && !onSheet(o)) spelled.add(o.name);
  const keys = new Set([...spelled].map(nameKey));
  for (const o of observations) {
    if (!o.name || !onSheet(o) || isShortName(o.name) || keys.has(nameKey(o.name))) continue;
    spelled.add(o.name);
    keys.add(nameKey(o.name));
  }
  return [...spelled].filter((n) => !isShortName(n) || ![...spelled].some((full) => isShortFor(n, full)));
}

/** The names a person has decided (data/player-identity.json `names`), and which players each one was used for. */
class DecidedNames {
  private readonly byName = new Map<string, NamesEntry[]>();
  private readonly usedBy = new Map<NamesEntry, Array<{ name: string; listed: boolean }>>();

  constructor(private readonly entries: readonly NamesEntry[]) {
    for (const e of entries) {
      const k = `${teamKey(e)} ${nameKey(e.name)}`;
      this.byName.set(k, [...(this.byName.get(k) ?? []), e]);
    }
  }

  /** The entry for a player with these spellings on the teams of these stints. Two entries for one player stop the build. */
  forPlayer(spelled: readonly string[], stints: readonly Stint[]): NamesEntry | undefined {
    const teams = [...new Set(stints.map(teamKey))];
    const found = [...new Set(spelled.flatMap((n) => teams.flatMap((t) => this.byName.get(`${t} ${nameKey(n)}`) ?? [])))];
    if (found.length > 1) {
      throw new Error(`registry: data/player-identity.json names gives ${found.length} entries for one player (${found.map((e) => e.name).join(', ')}): give one`);
    }
    const [entry] = found;
    if (entry) {
      const underThis = (n: string | undefined) => n !== undefined && nameKey(n) === nameKey(entry.name);
      const listed = stints.some((s) => !s.gone && teamKey(s) === teamKey(entry) && [s.name, ...s.observations.map((o) => o.name)].some(underThis));
      this.usedBy.set(entry, [...(this.usedBy.get(entry) ?? []), { name: spelled[0], listed }]);
    }
    return entry;
  }

  /**
   * An entry that fits two players the team lists under its name stops the build. A record whose row of that name is gone
   * is not a second one: a coach who enters a player again leaves one behind. One that fits none (the name left every
   * source) is drift.
   */
  assertEachFitsOne(drift: ReportDrift): void {
    for (const e of this.entries) {
      const by = this.usedBy.get(e) ?? [];
      if (by.length === 0) {
        drift('names', e, e.name, 'names gives the official name of a player no source lists under this name');
        continue;
      }
      const listed = by.filter((p) => p.listed).map((p) => p.name);
      if (listed.length > 1) {
        throw new Error(
          `registry: data/player-identity.json names "${e.name}" (${e.sport} ${e.team}) fits ${listed.length} players (${listed.join(', ')}): name one player by a spelling her lists use`,
        );
      }
    }
  }
}

/** Every statement that implies another class year than the one her sources agree on, each said once. */
function classOfConflicts(claims: readonly ClassClaim[], classOf: number | null): ClassOfConflict[] {
  const conflicts = claims
    .filter((c) => c.classOf !== classOf)
    .map(
      ({ classOf: other, stint, o }): ClassOfConflict => ({
        classOf: other,
        season: stint.season,
        sport: stint.sport,
        team: stint.team,
        level: stint.level,
        src: o.src,
        ...(o.kind ? { kind: o.kind } : {}),
        ...(o.url ? { url: o.url } : {}),
      }),
    );
  return [...new Map(conflicts.map((c) => [JSON.stringify(c), c])).values()];
}
