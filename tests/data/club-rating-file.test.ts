/**
 * The national club rating's data (DESIGN §52, §53, §56): the national club registry ties every team of every rated game, keeps
 * apart the clubs §51.2 found merged by name and joins the joint squads §51.3 decided; the rating files are what
 * `pnpm build-club-rating` makes of today's games, and so is what /rankings shows of the latest (DESIGN §78). How well it predicts is tests/ingest/club-rating/club-rating-forecast.test.ts.
 */

import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { RatingFileSchema, type RatingFile } from '../../src/ingest/club-rating/rating-schema';
import { UPCOMING_EVENTS } from '../../src/ingest/club-rating/forecast-events';
import { ClubPlacesFileSchema } from '../../src/domain/club-rating/club-places-schema';
import { buildRating, DEFAULT_BUILD, rateSeason, seasonFits } from '../../src/ingest/club-rating/build';
import { RATED_EVENTS } from '../../src/domain/club-rating/rated-events';
import { GAME_AGES, RATING_AGES } from '../../src/domain/club-rating/rated-event';
import { printedName, readRatedGames } from '../../src/ingest/club-rating/games';
import { makeResolver, readIdentity } from '../../src/ingest/club-rating/identity';
import { sideOf } from '../../src/ingest/club-rating/sides';
import { DEFAULT_PARAMS } from '../../src/ingest/club-rating/params';
import { expectedBest } from '../../src/ingest/club-rating/depth';
import { predictStrength } from '../../src/ingest/club-rating/forecast';
import { buildRankings, PLACES_FILE } from '../../src/ingest/club-rating/rankings';
import { readClubRankings } from '../../src/store/tournaments/club-rankings';
import { readPastEditions } from '../../src/store/tournaments/past-results';
import { REPO } from '../support/helpers';

const games = readRatedGames(REPO);
const identity = readIdentity(REPO);
const resolver = makeResolver(identity);
const fitOf = (season: string) => seasonFits(games, resolver, season).fits;
const ratingFile = (season: string): RatingFile =>
  RatingFileSchema.parse(JSON.parse(readFileSync(path.join(REPO, 'data/field-hockey/club-rating', `${season}.json`), 'utf8')));

