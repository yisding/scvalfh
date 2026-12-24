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
import { isShortName } from './name-rules';

type NamesEntry = PlayerIdentity['names'][number];

/** One record a draft, in the drafts' order. */
export function playerRecords(drafts: readonly Draft[], { idOf, formerIdsOf }: Identities, identity: PlayerIdentity, drift: ReportDrift): Player[] {
  const decided = new DecidedNames(identity.names);
  const players = drafts.map((d): Player => {
    const claims = classClaims(d.stints);
    const classOf = resolveClassOf(claims);
    return {
      id: idOf.get(d) as string,
      formerIds: [...(formerIdsOf.get(d) ?? [])].sort(),
      ...namesOf(d.stints, decided),
      classOf,
      classOfConflicts: classOfConflicts(claims, classOf),
      identifiers: d.identifiers,
      stints: d.stints,
    };
  });
  decided.assertEachFitsOne(drift);
  return players;
}

/** The official name, part by part, and what every other spelling is (src/domain/names/official-name.ts, name-parts.ts). */
function namesOf(stints: readonly Stint[], decided: DecidedNames): Pick<Player, 'name' | 'nameParts' | 'names' | 'aliases'> {
  const spelled = spellingsInOrder(stints);
  const entry = decided.forPlayer(spelled, stints);
  const seenAs = stints.flatMap((s) => s.observations.flatMap((o) => (o.name ? [seen(s, o, o.name)] : [])));
  const choice = chooseNames(spelled, seenAs, entry);
  const nameParts = settleNameParts(choice.name, seenAs, choice.aliases, entry?.parts);
  const { name, names, aliases } = namesWithParts(choice.name, choice.aliases, nameParts);
  return { name, nameParts, names, aliases };
}

const seen = (s: Stint, o: Observation, name: string): SpellingSeen & { lastName?: string } => ({
  name,
  src: o.src,
  season: s.season,
  ...(o.lastName !== undefined ? { lastName: o.lastName } : {}),
  ...(o.src === 'assembled-roster' && o.url ? { url: o.url } : {}),
});

/**
 * A player's spellings, her latest stint's name first. A stat sheet's rebuilt or abbreviated name comes last, and is
 * listed only when no other source spells that name.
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
  return [...spelled];
}

/** The names a person has decided (data/player-identity.json `names`), and which players each one was used for. */
class DecidedNames {
  private readonly byName = new Map<string, NamesEntry[]>();
  private readonly usedBy = new Map<NamesEntry, string[]>();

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
    if (entry) this.usedBy.set(entry, [...(this.usedBy.get(entry) ?? []), spelled[0]]);
    return entry;
  }

  /** An entry that fits two players stops the build. One that fits none (the name left every source) is drift. */
  assertEachFitsOne(drift: ReportDrift): void {
    for (const e of this.entries) {
      const by = this.usedBy.get(e) ?? [];
      if (by.length === 0) {
        drift('names', e, e.name, 'names gives the official name of a player no source lists under this name');
      } else if (by.length > 1) {
        throw new Error(
          `registry: data/player-identity.json names "${e.name}" (${e.sport} ${e.team}) fits ${by.length} players (${by.join(', ')}): name one player by a spelling her lists use`,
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
