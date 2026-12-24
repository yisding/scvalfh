/**
 * What a league's configuration has to satisfy, one function per numbered rule. src/catalog/leagues/leagues.ts calls
 * `assertLeagues()` as it loads, and the first rule broken throws, so a config that contradicts itself stops the
 * build, the refresh and the tests.
 *
 * Nothing here reads the registry of teams. The rules that compare the two (7, and the slugs of 5) are in
 * src/catalog/teams/assert-registry.ts.
 * tests/catalog/leagues/league-config-invariants.test.ts breaks each rule on the live config and reads the refusal.
 */

import { ConfigError } from '../../core/config-error';
import { DATE_PATTERN, SLUG_PATTERN } from '../../core/schema-primitives';
import type { PlayoffStatus, TiebreakStage } from '../../model/standings';
import { DATA_QUALITY } from './config/data-quality';
import { CCS, REGIONS, SECTIONS } from './config/sections';
import {
  SHOOTOUT_INFERENCES,
  type DivisionConfig,
  type LeagueConfig,
  type OutsideTournamentConfig,
  type PostseasonConfig,
  type SectionConfig,
} from './config/shape';
import { PLACE_VS_STAGES, UNCOMPUTABLE_STAGES, unbracketedQualifiersOf } from './stages';
import { LEAGUE_TABLE } from './table';

/** One kind of postseason, with the fields only it has. */
type Postseason<K extends PostseasonConfig['kind']> = Extract<PostseasonConfig, { kind: K }>;

/**
 * Called once, as leagues.ts loads. Throws `src/catalog/leagues/leagues.ts: <message>` on the first violated invariant.
 */
export function assertLeagues(): void {
  assertIds();
  for (const s of SECTIONS as readonly SectionConfig[]) assertSection(s);
  assertRegionsUsed();
  for (const l of LEAGUE_TABLE) assertMembership(l);
  for (const l of LEAGUE_TABLE) {
    assertLadder(l);
    if (l.postseason.kind === 'unbracketed-tournament') assertUnbracketedTournament(l, l.postseason);
    if (l.postseason.kind === 'no-postseason') assertNoPostseason(l, l.postseason);
    if (l.postseason.kind === 'section-playoffs') assertSectionPlayoffs(l, l.postseason);
    assertLadderCoverage(l);
    const usedStages = assertTiebreakChains(l);
    assertCitations(l, usedStages);
    assertCounting(l);
    assertDrawNumbers(l, usedStages);
    assertPairingSeats(l);
    for (const d of l.divisions) {
      assertGamesAndDates(l, d);
      assertOfficialSource(l, d);
      assertHomeTable(l, d);
      assertMaxprepsTable(d);
      if (l.independents) assertIndependents(l, d);
      assertMaxprepsRows(d);
    }
    assertLeagueDates(l);
    assertPostseasonDates(l);
  }
  assertCcsField();
  assertIgnoredLeagues();
}

function fail(message: string): never {
  throw new ConfigError(`src/catalog/leagues/leagues.ts: ${message}`);
}

function dupes(values: readonly string[]): string[] {
  return [...new Set(values.filter((v, i) => values.indexOf(v) !== i))];
}

const regionIds = (): string[] => REGIONS.map((r) => r.id);
const sectionIds = (): string[] => SECTIONS.map((s) => s.id);
const divisionIds = (): string[] => LEAGUE_TABLE.flatMap((l) => l.divisions.map((d) => d.id));

/**
 * Route segments a league id may never equal (siblings of /standings/[league], /schedule/[league], /playoffs/[league]),
 * plus the two region ids: 'norcal' and 'socal' are page anchors and `data-region-scope` values, so no section, league
 * or division may take one.
 */
export const RESERVED_SEGMENTS: readonly string[] = [
  'opengraph-image', 'twitter-image', 'icon', 'apple-icon', 'sitemap', 'robots', 'manifest', 'norcal', 'socal',
];

/**
 * Lowercase only, on purpose: config GUIDs must be written lowercase (src/domain/games/game-id.ts GUID_RE takes either
 * case).
 */
const LOWERCASE_GUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// ---------- 1. the regions, sections, leagues and divisions ----------

function assertIds(): void {
  const leagueIds = LEAGUE_TABLE.map((l) => l.id);
  for (const [label, ids] of [
    ['region', regionIds()], ['section', sectionIds()], ['league', leagueIds], ['division', divisionIds()],
  ] as const) {
    const d = dupes(ids);
    if (d.length) fail(`duplicate ${label} id: ${d.join(', ')}`);
  }
  // A region id is a page anchor and a data-region-scope value: reserved, and never a section, league or division.
  for (const id of regionIds()) {
    if (!RESERVED_SEGMENTS.includes(id)) fail(`region ${id} is not a reserved segment`);
  }
  for (const id of [...sectionIds(), ...leagueIds, ...divisionIds()]) {
    if (regionIds().includes(id)) fail(`${id}: a section, league or division id may not be a region id`);
  }
  const shortDupes = dupes(SECTIONS.map((s) => s.shortName as string));
  if (shortDupes.length) fail(`duplicate section shortName: ${shortDupes.join(', ')}`);
}

