import { describe, expect, it } from 'vitest';

import { ALL_DIVISIONS, LEAGUES } from '../../../src/catalog/leagues/leagues';
import {
  TEAMS,
  getTeamById,
  getTeamBySlug,
  isRegistryTeamId,
  teamOfSide,
  teamsInLeague,
} from '../../../src/catalog/teams/teams';
import { ACRONYM_COLLISIONS } from '../../../src/catalog/teams/alias-index';
import { isWithdrawnSchool, resolveOfficialName, resolveTeam } from '../../../src/catalog/teams/resolve-team';
import { normalizeTeamKey, sideJoinKey, unorderedPairKey } from '../../../src/catalog/teams/team-keys';
import { onPrimaryInk } from '../../../src/catalog/teams/monogram-ink';

/**
 * FROZEN (SPEC §0.3): the 15 SCVAL slugs, abbrs, MaxPreps ids, names and division memberships.
 * localStorage pins, /teams/<slug> URLs, fixture names and the goldens depend on them.
 */
const SCVAL_FROZEN: ReadonlyArray<[slug: string, abbr: string, id: string, name: string, division: string]> = [
  ['st-ignatius', 'SI', '1dc4836b-4daf-4573-b525-27b474bd5366', 'St. Ignatius', 'de-anza'],
  ['saint-francis', 'SF', 'de6d3780-e8f6-4a2a-93f2-b5d89499f9b0', 'Saint Francis', 'de-anza'],
  ['los-altos', 'LA', '0279f2de-d5ce-484d-b210-2286ded42058', 'Los Altos', 'de-anza'],
  ['valley-christian', 'VC', '8a8c04d2-5606-44cf-9993-34db55474240', 'Valley Christian', 'de-anza'],
  ['fremont', 'FR', 'a97c219c-2fbe-4fa4-9a0c-cc18502a8d24', 'Fremont', 'de-anza'],
  ['cupertino', 'CU', '97ffffbe-54ba-4c25-86bb-41332627f64e', 'Cupertino', 'de-anza'],
  ['homestead', 'HM', '738a2432-7acb-4ad6-b041-115ec0f331c2', 'Homestead', 'de-anza'],
  ['mitty', 'MI', '0f63870a-34f3-4d5b-9dbf-653c8410f969', 'Archbishop Mitty', 'el-camino'],
  ['los-gatos', 'LG', 'bdb0b593-ef7f-4c69-8c2a-e0a48c934ca7', 'Los Gatos', 'el-camino'],
  ['palo-alto', 'PA', 'a38a628c-c65f-487f-a65e-7264b6804ce0', 'Palo Alto', 'el-camino'],
  ['presentation', 'PR', 'e1db3a4f-3bcf-4281-a574-d313212296a1', 'Presentation', 'el-camino'],
  ['santa-clara', 'SC', '17fad4fb-c82b-4b5a-8a31-3ce13c0ede13', 'Santa Clara', 'el-camino'],
  ['saratoga', 'SG', '12a470ab-e17d-4e5a-b74b-055d1f46d46b', 'Saratoga', 'el-camino'],
  ['lynbrook', 'LY', 'd7c7f7a1-06be-44fb-a4a2-64599519aa4c', 'Lynbrook', 'el-camino'],
  ['monta-vista', 'MV', '405614ad-a015-4270-b527-18e899c90824', 'Monta Vista', 'el-camino'],
];

