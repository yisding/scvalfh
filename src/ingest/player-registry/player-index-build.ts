/**
 * Writes data/<sport>/player-index.json from the registry `pnpm build-players` has just built. Its contract, and why the
 * file exists, is src/domain/players/player-index-schema.ts.
 */

import type { SportId } from '../../catalog/sports/current';
import type { AccountsFile } from '../../domain/players/accounts-schema';
import { maxPrepsCareerId, primaryFirst } from '../../domain/players/accounts-schema';
import type { IndexAccountTuple, PlayerIndexFile } from '../../domain/players/player-index-schema';
import type { TeamRostersFile } from '../../domain/players/team-rosters-schema';
import { SQUAD_LEVELS } from '../../domain/players/team-rosters-schema';
import type { Observation, PlayersFile } from './registry-schema';

export const PLAYER_INDEX_NOTES = [
  'What this sport\'s pages show of the people on its rosters that is filed under the person: their recruiting pages (data/player-accounts.json), and the people something is filed under whom no roster lists any more. Written by pnpm build-players from the registry; never edited by hand.',
  'Which row a person is on is in team-rosters.json, which names every roster line by the person\'s id.',
];

const MAXPREPS_PAGES = new Set(['maxpreps-roster', 'maxpreps-jv-roster', 'maxpreps-freshman-roster']);

const SCHOOL_LISTS = new Set(['school-roster', 'school-jv-roster', 'school-freshman-roster', 'assembled-roster']);

/** Whether a statement is a row of a roster list. A line of a stat sheet is none, though it names a player of the team. */
const onRosterList = (o: Observation) => (MAXPREPS_PAGES.has(o.src) && o.athleteId !== undefined) || (SCHOOL_LISTS.has(o.src) && o.name !== undefined);

/** The season a sport's registry stints are current in: the latest it holds. */
export function currentSeason(file: PlayersFile, sport: SportId): string | null {
  const seasons = file.built.filter((b) => b.sport === sport).map((b) => b.season).sort();
  return seasons.at(-1) ?? null;
}

/** person → the MaxPreps careers of her rows on one sport's rosters (varsity, JV and, where the sport has one, freshman). */
function careersOnRosters(rosters: TeamRostersFile): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>();
  for (const t of rosters.teams) {
    for (const level of SQUAD_LEVELS) {
      for (const l of t[level]?.players ?? []) {
        if (l.playerId === null || !l.maxpreps) continue;
        const set = out.get(l.playerId) ?? new Set<string>();
        for (const c of l.maxpreps.careerIds) set.add(c);
        out.set(l.playerId, set);
      }
    }
  }
  return out;
}

/**
 * Whether a MaxPreps career is the person's in another sport and not in `sport`: a career MaxPreps lists on one of
 * her rows in another sport's rosters and on none of hers in this one. MaxPreps sometimes keeps one player under two
 * careers, one a sport (Gilroy's Hailey Moncada, 2026-12-12: field hockey under one, soccer under the other); her
 * field hockey career page is hers, but it is no page of her soccer row, and it is neither a roster that stopped
 * listing her nor a link that was never hers, so it is no drift there either. A career no row lists any more is
 * none of these, and stays (drift, src/domain/players/row-profiles.ts pagesForRow). `rosters` is every sport's team-rosters
 * as pnpm build-players writes them.
 */
export function careerOfAnotherSport(rosters: ReadonlyMap<SportId, TeamRostersFile>, sport: SportId): (playerId: string, careerId: string) => boolean {
  const bySport = new Map([...rosters].map(([s, f]) => [s, careersOnRosters(f)] as const));
  const here = bySport.get(sport) ?? new Map<string, Set<string>>();
  return (playerId, careerId) =>
    !(here.get(playerId)?.has(careerId) ?? false) && [...bySport].some(([s, m]) => s !== sport && (m.get(playerId)?.has(careerId) ?? false));
}

/**
 * The index for one sport, from a registry: the recruiting pages of the people on the sport's current roster lists, and
 * those something is filed under whom no list names any more: the registry marks her stint `gone`, or only a stat sheet
 * still says anything of it.
 * A MaxPreps career page `elsewhere` calls another sport's (careerOfAnotherSport) is left out.
 */
export function buildPlayerIndex(
  file: PlayersFile,
  sport: SportId,
  builtBy: string,
  accounts: AccountsFile | null = null,
  /** The people something is filed under; everyone when null. */
  filed: ReadonlySet<string> | null = null,
  /** Whether a person's MaxPreps career is hers in another sport and not this one; none is when null. */
  elsewhere: ((playerId: string, careerId: string) => boolean) | null = null,
): PlayerIndexFile {
  const season = currentSeason(file, sport);
  /** The people a roster list of this season names. */
  const listed = new Set<string>();
  /** person → the team of a stint of this season no roster list names her on. */
  const goneAt = new Map<string, string>();
  if (season !== null) {
    for (const p of file.players) {
      for (const s of p.stints) {
        // A club stint (a club person's, src/ingest/player-registry/club-people.ts) is no school's row: the club index is hers.
        if (s.sport !== sport || s.season !== season || s.level === 'club') continue;
        if (!s.gone && s.observations.some(onRosterList)) listed.add(p.id);
        else if (!goneAt.has(p.id)) goneAt.set(p.id, s.team);
      }
    }
  }
  const gone = [...goneAt]
    .filter(([id]) => !listed.has(id) && (filed === null || filed.has(id)))
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return {
    builtBy,
    sport,
    season,
    notes: PLAYER_INDEX_NOTES,
    jvResearch: accounts?.jvResearch[sport] ?? null,
    accountColumns: ['platform', 'url', 'sports', 'classOf'],
    accounts: Object.fromEntries(
      (accounts?.players ?? [])
        .filter((p) => listed.has(p.playerId))
        .map((p): [string, IndexAccountTuple[]] => [
          p.playerId,
          primaryFirst(p.accounts)
            .filter((a) => {
              const career = a.platform === 'maxpreps' ? maxPrepsCareerId(a.url) : null;
              return career === null || elsewhere === null || !elsewhere(p.playerId, career);
            })
            .map((a): IndexAccountTuple => [a.platform, a.url, a.sports ? [...a.sports] : null, a.classOf]),
        ])
        .filter(([, list]) => list.length > 0),
    ),
    gone,
  };
}

/** The file as it is committed: the header as JSON.stringify writes it, then one row, and one person's accounts, per line. */
export function formatPlayerIndex(f: PlayerIndexFile): string {
  const { accounts, gone, ...head } = f;
  const top = JSON.stringify(head, null, 2).replace(/\n}$/, '');
  const people = Object.entries(accounts).map(([id, a]) => `    ${JSON.stringify(id)}: ${JSON.stringify(a)}`).join(',\n');
  const left = gone.map((g) => `    ${JSON.stringify(g)}`).join(',\n');
  return `${top},\n  "accounts": {${people ? `\n${people}\n  ` : ''}},\n  "gone": [${left ? `\n${left}\n  ` : ''}]\n}\n`;
}
