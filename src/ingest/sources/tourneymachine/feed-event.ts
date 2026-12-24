/**
 * TourneyMachine's feed (./payload.ts) → a tournament file (src/domain/tournaments/event-file-schema.ts), for an event
 * whose feed is open: the National Hockey Festival, Shooting Star. scripts/refresh/fetch-festival.ts does the reading;
 * nothing here touches the network.
 *
 * A pool's order is the feed's own (points, wins, goal difference, goals for, then the raw name). Teams level on all
 * four are listed by name until the event's staff fill the placement sides, and the feed carries no head-to-head or
 * shoot-out result, so the pages mark such teams tied (docs/DESIGN.md §35.5). Fields come in no useful order and are
 * sorted by the number in their name. Build-only. Held by tests/ingest/sources/tourneymachine/feed-event.test.ts.
 */

import { localToUtc, type FestivalDivision, type FestivalFile, type FestivalGame } from '../../../domain/tournaments/event-file-schema';
import { displayTeamName, slugify, uniqueSlug, withoutAgeTokens } from '../../../domain/tournaments/event-names';
import { bracketLayout } from './bracket-layout';
import { divisionLabels, poolName } from './divisions';
import { TmTournamentSchema } from './payload';
import { FESTIVAL_INFO_URL, tmTournamentPageUrl } from './requests';

/** The venue's zone: the feed's times carry none (Paradise Coast Sports Complex, Naples, Fla.). */
export const FESTIVAL_TIME_ZONE = 'America/New_York';

/** '11/26/2026' → '2026-11-26'. */
export function tmDate(value: string): string {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value.trim());
  if (!m) throw new Error(`tourneymachine: not a M/D/YYYY date: ${value}`);
  return `${m[3]}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`;
}

/** The offset from UTC of `zone` at a wall-clock time there ('2026-11-26T08:00:00' → '-05:00'). */
export function zoneOffset(local: string, zone: string): string {
  // Read the wall clock back at a guess of the instant; the difference is the offset (exact away from a DST switch,
  // and no game is scheduled in one).
  const guess = new Date(`${local}Z`);
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
      .formatToParts(guess)
      .map((p) => [p.type, p.value]),
  );
  const wall = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
  const minutes = Math.round((wall - guess.getTime()) / 60_000);
  const abs = Math.abs(minutes);
  return `${minutes < 0 ? '-' : '+'}${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')}`;
}

/** Numbers in a name compared as numbers: 'Field 2' before 'Field 10'. */
const naturalCompare = (a: string, b: string): number => a.localeCompare(b, 'en', { numeric: true, sensitivity: 'base' });

/** A field's number: the one its name ends with ('Field 7' → 7). */
function fieldNumber(name: string): number | null {
  const m = /(\d+)\s*$/.exec(name);
  return m ? Number(m[1]) : null;
}

export interface NormalizeOptions {
  /** When the feed was read (ISO UTC). */
  fetchedAt: string;
  /** TournamentResultsLastUpdated's value when it was read. */
  sourceVersion: string;
  /** The organizer's event page (FESTIVAL_INFO_URL by default). */
  infoUrl?: string;
  /** Division names left out whole, with their teams, pools and games (src/domain/tournaments/live-events.ts skipDivisions). */
  skipDivisions?: readonly RegExp[];
  /** Leave out a team no game names (src/domain/tournaments/live-events.ts dropTeamsWithoutGames). */
  dropTeamsWithoutGames?: boolean;
  /** Read a game between two pools of a division as a crossover game (src/domain/tournaments/live-events.ts crossoverGames). */
  crossoverGames?: boolean;
  /** The format of a division whose name gives none (src/domain/tournaments/live-events.ts defaultFormat). */
  defaultFormat?: FestivalDivision['format'] | null;
  /** A complex's name as printed beside its fields, when there is more than one (src/domain/tournaments/live-events.ts siteNames). */
  siteNames?: Readonly<Record<string, string>>;
}

/**
 * The feed (`TournamentResults.aspx` JSON, parsed) as data/field-hockey/festival.json's shape. Pure; throws a
 * `tourneymachine: …` error on a feed it cannot read faithfully (a game whose teams are in no one pool, a placement
 * game not fed from pool places), so a refresh fails and the committed file stays as it was rather than carrying a
 * guess. The result is not yet held to FestivalFileSchema: the caller validates it.
 */