describe('teams: the registry is the leagues of the config', () => {
  it('lists its teams league by league, in the order of LEAGUES', () => {
    // src/catalog/teams/teams.ts refuses at load (assertRegistry) a registry whose counts, ids, slugs, abbrs, short names or
    // league, division and section disagree with the config; the order is not one of its checks.
    expect(TEAMS.length).toBe(ALL_DIVISIONS.reduce((n, d) => n + d.expectedTeams, 0));
    const order = LEAGUES.map((l) => l.id);
    const leagueIndex = TEAMS.map((t) => order.indexOf(t.league));
    expect(leagueIndex).toEqual([...leagueIndex].sort((a, b) => a - b));
  });

  it('freezes the 15 SCVAL slugs, abbrs, ids, names and divisions', () => {
    expect(
      teamsInLeague('scval').map((t) => [t.slug, t.abbr, t.id, t.name, t.division]),
    ).toEqual(SCVAL_FROZEN);
    // SCVAL keeps today's order and leads the registry.
    expect(TEAMS.slice(0, 15).map((t) => t.slug)).toEqual(SCVAL_FROZEN.map((r) => r[0]));
  });

  it('does not index acronyms that two teams share', () => {
    expect(ACRONYM_COLLISIONS.length).toBeGreaterThan(0);
    for (const acronym of ACRONYM_COLLISIONS) expect(resolveTeam(acronym), acronym).toBeUndefined();
    // One of them: Fremont and Fallbrook are both FHS.
    expect([getTeamBySlug('fremont')!.acronym, getTeamBySlug('fallbrook')!.acronym]).toEqual(['FHS', 'FHS']);
    expect(ACRONYM_COLLISIONS).toContain('FHS');
    // A unique acronym still resolves.
    expect(resolveTeam('LAHS')?.slug).toBe('los-altos');
    expect(resolveTeam('SICP')?.slug).toBe('st-ignatius');
    expect(resolveTeam('CCA')?.slug).toBe('canyon-crest-academy');
    expect(resolveTeam('RBVHS')?.slug).toBe('rancho-buena-vista');
    expect(resolveTeam('SSDHS')?.slug).toBe('southwest');
  });

  it('never carries a bare "University" alias (ambiguous statewide)', () => {
    for (const t of TEAMS) {
      for (const a of t.aliases) expect(normalizeTeamKey(a), `${t.slug}: ${a}`).not.toBe('university');
    }
    expect(resolveTeam('University')).toBeUndefined();
    expect(resolveTeam('San Francisco University High School')?.slug).toBe('university-sf');
  });

  it('resolves the new members, which were plain opponents before', () => {
    expect(resolveTeam('Leigh')?.slug).toBe('leigh');
    expect(resolveTeam('Prospect')?.slug).toBe('prospect');
    expect(resolveTeam('Ann Sobrato')?.slug).toBe('sobrato');
    expect(resolveTeam('San Benito')?.slug).toBe('hollister');
    expect(resolveTeam('Tamalpais High School')?.slug).toBe('tamalpais');
    expect(isRegistryTeamId('bd6662e8-a2ee-45ca-b0e8-dd03dec005c9')).toBe(true);
    expect(isRegistryTeamId('8396a0d3-8021-458d-b592-a5cb2c4a366d')).toBe(false);
    expect(isRegistryTeamId(null)).toBe(false);
  });

  it('resolves the EAL teams, including MaxPreps’ "Davis Sr." spelling', () => {
    expect(resolveTeam('Chico')?.slug).toBe('chico');
    expect(resolveTeam('Davis Sr.')?.slug).toBe('davis');
    expect(resolveTeam('Davis Senior High School')?.slug).toBe('davis');
    expect(resolveTeam('Pleasant Valley')?.slug).toBe('pleasant-valley');
    expect(resolveTeam('Bella Vista (Fair Oaks)')?.slug).toBe('bella-vista');
    expect(resolveTeam('Lassen Grizzlies')?.slug).toBe('lassen');
    expect(resolveTeam('Corning Cardinals')?.slug).toBe('corning');
    expect(resolveTeam('288ca10d-8448-41e9-b26e-463df226b8c8')?.slug).toBe('davis');
    // PVHS and DSHS are unique acronyms; CHS (Chico, Corning) and LHS (Lassen) are shared, and so,
    // since the SoCal seeds, is BVHS (Bonita Vista), so it no longer resolves.
    expect(resolveTeam('PVHS')?.slug).toBe('pleasant-valley');
    expect(resolveTeam('DSHS')?.slug).toBe('davis');
    expect(resolveTeam('BVHS')).toBeUndefined();
    expect(resolveTeam('Bella Vista')?.slug).toBe('bella-vista');
    for (const t of teamsInLeague('eal')) {
      expect([t.section, t.division], t.slug).toEqual(['ns', 'eal']);
    }
  });

  it('resolves the Southern California teams by their names and the spellings sources use', () => {
    const cases: Array<[string, string]> = [
      ['Del Norte', 'del-norte'],
      ['Del Norte (San Diego)', 'del-norte'],
      ['La Jolla', 'la-jolla'],
      ['La Jolla Country Day', 'la-jolla-country-day'],
      ['LJCD', 'la-jolla-country-day'],
      ["Bishop's", 'bishops'],
      ['Bishops', 'bishops'],
      ["The Bishop's School", 'bishops'],
      ['Southwest SD', 'southwest'],
      ['Southwest', 'southwest'],
      ['RBV', 'rancho-buena-vista'],
      ['Rancho Buena Vista', 'rancho-buena-vista'],
      ['Mt. Carmel', 'mt-carmel'],
      ['Mt Carmel', 'mt-carmel'],
      ['Mount Carmel', 'mt-carmel'],
      ['Canyon Crest', 'canyon-crest-academy'],
      ['San Dieguito', 'san-dieguito-academy'],
      ['Clairemont Chieftains', 'clairemont'],
      ['Clairemont Captains', 'clairemont'],
      ['Helix Highlanders', 'helix'],
      ['Point Loma Fighting Pointers', 'point-loma'],
      ['Edison (Huntington Beach)', 'edison'],
      ['Huntington Beach', 'huntington-beach'],
      ['Bonita', 'bonita'],
      ['Bonita Vista', 'bonita-vista'],
      ['Vista', 'vista'],
      ['University City', 'university-city'],
      ['Mission Vista Timberwolves', 'mission-vista'],
      ['Westview', 'westview'],
      ['Marina', 'marina'],
    ];
    for (const [input, slug] of cases) expect(resolveTeam(input)?.slug, input).toBe(slug);
    // Near keys stay apart: Carmel (PCAL) is not Mt. Carmel, Bella and Monta Vista are not Vista.
    expect(resolveTeam('Carmel')?.slug).toBe('carmel');
    expect(resolveTeam('Bella Vista')?.slug).toBe('bella-vista');
    expect(resolveTeam('Monta Vista')?.slug).toBe('monta-vista');
    // The San Diego Del Norte is a member; the Crescent City ghost is not.
    expect(isRegistryTeamId(getTeamBySlug('del-norte')!.id)).toBe(true);
    expect(isRegistryTeamId('8396a0d3-8021-458d-b592-a5cb2c4a366d')).toBe(false);
    // Partial words shared by several teams, and statewide namesakes, are never keys.
    for (const name of ['Cathedral', 'Mission', 'Canyon', 'Country Day', 'Serra', 'University', 'HB', 'SD']) {
      expect(resolveTeam(name), name).toBeUndefined();
    }
    for (const t of teamsInLeague('sunset')) expect([t.section, t.division], t.slug).toEqual(['ss', 'sunset']);
    for (const id of ['city', 'north-county', 'metro'] as const) {
      for (const t of teamsInLeague(id)) expect(t.section, t.slug).toBe('sds');
    }
  });

  it('resolves official-grid tokens only inside their own league', () => {
    expect(resolveOfficialName('pcal', 'CAT/YOR')?.slug).toBe('santa-catalina');
    expect(resolveOfficialName('pcal', 'SCAT')?.slug).toBe('santa-catalina');
    expect(resolveOfficialName('pcal', 'CAR')?.slug).toBe('carmel');
    expect(resolveOfficialName('bval', 'WG')?.slug).toBe('willow-glen');
    expect(resolveOfficialName('mcal', 'U')?.slug).toBe('university-sf');
    expect(resolveOfficialName('mcal', 'UNIVERSITY')?.slug).toBe('university-sf');
    expect(resolveOfficialName('mcal', 'Convent & Stuart Hall')?.slug).toBe('convent-sacred-heart');
    expect(resolveOfficialName('mcal', 'Marin Catholic')?.slug).toBe('marin-catholic');
    // Grid codes never enter the global resolver, and a league never resolves another's team.
    expect(resolveTeam('CAR')).toBeUndefined();
    expect(resolveTeam('WG')).toBeUndefined();
    expect(resolveOfficialName('bval', 'CAR')).toBeUndefined();
    expect(resolveOfficialName('pcal', 'Los Altos')).toBeUndefined();
    expect(resolveOfficialName('nope', 'CAR')).toBeUndefined();
  });

  it('knows the withdrawn schools per league, and they never resolve', () => {
    expect(isWithdrawnSchool('York', 'pcal')).toBe(true);
    expect(isWithdrawnSchool('York', 'scval')).toBe(false);
    expect(isWithdrawnSchool('York')).toBe(true);
    for (const name of ['wilcox', 'WILCOX', 'Wilcox High School']) {
      expect(resolveTeam(name), name).toBeUndefined();
      expect(isWithdrawnSchool(name, 'scval'), name).toBe(true);
      expect(isWithdrawnSchool(name), name).toBe(true);
    }
    expect(resolveTeam('York')).toBeUndefined();
    // Red Bluff: a 0-0-0 row in MaxPreps' EAL table, not fielding a varsity team in 2026.
    expect(resolveTeam('Red Bluff')).toBeUndefined();
    expect(isWithdrawnSchool('Red Bluff')).toBe(true);
    expect(isWithdrawnSchool('Red Bluff Union High School', 'eal')).toBe(true);
    expect(isWithdrawnSchool('Red Bluff', 'mcal')).toBe(false);
    expect(isRegistryTeamId('4d3da788-bbe2-4ab9-b854-d95aa9786cda')).toBe(false);
    expect(isWithdrawnSchool('Fremont')).toBe(false);
    expect(isWithdrawnSchool(null)).toBe(false);
    // MaxPreps lists Madison (City Eastern) and Santana (its "Grossmont" table) with no 2026 varsity game.
    expect(isWithdrawnSchool('Madison', 'city')).toBe(true);
    expect(isWithdrawnSchool('Santana High School', 'metro')).toBe(true);
    expect(isWithdrawnSchool('Madison', 'metro')).toBe(false);
    for (const name of ['Madison', 'Santana']) expect(resolveTeam(name), name).toBeUndefined();
  });

  it('keys everything on the MaxPreps GUID, with our own slugs', () => {
    expect(resolveTeam('0279f2de-d5ce-484d-b210-2286ded42058')!.slug).toBe('los-altos');
    expect(resolveTeam('st-ignatius')!.id).toBe('1dc4836b-4daf-4573-b525-27b474bd5366');
    expect(resolveTeam('mitty')!.name).toBe('Archbishop Mitty');
    expect(getTeamById('7298608f-2310-4399-aa07-d6bc50df3f4e')?.slug).toBe('tamalpais');
    expect(getTeamBySlug('marin-academy')?.league).toBe('mcal');
  });

  it('resolves every alias spelling in every source', () => {
    const cases: Array<[string, string]> = [
      ['ST. IGNATIUS', 'st-ignatius'],
      ['Saint Ignatius', 'st-ignatius'],
      ['St Ignatius', 'st-ignatius'],
      ['ST. FRANCIS', 'saint-francis'],
      ['St. Francis', 'saint-francis'],
      ['MITTY', 'mitty'],
      ['Archbishop Mitty', 'mitty'],
      ['Santa Clara High School', 'santa-clara'],
      ['SANTA CLARA', 'santa-clara'],
      ['Paly', 'palo-alto'],
      ['Palo Alto High School', 'palo-alto'],
      ['Los Gatos', 'los-gatos'],
      ['VALLEY CHRISTIAN', 'valley-christian'],
      ['Monta Vista Matadors', 'monta-vista'],
    ];
    for (const [input, slug] of cases) {
      expect(resolveTeam(input)?.slug, input).toBe(slug);
    }
    // A short name is display only, never a key: bare "University" is also Irvine's on si.com.
    expect(resolveTeam('University'), 'University').toBeUndefined();
    // Division and league names are never team spellings.
    for (const name of [
      'Mt. Hamilton', 'Santa Teresa', 'Marin County', 'De Anza', 'El Camino', 'Sunset', 'City Western',
      'City Eastern', 'North County', 'Avocado', 'Palomar', 'Valley', 'Metro', 'Metro Mesa', 'Metro South Bay',
      'Grossmont',
    ]) {
      expect(resolveTeam(name), name).toBeUndefined();
    }
  });

  it('is case- and punctuation-insensitive and strips "High School"', () => {
    expect(normalizeTeamKey('St. Ignatius College Preparatory')).toBe('stignatiuscollegepreparatory');
    expect(normalizeTeamKey('Cupertino High School')).toBe('cupertino');
    expect(resolveTeam('  los   altos  ')?.slug).toBe('los-altos');
  });

  it('does not resolve schools outside the nine leagues and the independents', () => {
    // La Jolla and Del Norte (San Diego) are members now; these are not.
    for (const name of [
      'Yuba City', 'Gunn', 'Irvington', 'Mayfair', 'Castle Park', 'Chula Vista', 'Montgomery', 'Sweetwater',
      'San Pasqual Academy', 'Claremont', 'River Valley', 'North Salinas', 'Notre Dame',
    ]) {
      expect(resolveTeam(name), name).toBeUndefined();
    }
    // The LA independents are covered (DESIGN §24.9): their names and aliases resolve, and so do
    // HWHS and TOHS, which name one school each. GHS does not: Gilroy, Greenfield and Glendora share it.
    for (const [name, slug] of [
      ['Glendora', 'glendora'], ['Glendora High School', 'glendora'], ['Glendora Tartans', 'glendora'],
      ['Harvard-Westlake', 'harvard-westlake'], ['Harvard Westlake', 'harvard-westlake'],
      ['Harvard-Westlake School', 'harvard-westlake'], ['Harvard-Westlake Wolverines', 'harvard-westlake'],
      ['Thousand Oaks', 'thousand-oaks'], ['Thousand Oaks High School', 'thousand-oaks'], ['Thousand Oaks Lancers', 'thousand-oaks'],
    ] as const) {
      expect(resolveTeam(name)?.slug, name).toBe(slug);
    }
    expect(resolveTeam('GHS'), 'GHS').toBeUndefined();
    expect([resolveTeam('HWHS')?.slug, resolveTeam('TOHS')?.slug]).toEqual(['harvard-westlake', 'thousand-oaks']);
    expect(resolveTeam(null)).toBeUndefined();
    expect(resolveTeam('')).toBeUndefined();
  });

  it('links out with URLs taken from the source, never string-built', () => {
    const la = resolveTeam('los-altos')!;
    expect(la.external.maxprepsTeamUrl).toBe(
      'https://www.maxpreps.com/ca/los-altos/los-altos-eagles/field-hockey/',
    );
    expect(la.external.maxprepsScheduleUrl).toMatch(/\/schedule\/$/);
    expect(la.external.sbliveGamesUrl).toContain('458850-los-altos-eagles');
    expect(la.external.sbliveSchoolId).toBe('12174');
    // si.com ids and slugs are never guessed: each was read from si.com (Marin Academy's, the last, on 2026-11-03).
    for (const t of TEAMS) {
      expect(t.external.sbliveTeamId, t.slug).toBeTruthy();
      expect(t.external.sbliveGamesUrl, t.slug).toContain(`/${t.external.sbliveTeamId}-`);
      expect(t.external.sbliveGamesUrl, t.slug).toMatch(
        /^https:\/\/www\.si\.com\/high-school\/stats\/california\/field-hockey\/teams\/\d+-[a-z0-9-]+\/games$/,
      );
      if (t.external.sbliveSchoolId !== undefined) expect(t.external.sbliveSchoolId).toMatch(/^\d+$/);
    }
    expect(resolveTeam('homestead')!.external.sbliveGamesUrl).toContain('458667-homestead-mustangs');
    expect(resolveTeam('marin-academy')!.external).toMatchObject({ sbliveTeamId: '575124', sbliveSchoolId: '257' });
    expect(resolveTeam('santa-clara')!.external.sbliveGamesUrl).toContain('496839-santa-clara-bruins');
    // Only the two VERIFIED VNN siteIds exist.
    expect(resolveTeam('palo-alto')!.external.vnnIcsUrl).toContain('2635290');
    expect(resolveTeam('los-gatos')!.external.vnnIcsUrl).toContain('2634860');
    // Every Southern and San Diego Section team carries a harvested si.com school id.
    for (const t of TEAMS.filter((x) => x.section === 'ss' || x.section === 'sds')) expect(t.external.sbliveSchoolId, t.slug).toMatch(/^\d+$/);
  });

  it('never hotlinks a mascot image (DESIGN §12.4)', () => {
    for (const t of TEAMS) expect(t.mascotUrl).toBeNull();
  });

  it('computes monogram ink by measured contrast', () => {
    expect(onPrimaryInk('FFFFFF')).toBe('#0e1116');
    expect(onPrimaryInk('222222')).toBe('#ffffff');
    expect(onPrimaryInk('FFC005')).toBe('#0e1116');
    for (const t of TEAMS) expect(t.colors.onPrimary).toBe(onPrimaryInk(t.colors.primary));
  });
});

