/**
 * A live tournament read from TourneyMachine's public HTML pages into data/field-hockey/<event>.json's shape
 * (lib/festival/festival-schema.ts), for an event whose JSON feed is closed: USA Field Hockey's National Indoor
 * Tournament Qualifier at Brighton, Mich. (/nitq, DESIGN §49; DATA-SOURCES §1.16d), whose `TournamentResults.aspx`
 * answered a 302 to an error page from the day its schedule was found (2026-12-18), as every NITQ site's did.
 *
 * The pages (lib/sources/tourneymachine-html.ts parses them) hold the same facts as the feed, less some:
 *   - The tournament page: the name, the dates as printed and each division's hex IDDivision and name. Divisions are
 *     keyed 1, 2 … in that page's order (the feed's integer keys are not printed).
 *   - Each division page: its pool tables in TourneyMachine's rank order (W, L, T, P, GD, GS: goals against is GS less
 *     GD), every game row (number, day, time, "Legacy Center - Field 1", both sides with their hex team ids once named,
 *     both scores once posted) and its bracket drawing, whose boxes give the crossovers' layout (as LP and TP do in
 *     the feed: bracketLayout).
 *   - No pool ids: a pool is `<IDDivision>-<letter>`. No game key: a game is keyed by its division and number
 *     (division × 10,000 + 1,000 for a "B" game + its number), stable while TourneyMachine keeps its numbering.
 *   - No live state: a game with a score is final, one without is scheduled.
 *   - No venue: the event's (lib/festival/events.ts `venue`), from the organizer's page.
 *   - A placement side reads "Pool A 1st Place" until the event staff fill it, then the team's name, with no word of
 *     the place it came from. Its source is then the committed file's for that game, or, with none, the team's own
 *     pool and its place in TourneyMachine's table, which is the order the staff fill the sides from.
 *
 * Pure, no network; throws a `tourneymachine pages: …` error on anything it cannot read faithfully, so a refresh fails
 * and the committed file stays. Build-only, like lib/sources/tourneymachine.ts.
 */

import { displayTeamName, slugify, uniqueSlug, withoutAgeTokens } from '../festival/festival-names';
import { localToUtc, type FestivalDivision, type FestivalFile, type FestivalGame, type FestivalSource } from '../festival/festival-schema';
import { FESTIVAL_TIME_ZONE, bracketLayout, divisionLabels, poolName, publicResultsUrl, zoneOffset } from './tourneymachine';
import { parseTmBracketBoxes, parseTmDivisionPage, parseTmTournamentPage, tmDivisionPageUrl } from './tourneymachine-html';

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
  /** The committed file, whose placement sources outlive TourneyMachine's slot labels. */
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

/** "Legacy Center - Field 1" → 'Field 1', 1. */
function fieldOf(text: string): { name: string; number: number } {
  const name = text.includes(' - ') ? text.slice(text.lastIndexOf(' - ') + 3).trim() : text.trim();
  const m = /(\d+)\s*$/.exec(name);
  if (!m) throw new Error(`tourneymachine pages: field ${text} has no number`);
  return { name, number: Number(m[1]) };
}

/** "Pool A 1st Place" → pool 'Pool A', place 1. */
const SLOT = /^(Pool \S+) (\d+)(?:st|nd|rd|th) Place$/;

