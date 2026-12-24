/**
 * A season of one of Junior Premier Hockey's leagues, as AltiusLive prints it (src/ingest/sources/altius.ts), assembled into one
 * edition (src/domain/tournaments/past-results-schema.ts; DESIGN §68.3). Pure: scripts/by-hand/fetch-jph-results.ts reads the pages and hands them
 * here, and tests/ingest/tournament-captures/jph-results.test.ts hands it saved ones.
 *
 * What is decided here, and nowhere else:
 *   - **Teams** are every team the competition lists, named as it names them, and a game's sides are read by their codes.
 *     A side with no team's code is a slot not filled yet ("Winner 50"); in a game already played it fails the capture.
 *   - **A game's stage** from the words it is given: "Pool A" and "U14A" are a pool's; "U19 Elite", "U16s" the league's;
 *     semi-finals and crossovers a bracket's; "Finals", "Championship" and "Classification 1st/2nd" the final; other
 *     classification games placement games; a friendly is labelled so, and the rating skips it.
 *   - **A forfeit** has a winner and no score: the 5–0 it is entered as was never played.
 *   - **Places** are AltiusLive's "Final Standing". Where two teams share one (the U-14 Combined league ends in two pools,
 *     each with its own finals) it is no place of the division's, and the division's note says who shares it.
 *   - **A season under way** says so in its notes, by the day it was read.
 */

import { slugify, uniqueSlug } from '../../domain/tournaments/event-names';
import { dateWithYear } from '../../core/dates';
import { ordinal } from '../../core/words';
import type { JphCompetition, JphEditionConfig } from '../../domain/club-rating/jph-editions';
import type { PastDivision, PastEdition, PastGame } from '../../domain/tournaments/past-results-schema';
import { altiusCompetitionUrl, JPH_COMPETITIONS_URL, type AltiusGame, type AltiusMatches, type AltiusTeam } from '../sources/altius';
import { pastDivisionSlug } from './past-results-tm';

export interface JphPages {
  matches: AltiusMatches;
  teams: AltiusTeam[];
}

/** What a game is, from the words AltiusLive gives it. Its spellings vary ("Classfication 1/2nd", 2024's "Corssover"). */
export function jphStage(printed: string): Pick<PastGame, 'stage' | 'label' | 'pool'> {
  const detail = printed.replace(/^corssover\b/i, 'Crossover');
  // 2024 put the places first: "9-11th Classification A".
  const label = detail.replace(/^(\d\S*) Classification\b/, 'Classification $1').replace(/^class\w*ation\b/i, 'Classification');
  if (/^pool [A-Z]$/i.test(detail) || /^U\d+[A-Z]$/.test(detail)) return { stage: 'pool', label: null, pool: detail };
  if (/^U\d+s?(?: elite| combo)?$|^round robin$/i.test(detail)) return { stage: 'league', label: null, pool: null };
  if (/^friendly$/i.test(detail)) return { stage: 'other', label: 'Friendly', pool: null };
  if (/semi[- ]?finals?\b|^crossovers?\b/i.test(detail)) return { stage: 'bracket', label, pool: null };
  if (/^championships?$/i.test(detail)) return { stage: 'final', label: 'Championship', pool: null };
  if (/\bfinals?$|\b1(?:st)?[/-]2nd\b/i.test(detail)) return { stage: 'final', label, pool: null };
  if (/^Classification\b/.test(label)) return { stage: 'placement', label, pool: null };
  throw new Error(`Junior Premier Hockey: no stage for a game labelled ${detail}`);
}

/** "Court 1 - Court 1" → "Court 1": a venue with one pitch is printed twice. */
function fieldOf(venue: string): string | null {
  const [a, b, ...more] = venue.split(' - ');
  return (more.length === 0 && a === b ? a : venue) || null;
}

