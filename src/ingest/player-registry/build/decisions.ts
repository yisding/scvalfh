/**
 * What a person has decided about who is who (data/player-identity.json), as the questions the build asks of it: are two
 * careers two people, is a pair of players settled, and which entries do the sources no longer support.
 *
 * Every list of the file is keyed here, so that an entry is found the same way wherever it applies.
 */

import type { SportId } from '../../../catalog/sports/current';
import { nameKey } from '../../../domain/names/name-compare';
import type { RosterDrift } from '../../../domain/players/roster-drift';
import type { Player, PlayerIdentity } from '../registry-schema';

export type SameAs = PlayerIdentity['sameAs'][number];

/** What a build may say beside the file it returns. */
export interface BuildOptions {
  /**
   * Told of each data/player-identity.json entry the sources no longer support (src/domain/players/roster-drift.ts): a
   * `sameAs`, `rowSplits` or `distinct` career no source lists, a `names` entry that fits no player. A roster refresh
   * makes these (a coach re-entering a roster, MaxPreps dropping a duplicate row) with no edit of the curation file, so
   * they are left out and reported rather than failing the build, and with it the refresh's rosters.
   * scripts/checks/roster-drift.ts fails a pull request whose own entries drift (a mistyped career id).
   */
  onDrift?: (d: RosterDrift) => void;
}

/** Reports a curation entry the sources no longer support. `section` names its list in the file. */
export type ReportDrift = (
  section: 'sameAs' | 'rowSplits' | 'distinct' | 'names',
  entry: { sport: string; team: string; name?: string },
  who: string,
  what: string,
) => void;

export function driftReporter(onDrift: NonNullable<BuildOptions['onDrift']>): ReportDrift {
  return (section, e, who, what) =>
    onDrift({ file: 'player-identity', teamSlug: e.team, who, key: identityDriftKey(section, e.sport, e.name ?? who), what, leftOut: 'record' });
}

/** RosterDrift.key of a data/player-identity.json entry: its list, sport and name (or, for `distinct`, its careers). */
export function identityDriftKey(section: string, sport: string, name: string): string {
  return `${section} ${sport} ${nameKey(name)}`;
}

/** Whether an `isName` entry names a player of its own team and sport (no `isTeam`/`isSport` elsewhere). */
export const sameTeam = (e: SameAs) => (e.isTeam ?? e.team) === e.team && (e.isSport ?? e.sport) === e.sport;

/** Whether a person has said that two MaxPreps careers are two people. */
export type AreDistinct = (careerA: string, careerB: string) => boolean;

export function distinctCareers(identity: PlayerIdentity): AreDistinct {
  const pairs = new Set(identity.distinct.map((d) => [...d.careerIds].sort().join('|')));
  return (a, b) => pairs.has([a, b].sort().join('|'));
}

/**
 * The key a `notSame` decision is found by. Two different names are a pair inside one sport's team, so the sport is part
 * of it; one name twice is two people of that name at the school, whatever they play, so it is not.
 */
function namesKey(sport: SportId | null, team: string, a: string, b: string): string {
  const [first, second] = [nameKey(a), nameKey(b)].sort();
  return `${first === second ? '*' : sport} ${team} ${first} ${second}`;
}

interface Side {
  sport: string;
  team: string;
  name: string;
}

/** The key a `notSame` across two schools is found by: each side's sport, school and name, in one order. */
function acrossKey(a: Side, b: Side): string {
  return `x ${[a, b].map((s) => `${s.sport} ${s.team} ${nameKey(s.name)}`).sort().join(' | ')}`;
}

/** Every pair a person has said is two people (`notSame`), under both keys it can be asked by. */
export class SettledPairs {
  private readonly keys: ReadonlySet<string>;

  constructor(identity: PlayerIdentity) {
    this.keys = new Set(
      identity.notSame.map((e) => {
        const [first, second] = e.names;
        return e.otherTeam !== undefined
          ? acrossKey({ sport: e.sport, team: e.team, name: first }, { sport: e.otherSport ?? e.sport, team: e.otherTeam, name: second })
          : namesKey(e.sport, e.team, first, second);
      }),
    );
  }

  /** Two names on one team of one sport; or, with `sport` null, one name at one school in two sports. */
  hasNames(sport: SportId | null, team: string, a: string, b: string): boolean {
    return this.keys.has(namesKey(sport, team, a, b));
  }

  /** The same question of two players, by any of their spellings. */
  hasPlayers(sport: SportId | null, team: string, a: Player, b: Player): boolean {
    return a.names.some((x) => b.names.some((y) => this.hasNames(sport, team, x, y)));
  }

  /** Two players at two schools (`notSame` with `otherTeam`). */
  hasTransfer(a: Player, b: Player): boolean {
    const sides = (p: Player) =>
      [...new Map(p.stints.flatMap((s) => p.names.map((name) => [`${s.sport} ${s.team} ${name}`, { sport: s.sport, team: s.team, name }] as const))).values()];
    return sides(a).some((x) => sides(b).some((y) => x.team !== y.team && this.keys.has(acrossKey(x, y))));
  }
}