export function normalizeFestivalPages(input: PagesInput, opts: PagesOptions): FestivalFile {
  const fail = (message: string): never => {
    throw new Error(`tourneymachine pages: ${message}`);
  };
  const t = parseTmTournamentPage(input.tournamentHtml);
  const [startDate, endDate] = tmPageDates(t.dates);
  const utcOffset = zoneOffset(`${startDate}T12:00:00`, FESTIVAL_TIME_ZONE);

  const hexOfKey = new Map(t.divisions.map((d, i) => [i + 1, d.id]));
  const labels = divisionLabels(t.divisions.map((d, i) => ({ key: i + 1, name: d.name })), opts.defaultFormat);
  const pages = new Map(
    labels.map((d) => {
      const hex = hexOfKey.get(d.key)!;
      const html = input.divisionHtml[hex] ?? fail(`no page for division ${d.name} (${hex})`);
      return [d.key, { hex, page: parseTmDivisionPage(html), boxes: parseTmBracketBoxes(html) }] as const;
    }),
  );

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
      const teamIds = p.rows.map((r) => {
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
      pools.set(id, { divisionKey: d.key, name, teamIds });
      poolByName.set(`${d.key}/${name}`, id);
      return { id, name, teamIds };
    });
    // The division page, whose Bracket section draws the crossovers (the feed's BracketWebPage is not printed).
    return { key: d.key, slug: d.slug, name: d.name, short: d.short, format: d.format, bracketUrl: tmDivisionPageUrl(input.tournamentId, hex), pools: list };
  });
  const divisionRank = new Map(divisions.map((d, i) => [d.key, i]));
  const slugOf = new Map(divisions.map((d) => [d.key, d.slug]));

  const takenSlugs = new Set<string>();
  const teams = [...rows.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([id, r]) => ({
      id,
      slug: uniqueSlug(`${slugOf.get(r.divisionKey)}-${slugify(withoutAgeTokens(r.name)) || slugify(r.name) || 'team'}`, takenSlugs),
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
  const previousGame = new Map((opts.previous?.games ?? []).map((g) => [`${opts.previous!.divisions.find((d) => d.key === g.divisionKey)?.slug}/${g.number}`, g]));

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
    for (const g of page.games) {
      const where = `${d.short} ${g.number}`;
      const key = keyOf(g.number);
      if (!g.time) fail(`${where} has no time`);
      const start = `${g.date}T${g.time}:00`;
      if (zoneOffset(start, FESTIVAL_TIME_ZONE) !== utcOffset) fail(`${where} is not at the tournament's UTC offset ${utcOffset}`);
      const f = fieldOf(g.field ?? fail(`${where} has no field`));
      const fieldId = `field-${f.number}`;
      if (fields.has(fieldId) && fields.get(fieldId)!.name !== f.name) fail(`field ${f.number} is named twice`);
      fields.set(fieldId, { id: fieldId, ...f });
      const common = {
        key,
        number: g.number,
        divisionKey: d.key,
        start,
        startUtc: localToUtc(start, utcOffset),
        fieldId,
        score: g.score,
        status: (g.score ? 'final' : 'scheduled') as FestivalGame['status'],
        exhibition: false,
      };
      const ids = g.sides.map((s) => (s.teamId && rows.has(s.teamId) ? s.teamId : null));
      g.sides.forEach((s, k) => {
        if (s.teamId && !rows.has(s.teamId)) fail(`${where} names team ${s.name} (${s.teamId}), which is in no pool`);
        if (s.teamId && rows.get(s.teamId)!.divisionKey !== d.key) fail(`${where} names ${s.name} of another division`);
        if (!ids[k] && !SLOT.test(s.name)) fail(`${where} side ${s.name} is neither a team nor a pool place`);
      });
      const placement = boxed.has(g.number) || g.sides.some((s) => SLOT.test(s.name));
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
      const before = previousGame.get(`${d.slug}/${g.number}`);
      const sourceOf = (k: 0 | 1): FestivalSource => {
        const s = g.sides[k];
        const slot = SLOT.exec(s.name);
        if (slot) {
          const poolId = poolByName.get(`${d.key}/${slot[1]}`) ?? fail(`${where} is fed from ${slot[1]}, which is not a pool of ${d.name}`);
          return { poolId, place: Number(slot[2]) };
        }
        const kept = before?.kind === 'placement' ? before.sides[k].source : null;
        if (kept && pools.has(kept.poolId)) return kept;
        const poolId = poolOfTeam.get(ids[k]!)!;
        return { poolId, place: pools.get(poolId)!.teamIds.indexOf(ids[k]!) + 1 };
      };
      games.push({
        ...common,
        poolId: null,
        kind: 'placement',
        sides: [
          { teamId: ids[0], label: displayTeamName(g.sides[0].name), source: sourceOf(0) },
          { teamId: ids[1], label: displayTeamName(g.sides[1].name), source: sourceOf(1) },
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
      resultsUrl: publicResultsUrl(input.tournamentId),
      infoUrl: opts.infoUrl,
    },
    fields: fieldList,
    divisions,
    teams,
    games,
  };
}
