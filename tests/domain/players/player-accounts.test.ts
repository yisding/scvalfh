/**
 * data/player-accounts.json (src/domain/players/accounts-schema.ts): each person's own recruiting pages, filed under her
 * registry id, and what a build shows of them through its player index (src/store/players/player-index.ts).
 */

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  AccountSchema,
  AccountsFileSchema,
  accountKeys,
  maxPrepsCareerId,
  primaryFirst,
  primaryIssues,
  isCareerPage,
} from '../../../src/domain/players/accounts-schema';
import type { Account, AccountsFile } from '../../../src/domain/players/accounts-schema';
import type { PlayersFile } from '../../../src/ingest/player-registry/registry-schema';
import { profileLinks } from '../../../src/site/shared/players/profile-links';
import { accountsOfPerson } from '../../../src/store/players/player-index';
import { oneEachSite } from '../../../src/domain/players/player-index-schema';
import { careerOfAnotherSport } from '../../../src/ingest/player-registry/player-index-build';
import { readAccountsFile, teamRostersFile } from '../../../src/ingest/player-registry/registry-file';
import { TeamRostersFileSchema } from '../../../src/domain/players/team-rosters-schema';
import { getAllEnrichedRosters, getAllJvSquads } from '../../../src/store/players/rosters';
import { SPORT_IDS } from '../../../src/catalog/sports/current';
import { SPORT_LISTS_PLAYERS } from '../../../src/catalog/sports/features';
import { REPO } from '../../support/helpers';
import { rekeyAccounts, settlePrimaries } from '../../../src/ingest/player-registry/rekey-accounts';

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

  it('takes several pages on one platform in a sport with one primary, names every page\'s sports but a MaxPreps career page\'s, and keeps MAX Field Hockey to field hockey', () => {
    const sr = (url: string, sports: string[], over: object = {}) => page({ platform: 'sportsrecruits', url, sports, ...over });
    const ok = (accounts: object[]) => AccountsFileSchema.safeParse(withPeople([person('p0000000001', accounts)])).success;
    expect(ok([sr('https://nfhca.sportsrecruits.com/athlete/a', ['field-hockey']), sr('https://iwlca.sportsrecruits.com/athlete/a', ['lacrosse'])])).toBe(true);
    // Two lacrosse pages (owner decision 2026-12-15): exactly one of them is primary.
    const a = 'https://iwlca.sportsrecruits.com/athlete/a';
    const b = 'https://iwlca.sportsrecruits.com/athlete/b';
    expect(ok([sr(a, ['lacrosse']), sr(b, ['lacrosse', 'soccer'])])).toBe(false); // none marked
    expect(ok([sr(a, ['lacrosse']), sr(b, ['lacrosse', 'soccer'], { primary: true })])).toBe(true);
    expect(ok([sr(a, ['lacrosse'], { primary: true }), sr(b, ['lacrosse', 'soccer'])])).toBe(true);
    expect(ok([sr(a, ['lacrosse'], { primary: true }), sr(b, ['lacrosse', 'soccer'], { primary: true })])).toBe(false); // two marked
    expect(ok([sr(a, ['lacrosse'], { primary: true })])).toBe(false); // a page alone is marked nothing
    expect(ok([sr(a, ['lacrosse'], { primary: false })])).toBe(false); // the mark is `true` or absent
    // Two claimed MaxPreps career pages (owner decision 2026-12-15, later), as on any other site: one is primary.
    const career = (id: string) => page({ platform: 'maxpreps', url: `https://www.maxpreps.com/ca/x/y/athletes/a-b/?careerid=${id}`, sports: undefined });
    expect(ok([career('abc1'), career('abc2')])).toBe(false); // none marked
    expect(ok([career('abc1'), { ...career('abc2'), primary: true }])).toBe(true);
    expect(ok([{ ...career('abc1'), primary: true }, { ...career('abc2'), primary: true }])).toBe(false); // two marked
    expect(ok([{ ...career('abc1'), primary: true }])).toBe(false); // a page alone is marked nothing
    expect(primaryIssues([career('abc1'), career('abc2')] as Account[])).toEqual(['2 pages on maxpreps and 0 marked primary: one of them is']);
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

  it('takes a TopDrawerSoccer or SoccerWire page as a soccer page at the site\'s own player address (2026-12-19)', () => {
    const tds = (over: object = {}) =>
      page({ platform: 'topdrawersoccer', url: 'https://www.topdrawersoccer.com/club-player-profile/ella-vuong/pid-173367', sports: ['soccer'], ...over });
    expect(AccountSchema.safeParse(tds()).success).toBe(true);
    expect(AccountSchema.safeParse(tds({ sports: ['volleyball'] })).success).toBe(false);
    expect(AccountSchema.safeParse(tds({ url: 'https://www.topdrawersoccer.com/club-player-profile/ella-vuong/pid-173367/tab-articles' })).success).toBe(false);
    expect(AccountSchema.safeParse(tds({ url: 'https://www.topdrawersoccer.com/club-player-profile/ella-vuong/' })).success).toBe(false); // no player id
    expect(AccountSchema.safeParse(tds({ url: 'https://www.topdrawersoccer.com/college-soccer/college-player-profile/sydney-watts/cpid-135188' })).success).toBe(false);
    const sw = (over: object = {}) => page({ platform: 'soccerwire', url: 'https://www.soccerwire.com/player/ayla-briski/', sports: ['soccer'], ...over });
    expect(AccountSchema.safeParse(sw()).success).toBe(true);
    expect(AccountSchema.safeParse(sw({ sports: ['soccer', 'lacrosse'] })).success).toBe(false);
    expect(AccountSchema.safeParse(sw({ url: 'https://www.soccerwire.com/player/ayla-briski' })).success).toBe(false);
    expect(AccountSchema.safeParse(sw({ url: 'https://www.soccerwire.com/resources/ncaa-womens-soccer-commitment-announcements-june-2026/' })).success).toBe(false); // a list
  });

  it('links a TopDrawerSoccer page only where the player or family has put something on it, and says what', () => {
    // TopDrawerSoccer writes a page for any player it covers and marks none claimed, so the note must name what the
    // page carries of the player's own (a Follow link, the contact-sharing line or a profile photo) and when it was read.
    const pages = file.players.flatMap((p) => p.accounts.filter((a) => a.platform === 'topdrawersoccer').map((a) => ({ p, a })));
    expect(pages.length).toBeGreaterThan(0);
    for (const { p, a } of pages) {
      expect(a.note, `${p.name}: ${a.url}`).toMatch(/Follow link|contact info sharing|profile photo/);
      expect(a.note, `${p.name}: ${a.url}`).toMatch(/read .*20\d\d-\d\d-\d\d/);
    }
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

describe('several pages on one platform (owner decision 2026-12-15)', () => {
  const hudl = (n: number, over: Partial<Account> = {}): Account =>
    ({ platform: 'hudl', url: `https://www.hudl.com/profile/${n}`, sports: ['volleyball'], linkedBy: [{ build: 'volleyball', list: 'club' }], classOf: null, note: null, ...over }) as Account;
  const ncsa = page({ sports: ['volleyball'] }) as Account;

  it('lists the primary page first of its platform, the rest in the file\'s order', () => {
    expect(primaryFirst([ncsa, hudl(1), hudl(2), hudl(3, { primary: true })]).map((a) => a.url)).toEqual([
      ncsa.url,
      'https://www.hudl.com/profile/3',
      'https://www.hudl.com/profile/1',
      'https://www.hudl.com/profile/2',
    ]);
    const list = [hudl(1, { primary: true }), hudl(2)];
    expect(primaryFirst(list)).toEqual(list);
  });

  it('shows one page a site and sport on a row, the primary; the others stay unshown', () => {
    const shown = profileLinks([
      { platform: 'hudl', url: 'https://www.hudl.com/profile/3', classOf: null, note: null },
      { platform: 'ncsa', url: ncsa.url, classOf: null, note: null },
      { platform: 'hudl', url: 'https://www.hudl.com/profile/1', classOf: null, note: null },
      { platform: 'hudl', url: 'https://www.hudl.com/profile/4', classOf: null, note: null, sport: 'lacrosse' },
    ]);
    expect(shown).toEqual([
      { label: 'NCSA profile', url: ncsa.url },
      { label: 'Hudl profile', url: 'https://www.hudl.com/profile/3' },
      { label: 'Hudl lacrosse profile', url: 'https://www.hudl.com/profile/4' },
    ]);
  });

  it('leaves out of a row each page that shares a sport with an earlier one on its site, by every sport it names', () => {
    const page = (n: number, sports: string[] | null): [string, string, string[] | null, null] => ['hudl', `https://www.hudl.com/profile/${n}`, sports, null];
    // CodeRabbit's case: the primary names soccer and lacrosse, so neither later page shows, whatever its label.
    expect(oneEachSite([page(1, ['soccer', 'lacrosse']), page(2, ['lacrosse']), page(3, ['soccer'])])).toEqual([page(1, ['soccer', 'lacrosse'])]);
    // A page in a sport of its own on the site still shows ("Hudl lacrosse profile").
    expect(oneEachSite([page(1, ['field-hockey']), page(2, ['field-hockey']), page(3, ['lacrosse'])])).toEqual([page(1, ['field-hockey']), page(3, ['lacrosse'])]);
    expect(oneEachSite([['ncsa', ncsa.url, ['field-hockey'], null], page(1, ['field-hockey'])])).toHaveLength(2);
    // Each MaxPreps career page stays: a row shows the one of its own career (src/domain/players/row-profiles.ts pagesForRow).
    const mp = (id: string): [string, string, null, null] => ['maxpreps', `https://www.maxpreps.com/ca/x/y/athletes/a-b/?careerid=${id}`, null, null];
    expect(oneEachSite([mp('c1'), mp('c2'), page(1, null), page(2, ['soccer'])])).toEqual([mp('c1'), mp('c2'), page(1, null)]);
  });

  it('settles two records\' pages made one person\'s: one primary a platform, the first marked or else the first', () => {
    expect(settlePrimaries([hudl(1), hudl(2)])).toEqual([hudl(1, { primary: true }), hudl(2)]);
    expect(settlePrimaries([hudl(1), hudl(2, { primary: true })])).toEqual([hudl(1), hudl(2, { primary: true })]);
    expect(settlePrimaries([hudl(1, { primary: true }), hudl(2), hudl(3, { primary: true })])).toEqual([hudl(1, { primary: true }), hudl(2), hudl(3)]);
    expect(settlePrimaries([hudl(1, { primary: true }), ncsa])).toEqual([hudl(1), ncsa]);
    // Two MaxPreps career pages, as any other site's: the first is primary.
    const mp = (id: string, over: Partial<Account> = {}): Account =>
      ({ platform: 'maxpreps', url: `https://www.maxpreps.com/ca/x/y/athletes/a-b/?careerid=${id}`, linkedBy: [{ build: 'volleyball', list: 'varsity' }], classOf: null, note: null, ...over }) as Account;
    expect(settlePrimaries([mp('c1'), mp('c2'), hudl(1)])).toEqual([mp('c1', { primary: true }), mp('c2'), hudl(1)]);
    // A page on two sports: one record's primary A (field hockey) over B (field hockey and lacrosse), the other
    // record's C (lacrosse). B gives way to A in field hockey, so lacrosse's primary is C, never B.
    const fh = (n: number, sports: Account['sports'], over: Partial<Account> = {}) => hudl(n, { sports, ...over });
    const settled = settlePrimaries([fh(1, ['field-hockey'], { primary: true }), fh(2, ['field-hockey', 'lacrosse']), fh(3, ['lacrosse'])]);
    expect(settled).toEqual([fh(1, ['field-hockey'], { primary: true }), fh(2, ['field-hockey', 'lacrosse']), fh(3, ['lacrosse'], { primary: true })]);
    expect(primaryIssues(settled)).toEqual([]);
    // Every group at once, not one at a time: B (field hockey, marked) over A and C (field hockey and volleyball)
    // would leave volleyball nothing to choose; A alone settles both sports (CodeRabbit's case on #360).
    const both = (n: number, over: Partial<Account> = {}) => fh(n, ['field-hockey', 'volleyball'], over);
    const merged = settlePrimaries([both(1), fh(2, ['field-hockey'], { primary: true }), both(3)]);
    expect(merged).toEqual([both(1, { primary: true }), fh(2, ['field-hockey']), both(3)]);
    expect(primaryIssues(merged)).toEqual([]);
    // No choice works (three pages, each pair sharing a sport): left unmarked for the schema check to report.
    const none = settlePrimaries([fh(1, ['field-hockey', 'volleyball']), fh(2, ['field-hockey', 'lacrosse']), fh(3, ['volleyball', 'lacrosse'])]);
    expect(none.some((a) => a.primary)).toBe(false);
    expect(primaryIssues(none).length).toBeGreaterThan(0);
  });

  it('never stops a rebuild that finds two records one person: the pages of the id that stayed come first and lead', () => {
    const registry = { players: [{ id: 'p0000000002', name: 'Ann Lee', names: ['Ann Lee'], formerIds: ['p0000000001'], stints: [] }] } as unknown as PlayersFile;
    const accounts = {
      ...file,
      players: [
        { playerId: 'p0000000001', name: 'Ann Lee', accounts: [hudl(1)] },
        { playerId: 'p0000000002', name: 'Ann Lee', accounts: [hudl(2), ncsa] },
      ],
    } as AccountsFile;
    const out = rekeyAccounts(accounts, registry);
    expect(out.players).toEqual([{ playerId: 'p0000000002', name: 'Ann Lee', accounts: [hudl(2, { primary: true }), ncsa, hudl(1)] }]);
  });

  it('marks a primary only where a person has several pages on its platform in a sport', () => {
    for (const p of file.players) {
      for (const a of p.accounts.filter((x) => x.primary)) {
        // A MaxPreps page names no sport: it covers every sport (accountKeys).
        const others = p.accounts.filter((x) => x !== a && accountKeys(x).some((k) => accountKeys(a).includes(k)));
        expect(others.length, `${p.name}: ${a.url}`).toBeGreaterThan(0);
      }
    }
  });
});