/** A section names a known region and its rules, and says what happens to a level game in every league of it. */
function assertSection(s: SectionConfig): void {
  if (!regionIds().includes(s.region)) fail(`${s.id}: unknown region ${s.region}`);
  if (!s.rulesSource.name.trim()) fail(`${s.id}: rulesSource needs a name`);
  if (!s.rulesSource.url.startsWith('https://')) fail(`${s.id}: rulesSource.url must start with https://`);
  assertShootoutRule(s);
  if (s.outsideTournament !== null) assertOutsideTournament(s, s.outsideTournament);
  // The level-W/L → 'SO' rule is the section's: every league in it must decide level games the same way,
  // and a league that does must sit in a section that says how (src/ingest/sources/maxpreps/games.ts keys on the
  // section).
  for (const l of LEAGUE_TABLE) {
    if (l.sectionId !== s.id) continue;
    if ((s.shootout !== null) !== (l.rules.leagueOvertime === 'shootout')) {
      fail(`${l.id}: leagueOvertime 'shootout' exactly when its section ${s.id} has a shootout rule`);
    }
  }
}

function assertShootoutRule(s: SectionConfig): void {
  if (s.shootout === null) return;
  if (!(s.shootout.words.trim() && s.shootout.citation.trim())) {
    fail(`${s.id}: shootout needs words and a citation (use null for none)`);
  }
  // What copy may say about a level W/L final turns on the inference (src/catalog/leagues/shootout-phrases.ts), so
  // every rule names one: a typo or a missing value would silently print the 'verified' wording.
  if (!(SHOOTOUT_INFERENCES as readonly string[]).includes(s.shootout.inference)) {
    fail(`${s.id}: shootout.inference must be one of ${SHOOTOUT_INFERENCES.join(', ')}`);
  }
  if ((s.shootout.inference === 'unverified') !== Boolean(s.shootout.disagreement?.trim())) {
    fail(`${s.id}: shootout.disagreement is set exactly when the inference is 'unverified'`);
  }
  if (typeof s.shootout.coversTournaments !== 'boolean') {
    fail(`${s.id}: shootout.coversTournaments must say whether the rule reaches a tournament game`);
  }
}

/**
 * An outside tournament sits inside the section’s season, its rounds inside its window, and it belongs to a section
 * whose leagues have no postseason of their own: its games are tagged ahead of MaxPreps' flag.
 */
function assertOutsideTournament(s: SectionConfig, event: OutsideTournamentConfig): void {
  const inSeason = (d: string) => d >= s.seasonWindow.start && d <= s.seasonWindow.end;
  if (!inSeason(event.window.first) || !inSeason(event.window.last)) fail(`${s.id}.outsideTournament ${event.id}: window outside the season window`);
  if (event.window.first > event.window.last) fail(`${s.id}.outsideTournament ${event.id}: window.first is after window.last`);
  for (const r of event.rounds) {
    if (r.date < event.window.first || r.date > event.window.last) fail(`${s.id}.outsideTournament ${event.id}: round ${r.label} outside the window`);
    if (!r.label.trim()) fail(`${s.id}.outsideTournament ${event.id}: a round needs a label`);
  }
  if (event.entrants.length < 2) fail(`${s.id}.outsideTournament ${event.id}: needs at least two entrants`);
  if (new Set(event.entrants).size !== event.entrants.length) fail(`${s.id}.outsideTournament ${event.id}: an entrant is listed twice`);
  if (!event.name.trim() || !event.note.trim() || !event.organizer.trim()) fail(`${s.id}.outsideTournament ${event.id}: needs a name, an organizer and a note`);
  if (s.holdsChampionship) fail(`${s.id}: an outside tournament belongs to a section with no championship of its own`);
  for (const l of LEAGUE_TABLE) {
    if (l.sectionId === s.id && l.postseason.kind !== 'no-postseason') {
      fail(`${s.id}.outsideTournament ${event.id}: ${l.id} has a postseason of its own, so its games cannot be read as the tournament's`);
    }
  }
  for (const src of event.sources) if (!src.href.startsWith('https://') || !src.label.trim()) fail(`${s.id}.outsideTournament ${event.id}: a source needs a label and an https URL`);
}

function assertRegionsUsed(): void {
  for (const id of regionIds()) {
    if (!SECTIONS.some((s) => s.region === id)) fail(`region ${id} has no section`);
  }
}

/** A league is in a known section, takes no route's name, and lists its own divisions. */
function assertMembership(l: LeagueConfig): void {
  if (!sectionIds().includes(l.sectionId)) fail(`${l.id}: unknown section ${l.sectionId}`);
  if (RESERVED_SEGMENTS.includes(l.id)) fail(`${l.id}: league id is a reserved route segment`);
  if (l.divisions.length === 0) fail(`${l.id}: no divisions`);
  for (const d of l.divisions) {
    if (d.leagueId !== l.id) fail(`${d.id}: leagueId ${d.leagueId} but listed under ${l.id}`);
  }
  if (divisionIds().includes(l.id) && !(l.divisions.length === 1 && l.divisions[0].id === l.id)) {
    fail(`${l.id}: a league id may equal only its own single division's id`);
  }
  if (l.membershipNote !== null && !l.membershipNote.trim()) fail(`${l.id}: membershipNote is empty (use null)`);
}

