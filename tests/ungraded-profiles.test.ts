/**
 * A recruiting profile on a roster row with no grade (README, "Girls soccer and boys basketball: recruiting",
 * "Rows with no grade"). lib/players/rosters.ts checks a stated class year against the grade a row shows, and a
 * row with no grade has nothing to check it by, so since 2026-11-25 (owner's decision) such a row may take a page
 * on a class year with no grade to confirm it. What still holds, read from the files of every sport whatever
 * the run is for: the class year the page states is one a high school roster has this season (class of 2027 to
 * 2030 in 26-27), never a graduate's or a middle schooler's. The pages are the person's (data/player-accounts.json),
 * found on her rows through each sport's data/<sport>/team-rosters.json, which names every row by its person.
 */

import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

type Row = { playerId: string | null; grade: number | null; name: string };
type Team = { slug: string; varsity: { players: Row[] }; jv: { players: Row[] } };
type Account = { platform: string; url: string; classOf: number | null };

const read = <T,>(path: string): T => JSON.parse(readFileSync(path, 'utf8')) as T;
const SPORTS = ['field-hockey', 'soccer', 'basketball', 'volleyball'] as const;
const accounts = new Map(
  read<{ players: Array<{ playerId: string; accounts: Account[] }> }>('data/player-accounts.json').players.map((p) => [p.playerId, p.accounts]),
);

describe('profiles on rows with no grade', () => {
  for (const sport of SPORTS) {
    it(`${sport}: state a class year in high school this season, or none`, () => {
      const rosters = read<{ season: string; teams: Team[] }>(`data/${sport}/team-rosters.json`);
      const senior = 2000 + Number(rosters.season.slice(3));
      const inSchool = (y: number) => y >= senior && y <= senior + 3;
      const off: string[] = [];
      let ungraded = 0;
      for (const t of rosters.teams) {
        for (const level of ['varsity', 'jv'] as const) {
          for (const p of t[level].players) {
            // A graded row (its list's grade, or one a person recorded from another page): lib/players/rosters.ts checks it.
            if (p.playerId === null || p.grade !== null) continue;
            ungraded += 1;
            for (const x of accounts.get(p.playerId) ?? []) {
              if (x.classOf !== null && !inSchool(x.classOf)) off.push(`${level} ${t.slug} / ${p.name}: ${x.platform} says ${x.classOf}`);
            }
          }
        }
      }
      expect(ungraded).toBeGreaterThan(0);
      expect(off).toEqual([]);
    });
  }
});
