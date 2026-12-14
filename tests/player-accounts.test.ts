/**
 * data/player-accounts.json (lib/players/accounts-schema.ts): each person's own recruiting pages, filed under her
 * registry id, and what a build shows of them through its player index (lib/players/player-index.ts).
 */

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { AccountSchema, AccountsFileSchema, maxPrepsCareerId, type AccountsFile } from '../lib/players/accounts-schema';
import { accountsOfPerson, isCareerPage } from '../lib/players/player-index';
import { careerOfAnotherSport } from '../lib/players/player-index-schema';
import { readAccountsFile, teamRostersFile } from '../lib/players/registry-file';
import { TeamRostersFileSchema } from '../lib/players/team-rosters-schema';
import { getAllEnrichedRosters, getAllJvSquads } from '../lib/players/rosters';
import { SPORT_IDS, SPORT_LISTS_PLAYERS } from '../lib/sports/current';
import { REPO } from './helpers';

const file = readAccountsFile(REPO)!;

const page = (over: object) => ({
  platform: 'ncsa',
  url: 'https://www.ncsasports.org/field-hockey-recruiting/california/x/y/a-b',
  sports: ['field-hockey'],
  linkedBy: [{ build: 'field-hockey', list: 'varsity' }],
  classOf: 2028,
  note: null,
  ...over,
});
const person = (id: string, accounts: object[]) => ({ playerId: id, name: 'A B', accounts });
const withPeople = (players: object[]): unknown => ({ ...file, players });

