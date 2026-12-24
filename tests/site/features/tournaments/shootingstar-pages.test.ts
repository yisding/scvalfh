/**
 * The Shooting Star pages (/tournaments/shootingstar/2026, app/tournaments/**, DESIGN §37, §57, §74), rendered on the
 * committed data: the same pages as the festival's (src/site/features/tournaments/event/pages/*), with the event's own
 * params, metadata, links, follow hooks and copy. What the festival has and Shooting Star does not (finals, California
 * teams, a stated game length) is absent, and what it has and the festival does not (two sites, crossover games) is
 * said. A club's name leads to its one page, opened at this event (§74.1).
 */

import type { Metadata } from 'next';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import {
  buildEventModel,
  eventModel,
} from '../../../../src/site/features/tournaments/event/model/build-model';
import { poolTable } from '../../../../src/site/features/tournaments/event/model/pools';
import {
  festivalClubOfTeam,
  festivalClubs,
  festivalDivisionSlugs,
  festivalTeamSlugs,
  getFestival,
} from '../../../../src/store/tournaments/live-event-files';
import { hasNationalClubPage } from '../../../../src/store/tournaments/national-club-directory';
import { FESTIVAL_EVENTS } from '../../../../src/domain/tournaments/live-events';
import { stripTags } from '../../../support/html-text';
import { festivalRoutes, params } from '../../../support/tournament-routes';

const FILE = getFestival('shootingstar');
const R = festivalRoutes('shootingstar');
const BASE = R.base;
const FEST_BASE = FESTIVAL_EVENTS.festival.base;
const {
  Layout: StarLayout,
  hubMetadata,
  scheduleMetadata,
  clubsMetadata,
  divisionMetadata,
  divisionParams,
  teamMetadata,
  teamParams,
} = R;
const render = (node: React.ReactElement) => renderToStaticMarkup(node);

const crossover = FILE.games.find((g) => g.kind === 'crossover')!;
const crossTeam = FILE.teams.find((t) => t.id === crossover.sides[0].teamId)!;
const crossDivision = FILE.divisions.find((d) => d.key === crossover.divisionKey)!;

const hub = render(await R.Hub());
const schedule = render(await R.Schedule());
const clubs = render(await R.Clubs());
const division = render(await R.Division(params({ division: crossDivision.slug })));
const team = render(await R.Team(params({ team: crossTeam.slug })));
const PAGES = { hub, schedule, clubs, division, team };

describe('params', () => {
  it('prerenders every division and team of the event, and nothing else', () => {
    expect(divisionParams().map((p) => p.division)).toEqual(festivalDivisionSlugs('shootingstar'));
    expect(divisionParams().map((p) => p.division)).toEqual(['u12', 'u14-coed', 'u14-7v7', 'u14-11v11', 'u16', 'u19']);
    expect(teamParams().map((p) => p.team)).toEqual(festivalTeamSlugs('shootingstar'));
    expect(teamParams().length).toBe(FILE.teams.length);
  });
});

describe('metadata', () => {
  const all: Array<[string, Promise<Metadata> | Metadata]> = [
    [BASE, hubMetadata()],
    [`${BASE}/schedule`, scheduleMetadata()],
    [`${BASE}/clubs`, clubsMetadata()],
    [`${BASE}/${crossDivision.slug}`, divisionMetadata(params({ division: crossDivision.slug }))],
    [`${BASE}/teams/${crossTeam.slug}`, teamMetadata(params({ team: crossTeam.slug }))],
  ];

  it('every page: its title, an "Unofficial." description, its own canonical, and the root OG card', async () => {
    for (const [path, pending] of all) {
      const meta = await pending;
      expect(meta.title, path).toBeTruthy();
      expect(String(meta.title), path).not.toContain('National Hockey Festival');
      expect(String(meta.description), path).toMatch(/Unofficial\.$/);
      expect(String(meta.description), path).not.toMatch(/finals|California/);
      expect(meta.alternates?.canonical, path).toBe(path);
      expect(meta.openGraph?.url, path).toBe(path);
      expect(meta.openGraph?.images, path).toBeTruthy();
    }
    expect((await all[0][1]).title).toBe('Shooting Star Thanksgiving 2026');
  });

  it('an unknown param gets a not-found title, not a throw', async () => {
    expect((await divisionMetadata(params({ division: 'nope' }))).title).toBe('Division not found');
    expect((await teamMetadata(params({ team: 'nope' }))).title).toBe('Team not found');
  });
});

