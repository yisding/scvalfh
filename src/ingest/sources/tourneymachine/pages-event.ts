/**
 * A live tournament read from TourneyMachine's public HTML pages into data/field-hockey/<event>.json's shape
 * (src/domain/tournaments/event-file-schema.ts), for an event whose JSON feed is closed: USA Field Hockey's National
 * Indoor Tournament Qualifier (/nitq, DESIGN §49, DATA-SOURCES §1.16d) and the NFHCA Winter Escape Showcase
 * (/winterescape, DESIGN §54). The blocks below the imports say what the pages lack beside the feed, and what the
 * second event does differently.
 *
 * Pure, no network. Throws a `tourneymachine pages: …` error on anything it cannot read faithfully, so a refresh fails
 * and the committed file stays. Build-only, like ./feed-event.ts. Held by
 * tests/ingest/sources/tourneymachine/winterescape.test.ts.
 */

import {
  localToUtc,
  type FestivalDivision,
  type FestivalFile,
  type FestivalFrom,
  type FestivalGame,
  type FestivalSource,
} from '../../../domain/tournaments/event-file-schema';
import { displayTeamName, slugify, uniqueSlug, withoutAgeTokens } from '../../../domain/tournaments/event-names';
import { bracketLayout } from './bracket-layout';
import { divisionLabels, poolName } from './divisions';
import { FESTIVAL_TIME_ZONE, zoneOffset } from './feed-event';
import { parseTmBracketBoxes, parseTmDivisionPage, parseTmTournamentPage } from './pages';
import { tmDivisionPageUrl, tmTournamentPageUrl } from './requests';

/*
 * The pages (src/ingest/sources/tourneymachine/pages.ts parses them) hold the same facts as the feed, less some:
 *   - The tournament page: the name, the dates as printed and each division's hex IDDivision and name. Divisions are
 *     keyed 1, 2 … in that page's order (the feed's integer keys are not printed).
 *   - Each division page: its pool tables in TourneyMachine's rank order (W, L, T, P, GD, GS: goals against is GS less
 *     GD), every game row (number, day, time, "Legacy Center - Field 1", both sides with their hex team ids once named,
 *     both scores once posted) and its bracket drawing, whose boxes give the crossovers' layout (as LP and TP do in
 *     the feed: bracketLayout).
 *   - No pool ids: a pool is `<IDDivision>-<letter>`. No game key: a game is keyed by its division and number
 *     (division × 10,000 + 1,000 for a "B" game + its number), stable while TourneyMachine keeps its numbering.
 *   - No live state: a game with a score is final, one without is scheduled.
 *   - More than the feed in one thing: a scorer's note that a shoot-out or a forfeit settled a game (`settledBy`).
 *   - No venue: the event's (src/domain/tournaments/live-events.ts `venue`), from the organizer's page.
 *   - A placement side reads "Pool A 1st Place" until the event staff fill it, then the team's name, with no word of
 *     the place it came from. Its source is then the committed file's for that game, or, with none, the team's own
 *     pool and its place in TourneyMachine's table, which is the order the staff fill the sides from.
 *
 * The NFHCA Winter Escape Showcase (/winterescape, DESIGN §54) is the second event read this way, and its pages differ
 * in four things the reader allows for:
 *   - Divisions that are no team competition ("UCS", "READY2PLAY", "GK/Shooter Showcase": Saturday's showcase sessions
 *     between entries named "TEAM A*" and "GROUP 1") are left out whole (`skipDivisions`); their pages are not asked for.
 *   - A division named "OPEN Division", with no age (src/ingest/sources/tourneymachine/divisions.ts divisionLabels: 'open', 'Open').
 *   - Fields named by a letter and a number, "Boombah Sports Complex - A1" (A1-A4, B1-B5, C1-C4): printed 'Field A1',
 *     id 'field-a1', and ordered by letter then number (number 101 for A1, 304 for C4), since "1" names three fields.
 *   - Pools named by a bare letter, so a slot reads "A 1st Place"; and a placement side fed by another placement game,
 *     "Bracket Winner B1" / "Bracket Loser B2" (the U12 7v7's last two games), kept as the side's `from`.
 *   - Stand-in entries. The U10 7v7's pool table lists "U10 1st Place*" and "U12 5th Place*" beside its five teams, and
 *     its game P11 is between the two: a game for places, entered as a pool game between two made-up teams. Such a
 *     pair (each plays that one game and nothing else, and each is named as a place; or the committed file already
 *     holds the game as a placement game, should the staff rename them) is left out of the pool and the teams, and the
 *     game is a placement game: a side named for a place of its own one-pool division takes that pool place as its
 *     source ("U10 1st Place" → Pool A 1st), any other is its label alone ("U12 5th Place", another division's), and
 *     a side later renamed to one of the division's teams, exactly, names that team. It is not in the bracket
 *     drawing, so it takes the next row of the first column.
 */