describe('data/player-accounts.json', () => {
  it('validates, every sport\'s pages in one file, by person', () => {
    expect(AccountsFileSchema.safeParse(file).success).toBe(true);
    expect(file.players.length).toBeGreaterThan(0);
    // Pages only from the builds that list players; a build that lists none still says why it has no JV round.
    const builds = new Set(file.players.flatMap((p) => p.accounts.flatMap((a) => a.linkedBy.map((r) => r.build))));
    for (const build of builds) expect(SPORT_LISTS_PLAYERS[build], build).toBe(true);
    expect(Object.keys(file.jvResearch).sort()).toEqual([...SPORT_IDS].sort());
  });

  it('keeps a page two builds\' rounds linked as one account, with both rounds and every sport it shows', () => {
    const both = page({ sports: ['field-hockey', 'soccer'], linkedBy: [{ build: 'field-hockey', list: 'varsity' }, { build: 'soccer', list: 'varsity' }] });
    expect(AccountsFileSchema.safeParse(withPeople([person('p0000000001', [both])])).success).toBe(true);
    // Never the page twice, once for each round.
    const fh = page({});
    const soccer = page({ sports: ['soccer'], linkedBy: [{ build: 'soccer', list: 'varsity' }] });
    expect(AccountsFileSchema.safeParse(withPeople([person('p0000000001', [fh, soccer])])).success).toBe(false);
  });

  it('refuses a page on the wrong host, an unreadable URL, a page shared by two people and a person listed twice', () => {
    const ok = withPeople([person('p0000000001', [page({})])]);
    expect(AccountsFileSchema.safeParse(ok).success).toBe(true);
    expect(AccountSchema.safeParse(page({ url: 'https://my.sportsrecruits.com/athlete/a_b' })).success).toBe(false);
    expect(AccountSchema.safeParse(page({ platform: 'personal', url: 'https://?broken' })).success).toBe(false);
    expect(AccountsFileSchema.safeParse(withPeople([person('p0000000001', [page({})]), person('p0000000002', [page({})])])).success).toBe(false);
    expect(AccountsFileSchema.safeParse(withPeople([person('p0000000001', [page({})]), person('p0000000001', [page({ url: `${page({}).url}2` })])])).success).toBe(false);
    // In id order, so a rebuild writes the same bytes.
    expect(AccountsFileSchema.safeParse(withPeople([person('p0000000002', [page({})]), person('p0000000001', [page({ url: `${page({}).url}2` })])])).success).toBe(false);
  });

  it('takes one page per platform in each sport, names every page\'s sports but a MaxPreps career page\'s, and keeps MAX Field Hockey to field hockey', () => {
    const sr = (url: string, sports: string[]) => page({ platform: 'sportsrecruits', url, sports });
    expect(
      AccountsFileSchema.safeParse(
        withPeople([person('p0000000001', [sr('https://nfhca.sportsrecruits.com/athlete/a', ['field-hockey']), sr('https://iwlca.sportsrecruits.com/athlete/a', ['lacrosse'])])]),
      ).success,
    ).toBe(true);
    expect(
      AccountsFileSchema.safeParse(
        withPeople([person('p0000000001', [sr('https://iwlca.sportsrecruits.com/athlete/a', ['lacrosse']), sr('https://iwlca.sportsrecruits.com/athlete/b', ['lacrosse', 'soccer'])])]),
      ).success,
    ).toBe(false);
    expect(AccountSchema.safeParse(page({ sports: undefined })).success).toBe(false);
    const maxpreps = { platform: 'maxpreps', url: 'https://www.maxpreps.com/ca/x/y/athletes/a-b/?careerid=abc123', linkedBy: [{ build: 'field-hockey', list: 'varsity' }], classOf: null, note: null };
    expect(AccountSchema.safeParse(maxpreps).success).toBe(true);
    expect(AccountSchema.safeParse({ ...maxpreps, sports: ['lacrosse'] }).success).toBe(false);
    expect(AccountSchema.safeParse({ ...maxpreps, url: 'https://www.maxpreps.com/ca/x/y/athletes/a-b/' }).success).toBe(false);
    expect(AccountSchema.safeParse({ ...maxpreps, url: 'https://www.ncsasports.org/x?careerid=abc123' }).success).toBe(false);
    expect(AccountSchema.safeParse(page({ platform: 'maxfh', url: 'https://maxfh.longstreth.com/athlete/?Athlete_ID=1', sports: ['soccer'] })).success).toBe(false);
    expect(AccountSchema.safeParse(page({ linkedBy: [] })).success).toBe(false);
    expect(maxPrepsCareerId(maxpreps.url)).toBe('abc123');
  });

  it('takes a PrepSoccer page as a soccer page at the site\'s own player address (2026-12-03)', () => {
    const prep = (over: object = {}) => page({ platform: 'prepsoccer', url: 'https://prepsoccer.com/player/jane-doe-2/', sports: ['soccer'], ...over });
    expect(AccountSchema.safeParse(prep()).success).toBe(true);
    expect(AccountSchema.safeParse(prep({ sports: ['field-hockey'] })).success).toBe(false);
    expect(AccountSchema.safeParse(prep({ sports: ['soccer', 'lacrosse'] })).success).toBe(false);
    expect(AccountSchema.safeParse(prep({ url: 'https://prepsoccer.com/program/bay-area-surf/' })).success).toBe(false); // a club's page
    expect(AccountSchema.safeParse(prep({ url: 'https://prepsoccer.com/player/jane-doe' })).success).toBe(false); // the address as the site writes it
    expect(AccountSchema.safeParse(prep({ url: 'https://prephoops.com/player/jane-doe/' })).success).toBe(false);
  });

  it('takes a Prep Hoops page as a basketball page at the site\'s own player address (2026-12-13)', () => {
    const prep = (over: object = {}) => page({ platform: 'prephoops', url: 'https://prephoops.com/player/damien-arellano/', sports: ['basketball'], ...over });
    expect(AccountSchema.safeParse(prep()).success).toBe(true);
    expect(AccountSchema.safeParse(prep({ sports: ['soccer'] })).success).toBe(false);
    expect(AccountSchema.safeParse(prep({ sports: ['basketball', 'football'] })).success).toBe(false);
    expect(AccountSchema.safeParse(prep({ url: 'https://prephoops.com/team/ca/archbishop-mitty/' })).success).toBe(false); // a school's page
    expect(AccountSchema.safeParse(prep({ url: 'https://prephoops.com/player/damien-arellano' })).success).toBe(false);
    expect(AccountSchema.safeParse(prep({ url: 'https://prepsoccer.com/player/damien-arellano/' })).success).toBe(false);
  });

  it('takes a Prep Dig page as a volleyball page at the site\'s own player address (2026-12-14)', () => {
    const prep = (over: object = {}) => page({ platform: 'prepdig', url: 'https://prepdig.com/player/grace-basso/', sports: ['volleyball'], ...over });
    expect(AccountSchema.safeParse(prep()).success).toBe(true);
    expect(AccountSchema.safeParse(prep({ sports: ['basketball'] })).success).toBe(false);
    expect(AccountSchema.safeParse(prep({ url: 'https://prepdig.com/team/ca/marin-catholic/' })).success).toBe(false); // a school's page
    expect(AccountSchema.safeParse(prep({ url: 'https://prepdig.com/player/grace-basso' })).success).toBe(false);
    expect(AccountSchema.safeParse(prep({ url: 'https://prephoops.com/player/grace-basso/' })).success).toBe(false);
  });

  it('links a PrepSoccer, Prep Hoops or Prep Dig page only where the page says the player has claimed it', () => {
    // The file's own record of it: PrepSoccer writes a page for any player it covers, so the note must say the
    // page was read as claimed ("Player Claimed: This player is currently claimed"), and when.
    const pages = file.players.flatMap((p) =>
      p.accounts.filter((a) => a.platform === 'prepsoccer' || a.platform === 'prephoops' || a.platform === 'prepdig').map((a) => ({ p, a })),
    );
    expect(pages.some(({ a }) => a.platform === 'prephoops')).toBe(true);
    for (const { p, a } of pages) {
      expect(a.note, `${p.name}: ${a.url}`).toMatch(/Player Claimed: This player is currently claimed/);
      expect(a.note, `${p.name}: ${a.url}`).toMatch(/read .*20\d\d-\d\d-\d\d/);
    }
  });
});