describe('every page', () => {
  it('links only within /tournaments/shootingstar/2026 among the event pages, never to the festival', () => {
    expect(BASE).toBe('/tournaments/shootingstar/2026');
    for (const [name, html] of Object.entries(PAGES)) {
      expect(html, name).not.toContain(`href="${FEST_BASE}`);
      expect(html, name).not.toMatch(/href="\/festival/);
      expect(html, name).toContain(`href="${BASE}/schedule"`);
    }
  });

  it('leads a club’s name to its one page, opened at this event, and none to a club page of the event’s own', () => {
    const clubLinks = (html: string) => [...html.matchAll(/href="\/national-clubs\/([a-z0-9-]+)([^"]*)"/g)].map((x) => [x[1]!, x[2]!] as const);
    for (const [name, html] of Object.entries(PAGES)) {
      expect(html, name).not.toMatch(/href="\/tournaments\/[^"/]+\/[^"/]+\/clubs\//);
      for (const [club, anchor] of clubLinks(html)) {
        expect(hasNationalClubPage(club), `${name}: ${club}`).toBe(true);
        expect(anchor, `${name}: ${club}`).toBe('#shootingstar-2026');
      }
    }
    // On the Clubs tab each club the registry has, once; a club made from a team's name is plain text.
    const known = festivalClubs('shootingstar').filter((c) => c.curated);
    expect(clubLinks(clubs)).toHaveLength(known.length);
    expect(clubs.match(/data-fest-club="/g)).toHaveLength(festivalClubs('shootingstar').length);
    expect(clubLinks(team)).toHaveLength(1);
  });

  it('never "eliminat…" but in a team’s or club’s own name, never "undefined" or "NaN"', () => {
    for (const [name, html] of Object.entries(PAGES)) {
      const text = stripTags(html).replace(/SOMD Eliminators|somd-eliminators/g, '');
      expect(text, name).not.toMatch(/eliminat/i);
      expect(text, name).not.toMatch(/\bundefined\b|\bNaN\b/);
    }
  });

  it('claims no finals or shoot-outs, and names no team a champion', () => {
    for (const [name, html] of Object.entries(PAGES)) {
      const text = stripTags(html);
      expect(text, name).not.toMatch(/Saturday final|shoot-out/i);
      // The club packet's "co-champions" is the hub's About text only, never a team's line.
      if (name !== 'hub') expect(text, name).not.toMatch(/champion/i);
      expect(html, name).not.toContain('id="bracket"');
      expect(html, name).not.toContain('id="placement"');
    }
  });

  it('names each game’s site: on the row’s note line, so the narrow status slot holds "Field 12" alone', () => {
    // The status slot is 4.25rem (4rem on a 320px phone) and never wraps: "River City Field 12" there overlapped the
    // team names on a phone. The site goes on the note line, which wraps.
    const statuses = [...schedule.matchAll(/<div class="sx-game-status"><span>([^<]*)<\/span>/g)].map((x) => x[1]);
    expect(statuses.length).toBe(FILE.games.length);
    for (const s of statuses) expect(s).toMatch(/^Field \d+$/);
    // Each row's note names ITS game's site: the schedule lists the games in the file's order.
    const notes = [...schedule.matchAll(/<div class="sx-game-note">([^<]*)/g)].map((x) => x[1]!);
    expect(notes.length).toBe(FILE.games.length);
    const siteOf = new Map(FILE.fields.map((f) => [f.id, f.site!]));
    FILE.games.forEach((g, i) => {
      expect(notes[i]!.split(' · '), `${g.number} ${notes[i]}`).toContain(siteOf.get(g.fieldId));
    });
    // A team's game list (wrapping text) keeps the full label on every row, with its own game's site.
    const teamFields = [...team.matchAll(/<span class="sx-logrow-note">([^<]*)<\/span>/g)].map((x) => x[1]!);
    const teamGames = FILE.games.filter((g) => g.sides.some((sd) => sd.teamId === crossTeam.id));
    expect(teamFields.length).toBe(teamGames.length);
    teamGames.forEach((g, i) => {
      const field = FILE.fields.find((f) => f.id === g.fieldId)!;
      expect(teamFields[i]).toBe(`${field.site} ${field.name}`);
    });
  });
});

describe('the hub', () => {
  it('ships a hidden "Your teams" card for every team, keyed off the event’s own <html> stamp', () => {
    expect(hub.match(/data-fest-card="/g)?.length).toBe(FILE.teams.length);
    expect(hub).toContain('html[data-star-follow] [data-fest-empty]{display:none!important}');
    expect(hub).not.toContain('[data-fest-follow');
  });

  // DESIGN §74.6: every game is final, so the age groups lead. No division plays a final, so none is headed a result.
  it('leads with each pool’s winner by age group, then the reader’s teams, and has no California section (no California club is there)', () => {
    expect(FILE.games.every((g) => g.status === 'final')).toBe(true);
    expect([...hub.matchAll(/<section aria-labelledby="([a-z-]+)"/g)].map((x) => x[1])).toEqual(['divisions', 'your-teams', 'about']);
    expect(hub).toMatch(/id="divisions"><div><h2 [^>]*>Results by age group</);
    const text = stripTags(hub.slice(hub.indexOf('id="divisions"'), hub.indexOf('id="your-teams"')));
    // The team TourneyMachine lists first is among a pool's winners, one of several where teams are level.
    const winners = new Map([...text.matchAll(/(Pool [A-Z0-9]+): (.*?)(?= Pool [A-Z0-9]+: |$)/g)].map((m) => [m[1]!, m[2]!]));
    const name = new Map(FILE.teams.map((t) => [t.id, t.name]));
    for (const d of FILE.divisions) for (const p of d.pools) expect(text, `${d.slug} ${p.name}`).toContain(name.get(p.teamIds[0]!)!);
    expect(winners.size).toBeGreaterThan(0);
    expect(festivalClubs('shootingstar').some((c) => c.california)).toBe(false);
  });

  it('says where and when', () => {
    expect(stripTags(hub)).toContain('Glen Allen and Midlothian, Va.');
    expect(stripTags(hub)).toContain('Nov 27–29');
    expect(stripTags(hub)).toContain('Performance Sport Events’ site');
  });
});

describe('crossover games', () => {
  it('are named by their two pools on the schedule and the division page, and said to count in no table', () => {
    const pools = crossover.sides.map((s) => {
      const t = FILE.teams.find((x) => x.id === s.teamId)!;
      return FILE.divisions.flatMap((d) => d.pools).find((p) => p.id === t.poolId)!.name;
    });
    expect(schedule).toContain(`${pools[0]} v ${pools[1]}`);
    expect(stripTags(division)).toMatch(/crossover games?, (each )?between two of its pools, counts? in neither pool’s table/);
    expect(pools.every((p) => p.startsWith('Pool '))).toBe(true);
    expect(stripTags(team)).toContain(`Crossover, ${pools[0]} v ${pools[1]}: not in the pool table`);
  });
});

describe('the layout', () => {
  it('ships the follow stylesheet keyed off data-star-follow', async () => {
    const html = render((await StarLayout({ children: createElement('main') })) as React.ReactElement);
    expect(html).toContain('[data-star-follow~=');
    expect(html).not.toContain('[data-fest-follow');
    // It leads up to the series and /tournaments (DESIGN §57).
    expect(html).toMatch(/<nav aria-label="Breadcrumb"[^>]*>.*href="\/tournaments"/);
    expect(html).toContain('href="/tournaments/shootingstar"');
  });
});

/**
 * What the copy says of the event, held against the data here (ci) and not in tests/data/shootingstar-file.test.ts
 * (which every refresh runs): a Sunday final, a forfeit's points or a repeat pairing must not stop the scores updating,
 * but should fail ci so the copy is fixed.
 */
describe('the event as the copy describes it', () => {
  const raw = FILE;
  it('has no placement game: "every game is a pool game"', () => {
    expect(raw.games.every((g) => g.kind !== 'placement')).toBe(true);
  });

  it('counts crossover games in no pool record: a team has played no more pool games than its pool gives it', () => {
    const size = new Map(raw.divisions.flatMap((d) => d.pools.map((p) => [p.id, p.teamIds.length] as const)));
    for (const t of raw.teams) {
      const r = t.record;
      expect(r.w + r.l + r.t, t.name).toBeLessThanOrEqual(size.get(t.poolId)! - 1);
      expect(r.pts, t.name).toBe(3 * r.w + r.t);
    }
  });

});

describe('the event’s rules, from its club packet (DESIGN §37.3)', () => {
  it('prints the 55-minute games and quotes the packet’s tiebreak order and 8-goal cap', () => {
    expect(stripTags(division)).toContain('55-minute games');
    const text = stripTags(hub);
    expect(text).toContain('club packet');
    expect(text).toContain('at most 8 goals a game');
    expect(hub).toContain('href="https://performancesportevents.com/wp-content/uploads/2026/10/SSTG26-Club-Packet.pdf"');
  });

  it('never shares a rank between neighbours a head-to-head result separates', () => {
    const m = eventModel('shootingstar');
    for (const d of FILE.divisions) {
      for (const p of d.pools) {
        const rows = poolTable(m, p.id).rows;
        rows.forEach((row, i) => {
          const next = rows[i + 1];
          if (!next || !row.tied || row.rank !== next.rank) return;
          const met = FILE.games.filter(
            (g) => g.kind === 'pool' && g.status === 'final' && g.sides.every((s) => s.teamId === row.team.id || s.teamId === next.team.id),
          );
          const diff = met.reduce((n, g) => n + (g.sides[0].teamId === row.team.id ? g.score![0] - g.score![1] : g.score![1] - g.score![0]), 0);
          expect(diff, `${row.team.name} v ${next.team.name}`).toBe(0);
          expect([row.pts, row.gd, row.ga]).toEqual([next.pts, next.gd, next.ga]);
        });
      }
    }
  });
});

/**
 * The names the pages print (ci only): the refresh's own tests hold the structure, so a name the organizer corrects
 * mid-weekend ("Rivercity Sports Complex" → "River City Sportsplex") fails ci here instead of stopping the scores.
 */
describe('the event’s names as published on 2026-11-28', () => {
  const EVENT = FESTIVAL_EVENTS.shootingstar;
  it('is Shooting Star Thanksgiving 2026, Nov 27–29, at Glover Park and River City, on Eastern Standard Time', () => {
    const t = FILE.tournament;
    expect([t.id, t.name, t.startDate, t.endDate, t.timeZone, t.utcOffset]).toEqual([
      EVENT.tournamentId,
      'Shooting Star Thanksgiving 2026',
      '2026-11-27',
      '2026-11-29',
      'America/New_York',
      '-05:00',
    ]);
    expect(t.venues?.map((v) => [v.name, v.city, v.state])).toEqual([
      ['Glover Park', 'Glen Allen', 'VA'],
      ['Rivercity Sports Complex', 'Midlothian', 'VA'],
    ]);
    expect(t.venue).toEqual(t.venues![0]);
    expect(t.infoUrl).toBe(EVENT.infoUrl);
    expect(t.resultsUrl).toBe(`https://tourneymachine.com/Public/Results/Tournament.aspx?IDTournament=${EVENT.tournamentId}`);
  });

  it('has the six team divisions in display order, and not the goalie and shooter showcase', () => {
    expect(FILE.divisions.map((d) => [d.slug, d.short, d.format])).toEqual([
      ['u12', 'U12', '7v7'],
      ['u14-coed', 'U14 Co-Ed', '7v7'],
      ['u14-7v7', 'U14 7v7', '7v7'],
      ['u14-11v11', 'U14 11v11', '11v11'],
      ['u16', 'U16', '11v11'],
      ['u19', 'U19', '11v11'],
    ]);
    expect(FILE.divisions.map((d) => d.name)).not.toContain('GK/Shooter Showcase');
    expect(FILE.teams.some((t) => /showcase/i.test(t.name))).toBe(false);
  });

  it('names every field’s site, one of the two, with the field numbers unique across them', () => {
    const sites = new Set(Object.values(EVENT.siteNames));
    for (const f of FILE.fields) expect(sites.has(f.site!), f.name).toBe(true);
    expect(new Set(FILE.fields.map((f) => f.number)).size).toBe(FILE.fields.length);
  });

});

describe('head-to-head counts only the two teams’ own games', () => {
  it('A–B 0–0, A–C 1–0, B–C 1–0: A and B share a rank; B’s win over C says nothing of A v B', () => {
    const f = structuredClone(FILE);
    const pool = f.divisions.find((d) => d.slug === 'u12')!.pools[0]!;
    const [a, b, c, ...rest] = pool.teamIds;
    const rec = (w: number, l: number, t: number, gf: number, ga: number) => ({ w, l, t, pts: 3 * w + t, gf, ga, gd: gf - ga });
    for (const team of f.teams) {
      if (team.id === a || team.id === b) team.record = rec(1, 0, 1, 1, 0);
      else if (team.id === c) team.record = rec(0, 2, 0, 0, 2);
      else if (rest.includes(team.id)) team.record = rec(0, 0, 0, 0, 0);
    }
    for (const g of f.games) {
      if (g.poolId !== pool.id) continue;
      const ids = g.sides.map((s) => s.teamId);
      const score = (x: string, y: string, sx: number, sy: number) => {
        if (ids.includes(x) && ids.includes(y)) {
          g.status = 'final';
          g.score = ids[0] === x ? [sx, sy] : [sy, sx];
          return true;
        }
        return false;
      };
      if (!(score(a!, b!, 0, 0) || score(a!, c!, 1, 0) || score(b!, c!, 1, 0))) {
        g.status = 'scheduled';
        g.score = null;
      }
    }
    const m = buildEventModel(f, { clubs: festivalClubs('shootingstar'), clubOfTeam: festivalClubOfTeam('shootingstar') }, FESTIVAL_EVENTS.shootingstar);
    const rows = poolTable(m, pool.id).rows;
    expect(rows.slice(0, 2).map((r) => [r.rank, r.tied])).toEqual([
      [1, true],
      [1, true],
    ]);
    expect(rows[2]!.tied).toBe(false);
  });
});

describe('College Connection, whose entries play no game, is left out (2026-11-28)', () => {
  it('has no team, club or pool place, and every remaining team plays', () => {
    expect(FILE.teams.some((t) => /^College Con/.test(t.name))).toBe(false);
    expect(stripTags(clubs)).not.toContain('College Connection');
    const playing = new Set(FILE.games.flatMap((g) => g.sides.map((s) => s.teamId)));
    for (const t of FILE.teams) expect(playing.has(t.id), t.name).toBe(true);
    const pooled = FILE.divisions.flatMap((d) => d.pools.flatMap((p) => p.teamIds));
    expect(pooled.length).toBe(FILE.teams.length);
  });
});