// ---------- 2. the ladder and the postseason ----------

/** The ladder statuses each kind of postseason may use. */
const LADDER_STATUSES: Readonly<Record<PostseasonConfig['kind'], readonly PlayoffStatus[]>> = {
  'ccs-ladder': ['aq', 'play-in', 'at-large', 'out', 'no-aq-route'],
  'league-tournament': ['bye', 'tournament', 'below-line'],
  'unbracketed-tournament': ['tournament', 'below-line'],
  'no-postseason': ['no-postseason'],
  'section-playoffs': ['tournament', 'selection'],
};

/** Every rung has its words, places in 1..99, divisions of this league and a status its postseason can give. */
function assertLadder(l: LeagueConfig): void {
  const ps = l.postseason;
  const allowed = LADDER_STATUSES[ps.kind];
  for (const rung of ps.ladder) {
    if (!allowed.includes(rung.status)) fail(`${l.id}: ladder status ${rung.status} not allowed for ${ps.kind}`);
    if (rung.divisions !== '*') {
      for (const id of rung.divisions) {
        if (!l.divisions.some((d) => d.id === id)) fail(`${l.id}: ladder names division ${id} of another league`);
      }
    }
    const [a, b] = rung.places;
    if (!(Number.isInteger(a) && Number.isInteger(b) && a >= 1 && a <= b && b <= 99)) {
      fail(`${l.id}: bad ladder places [${a}, ${b}]`);
    }
    for (const key of ['label', 'phrase', 'badge', 'legend'] as const) {
      if (!rung[key]) fail(`${l.id}: ladder rung ${rung.status} has an empty ${key}`);
    }
  }
}

/** Each division's rungs cover the places 1..99 exactly once. */
function assertLadderCoverage(l: LeagueConfig): void {
  for (const { id } of l.divisions) {
    const covered = new Array<number>(100).fill(0);
    for (const rung of l.postseason.ladder) {
      if (rung.divisions !== '*' && !rung.divisions.includes(id)) continue;
      for (let p = rung.places[0]; p <= rung.places[1]; p++) covered[p] += 1;
    }
    for (let p = 1; p <= 99; p++) {
      if (covered[p] !== 1) fail(`${id}: ladder covers place ${p} ${covered[p]} times`);
    }
  }
}

/**
 * 2b. An unbracketed tournament: places 1..qualifiers are 'tournament', the rest 'below-line', and no rung straddles.
 */
function assertUnbracketedTournament(l: LeagueConfig, ps: Postseason<'unbracketed-tournament'>): void {
  const ownDivisions = l.divisions.map((d) => d.id);
  if (!(Number.isInteger(ps.qualifiers) && ps.qualifiers >= 1)) fail(`${l.id}: qualifiers ${ps.qualifiers} is not a positive integer`);
  // Per division (the AAA's): every division keyed, each a positive count, together the whole field.
  if (ps.qualifiersByDivision) {
    const keys = Object.keys(ps.qualifiersByDivision).sort();
    if (keys.join() !== [...ownDivisions].sort().join()) fail(`${l.id}: qualifiersByDivision keys ${keys.join(', ')} are not the league's divisions`);
    let sum = 0;
    for (const id of ownDivisions) {
      const q = ps.qualifiersByDivision[id] ?? 0;
      if (!(Number.isInteger(q) && q >= 1)) fail(`${l.id}: qualifiersByDivision.${id} ${q} is not a positive integer`);
      sum += q;
    }
    if (sum !== ps.qualifiers) fail(`${l.id}: qualifiersByDivision sums to ${sum}, not qualifiers ${ps.qualifiers}`);
  }
  for (const rung of ps.ladder) {
    for (const id of rung.divisions === '*' ? ownDivisions : rung.divisions) {
      const q = unbracketedQualifiersOf(ps, id);
      const where = ps.qualifiersByDivision ? ` in ${id}` : '';
      const inside = rung.places[1] <= q;
      if (inside !== (rung.status === 'tournament')) {
        fail(`${l.id}: ladder rung [${rung.places[0]}, ${rung.places[1]}] is ${rung.status}${where}, but places 1-${q} (and only they) are 'tournament'`);
      }
      if (rung.status === 'below-line' && !(rung.places[0] > q)) {
        fail(`${l.id}: ladder rung [${rung.places[0]}, ${rung.places[1]}] straddles the ${q} qualifiers${where}`);
      }
    }
  }
  if (ps.published && !(ps.published.field.trim() && ps.published.format.trim())) fail(`${l.id}: published needs a field and a format`);
  if (ps.sourceLabel !== undefined && !ps.sourceLabel.trim()) fail(`${l.id}: an empty postseason sourceLabel`);
  if (!ps.name.trim()) fail(`${l.id}: an unbracketed tournament needs a name`);
  if (!ps.note.trim()) fail(`${l.id}: an unbracketed tournament needs a note`);
  for (const [key, text] of Object.entries(ps.citations)) {
    if (!text.trim()) fail(`${l.id}: empty postseason citation ${key}`);
  }
  if (!ps.sourceUrl.startsWith('https://')) fail(`${l.id}: postseason sourceUrl must start with https://`);
  if (ps.dates.first > ps.dates.last) fail(`${l.id}: postseason dates.first after dates.last`);
  for (const d of l.divisions) {
    if (!(ps.dates.first > d.leaguePlay.last)) fail(`${d.id}: postseason dates.first is not after leaguePlay.last`);
  }
  if (l.rules.postseasonFrom === null || !(l.rules.postseasonFrom <= ps.dates.first)) {
    fail(`${l.id}: an unbracketed tournament needs postseasonFrom on or before dates.first`);
  }
}