export interface PagesInput {
  /** TourneyMachine's IDTournament. */
  tournamentId: string;
  /** Public/Results/Tournament.aspx's body. */
  tournamentHtml: string;
  /** Each division page's body by its hex IDDivision. */
  divisionHtml: Readonly<Record<string, string>>;
}

export interface PagesOptions {
  fetchedAt: string;
  sourceVersion: string;
  infoUrl: string;
  venue: { name: string; address?: string; city: string; state: string; zip?: string };
  defaultFormat: FestivalDivision['format'] | null;
  /** Division names left out whole (src/domain/tournaments/live-events.ts skipDivisions): their pages are not needed. */
  skipDivisions?: readonly RegExp[];
  /** The committed file, whose placement sources outlive TourneyMachine's slot labels, and whose team slugs its names. */
  previous: FestivalFile | null;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Dec 19 - 20, 2026" → ['2026-12-19', '2026-12-20']; "Dec 31, 2026 - Jan 2, 2027" and "Dec 19, 2026" too. */
export function tmPageDates(text: string): [string, string] {
  const iso = (mon: string, day: string, year: string) => {
    const m = MONTHS.indexOf(mon.slice(0, 3));
    if (m < 0) throw new Error(`tourneymachine pages: month ${mon} in ${text}`);
    return `${year}-${String(m + 1).padStart(2, '0')}-${day.padStart(2, '0')}`;
  };
  let m = /^([A-Z][a-z]+) (\d{1,2}) - (\d{1,2}), (\d{4})$/.exec(text.trim());
  if (m) return [iso(m[1], m[2], m[4]), iso(m[1], m[3], m[4])];
  m = /^([A-Z][a-z]+) (\d{1,2}) - ([A-Z][a-z]+) (\d{1,2}), (\d{4})$/.exec(text.trim());
  if (m) return [iso(m[1], m[2], m[5]), iso(m[3], m[4], m[5])];
  m = /^([A-Z][a-z]+) (\d{1,2}), (\d{4}) - ([A-Z][a-z]+) (\d{1,2}), (\d{4})$/.exec(text.trim());
  if (m) return [iso(m[1], m[2], m[3]), iso(m[4], m[5], m[6])];
  m = /^([A-Z][a-z]+) (\d{1,2}), (\d{4})$/.exec(text.trim());
  if (m) return [iso(m[1], m[2], m[3]), iso(m[1], m[2], m[3])];
  throw new Error(`tourneymachine pages: dates ${text}`);
}

/**
 * "Legacy Center - Field 1" → 'field-1', 'Field 1', 1. A field named by a letter and a number alone ("Boombah Sports
 * Complex - A1") is given its word, as a bare pool letter is (poolName): 'field-a1', 'Field A1', and number 101 (the
 * letter's place in the alphabet × 100 + its number), so A1-A4 come before B1-B5 and no two fields share a number.
 */
export function tmPageField(text: string): { id: string; name: string; number: number } {
  const name = text.includes(' - ') ? text.slice(text.lastIndexOf(' - ') + 3).trim() : text.trim();
  const lettered = /^([A-Z])(\d{1,2})$/.exec(name);
  if (lettered) {
    return { id: `field-${name.toLowerCase()}`, name: `Field ${name}`, number: (lettered[1].charCodeAt(0) - 64) * 100 + Number(lettered[2]) };
  }
  const m = /(\d+)\s*$/.exec(name);
  if (!m) throw new Error(`tourneymachine pages: field ${text} has no number`);
  return { id: `field-${Number(m[1])}`, name, number: Number(m[1]) };
}

/** "Pool A 1st Place" → pool 'Pool A', place 1; the Winter Escape's "A 1st Place" → pool 'A' (poolName: 'Pool A'). */
const SLOT = /^((?:Pool )?\S+) (\d+)(?:st|nd|rd|th) Place$/;

/** "Bracket Winner B1" / "Bracket Loser B2": a side fed by another placement game of the division. */
const FED = /^Bracket (Winner|Loser) ([A-Z]+\d+)$/;

/** "U10 1st Place*", "U12 5th Place*": a pool-table entry that stands for a place, not a team (see the header). */
const STAND_IN = /^(\S+) (\d+)(?:st|nd|rd|th) Place\*?$/;

export function normalizeFestivalPages(input: PagesInput, opts: PagesOptions): FestivalFile {
  const fail = (message: string): never => {
    throw new Error(`tourneymachine pages: ${message}`);
  };
  const t = parseTmTournamentPage(input.tournamentHtml);
  const [startDate, endDate] = tmPageDates(t.dates);
  const utcOffset = zoneOffset(`${startDate}T12:00:00`, FESTIVAL_TIME_ZONE);

  // Keys follow the tournament page's whole list, so leaving a division out moves no other's key.
  const hexOfKey = new Map(t.divisions.map((d, i) => [i + 1, d.id]));
  const skip = opts.skipDivisions ?? [];
  const kept = t.divisions.map((d, i) => ({ key: i + 1, name: d.name })).filter((d) => !skip.some((re) => re.test(d.name)));
  if (kept.length === 0) fail('every division is skipped');
  const labels = divisionLabels(kept, opts.defaultFormat);
  const pages = new Map(
    labels.map((d) => {
      const hex = hexOfKey.get(d.key)!;
      const html = input.divisionHtml[hex] ?? fail(`no page for division ${d.name} (${hex})`);
      return [d.key, { hex, page: parseTmDivisionPage(html), boxes: parseTmBracketBoxes(html) }] as const;
    }),
  );

  const previousGame = new Map((opts.previous?.games ?? []).map((g) => [`${opts.previous!.divisions.find((d) => d.key === g.divisionKey)?.slug}/${g.number}`, g]));
  /** Per division key: the numbers of its games between two stand-in entries, and those entries' ids. */
  const standIns = new Map<number, { games: Set<string>; ids: Set<string> }>();
  for (const d of labels) {
    const { page } = pages.get(d.key)!;
    const plays = new Map<string, number>();
    for (const g of page.games) for (const side of g.sides) if (side.teamId) plays.set(side.teamId, (plays.get(side.teamId) ?? 0) + 1);
    const found = { games: new Set<string>(), ids: new Set<string>() };
    for (const g of page.games) {
      const [a, b] = g.sides;
      if (!a.teamId || !b.teamId || a.teamId === b.teamId) continue;
      // A stand-in entry plays this game and no other: no team of a pool does (the guard against taking a real team out).
      const single = [a, b].map((side) => plays.get(side.teamId!) === 1);
      const was = previousGame.get(`${d.slug}/${g.number}`);
      // The game the committed file knows as a stand-in game stays one when TourneyMachine renames an entry, or puts a
      // team of a pool in an entry's place (its id replaced): that team stays in its pool, and only an entry goes.
      const known = was?.kind === 'placement' && was.sides.some((side) => side.labelOnly) && /^P\d+$/.test(g.number);
      if (!known && !(single[0] && single[1] && STAND_IN.test(a.name) && STAND_IN.test(b.name))) continue;
      found.games.add(g.number);
      [a, b].forEach((side, k) => {
        if (single[k]) found.ids.add(side.teamId!);
      });
    }
    // An entry a team replaced in its game is left in the pool table with no game: no team, as it was none before.
    if (found.games.size > 0) {
      for (const pool of page.pools) for (const r of pool.rows) if (!plays.has(r.teamId) && STAND_IN.test(r.name)) found.ids.add(r.teamId);
    }
    standIns.set(d.key, found);
  }

  const poolOfTeam = new Map<string, string>();
  /** pool id → its division key, name and teams in TourneyMachine's rank order. */
  const pools = new Map<string, { divisionKey: number; name: string; teamIds: string[] }>();
  const poolByName = new Map<string, string>();
  const rows = new Map<string, { name: string; divisionKey: number; poolId: string; record: FestivalFile['teams'][number]['record'] }>();
  const divisions: FestivalDivision[] = labels.map((d) => {
    const { hex, page } = pages.get(d.key)!;
    if (page.pools.length === 0) fail(`division ${d.name} has no pools`);
    const list = page.pools.map((p) => {
      const name = poolName(p.name);
      const id = `${hex}-${slugify(name.replace(/^Pool /, '')) || fail(`pool ${p.name} has no letter`)}`;
      if (pools.has(id)) fail(`division ${d.name} has two pools named ${name}`);
      const teamIds = p.rows.filter((r) => !standIns.get(d.key)!.ids.has(r.teamId)).map((r) => {
        if (poolOfTeam.has(r.teamId)) fail(`team ${r.name} (${r.teamId}) is in two pools`);
        poolOfTeam.set(r.teamId, id);
        const gf = r.gf ?? fail(`${r.name} has no goals for`);
        const gd = r.gd ?? fail(`${r.name} has no goal difference`);
        const ga = r.ga ?? gf - gd;
        if (ga < 0) fail(`${r.name} has ${gf} goals and a difference of ${gd}`);
        const tied = r.t ?? 0;
        rows.set(r.teamId, {
          name: r.name,
          divisionKey: d.key,
          poolId: id,
          record: { w: r.w, l: r.l, t: tied, pts: r.pts ?? 3 * r.w + tied, gf, ga, gd },
        });
        return r.teamId;
      });
      if (teamIds.length === 0) fail(`${name} of ${d.name} has no team`);
      pools.set(id, { divisionKey: d.key, name, teamIds });
      poolByName.set(`${d.key}/${name}`, id);
      return { id, name, teamIds };
    });
    // The division page, whose Bracket section draws the crossovers (the feed's BracketWebPage is not printed).
    return { key: d.key, slug: d.slug, name: d.name, short: d.short, format: d.format, bracketUrl: tmDivisionPageUrl(input.tournamentId, hex), pools: list };
  });
  const divisionRank = new Map(divisions.map((d, i) => [d.key, i]));
  const slugOf = new Map(divisions.map((d) => [d.key, d.slug]));

  // A team renamed since the committed file keeps its address, which links and followers hold.
  const slugBefore = new Map((opts.previous?.teams ?? []).filter((t) => rows.get(t.id)?.divisionKey === t.divisionKey).map((t) => [t.id, t.slug]));
  const takenSlugs = new Set(slugBefore.values());
  const teams = [...rows.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([id, r]) => ({
      id,
      slug: slugBefore.get(id) ?? uniqueSlug(`${slugOf.get(r.divisionKey)}-${slugify(withoutAgeTokens(r.name)) || slugify(r.name) || 'team'}`, takenSlugs),
      name: displayTeamName(r.name),
      divisionKey: r.divisionKey,
      poolId: r.poolId,
      record: r.record,
    }))
    .sort(
      (a, b) =>
        divisionRank.get(a.divisionKey)! - divisionRank.get(b.divisionKey)! ||
        withoutAgeTokens(a.name).localeCompare(withoutAgeTokens(b.name), 'en', { numeric: true, sensitivity: 'base' }) ||
        a.name.localeCompare(b.name, 'en', { numeric: true, sensitivity: 'base' }) ||
        (a.id < b.id ? -1 : 1),
    );

  const fields = new Map<string, { id: string; name: string; number: number }>();

  const games: FestivalGame[] = [];
  for (const d of divisions) {
    const { page, boxes } = pages.get(d.key)!;
    const boxed = new Map(boxes.map((b) => [b.number, b]));
    const keyOf = (number: string) => {
      const m = /^([PB])(\d+)$/.exec(number) ?? fail(`${d.name} game ${number} is not a P or B game`);
      return d.key * 10_000 + (m[1] === 'B' ? 1_000 : 0) + Number(m[2]);
    };
    const layout = bracketLayout(
      page.games.filter((g) => boxed.has(g.number)).map((g) => ({ key: keyOf(g.number), lp: boxed.get(g.number)!.left, tp: boxed.get(g.number)!.top })),
    );
    // A placement game the drawing leaves out (a stand-in game) takes the next row of the first column.
    let undrawnRow = [...layout.values()].filter((l) => l.column === 0).length;
    const rawNames = new Map(d.pools.flatMap((p) => p.teamIds.map((id) => [id, rows.get(id)!.name] as const)));
    for (const g of page.games) {
      const where = `${d.short} ${g.number}`;
      const key = keyOf(g.number);
      if (!g.time) fail(`${where} has no time`);
      const start = `${g.date}T${g.time}:00`;
      if (zoneOffset(start, FESTIVAL_TIME_ZONE) !== utcOffset) fail(`${where} is not at the tournament's UTC offset ${utcOffset}`);
      const f = tmPageField(g.field ?? fail(`${where} has no field`));
      const fieldId = f.id;
      if (fields.has(fieldId) && fields.get(fieldId)!.name !== f.name) fail(`field ${f.number} is named twice`);
      fields.set(fieldId, f);
      const common = {
        key,
        number: g.number,
        divisionKey: d.key,
        start,
        startUtc: localToUtc(start, utcOffset),
        fieldId,
        score: g.score,
        status: (g.score ? 'final' : 'scheduled') as FestivalGame['status'],
        ...(g.score && g.settledBy ? { settledBy: g.settledBy } : {}),
        exhibition: false,
      };
      const before = previousGame.get(`${d.slug}/${g.number}`);
      if (standIns.get(d.key)!.games.has(g.number)) {
        const standIn = (k: 0 | 1): FestivalGame['sides'][number] => {
          const printed = g.sides[k].name.replace(/\*+$/, '').trim();
          const entry = STAND_IN.exec(g.sides[k].name);
          if (entry) {
            // Its own division's place, where one pool makes "U10 1st Place" a place of that pool; else the label alone.
            const own = entry[1].toLowerCase() === d.short.toLowerCase() && d.pools.length === 1 && Number(entry[2]) <= d.pools[0].teamIds.length;
            return own
              ? { teamId: null, label: printed, source: { poolId: d.pools[0].id, place: Number(entry[2]) } }
              : { teamId: null, label: printed, source: null, labelOnly: true };
          }
          // Renamed since: a team of the division when the name is exactly one of theirs; what fed the side is the
          // committed file's word.
          const named = [...rawNames].filter(([, name]) => name === g.sides[k].name);
          const was = before?.kind === 'placement' ? before.sides[k].source : null;
          // A team of the division put in the entry's place is that team, by its id.
          const direct = g.sides[k].teamId && rawNames.has(g.sides[k].teamId) ? g.sides[k].teamId : null;
          const teamId = direct ?? (named.length === 1 ? named[0][0] : null);
          return was && pools.has(was.poolId)
            ? { teamId, label: displayTeamName(printed), source: was }
            : { teamId, label: displayTeamName(printed), source: null, labelOnly: true };
        };
        games.push({ ...common, poolId: null, kind: 'placement', sides: [standIn(0), standIn(1)], layout: { column: 0, row: undrawnRow++ } });
        continue;
      }
      const ids = g.sides.map((s) => (s.teamId && rows.has(s.teamId) ? s.teamId : null));
      g.sides.forEach((s, k) => {
        if (s.teamId && !rows.has(s.teamId)) fail(`${where} names team ${s.name} (${s.teamId}), which is in no pool`);
        if (s.teamId && rows.get(s.teamId)!.divisionKey !== d.key) fail(`${where} names ${s.name} of another division`);
        if (!ids[k] && !SLOT.test(s.name) && !FED.test(s.name)) fail(`${where} side ${s.name} is neither a team, a pool place nor a game's winner or loser`);
      });
      const placement = boxed.has(g.number) || g.sides.some((s) => SLOT.test(s.name) || FED.test(s.name));
      if (!placement) {
        const [a, b] = ids;
        if (!a || !b || poolOfTeam.get(a) !== poolOfTeam.get(b)) fail(`${where} is not between two teams of one pool`);
        games.push({
          ...common,
          poolId: poolOfTeam.get(a!)!,
          kind: 'pool',
          sides: [
            { teamId: a!, label: displayTeamName(g.sides[0].name), source: null },
            { teamId: b!, label: displayTeamName(g.sides[1].name), source: null },
          ],
          layout: null,
        });
        continue;
      }
      /** Where a side comes from: a pool place, or (`from`) another placement game of the division. */
      const feedOf = (k: 0 | 1): { source: FestivalSource | null; from?: FestivalFrom } => {
        const s = g.sides[k];
        const slot = SLOT.exec(s.name);
        if (slot) {
          const name = poolName(slot[1]);
          const poolId = poolByName.get(`${d.key}/${name}`) ?? fail(`${where} is fed from ${name}, which is not a pool of ${d.name}`);
          return { source: { poolId, place: Number(slot[2]) } };
        }
        const fed = FED.exec(s.name);
        if (fed) {
          if (fed[2] === g.number || !page.games.some((o) => o.number === fed[2])) fail(`${where} is fed from game ${fed[2]}, which is not another game of ${d.name}`);
          return { source: null, from: { game: fed[2], outcome: fed[1] === 'Winner' ? 'winner' : 'loser' } };
        }
        // A side the page now names: what fed it is the committed file's word, when it has one.
        const was = before?.kind === 'placement' ? before.sides[k] : null;
        if (was?.from && page.games.some((o) => o.number === was.from!.game)) return { source: null, from: was.from };
        if (was?.source && pools.has(was.source.poolId)) return { source: was.source };
        // No committed word. In the drawing's first column the sides come from pool places, so the team's own place in
        // TourneyMachine's table stands for it. A box in a later column is fed by earlier games ("Bracket Winner B1"),
        // which the page no longer says once it names the team: refused, not guessed as a pool place.
        if ((layout.get(key)?.column ?? 0) > 0) {
          fail(`${where} names ${s.name} in a later column of the bracket drawing, and no committed file says which game fed that side`);
        }
        const poolId = poolOfTeam.get(ids[k]!)!;
        return { source: { poolId, place: pools.get(poolId)!.teamIds.indexOf(ids[k]!) + 1 } };
      };
      games.push({
        ...common,
        poolId: null,
        kind: 'placement',
        sides: [
          { teamId: ids[0], label: displayTeamName(g.sides[0].name), ...feedOf(0) },
          { teamId: ids[1], label: displayTeamName(g.sides[1].name), ...feedOf(1) },
        ],
        layout: layout.get(key) ?? fail(`${where} is a placement game with no box in the bracket drawing`),
      });
    }
  }
  const fieldList = [...fields.values()].sort((a, b) => a.number - b.number);
  const fieldNumber = new Map(fieldList.map((f) => [f.id, f.number]));
  games.sort((a, b) => a.startUtc.localeCompare(b.startUtc) || fieldNumber.get(a.fieldId)! - fieldNumber.get(b.fieldId)! || a.key - b.key);

  return {
    fetchedAt: opts.fetchedAt,
    sourceVersion: opts.sourceVersion,
    tournament: {
      id: input.tournamentId,
      name: t.name,
      startDate,
      endDate,
      timeZone: FESTIVAL_TIME_ZONE,
      utcOffset,
      venue: { ...opts.venue },
      resultsUrl: tmTournamentPageUrl(input.tournamentId),
      infoUrl: opts.infoUrl,
    },
    fields: fieldList,
    divisions,
    teams,
    games,
  };
}