function division(config: JphEditionConfig, c: JphCompetition, pages: JphPages): PastDivision {
  const at = `${config.id} ${c.division}`;
  if (pages.matches.title !== c.title) throw new Error(`${at}: competition ${c.id} is ${pages.matches.title}, not ${c.title}`);
  const keys = new Set<string>();
  const byCode = new Map<string, { key: string; name: string }>();
  for (const t of pages.teams) {
    if (byCode.has(t.code)) throw new Error(`${at}: two teams have the code ${t.code}`);
    byCode.set(t.code, { key: uniqueSlug(slugify(t.name) || 'team', keys), name: t.name });
  }
  const games = pages.matches.games.map((g: AltiusGame): PastGame => {
    const teams = g.sides.map((code) => byCode.get(code));
    if (g.status !== 'upcoming' && teams.some((t) => !t)) throw new Error(`${at}: game ${g.number} names no team of it: ${g.sides.join(' v ')}`);
    const { stage, label, pool } = jphStage(g.detail);
    const forfeit = g.status === 'forfeit';
    const decided = g.shootout ?? g.score;
    const winner = decided && decided[0] !== decided[1] ? (decided[0] > decided[1] ? 0 : 1) : null;
    return {
      number: g.number,
      date: g.date,
      time: g.time,
      field: fieldOf(g.venue),
      stage,
      label: forfeit ? [label ?? pool, 'forfeit'].filter(Boolean).join(', ').replace(/^f/, 'F') : label,
      pool,
      sides: g.sides.map((code, i) => ({ team: teams[i]?.key ?? null, label: teams[i]?.name ?? code, seed: null })) as PastGame['sides'],
      score: forfeit ? null : g.score,
      winner,
    };
  });
  const places = new Map<number, AltiusTeam[]>();
  for (const t of pages.teams) if (t.standing !== null) places.set(t.standing, [...(places.get(t.standing) ?? []), t]);
  const ordered = [...places.entries()].sort(([a], [b]) => a - b);
  const shared = ordered.filter(([, teams]) => teams.length > 1);
  const given = ordered.filter(([, teams]) => teams.length === 1).map(([place, [t]]) => ({ place, team: byCode.get(t!.code)!.key }));
  const { placements, note } = upheld(given, games);
  const notes = [
    ...(shared.length > 0
      ? [`Junior Premier Hockey’s final standing shares places: ${shared.map(([place, teams]) => `${teams.map((t) => t.name).join(' and ')} ${ordinal(place)}`).join('; ')}.`]
      : []),
    ...note,
  ];
  return {
    slug: pastDivisionSlug(c.division),
    name: c.division,
    format: config.format,
    teams: pages.teams.map((t) => ({ key: byCode.get(t.code)!.key, name: t.name, club: null })),
    pools: [],
    games,
    placements,
    note: notes.length > 0 ? notes.join(' ') : null,
  };
}

type Placements = PastDivision['placements'];

/** The final standing without two places it gives the other way round from the game played for them, and a note of each. */
function upheld(given: Placements, games: readonly PastGame[]): { placements: Placements; note: string[] } {
  let placements = given;
  const note: string[] = [];
  for (const g of games) {
    const played = /^Classification (\d+)(?:st|nd|rd|th)?\/(\d+)/.exec(g.label ?? '');
    if (!played || g.winner === null || !g.score) continue;
    const [won, lost] = [g.sides[g.winner], g.sides[g.winner === 0 ? 1 : 0]];
    const placeOf = (team: string | null) => placements.find((p) => p.team === team)?.place;
    const [first, second] = [placeOf(won.team), placeOf(lost.team)];
    if (first === undefined || second === undefined || first < second) continue;
    placements = placements.filter((p) => p.place !== first && p.place !== second);
    note.push(
      `Junior Premier Hockey’s final standing puts ${lost.label} ${ordinal(second)} and ${won.label} ${ordinal(first)}, though ${won.label} won the game for ${ordinal(Number(played[1]))}, ${Math.max(...g.score)}–${Math.min(...g.score)}; neither place is given here.`,
    );
  }
  return { placements, note };
}

export function assembleJphEdition(config: JphEditionConfig, pages: ReadonlyMap<number, JphPages>, capturedOn: string): PastEdition {
  const divisions = config.competitions.map((c) => {
    const p = pages.get(c.id);
    if (!p) throw new Error(`${config.id}: competition ${c.id} not read`);
    return division(config, c, p);
  });
  const dates = divisions.flatMap((d) => d.games.map((g) => g.date!)).sort();
  if (dates[0] !== config.start || dates.at(-1) !== config.end) {
    throw new Error(`${config.id}: its games are ${dates[0]} to ${dates.at(-1)}, the config says ${config.start} to ${config.end}`);
  }
  const notes = ['A forfeit is listed with no score.'];
  if (capturedOn <= config.end) {
    notes.unshift(`The season is under way: these are the scores posted by ${dateWithYear(capturedOn)}, and its last games are on ${dateWithYear(config.end)}.`);
  }
  return {
    id: config.id,
    series: config.series,
    name: config.name,
    organizer: 'Junior Premier Hockey',
    kind: 'league',
    region: 'national',
    start: config.start,
    end: config.end,
    venue: null,
    place: config.place,
    calendarId: null,
    next: { calendarId: null, href: null },
    resultsUrl: JPH_COMPETITIONS_URL,
    capturedOn,
    clubNote: null,
    notes,
    sources: config.competitions.map((c) => ({
      url: altiusCompetitionUrl(c.id),
      what: `Junior Premier Hockey’s results for ${c.division}, on AltiusLive`,
      quote: c.title,
    })),
    divisions,
  };
}