/** 2c. No postseason: one sentence and its source; no postseason games, so no postseasonFrom and no line. */
function assertNoPostseason(l: LeagueConfig, ps: Postseason<'no-postseason'>): void {
  if (!ps.note.trim()) fail(`${l.id}: a no-postseason league needs a note`);
  if (!ps.citations.noPlayoffs.trim()) fail(`${l.id}: empty postseason citation noPlayoffs`);
  if (!ps.sourceLabel.trim()) fail(`${l.id}: a no-postseason league needs a sourceLabel`);
  if (!ps.sourceUrl.startsWith('https://')) fail(`${l.id}: postseason sourceUrl must start with https://`);
  if (l.rules.postseasonFrom !== null) fail(`${l.id}: a no-postseason league has no postseasonFrom`);
  for (const d of l.divisions) {
    if (d.ladderLine !== null || d.home.lineAfter !== null) fail(`${d.id}: a no-postseason league draws no ladder or home line`);
  }
}

/**
 * 2d. Section playoffs: only 1st has a league route ('tournament', the designated champion's play-in) and every other
 * place is 'selection'; the field, the dates after league play, and each member's playoff division.
 */
function assertSectionPlayoffs(l: LeagueConfig, ps: Postseason<'section-playoffs'>): void {
  for (const rung of ps.ladder) {
    const champion = rung.places[0] === 1 && rung.places[1] === 1;
    if ((rung.status === 'tournament') !== champion) {
      fail(`${l.id}: ladder rung [${rung.places[0]}, ${rung.places[1]}] is ${rung.status}, but only place 1 (and only it) is 'tournament'`);
    }
  }
  for (const [key, text] of [
    ['name', ps.name], ['note', ps.note], ['qualificationLine', ps.qualificationLine], ['sourceLabel', ps.sourceLabel],
  ] as const) {
    if (!text.trim()) fail(`${l.id}: section playoffs need a ${key}`);
  }
  for (const [key, text] of Object.entries(ps.citations)) {
    if (!text.trim()) fail(`${l.id}: empty postseason citation ${key}`);
  }
  for (const url of [ps.sourceUrl, ps.powerRankingsUrl]) {
    if (!url.startsWith('https://')) fail(`${l.id}: postseason sourceUrl and powerRankingsUrl must start with https://`);
  }
  if (ps.divisions.length === 0) fail(`${l.id}: section playoffs need their divisions`);
  for (const d of ps.divisions) {
    if (!d.name.trim() || !(Number.isInteger(d.teams) && d.teams >= 1)) fail(`${l.id}: bad playoff division ${d.name}`);
  }
  if (ps.dates.first > ps.dates.last) fail(`${l.id}: postseason dates.first after dates.last`);
  for (const d of l.divisions) {
    if (!(ps.dates.first > d.leaguePlay.last)) fail(`${d.id}: postseason dates.first is not after leaguePlay.last`);
  }
  if (l.rules.postseasonFrom === null || !(l.rules.postseasonFrom <= ps.dates.first)) {
    fail(`${l.id}: section playoffs need postseasonFrom on or before dates.first`);
  }
  // Shape only, since this module never reads the registry: tests/catalog/teams/teams.test.ts holds the keys to the
  // league's slugs.
  const entries = Object.entries(ps.playoffDivisionOf);
  const total = l.divisions.reduce((n, d) => n + d.expectedTeams, 0);
  if (entries.length !== total) fail(`${l.id}: ${entries.length} playoff divisions for ${total} teams`);
  for (const [slug, div] of entries) {
    if (!SLUG_PATTERN.test(slug)) fail(`${l.id}: playoffDivisionOf key ${slug} is not a slug`);
    if (div !== 'I' && div !== 'II') fail(`${l.id}: playoffDivisionOf ${slug} is ${String(div)}, not I or II`);
  }
}

// ---------- 4 and 11. the tiebreak chains and what the rules cite ----------

/**
 * The place-relative stage any bucket's chain may hold: 'record-vs-placed' walks every other team from first
 * place down, reading the buckets above as placed and a lower bucket still level as one cluster
 * (src/domain/standings/engine.ts), so it needs no settled lower place and no byBucketStart restriction.
 */
const ANY_BUCKET_PLACE_STAGES: ReadonlySet<TiebreakStage> = new Set<TiebreakStage>(['record-vs-placed']);

/** Every chain of a league with where it comes from: `null` = default, a number = byBucketStart key. */
function chainsOf(league: LeagueConfig): Array<{ start: number | null; chain: readonly TiebreakStage[] }> {
  const out: Array<{ start: number | null; chain: readonly TiebreakStage[] }> = [
    { start: null, chain: league.rules.tiebreaks.default },
  ];
  for (const [key, chain] of Object.entries(league.rules.tiebreaks.byBucketStart ?? {})) {
    if (chain) out.push({ start: Number(key), chain });
  }
  return out;
}

