/**
 * The Zod contract for data/<sport>/player-index.json: what one sport's pages show of the people on its rosters
 * that is filed under the person and not under a team. Written by `pnpm build-players` from the registry it has
 * just built, never by hand.
 *
 * Why it exists. What the repository knows about a PERSON (her recruiting pages: data/player-accounts.json) is
 * filed under her registry id, in one file for every sport, with its maintainers' notes. A build bundles only its
 * own sport's share, so this file carries it: the recruiting pages of the people on this sport's current rosters
 * (`accounts`: platform, URL, sports and class year), and this sport's JV round of looking for them
 * (`jvResearch`).
 *
 * Which row a person is on is not here: data/<sport>/team-rosters.json (lib/players/team-rosters-schema.ts) names
 * every roster line by the person's id, so a page finds her row there. This file once carried that bridge (a
 * row of MaxPreps' by its per-season athlete id, a school's list by a name → the person), before the rosters
 * themselves were built from the registry.
 *
 * It also names the people something is filed under whose every row of this season no source lists any more
 * (`gone`), so their club ties and commitment are reported as roster drift and not silently dropped.
 */

import { z } from 'zod';

import { JvResearchSchema, maxPrepsCareerId, primaryFirst, type AccountsFile } from './accounts-schema';
import type { PlayersFile } from './registry-schema';
import { SQUAD_LEVELS, type TeamRostersFile } from './team-rosters-schema';
import { httpsUrl, playerId } from '../schema-primitives';
import { SPORT_IDS, type SportId } from '../sports/current';

const text = z.string().min(1);
const seasonYearPattern = z.string().regex(/^\d{2}-\d{2}$/, 'expected a season year like 26-27');

/** One account as a page shows it: [platform, url, sports (null: every sport, a MaxPreps page), classOf]. */
export const IndexAccountSchema = z.tuple([z.string().min(1), httpsUrl, z.array(text).min(1).nullable(), z.number().int().nullable()]);
export type IndexAccountTuple = z.infer<typeof IndexAccountSchema>;

/**
 * A person's index pages without the ones a row does not show (owner decision 2026-12-15: "we only want to display
 * one recruiting page per site. But keep the other ones in our data"): a page is left out when an earlier page on its
 * platform shows her in a sport it shows her in too. The index lists her primary page first of its platform
 * (accounts-schema.ts primaryFirst), so of several pages on a platform in a sport the primary is the one kept, and a
 * page that shares any of its sports with the primary goes with the others. A page whose sports are not given covers
 * every sport. A MaxPreps career page is the exception: each is kept, since a row shows only the page of its own
 * career (lib/players/rosters.ts pagesForRow), so a person with two careers shows each on its own rows.
 */
export function oneEachSite<T extends Pick<IndexAccountTuple, 0 | 2>>(pages: readonly T[]): T[] {
  const kept: T[] = [];
  const overlaps = (a: T[2], b: T[2]) => a === null || b === null || a.some((x) => b.includes(x));
  for (const p of pages) if (p[0] === 'maxpreps' || !kept.some((k) => k[0] === p[0] && overlaps(k[2], p[2]))) kept.push(p);
  return kept;
}

export const PlayerIndexFileSchema = z
  .object({
    builtBy: text,
    sport: z.enum(SPORT_IDS),
    /** The season the rows are of ("26-27"); null for a sport that lists no players. */
    season: seasonYearPattern.nullable(),
    notes: z.array(text),
    /** This sport's JV round of looking for recruiting pages (data/player-accounts.json jvResearch), or null. */
    jvResearch: JvResearchSchema.nullable(),
    accountColumns: z.tuple([z.literal('platform'), z.literal('url'), z.literal('sports'), z.literal('classOf')]),
    /**
     * The recruiting pages of the people on this sport's current rosters, by person, in data/player-accounts.json's
     * order but for a primary page, which comes before the others on its platform (accounts-schema.ts primaryFirst).
     */
    accounts: z.record(playerId, z.array(IndexAccountSchema).min(1)),
    /**
     * [playerId, team]: a person something is filed under whose every row of this season in this sport no source
     * lists any more (a stint the registry marks `gone`: a coach dropped her row), on the team of that row. Her club
     * ties and commitment are roster drift here (lib/players/clubs.ts, commits.ts): reported, not silently dropped.
     */
    gone: z.array(z.tuple([playerId, text])),
  })
  .strict()
  .superRefine((f, ctx) => {
    const gone = new Set<string>();
    for (const [id] of f.gone) {
      if (gone.has(id)) ctx.addIssue({ code: 'custom', path: ['gone'], message: `${id} is listed twice` });
      gone.add(id);
      if (f.accounts[id]) ctx.addIssue({ code: 'custom', path: ['gone'], message: `${id} has pages shown and is gone` });
    }
  });
export type PlayerIndexFile = z.infer<typeof PlayerIndexFileSchema>;

export const PLAYER_INDEX_NOTES = [
  'What this sport\'s pages show of the people on its rosters that is filed under the person: their recruiting pages (data/player-accounts.json), and the people something is filed under whom no roster lists any more. Written by pnpm build-players from the registry; never edited by hand.',
  'Which row a person is on is in team-rosters.json, which names every roster line by the person\'s id.',
];

const MAXPREPS_PAGES = new Set(['maxpreps-roster', 'maxpreps-jv-roster', 'maxpreps-freshman-roster']);
const SCHOOL_LISTS = new Set(['school-roster', 'school-jv-roster', 'school-freshman-roster', 'assembled-roster']);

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
 * none of these, and stays (drift, lib/players/rosters.ts pagesForRow). `rosters` is every sport's team-rosters
 * as pnpm build-players writes them.
 */
export function careerOfAnotherSport(rosters: ReadonlyMap<SportId, TeamRostersFile>, sport: SportId): (playerId: string, careerId: string) => boolean {
  const bySport = new Map([...rosters].map(([s, f]) => [s, careersOnRosters(f)] as const));
  const here = bySport.get(sport) ?? new Map<string, Set<string>>();
  return (playerId, careerId) =>
    !(here.get(playerId)?.has(careerId) ?? false) && [...bySport].some(([s, m]) => s !== sport && (m.get(playerId)?.has(careerId) ?? false));
}

/**
 * The index for one sport, from a registry: the recruiting pages of the people a source lists on the sport's
 * current rosters, and those something is filed under whom none lists any more (a stint the registry marks `gone`).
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
  /** person → the team of a stint of this season no source lists any more. */
  const goneAt = new Map<string, string>();
  if (season !== null) {
    for (const p of file.players) {
      for (const s of p.stints) {
        // A club stint (a club person's, lib/players/club-people.ts) is no school's row: the club index is hers.
        if (s.sport !== sport || s.season !== season || s.level === 'club') continue;
        if (s.gone) {
          if (!goneAt.has(p.id)) goneAt.set(p.id, s.team);
          continue;
        }
        if (s.observations.some((o) => (MAXPREPS_PAGES.has(o.src) && o.athleteId) || (SCHOOL_LISTS.has(o.src) && o.name))) listed.add(p.id);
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
