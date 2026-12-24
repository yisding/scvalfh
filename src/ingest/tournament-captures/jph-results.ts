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

/** What a game is, from the words AltiusLive gives it. Its spellings vary ("Classfication 1/2nd"). */
export function jphStage(detail: string): Pick<PastGame, 'stage' | 'label' | 'pool'> {
  const label = detail.replace(/^class\w*ation\b/i, 'Classification');
  if (/^pool [A-Z]$/i.test(detail) || /^U\d+[A-Z]$/.test(detail)) return { stage: 'pool', label: null, pool: detail };
  if (/^U\d+s?(?: elite| combo)?$/i.test(detail)) return { stage: 'league', label: null, pool: null };
  if (/^friendly$/i.test(detail)) return { stage: 'other', label: 'Friendly', pool: null };
  if (/semi[- ]?finals?\b|^crossovers?\b/i.test(detail)) return { stage: 'bracket', label, pool: null };
  if (/\bfinals?$|^championship$|\b1(?:st)?[/-]2nd\b/i.test(detail)) return { stage: 'final', label, pool: null };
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
  return {
    slug: pastDivisionSlug(c.division),
    name: c.division,
    format: config.format,
    teams: pages.teams.map((t) => ({ key: byCode.get(t.code)!.key, name: t.name, club: null })),
    pools: [],
    games,
    placements: ordered.filter(([, teams]) => teams.length === 1).map(([place, [t]]) => ({ place, team: byCode.get(t!.code)!.key })),
    note:
      shared.length > 0
        ? `Junior Premier Hockey’s final standing shares places: ${shared.map(([place, teams]) => `${teams.map((t) => t.name).join(' and ')} ${ordinal(place)}`).join('; ')}.`
        : null,
  };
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
  const notes = ['Captured as an input to the national club rating. A forfeit is listed with no score, and a friendly counts toward no rating.'];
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