/** Every chain ends where it must and repeats nothing. Returns the stages the league's chains use. */
function assertTiebreakChains(l: LeagueConfig): ReadonlySet<TiebreakStage> {
  const usedStages = new Set<TiebreakStage>();
  for (const { start, chain } of chainsOf(l)) {
    const where = start === null ? `${l.id} default chain` : `${l.id} chain for bucket start ${start}`;
    if (chain.length === 0) fail(`${where} is empty`);
    if (chain.includes('points')) fail(`${where} contains 'points'`);
    if (chain.includes('play-in')) fail(`${where} contains 'play-in'`);
    if (dupes(chain).length) fail(`${where} repeats a stage`);
    const uncomputable = chain.filter((s) => UNCOMPUTABLE_STAGES.has(s));
    if (uncomputable.length > 1) fail(`${where} has more than one uncomputable stage`);
    if (uncomputable.length === 1 && chain[chain.length - 1] !== uncomputable[0]) {
      fail(`${where}: the uncomputable stage ${uncomputable[0]} is not last`);
    }
    if (chain.includes('draw-number') && chain[chain.length - 1] !== 'draw-number') {
      fail(`${where}: draw-number is not last`);
    }
    if (uncomputable.length === 1 && chain.includes('draw-number')) {
      fail(`${where}: draw-number and an uncomputable stage cannot both end it`);
    }
    // 11. place-relative stages only for buckets starting at 1st or 2nd
    for (const s of chain) {
      if (PLACE_VS_STAGES.has(s) && !ANY_BUCKET_PLACE_STAGES.has(s) && start !== 1 && start !== 2) {
        fail(`${where}: ${s} is allowed only in byBucketStart chains for 1 and 2`);
      }
    }
    for (const s of chain) usedStages.add(s);
  }
  for (const key of Object.keys(l.rules.tiebreaks.byBucketStart ?? {})) {
    const n = Number(key);
    if (!Number.isInteger(n) || n < 1) fail(`${l.id}: byBucketStart key ${key} is not a place`);
  }
  return usedStages;
}

/** Every stage and every rule the pages quote has its citation. */
function assertCitations(l: LeagueConfig, usedStages: ReadonlySet<TiebreakStage>): void {
  const { rules, postseason: ps } = l;
  for (const s of usedStages) {
    if (!rules.citations.stages[s]) fail(`${l.id}: stage ${s} has no citation`);
  }
  for (const key of ['points', 'pointsShort', 'order', 'doubleRoundRobin', 'overtime', 'coChampions'] as const) {
    if (!rules.citations[key]) fail(`${l.id}: empty citation ${key}`);
  }
  if (!rules.coChampionsLabel) fail(`${l.id}: empty coChampionsLabel`);
  if (ps.kind === 'league-tournament') {
    if (ps.lastSpot !== null && !rules.citations.stages['play-in']) fail(`${l.id}: a league tournament with a play-in needs a 'play-in' citation`);
    if (!rules.unresolvedSuffix) fail(`${l.id}: a league tournament needs an unresolvedSuffix`);
  }
}

/** Which games count: the contest types, the fixtures set aside, and how a level game is decided. */
function assertCounting({ id, rules }: LeagueConfig): void {
  if (rules.excludeContestTypes.includes(0)) fail(`${id}: excludeContestTypes may not contain 0 (the league flag)`);
  if (!rules.excludeContestTypes.includes(2)) fail(`${id}: excludeContestTypes must contain 2 (a tournament game never counts toward a league record)`);
  // 'shootout' is built only where no official fixtures decide what counts (none to match level games against):
  // MaxPreps' league flag (EAL) or division membership (the San Diego leagues).
  if (rules.notFixtures && Object.keys(rules.notFixtures).length > 0 && rules.classification !== 'official-fixtures') {
    fail(`${id}: rules.notFixtures needs classification 'official-fixtures'`);
  }
  if (rules.leagueOvertime === 'shootout' && rules.classification === 'official-fixtures') {
    fail(`${id}: leagueOvertime 'shootout' needs classification 'contest-type' or 'membership'`);
  }
}

/** 5. A league has draw numbers, one per team and all different, exactly when a chain uses them. */
function assertDrawNumbers(l: LeagueConfig, usedStages: ReadonlySet<TiebreakStage>): void {
  const { rules } = l;
  const usesDraw = usedStages.has('draw-number');
  if (usesDraw !== (rules.drawNumbers !== null)) {
    fail(`${l.id}: drawNumbers must be set exactly when a chain uses draw-number`);
  }
  if (rules.drawNumbers) {
    const values = Object.values(rules.drawNumbers);
    if (new Set(values).size !== values.length) fail(`${l.id}: draw numbers are not distinct`);
    const total = l.divisions.reduce((n, d) => n + d.expectedTeams, 0);
    if (values.length !== total) fail(`${l.id}: ${values.length} draw numbers for ${total} teams`);
  }
}