describe('the rated games', () => {
  it('come from every listed event, scored, in the three age groups or an open division', () => {
    expect(new Set(games.map((g) => g.event))).toEqual(new Set(RATED_EVENTS.map((e) => e.id)));
    // Girls' eleven a side and indoor, 7v7 and small-sided, and co-ed indoor divisions (§70), over four seasons (§76.1).
    const of = (role: string) => games.filter((g) => g.role === role).length;
    expect([games.length, of('small'), of('coed')]).toEqual([22476, 1077, 122]);
    for (const g of games) {
      expect(g.score.every((s) => Number.isInteger(s) && s >= 0)).toBe(true);
      expect(GAME_AGES).toContain(g.age);
    }
  });

  it('count a game a live file marks an exhibition, as an archived event’s starred games count (§69.2)', () => {
    const live = RATED_EVENTS.find((e) => e.id === 'shootingstar-2026')!;
    const file = JSON.parse(readFileSync(path.join(REPO, 'data/field-hockey', live.live!.file), 'utf8')) as { games: { exhibition: boolean }[] };
    // A copy with every game marked reads as many games as the file itself, whatever it marks today.
    for (const g of file.games) g.exhibition = true;
    const root = mkdtempSync(path.join(tmpdir(), 'exhibition-'));
    try {
      mkdirSync(path.join(root, 'data/field-hockey'), { recursive: true });
      writeFileSync(path.join(root, 'data/field-hockey', live.live!.file), JSON.stringify(file));
      const read = readRatedGames(root, [live]);
      expect(read.length).toBeGreaterThan(0);
      expect(read).toEqual(games.filter((g) => g.event === live.id));
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('keep the U-14 National Indoor Tournament’s two waves apart: a name in both is two teams (§69.1)', () => {
    const nit = games.filter((g) => g.event === 'nit-u14-2025');
    const played = (team: string) => nit.filter((g) => g.teams.includes(team)).length;
    for (const team of ['Krossfire U14', 'U14 Hammers Gold']) {
      expect([played(team), played(`${team} (Wave 1)`), played(`${team} (Wave 2)`)], team).toEqual([0, 5, 5]);
    }
    // No other name is in both, that year or the next.
    const waves = games.filter((g) => /^nit-u14-/.test(g.event)).flatMap((g) => g.teams).filter((t) => /\(Wave \d\)$/.test(t));
    expect(new Set(waves).size).toBe(4);
  });

  it('are 7v7 at the U-14s that play so and at eight small-sided events of the older ages, and co-ed indoor at three festivals’ U-14 (§70.2)', () => {
    const divisions = (kind: string) => RATED_EVENTS.flatMap((e) => Object.entries(e.kinds ?? {}).filter(([, k]) => k === kind).map(([d]) => `${e.id} ${d}`)).sort();
    const small = divisions('small');
    // The older age groups are small-sided where the organizer's page says so.
    expect(small.filter((d) => /U-?1[69]/.test(d))).toEqual([
      'hcrp-fall-fest-2026 U16',
      'infinity-spring-fling-2026 U19 Girls',
      'limelight-showcase-2026 U16',
      'limelight-showcase-2026 U19',
      'santa-jam-2026 Open U16/U19',
      'summer-fling-2026 U16',
      'summer-fling-2026 U19',
      'surf-sand-fall-showcase-2026 U-16',
      'surf-sand-fall-showcase-2026 U-19',
      'union-fall-fest-7v7-2026 U16 Pumpkin',
    ]);
    // A U-14 whose name does not say so has it from its organizer's page.
    expect(small.filter((d) => /U-?14/.test(d) && !/7v7|co-?ed/i.test(d))).toEqual([
      'cal-cup-2026 U14 Girls',
      'ccfhl-fall-youth-2026 U14',
      'hcrp-fall-classic-2026 U14',
      'hcrp-fall-fest-2026 U14',
      'limelight-showcase-2026 U14',
      'runway-rampage-2026 U14 Candy',
      'runway-rampage-2026 U14 Spell',
      'santa-jam-2026 U14 Division',
      'summer-fling-2026 U14',
      'surf-sand-fall-showcase-2026 U-14',
    ]);
    expect(small).toHaveLength(45);
    expect(divisions('coed')).toEqual(['nif-2025 Co-Ed U-14', 'nif-2026 U14', 'nif-ocean-city-2025 U14']);
    // Every rated division that says it is 7v7 or co-ed is read as one, and none that says it is eleven a side.
    for (const e of RATED_EVENTS)
      for (const d of Object.keys(e.divisions)) {
        if (/7v7|6v6|co-?ed/i.test(d)) expect(e.kinds?.[d], `${e.id} ${d}`).toBeDefined();
        if (/11v11/i.test(d)) expect(e.kinds?.[d], `${e.id} ${d}`).toBeUndefined();
      }
  });

  it('name the top flight of a league that has them, and of no other event (§81.8)', () => {
    expect(RATED_EVENTS.filter((e) => e.topFlights?.length).map((e) => [e.id, e.topFlights]).sort()).toEqual([
      ...['jpol-2024', 'jpol-2025', 'jpol-2026'].map((id) => [id, ['U-16 Elite', 'U-19 Elite']]),
      ['united-club-league-2026', ['UCL - Elite U14', 'UCL - Elite U16', 'UCL - Elite U19']],
    ]);
    for (const e of RATED_EVENTS) for (const d of Object.keys(e.divisions)) if (/elite/i.test(d)) expect(e.topFlights, `${e.id} ${d}`).toContain(d);
    // JPOL's U-14 has no Elite, so no flights.
    const flights = (event: string, age: string) => new Set(games.filter((g) => g.event === event && g.age === age).map((g) => g.flight));
    expect(flights('jpol-2026', 'u14')).toEqual(new Set([undefined]));
    expect(flights('united-club-league-2026', 'u14')).toEqual(new Set(['top', 'lower']));
  });

  it('read no division as part of what a club calls its team (§81.8)', () => {
    const label = (event: string, team: string) => {
      const g = games.find((x) => x.event === event && x.teams.includes(team))!;
      return [sideOf(g, team, resolver).label, sideOf(g, team, resolver).mark];
    };
    for (const flight of ['Elite', 'Competitive']) expect(label('united-club-league-2026', `Freedom HKY 14 (UCL - ${flight} U14)`), flight).toEqual([null, null]);
    expect(label('nook-winter-series-2023-12-17', 'Blue Lions FHC (U16 - B)')).toEqual([null, null]);
    const added = games.flatMap((g) => g.teams.filter((t) => printedName(g, t) !== t));
    expect(new Set(added).size).toBeGreaterThan(20);
  });

  it('show no depth at an indoor event a club or a company runs, and only there (§81.2)', () => {
    // USA Field Hockey's qualifiers, National Indoor Tournament and festivals, and Junior Premier Hockey's league.
    const shows = /^(?:nitq|nit|nif|jpil)-/;
    for (const e of [...RATED_EVENTS, ...UPCOMING_EVENTS.map((u) => u.event)]) expect(e.noDepth ?? false, e.id).toBe(e.role === 'indoor' && !shows.test(e.id));
    const flagged = new Set(RATED_EVENTS.filter((e) => e.noDepth).map((e) => e.id));
    expect(flagged.size).toBe(31);
    expect(new Set(games.filter((g) => g.noDepth).map((g) => g.event))).toEqual(flagged);
    for (const season of ['2025-26', '2026-27'])
      for (const { clubs } of Object.values(ratingFile(season).ages)) expect(clubs.flatMap((c) => c.deepest.map((d) => d.event)).filter((e) => flagged.has(e))).toEqual([]);
  });

  it('are an open division’s at the three Winter Escapes and the Santa Jam alone, one division for every high school age (§68.2)', () => {
    const open = games.filter((g) => g.age === 'open');
    expect(new Set(open.map((g) => g.event))).toEqual(new Set(['santa-jam-2026', 'winter-escape-2024', 'winter-escape-2025', 'winter-escape-2026']));
    expect(open).toHaveLength(12 + 259 + 215 + 254);
    // The 2027 edition's entry reads its file, whose games count once it is over and listed.
    const next = UPCOMING_EVENTS.find((u) => u.event.id === 'winter-escape-2027')!.event;
    const file = JSON.parse(readFileSync(path.join(REPO, 'data/field-hockey/winterescape.json'), 'utf8')) as {
      divisions: { key: number; name: string }[];
      games: { divisionKey: number; exhibition: boolean; status: string; score: [number, number] | null; sides: { teamId: string | null }[] }[];
    };
    const played = ['OPEN Division', 'U14 7v7 Division'].map((name) => {
      const { key } = file.divisions.find((d) => d.name === name)!;
      return file.games.find((g) => g.divisionKey === key && !g.exhibition && g.sides.every((s) => s.teamId))!;
    });
    // A copy with those two games over and no other, whatever the file holds today.
    for (const g of file.games) Object.assign(g, played.includes(g) ? { status: 'final', score: [2, 1] } : { status: 'scheduled', score: null });
    const root = mkdtempSync(path.join(tmpdir(), 'winter-escape-'));
    try {
      mkdirSync(path.join(root, 'data/field-hockey'), { recursive: true });
      writeFileSync(path.join(root, 'data/field-hockey/winterescape.json'), JSON.stringify(file));
      const read = readRatedGames(root, [next]);
      expect(read.map((g) => [g.age, g.season, g.role, g.score]).sort()).toEqual([
        ['open', '2026-27', 'showcase', [2, 1]],
        ['u14', '2026-27', 'small', [2, 1]],
      ]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

describe('the national club registry, as the rating reads it', () => {
  const names = [...new Set(games.flatMap((g) => g.teams))];

  it('ties every team of every rated game, or says in `teams` why it is left out', () => {
    expect(names.filter((n) => resolver.resolve(n).via === 'none')).toEqual([]);
    const left = identity.teams.filter((t) => t.club === null);
    for (const t of left) expect(t.note, t.name).toBeTruthy();
  });

  it('has no entry, and no club outside the tournament pages, that no rated team uses, unless the registry lists it without one', () => {
    // A club of the tournament pages is at one of the events, or an archived team is tied by hand to its page at /clubs.
    const used = new Set(names.flatMap((n) => {
      const r = resolver.resolve(n);
      return [r.matched, r.program];
    }));
    const atEvents = new Set(Object.values(identity.events).flatMap((e) => e.clubs));
    const handTied = new Set(readPastEditions(REPO).flatMap((e) => e.divisions.flatMap((d) => d.teams.map((t) => t.club))));
    const onPages = (c: (typeof identity.clubs)[number]) => atEvents.has(c.slug) || (c.siteClub !== undefined && handTied.has(c.siteClub));
    const unused = identity.clubs.filter((c) => !used.has(c.slug) && !c.joint && !c.listed && !onPages(c)).map((c) => c.slug);
    expect(unused).toEqual([]);
    const teamNames = new Set(names);
    expect(identity.teams.filter((t) => !teamNames.has(t.name)).map((t) => t.name)).toEqual([]);
  });

  it('ties a name any club could use, or leaves it out, only at the events it was checked at (§64.1, §69.4)', () => {
    // A name left out lists its events too: left out at one event, it may be a club's own at the next.
    expect(identity.teams.filter((t) => t.club === null && t.events === undefined).map((t) => t.name)).toEqual([]);
    const checked = identity.teams.filter((t) => t.events !== undefined);
    expect(checked.length).toBeGreaterThanOrEqual(62);
    for (const t of checked) {
      const played = new Set(games.filter((g) => g.teams.some((n) => n.trim() === t.name)).map((g) => g.event));
      expect([...played].sort(), `${t.name}: check whose it is at the new event, then add the event to its entry`).toEqual([...t.events!].sort());
    }
  });

  it('keeps apart the clubs a name alone merges (§51.2)', () => {
    const of = (team: string) => resolver.resolve(team).club;
    expect(of('Aim Orange U16')).toBe('aim-fh');
    expect(of('AIM Athletes U19')).toBe('aim-athletes');
    expect(of('HTC')).toBe('htc-fhc');
    expect(of('HTC-CA U16')).toBe('htc-ca');
    expect(of('HTC California Burritos')).toBe('htc-ca');
    expect(of('Premier')).toBe('premier-fhc');
    expect(of('Pine Tree')).toBe('pine-tree-premier');
    expect(of('U16 BLUEGRASS PREMIERE')).toBe('bluegrass-premier');
    expect(of('Souderton Strikers')).toBe('souderton-strikers');
    expect(of('Strikers')).toBe('strikers-fh');
    expect(of('Strikers U16')).toBe('strikers-fh');
    expect(of('Wolves')).toBe('washington-wolves');
    expect(of('NorCal Wolves U16')).toBe('norcal-impact');
    expect(of('Knights U16')).toBe('knights-fhc');
    expect(of('Mid-Jersey Knights U16')).toBe('mid-jersey-knights');
    // The 2025 Sunshine Showcase's "Knights FHC" is the San Marcos club's: its own post of 2025-01-23 (DESIGN §69.3).
    expect(of('Knights FHC')).toBe('knights-fhc');
    expect(of('Coastal')).toBe('coastal-fhc');
    expect(of('Coastal Clash U19')).toBe('coastal-clash');
    expect(of('Peak Colorado')).toBe('peak-colorado');
    expect(of('Peak FH U19')).toBe('peak-fh');
    expect(of('Next Level-PA U14')).toBe('next-level-pa');
    expect(of('Next Level U19 (PA)')).toBe('next-level-pa');
    expect(of('Next Level u16 Grey')).toBe('next-level-md');
    expect(of('U19 Saints Hockey Rocks')).toBe('saints-fhc');
    // "Aim" is St. Louis's but at the two events in Connecticut, where AIM Athletes is; "CFHC" is Cleveland's but in New Jersey, where it is Centercourt's.
    expect(of('AIM')).toBeNull();
    expect(resolver.resolve('AIM', 'aim-indoor-jamboree-2024').club).toBe('aim-athletes');
    expect([of('Aim'), resolver.resolve('Aim', 'htc-winter-hardcourt-2026-12-12').club, of('Aim FHC')]).toEqual(['aim-fh', 'aim-athletes', 'aim-athletes']);
    expect([of('CFHC U16'), of('CFHC Pride U16')]).toEqual(['cfhc', 'centercourt']);
    expect([of('Shock U14'), of('WC Shock Blue U16')]).toEqual([null, 'west-chester-shock']);
    // Names no word of which is the club's, each by a page or an official team count (§64.1), beside one still open.
    expect(of('UN1TEDFH')).toBe('wcufha');
    expect(of('U 19 SHR')).toBe('saints-fhc');
    expect(of('Tsunami')).toBe('norlanco-stix');
    expect(of('Typhoon')).toBe('norlanco-stix');
    expect(of('Stampede U19 Black')).toBe('williamsville-stampede');
    // New England's Storm is MetroWest's, and the National Indoor Festival's STORM is Cleveland's (the owner, 2026-12-28); a bare name is by its event (§76.12).
    for (const storm of ['Storm U14', 'Storm U19']) expect(of(storm), storm).toBe('metrowest-storm');
    for (const storm of ['STORM U14', 'STORM U16', 'STORM U19']) expect(of(storm), storm).toBe('cfhc');
    expect(of('Storm')).toBeNull();
    expect(resolver.resolve('Storm', 'winter-escape-2026').club).toBe('metrowest-storm');
    expect(resolver.resolve('Storm', 'nitq-brighton-2025').club).toBe('cfhc');
    // Names USA Field Hockey's older rankings settle, and a club under its old name (§69.3).
    for (const styx of ['STYX', 'STYX 16', 'STYX u19', 'STYX Green']) expect(of(styx), styx).toBe('maine-styx');
    expect(of('High Styx U16')).toBe('high-styx');
    expect(of('Little FireStyx')).toBe('firestyx');
    for (const rise of ['Rise U19', 'Rise U16', 'Rise Field Hockey']) expect(of(rise), rise).toBe('rise-field-hockey');
    expect(of('Rise Up FHC U19')).toBe('rise-up');
    expect(of('Jackals U19 Midnight')).toBe('st-james');
    expect(of('DMV Prime U19 1')).toBe('dmv-prime');
    expect(of('Bulldogs')).toBe('bulldogs');
    // SFH plays eastern events, beside SF Hawks' own teams at the 2026 U-14 NIT (§55.2).
    expect(of('SFH U14 Purple')).toBe('sun-field-hockey');
    expect(of('Sun Field Hockey Orange')).toBe('sun-field-hockey');
    expect(of('SF Hawks U14 COED')).toBe('sf-hawks');
    // 7v7 and co-ed teams' names (§70.5): Cal Cup's clubs, and a bare "Lightning" is still Norlanco Stix's.
    expect(['Kings', 'LA Tigers', 'Lightning Black', 'Bulldogs Field Hockey Club'].map(of)).toEqual(['kings', 'la-tigers', 'lightning', 'bulldogs']);
    expect(of('Lightning')).toBe('norlanco-stix');
    expect([of('Impact Badgers'), of('Fly19 Black'), of('U14 Hawks'), of('U14 Lafayette')]).toEqual(['norcal-impact', 'san-jose-fly', 'sf-hawks', 'summit']);
  });

  it('ranks each joint squad apart from its clubs, and Elevate/SURGE as Electric Surge (§51.3, §52.2)', () => {
    for (const t of ['Rush Devils', 'RUSH Devils', 'Rush Devils (Liberty)']) expect(resolver.resolve(t).club, t).toBe('rush-devils');
    for (const t of ['RUSH', 'Rush', 'Rush Field Hockey']) expect(resolver.resolve(t).club, t).toBe('rush');
    expect(resolver.resolve('VCRD').club).toBe('vcrd');
    for (const t of ['Alpha/Empower Blue U16', 'Alpha-Empower Green', 'Alpha - Empower U14', 'Alpha / Empower 16']) expect(resolver.resolve(t).club, t).toBe('alpha-empower');
    for (const t of ['Alpha', 'Alpha U16 1', 'Alpha Hockey Lime']) expect(resolver.resolve(t).club, t).toBe('alpha-hockey');
    for (const t of ['Empower', 'Empower U14', 'Empower Red U19']) expect(resolver.resolve(t).club, t).toBe('empower-fha');
    expect(resolver.resolve('Breakaway Recruit - Empower').club).toBeNull();
    expect(resolver.resolve('Elevate/SURGE U14').club).toBe('electric-surge');
    expect(resolver.resolve('Elevate U14').club).toBe('elevate');
    expect(resolver.resolve('Electric Surge U14').club).toBe('electric-surge');
    const joint = identity.clubs.filter((c) => c.joint);
    expect(joint.map((c) => [c.slug, c.joint!.members, c.joint!.together])).toEqual([
      ['alpha-empower', ['alpha-hockey', 'empower-fha'], false],
      ['rush-devils', ['rush', 'vcrd'], false],
    ]);
  });

  it('gives a state or a country to every club in USA Field Hockey’s rankings', () => {
    for (const c of identity.clubs) {
      if ((c.usafh ?? []).length > 0) expect(c.state, c.slug).toMatch(/^([A-Z]{2}|Canada|England)$/);
    }
  });
});

describe('the model', () => {
  it('rates Rush Devils from its championship side and its Winter Escape team, and RUSH and VCRD each from its own Cal Cup team (§52.2)', () => {
    const u19 = fitOf('2025-26').u19;
    const sidesOf = (club: string) => u19.clubs.get(club)!.sides.map((s) => JSON.stringify([s.event, s.teams])).sort();
    expect(sidesOf('rush-devils')).toEqual([JSON.stringify([null, ['Rush Devils']]), JSON.stringify(['winter-escape-2026', ['RUSH Devils']])].sort());
    expect(sidesOf('rush')).toEqual([JSON.stringify(['cal-cup-2026', ['RUSH']])]);
    expect(sidesOf('vcrd')).toEqual([JSON.stringify(['cal-cup-2026', ['VCRD']])]);
    const championship = games.filter((g) => g.age === 'u19' && g.role === 'championship' && g.teams.includes('Rush Devils'));
    expect(new Set(championship.map((g) => g.event))).toEqual(new Set(['rcc-region-11-2026', 'ncc-2026']));
    // Before the squad entered, RUSH and VCRD met at Region 11: a game between two clubs.
    const met = games.filter((g) => g.event === 'rcc-region-11-2024' && g.age === 'u19' && g.teams.includes('RUSH') && g.teams.includes('VCRD'));
    expect(met).toHaveLength(1);
    expect(fitOf('2023-24').u19.clubs.get('rush')!.games).toBe(4);
  });

  it('rates Alpha, Empower and Alpha/Empower each on its own teams, and a game between the first two as one between two clubs (§52.2)', () => {
    const teamsOf = (club: string) => new Set(RATING_AGES.flatMap((age) => fitOf('2025-26')[age].clubs.get(club)!.sides.flatMap((s) => s.teams)));
    for (const t of teamsOf('alpha-empower')) expect(t).toMatch(/^Alpha(?:[/-]| \/ )Empower /);
    for (const t of teamsOf('alpha-hockey')) expect(t).toMatch(/^Alpha(?!.*Empower)/);
    for (const t of teamsOf('empower-fha')) expect(t).toMatch(/^Empower/);
    const met = games.filter((g) => g.event === 'rcc-region-7-u16-2024' && g.teams.includes('Alpha') && g.teams.includes('Empower'));
    expect(met).toHaveLength(1);
    expect(['alpha-hockey', 'empower-fha'].map((club) => fitOf('2023-24').u16.clubs.get(club)!.sides.some((s) => s.event === null))).toEqual([true, true]);
  });

  it('keeps a weak showcase side apart from the club’s best: WC Eagles at Shooting Star 2026 (§51.4)', () => {
    // As the season stood on December 26, before the club's teams played the Downingtown qualifier.
    const { fits, priors } = seasonFits(games.filter((g) => g.date < '2026-12-27'), resolver, '2026-27');
    const wc = fits.u19.clubs.get('wc-eagles')!;
    expect(wc.sides.map((s) => s.teams)).toEqual([['WC Eagles U19 2'], ['WC Eagles U19 1']]);
    expect(wc.sides[0]!.strength - wc.sides[1]!.strength).toBeGreaterThan(2);
    // Before its championship side has played, the club rates what is expected of it: what two teams' depth says (§60), its best
    // named team (§76.3) and last season's championships (§76.4), never whichever side happened to do best.
    expect(wc.showings).toEqual([{ event: 'shootingstar-2026', surface: 'outdoor', teams: 2 }]);
    expect(wc.depth).toBe(1.5);
    const level = (team: string) => predictStrength(fits, priors!, games.find((g) => g.event === 'shootingstar-2026' && g.teams.includes(team))!, team, resolver)! - wc.effect;
    const best = Math.max(level('WC Eagles U19 1'), level('WC Eagles U19 2'));
    // Both played below the club that November, so the better of them lowers what is expected.
    expect(best).toBeLessThan(0);
    expect(wc.rating).toBeCloseTo(wc.effect + DEFAULT_PARAMS.depthSpread * expectedBest(1.5) + DEFAULT_PARAMS.bestTeam * best + priors!.surplus!.get('wc-eagles')!, 10);
  });
});

describe('the rating files', () => {
  it('hold this season as the build makes it from today’s games, and so does what /rankings shows of it (§78)', () => {
    const { season } = readClubRankings(REPO);
    const built = rateSeason(games, identity, { ...DEFAULT_BUILD, season });
    expect(ratingFile(season)).toEqual(built.file);
    // From the same draws: its overall ranges are read from them.
    const places = ClubPlacesFileSchema.parse(JSON.parse(readFileSync(path.join(REPO, PLACES_FILE), 'utf8')));
    expect(readClubRankings(REPO)).toEqual(buildRankings(built, games, identity, places));
  }, 60_000);

  it('ranks a club on its 7v7 games, flagged, and not on co-ed indoor ones (§70.2)', () => {
    const { u14 } = buildRating(games, identity, { ...DEFAULT_BUILD, season: '2025-26', draws: 1 }).ages;
    const hayward = u14.clubs.find((c) => c.club === 'hayward-hawks')!;
    expect([hayward.games, hayward.smallGames]).toEqual([0, 10]);
    expect(hayward.flags).toContain('7v7');
    // Ten games in co-ed indoor divisions and no other.
    const { firestyx } = Object.fromEntries(fitOf('2025-26').u14.clubs);
    expect([firestyx!.games, firestyx!.smallGames, firestyx!.coedGames]).toEqual([0, 0, 10]);
    expect(u14.clubs.some((c) => c.club === 'firestyx')).toBe(false);
    expect(u14.unranked.find((c) => c.club === 'firestyx')).toMatchObject({ why: 'few-games', games: 0, smallGames: 0, coedGames: 10 });
  }, 60_000);

  for (const season of ['2025-26', '2026-27']) {
    it(`${season}: lists every ranked club of an age group, with ranges, and no club-less team above the tenth (§73)`, () => {
      const f = ratingFile(season);
      expect(f.topSize).toBe(10);
      for (const age of RATING_AGES) {
        const a = f.ages[age];
        expect(a.clubs.length, age).toBeGreaterThanOrEqual(90);
        expect(a.clubs.map((c) => c.rank)).toEqual(a.clubs.map((_, i) => i + 1));
        expect(a.unattachedAbove).toEqual([]);
        for (const c of a.clubs) {
          expect(c.range[0]).toBeLessThanOrEqual(c.range[1]);
          expect(c.state === null || /^(?:[A-Z]{2}|Canada)$/.test(c.state), c.club).toBe(true);
        }
        // 7v7 and co-ed games are counted apart; a ranked club's games may be 7v7 ones, and it is flagged where they must be (§70.2).
        for (const c of a.clubs) {
          expect(c.games + c.smallGames, c.club).toBeGreaterThanOrEqual(DEFAULT_PARAMS.minGames);
          expect(c.flags.includes('7v7'), c.club).toBe(c.games < DEFAULT_PARAMS.minGames);
          // An open 7v7 team's games are its open games, whatever its kind.
          const isOpen = (event: string | null) => age !== 'u14' && RATED_EVENTS.some((e) => e.id === event && Object.values(e.divisions).includes('open'));
          expect(c.openGames > 0, c.club).toBe(c.sides.some((s) => isOpen(s.event)));
          const kindGames = (kind: string) => c.sides.filter((s) => s.kind === kind && !isOpen(s.event)).reduce((n, s) => n + s.games, 0);
          // Two of a club's teams meeting is one game of the club's.
          expect(c.smallGames, c.club).toBeLessThanOrEqual(kindGames('small'));
          expect(c.smallGames > 0, c.club).toBe(kindGames('small') > 0);
          expect(c.coedGames > 0, c.club).toBe(kindGames('coed') > 0);
        }
        // A range is as unsure as last season's start and the games so far leave the club (§64.3): before a championship, some
        // of the top ten could still be well below it. Fewer as games come in: 5 to 8 an age group on December 20, 4 to 7 a week later.
        if (!f.championships) expect(a.clubs.slice(0, 10).filter((c) => c.range[1] > 10).length, age).toBeGreaterThanOrEqual(3);
        const ratings = a.clubs.map((c) => c.rating);
        expect([...ratings].sort((x, y) => y - x)).toEqual(ratings);
      }
    });
  }

  for (const season of ['2025-26', '2026-27']) {
    it(`${season}: names every club seen in an age group once, ranked or with why it is not (§73)`, () => {
      const f = ratingFile(season);
      const fits = fitOf(season);
      for (const age of RATING_AGES) {
        const { clubs, unranked } = f.ages[age];
        const seen = [...fits[age].clubs.values()].filter((c) => c.attached).map((c) => c.club);
        expect([...clubs, ...unranked].map((c) => c.club).sort(), age).toEqual(seen.sort());
        for (const c of unranked) {
          // Canada's clubs are ranked as the states' are (§79).
          expect(c.why === 'abroad', c.club).toBe(c.state !== null && !/^(?:[A-Z]{2}|Canada)$/.test(c.state));
          if (c.why === 'few-games') expect(c.games + c.smallGames, c.club).toBeLessThan(DEFAULT_PARAMS.minGames);
        }
      }
    });
  }

  it('2025-26: has its championships, starts from 2024-25, and WC Eagles first at every age; its point order is today’s fit', () => {
    const f = ratingFile('2025-26');
    expect(f.championships).toBe(true);
    expect(f.priorSeason).toBe('2024-25');
    for (const age of RATING_AGES) {
      expect(f.ages[age].clubs[0]!.club).toBe('wc-eagles');
      const fit = fitOf('2025-26')[age];
      for (const c of f.ages[age].clubs) expect(fit.clubs.get(c.club)!.rating.toFixed(2).replace(/^-(0\.00)$/, '$1'), c.club).toBe(c.rating.toFixed(2));
    }
  });

  it('2026-27: is provisional, with no championship yet, and starts from 2025-26', () => {
    const f = ratingFile('2026-27');
    expect(f.championships).toBe(false);
    expect(f.priorSeason).toBe('2025-26');
    expect(f.events.sort()).toEqual([
      'cape-ann-winter-classic-2026',
      'ccfhl-fall-youth-2026',
      'h2o-holiday-hockey-2026',
      'hcrp-blizzard-bash-2026',
      'hcrp-fall-classic-2026',
      'hcrp-fall-fest-2026',
      'hcrp-holiday-hockey-2026',
      'hcrp-resolution-rumble-2026',
      'hcrp-winterfest-2026',
      'htc-winter-hardcourt-2026-12-12',
      'jpil-2027',
      'national-hockey-festival-2026',
      'nif-ocean-city-2026',
      'nitq-brighton-2027',
      'nitq-collegeville-2027',
      'nitq-downingtown-2027',
      'nitq-ithaca-2027',
      'nook-winter-series-2026-12-05',
      'nook-winter-series-2026-12-06',
      'nook-winter-series-2026-12-12',
      'nook-winter-series-2026-12-13',
      'pre-festival-2026',
      'premier-sticks-campus-series-2026-12-12',
      'premier-sticks-campus-series-2026-12-13',
      'premier-sticks-winter-series-2026-12-05',
      'premier-sticks-winter-series-2026-12-12',
      'premier-sticks-winter-series-2026-12-19',
      'pumpkin-classic-2026',
      'runway-rampage-2026',
      'santa-jam-2026',
      'shootingstar-2026',
      'shootingstar-noreaster-2026',
      'surf-sand-fall-showcase-2026',
      'union-fall-fest-11v11-2026',
      'union-fall-fest-7v7-2026',
      'winter-bash-2026',
    ]);
  });
});
