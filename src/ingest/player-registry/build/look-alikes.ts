/**
 * Pairs of players a person should look at. Nothing is joined here: a nickname, a near spelling, another sport or another
 * school is never enough, so each pair is a question, and data/player-identity.json holds the answers.
 *
 *   possible-match         two players of one team whose names look like one person's
 *   same-name-other-sport  one name at one school in two sports
 *   possible-transfer      one name at two schools, never in the same season
 *
 * A pair is asked about only while the two class years are a year apart at most and nobody has settled it.
 */

import type { SportId } from '../../../catalog/sports/current';
import { nameKey } from '../../../domain/names/name-compare';
import type { Player, ReviewItem } from '../registry-schema';
import { classClaims, classGap, classOfFor } from './class-years';
import type { SettledPairs } from './decisions';
import { byText, teamKey } from './keys';
import { isShortName, namesLookAlike } from './name-rules';

export function lookAlikes(players: readonly Player[], settled: SettledPairs): ReviewItem[] {
  return [...possibleMatches(players, settled), ...sameNameOtherSport(players, settled), ...possibleTransfers(players, settled)];
}

const unique = <T>(items: Iterable<T>): T[] => [...new Set(items)];

const seasonsOf = (...players: readonly Player[]) => unique(players.flatMap((p) => p.stints.map((s) => s.season))).sort();

const fullNamesOf = (p: Player) => p.names.filter((n) => !isShortName(n));

const nameKeysOf = (p: Player) => unique(fullNamesOf(p).map(nameKey)).filter((k) => k !== '');

const hasCareer = (p: Player) => p.identifiers.some((i) => i.kind === 'maxpreps-career');

const classYearsOf = (p: Player) => new Set(classClaims(p.stints).flatMap((c) => (c.rejected ? [] : [c.classOf])));

const yearsApart = (a: Player, b: Player) => classGap(classYearsOf(a), classYearsOf(b)) > 1;

/** Every pair of players filed under one key, the keys in order. */
function* pairsUnder(players: readonly Player[], keysOf: (p: Player) => readonly string[]): Generator<[key: string, a: Player, b: Player]> {
  const filed = new Map<string, Player[]>();
  for (const p of players) {
    for (const k of keysOf(p)) {
      const there = filed.get(k);
      if (there) there.push(p);
      else filed.set(k, [p]);
    }
  }
  for (const [key, group] of [...filed].sort(([a], [b]) => byText(a, b))) {
    for (let i = 0; i < group.length; i += 1) for (let j = i + 1; j < group.length; j += 1) yield [key, group[i], group[j]];
  }
}

/**
 * Two players of one team whose names look like one person's, or are one name when a list no longer has one of the two (a
 * coach can delete a player and enter her again, under a new career id). A pair one list names side by side (two rows of
 * one roster page, two lines of one stat sheet) is two people unless they wear the same number there, so those are left
 * out: sisters are not a question.
 */
function possibleMatches(players: readonly Player[], settled: SettledPairs): ReviewItem[] {
  const out: ReviewItem[] = [];
  for (const [key, a, b] of pairsUnder(players, (p) => unique(p.stints.map(teamKey)))) {
    const [sport, team] = key.split(' ') as [SportId, string];
    // One name outright, of two players on the lists, is link-names.ts's business: it joined them, or listed why not.
    const oneIsGone = isGone(sport, team, a) !== isGone(sport, team, b);
    const keysOfA = new Set(fullNamesOf(a).map(nameKey));
    if (!oneIsGone && fullNamesOf(b).some((y) => keysOfA.has(nameKey(y)))) continue;
    const pair = fullNamesOf(a)
      .flatMap((x) => fullNamesOf(b).map((y) => [x, y] as const))
      .find(([x, y]) => namesLookAlike(x, y));
    if (!pair || yearsApart(a, b) || settled.hasPlayers(sport, team, a, b) || (!oneIsGone && listedSideBySide(sport, team, a, b))) continue;
    const shared = numbersWorn(sport, team, a).filter((n) => numbersWorn(sport, team, b).includes(n));
    out.push({
      kind: 'possible-match',
      sport,
      team,
      seasons: seasonsOf(a, b),
      names: [...pair],
      players: [a.id, b.id],
      note:
        `"${pair[0]}" (${seasonsOf(a).join(', ')}) and "${pair[1]}" (${seasonsOf(b).join(', ')}) may be one player of this team` +
        (shared.length ? `; both wear #${shared.sort().join(', #')}` : '') +
        (hasCareer(a) && hasCareer(b) ? '; each has its own MaxPreps career id' : '') +
        `: not joined. If they are one, say so in data/player-identity.json sameAs.`,
    });
  }
  return out;
}

const stintsOn = (sport: SportId, team: string, p: Player) => p.stints.filter((s) => s.sport === sport && s.team === team);

/** Whether no list of the team has the player any more. */
const isGone = (sport: SportId, team: string, p: Player) => stintsOn(sport, team, p).every((s) => s.gone === true);