/** 6. A pairing's seats are places of the league's own divisions. */
function assertPairingSeats(l: LeagueConfig): void {
  if (l.postseason.kind !== 'ccs-ladder') return;
  for (const p of l.postseason.pairings) {
    for (const seat of p.seats) {
      if (!l.divisions.some((d) => d.id === seat.division)) fail(`${p.id}: seat division ${seat.division} is not in ${l.id}`);
      if (!Number.isInteger(seat.place) || seat.place < 1) fail(`${p.id}: seat place ${seat.place}`);
    }
  }
}

// ---------- 9. counts and dates; 10. official sources; 12. what the pages draw; 13. independents ----------

/** `date` (a date, or a timestamp) is written as one and falls in the season window of the league's section. */
function assertInSeason(l: LeagueConfig, date: string, what: string): void {
  const section = (SECTIONS as readonly SectionConfig[]).find((s) => s.id === l.sectionId);
  const day = date.slice(0, 10);
  if (!DATE_PATTERN.test(day)) fail(`${what}: "${date}" is not a date`);
  if (section && (day < section.seasonWindow.start || day > section.seasonWindow.end)) {
    fail(`${what}: ${day} is outside the ${section.id} season window`);
  }
}

/** 9. The games per team follow from the size of the division, and league play ends before the postseason starts. */
function assertGamesAndDates(l: LeagueConfig, d: DivisionConfig): void {
  const { rules } = l;
  // A double round robin, or (null) no fixed schedule at all: only where MaxPreps' flag alone says what counts.
  if (d.gamesPerTeam === null) {
    if (!((rules.classification === 'contest-type' || rules.classification === 'membership') && d.official.mode === 'none')) {
      fail(`${d.id}: gamesPerTeam null needs classification 'contest-type' or 'membership' and official mode 'none'`);
    }
  } else if (d.gamesPerTeam !== (d.expectedTeams - 1) * (d.meetings ?? 2)) fail(`${d.id}: gamesPerTeam ${d.gamesPerTeam}`);
  if (d.leaguePlay.first > d.leaguePlay.last) fail(`${d.id}: leaguePlay first after last`);
  if (rules.postseasonFrom !== null && !(d.leaguePlay.last < rules.postseasonFrom)) {
    fail(`${d.id}: leaguePlay.last is not before postseasonFrom`);
  }
  assertInSeason(l, d.leaguePlay.first, `${d.id} leaguePlay.first`);
  assertInSeason(l, d.leaguePlay.last, `${d.id} leaguePlay.last`);
}

/**
 * 10. A bundled source names its file, URL and hash. 'none' goes only with a contest-type or a membership league, so an
 * official-fixtures league never has a 'none' division, and a membership league has nothing else: a league with
 * fixtures classifies by them.
 */
function assertOfficialSource({ rules }: LeagueConfig, d: DivisionConfig): void {
  if (d.official.mode === 'bundled' && !(d.official.bundledFile && d.official.revisionCheckUrl && d.official.bundledSha256)) {
    fail(`${d.id}: a bundled official source needs bundledFile, revisionCheckUrl and bundledSha256`);
  }
  if (d.official.mode === 'none') {
    if (rules.classification === 'official-fixtures') {
      fail(`${d.id}: official mode 'none' on an ${rules.classification} league (no fixtures to classify by)`);
    }
    if (!d.official.note.trim()) fail(`${d.id}: official mode 'none' needs a note`);
  } else if (rules.classification === 'membership') {
    fail(`${d.id}: classification 'membership' needs official mode 'none'`);
  }
}

/** 12. The home page's mini table and the ladder line fit the division. */
function assertHomeTable({ postseason: ps }: LeagueConfig, d: DivisionConfig): void {
  if (d.home.miniRows > d.expectedTeams) fail(`${d.id}: home.miniRows > expectedTeams`);
  if (d.home.lineAfter !== null && !(d.home.lineAfter < d.home.miniRows)) {
    fail(`${d.id}: home.lineAfter must be < home.miniRows`);
  }
  if ((d.home.lineAfter === null) !== (d.home.lineLabel === null)) {
    fail(`${d.id}: home.lineAfter and home.lineLabel must both be set or both be null`);
  }
  if (d.ladderLine === null) {
    if (!((ps.kind === 'unbracketed-tournament' && unbracketedQualifiersOf(ps, d.id) >= d.expectedTeams) || ps.kind === 'no-postseason')) {
      fail(`${d.id}: ladderLine may be null only for an unbracketed tournament whose qualifiers >= expectedTeams, or a league with no postseason`);
    }
  } else if (!(d.ladderLine.after < d.expectedTeams)) {
    fail(`${d.id}: ladderLine.after must be < expectedTeams`);
  }
}

/**
 * MaxPreps' table, or (maxprepsLeagueId null) the absence of one: then nothing names it, it has no rows, and every
 * member is one it omits (assertMaxprepsRows).
 */