describe('teams: the cross-source join key (SPEC §5.7)', () => {
  it('keys a side by slug, else by its flattened name, and a pair in either order', () => {
    expect(sideJoinKey({ slug: 'los-altos', name: 'Los Altos' })).toBe('los-altos');
    expect(sideJoinKey({ slug: null, name: 'St. Francis (Mountain View)' })).toBe('name:stfrancismountainview');
    expect(unorderedPairKey('los-altos', 'name:bishops')).toBe('los-altos~name:bishops');
    expect(unorderedPairKey('name:bishops', 'los-altos')).toBe('los-altos~name:bishops');
  });
});

describe('teams: the registry team on one side of a game', () => {
  it('reads the MaxPreps GUID first, then the slug, and nothing for a non-member', () => {
    const [a, b] = TEAMS;
    expect(teamOfSide({ teamId: a.id, slug: null })).toBe(a);
    expect(teamOfSide({ teamId: null, slug: a.slug })).toBe(a);
    expect(teamOfSide({ teamId: a.id, slug: b.slug })).toBe(a);
    expect(teamOfSide({ teamId: '00000000-0000-0000-0000-000000000000', slug: b.slug })).toBe(b);
    expect(teamOfSide({ teamId: null, slug: null })).toBeUndefined();
  });
});