export function normalizeFestival(raw: unknown, opts: NormalizeOptions): FestivalFile {
  const tm = TmTournamentSchema.parse(raw);
  const fail = (message: string): never => {
    throw new Error(`tourneymachine: ${message}`);
  };

  const complexes = tm.IDComplexes.map((id) => tm.ComplexDictionary[id] ?? fail(`complex ${id} is not in ComplexDictionary`));
  const complex = complexes[0];
  const venueOf = (c: (typeof complexes)[number]) => ({
    name: c.Name.trim(),
    address: c.Address.trim(),
    city: c.City.trim(),
    state: c.State.trim(),
    zip: c.Zip.trim(),
    lat: c.Lat,
    lng: c.Long,
  });
  // With more than one complex every field names its site (field numbers are unique across them; the schema holds
  // that). With one, nothing changes: the file stays as it was.
  const multiSite = complexes.length > 1;
  // Only the tournament's own complexes (IDComplexes), not any the dictionary happens to hold.
  const listedComplexes = new Map(tm.IDComplexes.map((id, i) => [id, complexes[i]]));
  const siteOf = (f: { IDComplex?: string; Name: string }): string => {
    const c = f.IDComplex ? listedComplexes.get(f.IDComplex) : undefined;
    if (!c) return fail(`field ${f.Name} names no complex of the tournament`);
    const name = c.Name.trim();
    return opts.siteNames?.[name] ?? name;
  };

  const fields = Object.values(tm.FacilityDictionary)
    .map((f) => ({
      id: f.IDFacility,
      name: f.Name.trim(),
      number: fieldNumber(f.Name) ?? fail(`field ${f.Name} has no number`),
      ...(multiSite ? { site: siteOf(f) } : {}),
    }))
    .sort((a, b) => a.number - b.number || naturalCompare(a.name, b.name));
  const fieldById = new Map(fields.map((f) => [f.id, f]));

  const divisionOf = (key: number) => tm.DivisionDictionary[String(key)] ?? fail(`division ${key} is not in DivisionDictionary`);
  // A skipped division (not a team competition: Shooting Star's goalie and shooter showcase) is left out whole.
  const skip = opts.skipDivisions ?? [];
  const skippedKeys = new Set(tm.IDDivisions.filter((key) => skip.some((re) => re.test(divisionOf(key).Name.trim()))));
  const keptKeys = tm.IDDivisions.filter((key) => !skippedKeys.has(key));
  const skippedGames = new Set([...skippedKeys].flatMap((key) => divisionOf(key).IDGames));
  const labels = divisionLabels(keptKeys.map((key) => ({ key, name: divisionOf(key).Name.trim() })), opts.defaultFormat ?? null);
  const slugOf = new Map(labels.map((d) => [d.key, d.slug]));

  // Pools by integer key and by the hex IDPool the bracket sources use; each team's pool from pool membership
  // (TeamDictionary carries no pool).
  const poolByHex = new Map<string, { id: string; divisionKey: number; name: string; teamIds: string[] }>();
  const poolOfTeam = new Map<string, string>();
  const divisions: FestivalDivision[] = labels.map((d) => {
    const dv = divisionOf(d.key);
    const pools = dv.IDPools.map((pk) => {
      const p = tm.PoolDictionary[String(pk)] ?? fail(`pool ${pk} is not in PoolDictionary`);
      if (p.IDDivision !== d.key) fail(`pool ${p.Name} is listed by division ${d.key} but names division ${p.IDDivision}`);
      for (const teamId of p.IDTeams) {
        if (!tm.TeamDictionary[teamId]) fail(`${p.Name} lists team ${teamId}, which is not in TeamDictionary`);
        if (poolOfTeam.has(teamId)) fail(`team ${teamId} is in two pools`);
        poolOfTeam.set(teamId, p.IDPool);
      }
      const pool = { id: p.IDPool, divisionKey: d.key, name: poolName(p.Name), teamIds: [...p.IDTeams] };
      poolByHex.set(p.IDPool, pool);
      return pool;
    }).sort((a, b) => naturalCompare(a.name, b.name));
    return {
      key: d.key,
      slug: d.slug,
      name: d.name,
      short: d.short,
      format: d.format,
      bracketUrl: dv.BracketWebPage && dv.BracketWebPage.startsWith('https://') ? dv.BracketWebPage : null,
      pools: pools.map(({ id, name, teamIds }) => ({ id, name, teamIds })),
    };
  });
  const divisionRank = new Map(divisions.map((d, i) => [d.key, i]));

  // Team slugs: division slug + the name without age tokens; a collision takes -2, -3 … in team id order.
  const takenSlugs = new Set<string>();
  const teams = Object.entries(tm.TeamDictionary)
    .filter(([, t]) => !skippedKeys.has(t.IDDivision))
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([id, t]) => {
      const divisionSlug = slugOf.get(t.IDDivision) ?? fail(`team ${t.Name} names division ${t.IDDivision}, which is not in IDDivisions`);
      const poolId = poolOfTeam.get(id) ?? fail(`team ${t.Name} (${id}) is in no pool`);
      if (poolByHex.get(poolId)!.divisionKey !== t.IDDivision) fail(`team ${t.Name} is in a pool of another division`);
      const words = slugify(withoutAgeTokens(t.Name)) || slugify(t.Name) || 'team';
      return {
        id,
        slug: uniqueSlug(`${divisionSlug}-${words}`, takenSlugs),
        name: displayTeamName(t.Name),
        divisionKey: t.IDDivision,
        poolId,
        record: {
          w: t.WinsPool,
          l: t.LossesPool,
          t: t.TiesPool,
          pts: t.PointsPool,
          gf: t.ScoreForPool,
          ga: t.ScoreAgainstPool,
          gd: t.ScoreDifferentialPool,
        },
      };
    })
    // A–Z within a division by the name a reader scans for ('U14 Gateway White' under G).
    .sort(
      (a, b) =>
        divisionRank.get(a.divisionKey)! - divisionRank.get(b.divisionKey)! ||
        naturalCompare(withoutAgeTokens(a.name), withoutAgeTokens(b.name)) ||
        naturalCompare(a.name, b.name) ||
        (a.id < b.id ? -1 : 1),
    );

  // A game's division: the division whose IDGames lists it (each game is in exactly one).
  const divisionOfGame = new Map<number, number>();
  for (const d of labels) {
    for (const gk of divisionOf(d.key).IDGames) {
      // A listed game the dictionary lacks is a partial response: refuse it rather than publish a schedule with the
      // game silently missing under a version the next run would then skip.
      if (!tm.GameDictionary[String(gk)]) fail(`game ${gk} is listed by division ${d.key} but is not in GameDictionary`);
      if (divisionOfGame.has(gk)) fail(`game ${gk} is listed by two divisions`);
      // A game a skipped division also lists would be dropped from this one's schedule without a word: refuse it.
      if (skippedGames.has(gk)) fail(`game ${gk} is listed by division ${d.key} and by a skipped division`);
      divisionOfGame.set(gk, d.key);
    }
  }

  const startDate = tmDate(tm.StartDate);
  const utcOffset = zoneOffset(`${startDate}T12:00:00`, FESTIVAL_TIME_ZONE);

  const entries = Object.entries(tm.GameDictionary)
    .map(([k, g]) => {
      const key = Number(k);
      if (!Number.isInteger(key)) fail(`game key ${k} is not an integer`);
      return { key, g };
    })
    .filter((e) => !skippedGames.has(e.key));
  const layouts = new Map<number, Map<number, { column: number; row: number }>>();
  for (const d of labels) {
    const placement = entries.filter((e) => e.g.BR && divisionOfGame.get(e.key) === d.key);
    layouts.set(d.key, bracketLayout(placement.map((e) => ({ key: e.key, lp: e.g.LP, tp: e.g.TP }))));
  }

  const games: FestivalGame[] = entries.map(({ key, g }) => {
    const divisionKey = divisionOfGame.get(key) ?? fail(`game ${key} (${g.GN}) is in no division's IDGames`);
    const where = `game ${key} (${g.GN})`;
    const start = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(g.S) ? g.S : fail(`${where} starts at ${g.S}`);
    if (zoneOffset(start, FESTIVAL_TIME_ZONE) !== utcOffset) fail(`${where} is not at the tournament's UTC offset ${utcOffset}`);
    if (!fieldById.has(g.IDF)) fail(`${where} is on field ${g.IDF}, which is not in FacilityDictionary`);
    const status: FestivalGame['status'] = g.F ? 'final' : g.I ? 'live' : 'scheduled';
    const common = {
      key,
      number: g.GN.trim(),
      divisionKey,
      start,
      startUtc: localToUtc(start, utcOffset),
      fieldId: g.IDF,
      score: g.F || g.I ? ([g.S1, g.S2] as [number, number]) : null,
      status,
      exhibition: g.Team1Exhibition || g.Team2Exhibition,
    };
    const team = (id: string) => (id === '' ? null : id);
    if (!g.BR) {
      const [a, b] = [team(g.IDT1), team(g.IDT2)];
      const poolId = a && b ? poolOfTeam.get(a) : undefined;
      const otherPool = b ? poolOfTeam.get(b) : undefined;
      // A pool-stage game between teams of two pools of one division (Shooting Star, 2026-11-27: 13 of them, where
      // pools of six and eight leave a team a game short); TourneyMachine counts it in neither pool's record.
      if (opts.crossoverGames && a && b && poolId && otherPool && otherPool !== poolId) {
        if (poolByHex.get(poolId)!.divisionKey !== divisionKey || poolByHex.get(otherPool)!.divisionKey !== divisionKey) {
          fail(`${where} is between pools of another division`);
        }
        return {
          ...common,
          poolId: null,
          kind: 'crossover' as const,
          sides: [
            { teamId: a, label: displayTeamName(g.T1), source: null },
            { teamId: b, label: displayTeamName(g.T2), source: null },
          ] as FestivalGame['sides'],
          layout: null,
        };
      }
      if (!a || !b || !poolId || otherPool !== poolId) fail(`${where} is not between two teams of one pool`);
      return {
        ...common,
        poolId: poolId!,
        kind: 'pool' as const,
        sides: [
          { teamId: a, label: displayTeamName(g.T1), source: null },
          { teamId: b, label: displayTeamName(g.T2), source: null },
        ] as FestivalGame['sides'],
        layout: null,
      };
    }
    const source = (pool: string, place: string) => {
      const p = poolByHex.get(pool);
      const n = Number(place);
      if (!p || !Number.isInteger(n) || n < 1) fail(`${where} is not fed from a pool place (${pool || '-'} ${place})`);
      return { poolId: pool, place: n };
    };
    return {
      ...common,
      poolId: null,
      kind: 'placement' as const,
      sides: [
        { teamId: team(g.IDT1), label: displayTeamName(g.T1), source: source(g.BT1S, g.BT1SPP) },
        { teamId: team(g.IDT2), label: displayTeamName(g.T2), source: source(g.BT2S, g.BT2SPP) },
      ] as FestivalGame['sides'],
      layout: layouts.get(divisionKey)!.get(key)!,
    };
  });
  games.sort(
    (a, b) =>
      a.startUtc.localeCompare(b.startUtc) || fieldById.get(a.fieldId)!.number - fieldById.get(b.fieldId)!.number || a.key - b.key,
  );

  // A team no game names (Shooting Star's four "College Connection" entries: in the pools whose missing games became
  // crossovers, never in a game) is left out with its pool place, when the event asks. Never one whose pool feeds a
  // placement game: there the places are positions, and taking a team out would move every place below it.
  let keptTeams = teams;
  let keptDivisions = divisions;
  if (opts.dropTeamsWithoutGames) {
    const named = new Set(games.flatMap((g) => g.sides.map((s) => s.teamId).filter((id): id is string => id !== null)));
    const feeding = new Set(games.flatMap((g) => g.sides.map((s) => s.source?.poolId).filter((id): id is string => !!id)));
    const dropped = new Set(teams.filter((t) => !named.has(t.id) && !feeding.has(t.poolId)).map((t) => t.id));
    keptTeams = teams.filter((t) => !dropped.has(t.id));
    keptDivisions = divisions.map((d) => ({ ...d, pools: d.pools.map((p) => ({ ...p, teamIds: p.teamIds.filter((id) => !dropped.has(id)) })) }));
  }

  return {
    fetchedAt: opts.fetchedAt,
    sourceVersion: opts.sourceVersion,
    tournament: {
      id: tm.IDTournament,
      name: tm.Name.trim(),
      startDate,
      endDate: tmDate(tm.EndDate),
      timeZone: FESTIVAL_TIME_ZONE,
      utcOffset,
      venue: venueOf(complex),
      ...(multiSite ? { venues: complexes.map(venueOf) } : {}),
      resultsUrl: tmTournamentPageUrl(tm.IDTournament),
      infoUrl: opts.infoUrl ?? FESTIVAL_INFO_URL,
    },
    fields,
    divisions: keptDivisions,
    teams: keptTeams,
    games,
  };
}

/** How many games the file has and how many are final: the refresh's commit message and log line. */
export function festivalCounts(file: Pick<FestivalFile, 'games'>): { games: number; finals: number } {
  return { games: file.games.length, finals: file.games.filter((g) => g.status === 'final').length };
}