function assertMaxprepsTable(d: DivisionConfig): void {
  if (d.maxprepsLeagueId === null) {
    if (d.maxprepsName !== null || d.maxprepsSlug !== null) fail(`${d.id}: maxprepsLeagueId null needs maxprepsName and maxprepsSlug null`);
    if (d.maxprepsTeamCount !== 0) fail(`${d.id}: maxprepsLeagueId null needs maxprepsTeamCount 0`);
  } else {
    if (!LOWERCASE_GUID_RE.test(d.maxprepsLeagueId)) fail(`${d.id}: maxprepsLeagueId ${d.maxprepsLeagueId} is not a GUID`);
    if (!d.maxprepsName || !d.maxprepsSlug) fail(`${d.id}: a MaxPreps table needs maxprepsName and maxprepsSlug`);
  }
}

/**
 * 13. A group of independents is a table of its members' games against each other (membership) and nothing else a
 * league has: no league document, no MaxPreps table, no postseason, no line to draw.
 */
function assertIndependents({ rules, postseason: ps, standaloneName }: LeagueConfig, d: DivisionConfig): void {
  if (rules.classification !== 'membership') fail(`${d.id}: a group of independents needs classification 'membership'`);
  if (d.official.mode !== 'none') fail(`${d.id}: a group of independents needs official mode 'none'`);
  if (d.maxprepsLeagueId !== null) fail(`${d.id}: a group of independents needs maxprepsLeagueId null`);
  if (ps.kind !== 'no-postseason') fail(`${d.id}: a group of independents needs postseason kind 'no-postseason'`);
  if (d.reportedTrust !== 'informational') fail(`${d.id}: a group of independents needs reportedTrust 'informational'`);
  if (d.knownCause !== null) fail(`${d.id}: a group of independents needs knownCause null`);
  if (d.ladderLine !== null) fail(`${d.id}: a group of independents needs ladderLine null`);
  if (d.home.lineAfter !== null || d.home.lineLabel !== null) fail(`${d.id}: a group of independents needs no home line`);
  if (!standaloneName) fail(`${d.id}: a group of independents needs a standaloneName (its short name alone names no group)`);
}

/** MaxPreps' rows, plus the members its table omits, less the rows it lists that are not members, are the registry. */
function assertMaxprepsRows(d: DivisionConfig): void {
  for (const [id, reason] of Object.entries(d.maxprepsExtraRows)) {
    if (!LOWERCASE_GUID_RE.test(id)) fail(`${d.id}: maxprepsExtraRows key ${id} is not a GUID`);
    if (!reason.trim()) fail(`${d.id}: maxprepsExtraRows ${id} has no reason`);
  }
  const extra = Object.keys(d.maxprepsExtraRows).length;
  if (d.maxprepsTeamCount + d.maxprepsMissing.length - extra !== d.expectedTeams) {
    fail(`${d.id}: maxprepsTeamCount + maxprepsMissing − maxprepsExtraRows must equal expectedTeams`);
  }
}

function assertLeagueDates(l: LeagueConfig): void {
  if (l.rules.postseasonFrom !== null) assertInSeason(l, l.rules.postseasonFrom, `${l.id} postseasonFrom`);
  for (const k of l.keyDates) assertInSeason(l, k.date, `${l.id} keyDate ${k.id}`);
  for (const step of l.phases) {
    if (step.through !== 'data' && step.through !== 'league-play') assertInSeason(l, step.through, `${l.id} phase ${step.phase}`);
  }
}