describe('what this build shows of them', () => {
  const rows = getAllEnrichedRosters().flatMap((t) => t.players.map((p) => ({ t, p })));

  it('shows a MaxPreps career page only on a row of its own career', () => {
    const shown = rows.flatMap(({ t, p }) => p.profiles.filter((x) => x.platform === 'maxpreps').map((x) => ({ t, p, x })));
    expect(shown.length).toBeGreaterThan(0);
    for (const { t, p, x } of shown) expect(isCareerPage(x.url, p.careerId), `${t.slug} / ${p.fullName}`).toBe(true);
  });

  it('names a page\'s sport only when the page does not show the player in this build\'s', () => {
    const named = (a: AccountsFile['players'][number]['accounts'][number]) => a.sports !== undefined && !a.sports.includes('field-hockey');
    const elsewhere = careerOfAnotherSport(
      new Map(
        SPORT_IDS.flatMap((sport) => {
          const at = path.join(REPO, teamRostersFile(sport));
          return existsSync(at) ? [[sport, TeamRostersFileSchema.parse(JSON.parse(readFileSync(at, 'utf8')))] as const] : [];
        }),
      ),
      'field-hockey',
    );
    // The people a list of this build names this season: its squads' rows, and those a list that is not the list of record names.
    const here = new Set([...getAllEnrichedRosters(), ...getAllJvSquads()].flatMap((t) => t.players.map((x) => x.playerId)));
    expect(here.size).toBeGreaterThan(0);
    for (const p of file.players) {
      if (!here.has(p.playerId)) continue;
      const shown = accountsOfPerson(p.playerId);
      // All her pages but a MaxPreps career page of hers in another sport (careerOfAnotherSport), in the file's order.
      const kept = p.accounts.filter((a) => {
        const career = a.platform === 'maxpreps' ? maxPrepsCareerId(a.url) : null;
        return career === null || !elsewhere(p.playerId, career);
      });
      expect(shown.map((x) => x.url)).toEqual(kept.map((a) => a.url));
      kept.forEach((a, i) => expect(shown[i].sport !== undefined, a.url).toBe(named(a)));
    }
  });
});