const numbersWorn = (sport: SportId, team: string, p: Player) => unique(stintsOn(sport, team, p).flatMap((s) => (s.jersey ? [s.jersey] : [])));

/** Whether some list of the team names both, and none that does gives them one number. */
function listedSideBySide(sport: SportId, team: string, a: Player, b: Player): boolean {
  const lists = (p: Player) => new Map(stintsOn(sport, team, p).flatMap((s) => s.observations.map((o) => [`${s.season} ${s.level} ${o.src}`, o.jersey] as const)));
  const [listsOfA, listsOfB] = [lists(a), lists(b)];
  const together = [...listsOfA.keys()].filter((k) => listsOfB.has(k));
  return together.length > 0 && !together.some((k) => listsOfA.get(k) !== undefined && listsOfA.get(k) === listsOfB.get(k));
}

/** One name at one school in two sports: a name is never joined across sports. */
function sameNameOtherSport(players: readonly Player[], settled: SettledPairs): ReviewItem[] {
  const out: ReviewItem[] = [];
  const schoolAndName = (p: Player) => unique(p.stints.map((s) => s.team)).flatMap((team) => nameKeysOf(p).map((k) => `${team} ${k}`));
  for (const [key, a, b] of pairsUnder(players, schoolAndName)) {
    const team = key.slice(0, key.indexOf(' '));
    const sportsAt = (p: Player) => unique(p.stints.filter((s) => s.team === team).map((s) => s.sport)).sort();
    const [sportsA, sportsB] = [sportsAt(a), sportsAt(b)];
    if (sportsA.some((s) => sportsB.includes(s)) || yearsApart(a, b) || settled.hasPlayers(null, team, a, b)) continue;
    out.push({
      kind: 'same-name-other-sport',
      sport: sportsA[0],
      team,
      seasons: seasonsOf(a, b),
      names: unique([a.name, b.name]),
      players: [a.id, b.id],
      note: `${a.name} (${sportsA.join(', ')}) and ${b.name} (${sportsB.join(', ')}) share a name at this school and no MaxPreps career id in common: a name is never joined across sports, so they are two records.`,
    });
  }
  return out;
}

/** No high school career spans more than four seasons. */
const MAX_SEASONS_APART = 3;

/**
 * One name at two schools, never in the same season: a player who changed schools, or two people. A season at both schools
 * (in any sports) is two people at once, and not a question; a school both played at is the rules' above.
 */
function possibleTransfers(players: readonly Player[], settled: SettledPairs): ReviewItem[] {
  const out: ReviewItem[] = [];
  const asked = new Set<string>();
  for (const [, a, b] of pairsUnder(players, nameKeysOf)) {
    const pairId = [a.id, b.id].sort().join(' ');
    if (asked.has(pairId)) continue;
    const schoolsOfB = new Set(b.stints.map((s) => s.team));
    if (a.stints.some((s) => schoolsOfB.has(s.team))) continue;
    const [seasonsA, seasonsB] = [seasonsOf(a), seasonsOf(b)];
    if (seasonsA.some((x) => seasonsB.includes(x))) continue;
    const starts = [...seasonsA, ...seasonsB].map((x) => Number(x.slice(0, 2)));
    if (Math.max(...starts) - Math.min(...starts) > MAX_SEASONS_APART) continue;
    if (yearsApart(a, b) || settled.hasTransfer(a, b)) continue;
    // A class year outside a season's four high school classes (a graduate, an eighth-grader) is two people.
    if (!inHighSchool(a, seasonsB) || !inHighSchool(b, seasonsA)) continue;
    asked.add(pairId);
    out.push(transferQuestion(...((seasonsA[0] <= seasonsB[0] ? [a, b] : [b, a]) as [Player, Player])));
  }
  return out;
}

/** Whether the player's class year (when known) is one a high school roster of each of `seasons` can hold. */
const inHighSchool = ({ classOf }: Player, seasons: readonly string[]) =>
  classOf === null || seasons.every((season) => classOf >= classOfFor(season, 12) && classOf <= classOfFor(season, 9));

function transferQuestion(early: Player, late: Player): ReviewItem {
  const where = (p: Player) =>
    [...new Map(p.stints.map((s) => [`${s.team} ${s.sport}`, s])).values()]
      .map(({ sport, team }) => `${team} ${sport} ${unique(stintsOn(sport, team, p).map((s) => s.season)).sort().join(', ')}`)
      .join('; ');
  const first = [...early.stints].sort((x, y) => byText(x.season, y.season))[0];
  return {
    kind: 'possible-transfer',
    sport: first.sport,
    team: first.team,
    seasons: seasonsOf(early, late),
    names: unique([early.name, late.name]),
    players: [early.id, late.id],
    note:
      `${early.name} (${where(early)}) and ${late.name} (${where(late)}) share a name, never play in the same season and their class years do not contradict` +
      `${hasCareer(early) && hasCareer(late) ? '; each has its own MaxPreps career id' : ''}: a player who changed schools, or two people. Not joined: ` +
      `if one, say so in data/player-identity.json sameAs (the earlier school's name, the later one's career or name); if two, in notSame with otherTeam.`,
  };
}