/** The postseason's own dates, rounds, sites and links. */
function assertPostseasonDates(l: LeagueConfig): void {
  const ps = l.postseason;
  switch (ps.kind) {
    case 'ccs-ladder':
      for (const p of ps.pairings) {
        assertInSeason(l, p.date, `${p.id} date`);
        if (p.window) {
          assertInSeason(l, p.window.first, `${p.id} window.first`);
          assertInSeason(l, p.window.last, `${p.id} window.last`);
          if (p.window.first > p.window.last) fail(`${p.id}: window.first is after window.last`);
          if (p.date < p.window.first || p.date > p.window.last) fail(`${p.id}: date is outside its window`);
        }
      }
      break;
    case 'league-tournament': {
      for (const r of ps.rounds) assertInSeason(l, r.date, `${l.id} round ${r.id}`);
      for (const [id, note] of Object.entries(ps.resultNotes)) {
        if (!LOWERCASE_GUID_RE.test(id)) fail(`${l.id} resultNotes key ${id} is not a contest GUID`);
        if (!note.trim() || !/\.$/.test(note.trim())) fail(`${l.id} resultNotes ${id}: a sourced sentence ending in a period`);
      }
      if (!ps.citations.pennant.trim()) fail(`${l.id}: citations.pennant names the title rule's source`);
      const site = ps.finalSite;
      // The address is the site school's (src/catalog/schools/table); src/catalog/teams/assert-registry.ts checks the
      // slug is a member. null: the league has published no site yet (the VAL's "TBD Field").
      if (site !== null) {
        if (!site.venue.trim()) fail(`${l.id}: finalSite needs a venue`);
        if ((site.admission === null) !== (site.admissionSource === null)) fail(`${l.id}: finalSite admission and admissionSource are set together or not at all`);
      }
      if ((ps.lastSpot === null) !== (ps.citations.lastSpot === null)) fail(`${l.id}: lastSpot and citations.lastSpot are set together`);
      if (!ps.shootoutNote.trim()) fail(`${l.id}: a league tournament needs its shootout note`);
      break;
    }
    case 'unbracketed-tournament':
      if (ps.site !== null) {
        if (!ps.site.label.trim() || !ps.site.basis.trim()) fail(`${l.id}: postseason site needs a label and a basis`);
        if (!ps.site.url.startsWith('https://')) fail(`${l.id}: postseason site.url must start with https://`);
        if (ps.site.day < ps.dates.first || ps.site.day > ps.dates.last) fail(`${l.id}: postseason site.day is outside the event's dates`);
      }
      for (const s of ps.streams) if (!s.label.trim() || !s.href.startsWith('https://')) fail(`${l.id}: a stream needs a label and an https URL`);
      assertInSeason(l, ps.dates.first, `${l.id} postseason dates.first`);
      assertInSeason(l, ps.dates.last, `${l.id} postseason dates.last`);
      break;
    case 'section-playoffs': {
      assertInSeason(l, ps.dates.first, `${l.id} postseason dates.first`);
      assertInSeason(l, ps.dates.last, `${l.id} postseason dates.last`);
      const ids = new Set<string>();
      let last = '';
      for (const r of ps.rounds) {
        if (ids.has(r.id)) fail(`${l.id} round ${r.id} is listed twice`);
        ids.add(r.id);
        if (r.date < ps.dates.first || r.date > ps.dates.last) fail(`${l.id} round ${r.id} is outside the playoffs' dates`);
        if (r.date < last) fail(`${l.id} round ${r.id} is out of date order`);
        last = r.date;
        if (!r.label.trim()) fail(`${l.id} round ${r.id} needs a label`);
        if (r.time !== null && !/^\d{2}:\d{2}$/.test(r.time)) fail(`${l.id} round ${r.id}: time is a league clock 'HH:MM'`);
        if (r.id.startsWith('final') && !r.site) fail(`${l.id} round ${r.id}: a final names its site`);
      }
      for (const url of [ps.calendarUrl, ps.bracketsPageUrl, ...(ps.bracketSheetUrl ? [ps.bracketSheetUrl] : [])]) {
        if (!url.startsWith('https://')) fail(`${l.id}: a postseason URL must start with https:// (${url})`);
      }
      break;
    }
    case 'no-postseason':
      break;
  }
}

// ---------- 3. the CCS field; 8. the ignored leagues ----------

/**
 * 3. The leagues' automatic berths add up to the CCS's own field. A build with no CCS block has no league that goes.
 */
function assertCcsField(): void {
  if (CCS === null) {
    for (const l of LEAGUE_TABLE) if (l.postseason.kind === 'ccs-ladder' || l.sectionId === 'ccs') fail(`${l.id}: a CCS league in a build with no CCS block`);
    return;
  }
  const { autoQualifiers, keyDates } = CCS;
  const ladderLeagues = LEAGUE_TABLE.filter((l) => l.postseason.kind === 'ccs-ladder').map((l) => l.id);
  const aqKeys = Object.keys(autoQualifiers).sort();
  const expectedKeys = [...ladderLeagues, 'atLarge', 'total'].sort();
  if (aqKeys.join() !== expectedKeys.join()) {
    fail(`CCS.autoQualifiers keys ${aqKeys.join(', ')} != ${expectedKeys.join(', ')}`);
  }
  // atLarge and total are known together or not at all (soccer: the CCS bylaws are unread).
  if ((autoQualifiers.atLarge === null) !== (autoQualifiers.total === null)) {
    fail('CCS.autoQualifiers: atLarge and total must both be numbers or both be null');
  }
  let sum = autoQualifiers.atLarge ?? 0;
  for (const l of LEAGUE_TABLE) {
    if (l.postseason.kind !== 'ccs-ladder') continue;
    if (l.postseason.autoBerths !== autoQualifiers[l.id]) {
      fail(`${l.id}: autoBerths ${l.postseason.autoBerths} != CCS ${autoQualifiers[l.id]}`);
    }
    if (l.sectionId !== 'ccs') fail(`${l.id}: a CCS ladder league outside the CCS`);
    sum += l.postseason.autoBerths;
  }
  if (autoQualifiers.total !== null && sum !== autoQualifiers.total) {
    fail(`CCS field sums to ${sum}, not ${autoQualifiers.total}`);
  }
  const ccs = (SECTIONS as readonly SectionConfig[]).find((s) => s.id === 'ccs');
  if (ccs) {
    for (const [k, v] of Object.entries(keyDates)) {
      if (v === null || v === undefined) continue; // a date only the CCS's own bylaws give (soccer)
      const day = v.slice(0, 10);
      if (day < ccs.seasonWindow.start || day > ccs.seasonWindow.end) fail(`CCS.keyDates.${k} outside the CCS season window`);
    }
  }
}

/** 8. A MaxPreps league the ingest ignores is never configured as a division. */
function assertIgnoredLeagues(): void {
  const divisions = LEAGUE_TABLE.flatMap((l) => l.divisions);
  for (const id of Object.keys(DATA_QUALITY.ignoredMaxprepsLeagueIds)) {
    if (divisions.some((d) => d.maxprepsLeagueId === id)) fail(`ignored MaxPreps league ${id} is configured`);
  }
}
