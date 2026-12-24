/**
 * The festival pages (/tournaments/festival/2026, app/tournaments/**, DESIGN §35, §57, §74) rendered on the committed
 * data, every game of which is final: their params and metadata, the hooks the follow script, stylesheet and filter key
 * off, the copy rules every page keeps (no "eliminat…", no missing score printed as a zero, nothing undefined), and
 * where a club's name leads (§74.1).
 *
 * What a page says before and during an event (the hub's order, §74.6; a division's finals after its pools; a side
 * still open) is held on edited copies of the file, which the model's getter gives the pages while `renderAt` renders
 * them. What a team page says is next is held here for the other live events too, the qualifiers' way to the National
 * Indoor Tournament among it (§49.7).
 */

import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

import type { Metadata } from 'next';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import NationalClubRoute from '../../../../app/national-clubs/[club]/page';
import { dateSpan } from '../../../../src/core/dates';
import EventPoolTable from '../../../../src/site/features/tournaments/event/EventPoolTable';
import { aheadWords } from '../../../../src/site/features/tournaments/event/ahead-words';
import {
  buildEventModel,
  eventModel,
} from '../../../../src/site/features/tournaments/event/model/build-model';
import type { EventModel } from '../../../../src/site/features/tournaments/event/model/event-model';
import { poolTable } from '../../../../src/site/features/tournaments/event/model/pools';
import { cardOf } from '../../../../src/site/features/tournaments/event/qualify-view';
import { tournamentDataDay } from '../../../../src/store/tournaments/data-day';
import {
  festivalClubOfTeam,
  festivalClubs,
  festivalDivisionSlugs,
  festivalTeamSlugs,
  getFestival,
} from '../../../../src/store/tournaments/live-event-files';
import { hasNationalClubPage } from '../../../../src/store/tournaments/national-club-directory';
import { liveEditions } from '../../../../src/store/tournaments/tournaments';
import type { FestivalFile, FestivalGame } from '../../../../src/domain/tournaments/event-file-schema';
import { NITQ_SEASON } from '../../../../src/domain/tournaments/nitq-season';
import { REPO } from '../../../support/helpers';
import { stripTags, textOf } from '../../../support/html-text';
import { festivalRoutes, params } from '../../../support/tournament-routes';

/** An edited copy's model, given to every page in place of the committed file's while `renderAt` renders one. */
const given = vi.hoisted(() => ({ model: null as EventModel | null }));
vi.mock('../../../../src/site/features/tournaments/event/model/build-model', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../../../src/site/features/tournaments/event/model/build-model')>();
  return { ...real, eventModel: (key: Parameters<typeof real.eventModel>[0]) => given.model ?? real.eventModel(key) };
});

// The festival's pages at /tournaments/festival/2026 (DESIGN §57), through the real route files.
const R = festivalRoutes('festival');
const BASE = R.base;
const {
  Layout: FestivalLayout,
  Hub: FestivalPage,
  hubMetadata,
  Division: DivisionPage,
  divisionMetadata,
  divisionParams,
  Clubs: ClubsPage,
  clubsMetadata,
  Schedule: SchedulePage,
  scheduleMetadata,
  Team: TeamPage,
  teamMetadata,
  teamParams,
} = R;

const FILE = getFestival();
const render = (node: React.ReactElement) => renderToStaticMarkup(node);

/** The festival with the games `played` picks as they ended, and every other one still to come, its finals unfilled. */
function festivalWith(played: (g: FestivalGame) => boolean): EventModel {
  const file: FestivalFile = structuredClone(FILE);
  for (const g of file.games) {
    if (played(g)) continue;
    g.status = 'scheduled';
    g.score = null;
    if (g.kind === 'placement') for (const side of g.sides) side.teamId = null;
  }
  return buildEventModel(file, { clubs: festivalClubs(), clubOfTeam: festivalClubOfTeam() });
}
async function renderAt(model: EventModel, page: () => Promise<React.ReactElement>): Promise<string> {
  given.model = model;
  try {
    return render(await page());
  } finally {
    given.model = null;
  }
}
/** Before the first game, and once Thursday's are played. */
const AHEAD = festivalWith(() => false);
const DURING = festivalWith((g) => g.start < '2026-11-27');

/** The sections of a page by the id of their heading, in reading order; and one section's markup. */
const sections = (html: string) => [...html.matchAll(/<section aria-labelledby="([a-z0-9-]+)"/g)].map((x) => x[1]);
const sectionOf = (html: string, id: string) => {
  const from = html.indexOf(`<section aria-labelledby="${id}"`);
  expect(from, id).toBeGreaterThan(-1);
  const to = html.indexOf('<section aria-labelledby=', from + 1);
  return html.slice(from, to === -1 ? undefined : to);
};

const hub = render(await FestivalPage());
const hubAhead = await renderAt(AHEAD, () => FestivalPage());
const hubDuring = await renderAt(DURING, () => FestivalPage());
const schedule = render(await SchedulePage());
const clubs = render(await ClubsPage());
const u19 = render(await DivisionPage(params({ division: 'u19' })));
const u16 = render(await DivisionPage(params({ division: 'u16' })));
/** Every team's page, by its slug. */
const TEAM_PAGES = new Map<string, string>();
for (const t of FILE.teams) TEAM_PAGES.set(t.slug, render(await TeamPage(params({ team: t.slug }))));
const sfTeam = FILE.teams.find((t) => t.name === 'San Francisco Hawks U16')!;
const htcTeam = FILE.teams.find((t) => t.name === 'HTC')!;
const team = TEAM_PAGES.get(sfTeam.slug)!;
const htc = TEAM_PAGES.get(htcTeam.slug)!;
const PAGES = { hub, hubAhead, hubDuring, schedule, clubs, u19, u16, htc, team };

describe('params', () => {
  it('prerenders every division and team, and nothing else', () => {
    expect(divisionParams().map((p) => p.division)).toEqual(festivalDivisionSlugs());
    expect(divisionParams().map((p) => p.division)).toEqual(['u10', 'u12', 'u14-coed', 'u14-7v7', 'u14-11v11', 'u16', 'u19', 'adult']);
    expect(teamParams().map((p) => p.team)).toEqual(festivalTeamSlugs());
    expect(teamParams().length).toBe(FILE.teams.length);
    // A club's page is /national-clubs' (DESIGN §74.1): an event's Clubs tab has no page under it.
    expect(readdirSync(path.join(REPO, 'app', 'tournaments', '[series]', '[edition]', 'clubs'))).toEqual(['page.tsx']);
  });
});

describe('metadata', () => {
  const all: Array<[string, Promise<Metadata> | Metadata]> = [
    [BASE, hubMetadata()],
    [`${BASE}/schedule`, scheduleMetadata()],
    [`${BASE}/clubs`, clubsMetadata()],
    [`${BASE}/u19`, divisionMetadata(params({ division: 'u19' }))],
    [`${BASE}/teams/${sfTeam.slug}`, teamMetadata(params({ team: sfTeam.slug }))],
  ];

  it('every page: its title, an "Unofficial." description, its canonical, and the root OG card', async () => {
    for (const [path, pending] of all) {
      const meta = await pending;
      expect(meta.title, path).toBeTruthy();
      expect(String(meta.description), path).toMatch(/Unofficial\.$/);
      expect(meta.alternates?.canonical, path).toBe(path);
      expect(meta.openGraph?.url, path).toBe(path);
      expect(meta.openGraph?.title, path).toBe(meta.title);
      expect(meta.openGraph?.images, path).toBeTruthy();
    }
  });

  it('an unknown param gets a not-found title, not a throw', async () => {
    expect((await divisionMetadata(params({ division: 'nope' }))).title).toBe('Division not found');
    expect((await teamMetadata(params({ team: 'nope' }))).title).toBe('Team not found');
  });
});

describe('copy rules on every page', () => {
  it('never "eliminat…", never "undefined" or "NaN", plain spaces in clock times', () => {
    for (const [name, html] of Object.entries(PAGES)) {
      const text = stripTags(html);
      expect(text, name).not.toMatch(/eliminat/i);
      expect(text, name).not.toMatch(/\bundefined\b|\bNaN\b/);
      expect(text, name).not.toMatch(/\d [AP]M | [AP]M/);
      expect(html, name).not.toMatch(/\b1 (games|teams|pools|clubs)\b/);
    }
  });

  it('a game not started prints no score', async () => {
    const played = DURING.file.games.filter((g) => g.status === 'final').length;
    expect(played).toBeGreaterThan(0);
    expect(played).toBeLessThan(FILE.games.length);
    const during = await renderAt(DURING, () => SchedulePage());
    for (const [html, scored] of [[during, played], [schedule, FILE.games.length]] as const) {
      expect(html.match(/class="sx-num sx-game-score"/g)?.length).toBe(scored * 2);
    }
  });
});

describe('the hub', () => {
  it('ships a hidden "Your teams" card for every team, and the empty state', () => {
    expect(hub.match(/data-fest-card="/g)?.length).toBe(FILE.teams.length);
    expect(hub).toMatch(/<li[^>]*data-fest-card="[a-z0-9-]+"[^>]*hidden=""/);
    expect(stripTags(hub)).toContain('Tap Follow on any team to keep its games here. Saved in this browser only.');
    expect(hub).toContain('data-fest-empty=""');
    expect(hub).toContain('[data-fest-card=');
  });

  // DESIGN §74.6. The list of clubs is the Clubs tab's alone.
  it('while the event is ahead or on, leads with the reader’s teams, then California’s, the latest, what is next and the age groups', () => {
    expect(sections(hubAhead)).toEqual(['your-teams', 'california', 'up-next', 'divisions', 'about']);
    expect(textOf(hubAhead)).toContain('Starts Thu Nov 26, 8:00 AM ET');
    expect(sections(hubDuring)).toEqual(['your-teams', 'california', 'latest', 'up-next', 'divisions', 'about']);
    for (const html of [hubAhead, hubDuring]) {
      const divisions = textOf(sectionOf(html, 'divisions'));
      expect(divisions).toMatch(/^ ?Age groups /);
      expect(divisions).not.toContain('1st');
    }
  });

  it('once every game is final, leads with the results by age group, then California’s teams and the reader’s', () => {
    expect(sections(hub)).toEqual(['divisions', 'california', 'your-teams', 'about']);
    expect(textOf(hub)).toContain('Final results');
    expect(textOf(sectionOf(hub, 'divisions'))).toMatch(/^ ?Results by age group /);
  });

  it('names each final for 1st place once, the winner first and in bold, and the winner of each pool that feeds none', () => {
    const name = new Map(FILE.teams.map((t) => [t.id, t.name]));
    const rows = sectionOf(hub, 'divisions').split('<li class="border-t').slice(1);
    expect(rows.length).toBe(FILE.divisions.length);
    FILE.divisions.forEach((d, i) => {
      const placement = FILE.games.filter((g) => g.divisionKey === d.key && g.kind === 'placement');
      // Two pools' winners, or the 1st and 2nd of one pool.
      const firsts = placement.filter((g) => {
        const [a, b] = g.sides.map((s) => s.source!);
        return a!.poolId === b!.poolId ? a!.place + b!.place === 3 : a!.place === 1 && b!.place === 1;
      });
      const text = textOf(rows[i]!);
      for (const g of firsts) {
        const [w, l] = g.score![0] > g.score![1] ? [0, 1] : [1, 0];
        const line = `${name.get(g.sides[w]!.teamId!)} Following ${g.score![w]}–${g.score![l]} ${name.get(g.sides[l]!.teamId!)}`;
        expect(text.split(line), line).toHaveLength(2);
      }
      expect(rows[i]!.match(/<strong/g)?.length ?? 0, d.slug).toBe(firsts.length);
      // The pools that feed no final: each table's first is a Pool Champion (DESIGN §35.5).
      const fed = new Set(placement.flatMap((g) => g.sides.map((s) => s.source!.poolId)));
      for (const p of d.pools) expect(text.includes(`${p.name}: ${name.get(p.teamIds[0]!)}`), `${d.slug} ${p.name}`).toBe(!fed.has(p.id));
    });
  });

  it('lists the California teams Northern then Southern, and not HTC’s of Connecticut', () => {
    const section = sectionOf(hub, 'california');
    const cal = textOf(section);
    expect(cal.indexOf('Northern California')).toBeGreaterThan(-1);
    expect(cal.indexOf('Northern California')).toBeLessThan(cal.indexOf('Southern California'));
    for (const name of ['San Francisco Hawks U16', 'San Francisco Hawks U19', 'NorCal Wolves U16', 'Hayward Hawks', 'HTC CA U19']) {
      expect(cal).toContain(name);
    }
    expect(section).not.toContain(`data-fest-team="${htcTeam.slug}"`);
    for (const club of ['sf-hawks', 'htc-ca']) expect(section).toContain(`href="/national-clubs/${club}#festival-2026"`);
  });

  it('carries the corrections link and the source links', () => {
    expect(hub).toContain(FILE.tournament.resultsUrl.replace(/&/g, '&amp;'));
    expect(hub).toContain(FILE.tournament.infoUrl);
  });
});

describe('a division page', () => {
  it('draws a pool table per pool, the placement columns and the schedule by slot', () => {
    const d = FILE.divisions.find((x) => x.slug === 'u19')!;
    expect(u19.match(/<table class="sx-table"/g)?.length).toBe(d.pools.length);
    expect(stripTags(u19)).toContain('Pool R v Pool S');
    expect(stripTags(u19)).toContain('No knockout bracket');
    expect(stripTags(u19)).toContain('1st-place final');
    expect(u19).toContain('id="game-b1"');
    expect(u19).toContain('aria-current="page"');
  });

  it('leads with its finals once one is played, with its pools until then', async () => {
    const onPage = (html: string) => [...html.matchAll(/<a href="#([a-z]+)" class="sx-action"/g)].map((x) => x[1]);
    const before = await renderAt(DURING, () => DivisionPage(params({ division: 'u19' })));
    for (const [html, order] of [
      [before, ['pools', 'bracket', 'schedule']],
      [u19, ['bracket', 'pools', 'schedule']],
      [u16, ['pools', 'schedule']],
    ] as const) {
      expect(sections(html)).toEqual(order);
      expect(onPage(html)).toEqual(order);
    }
  });
});

describe('team names in matches (tapping a name opens the team)', () => {
  it('every game list is a festival list, whose team names are links to team pages', () => {
    for (const [name, html] of Object.entries({ hubDuring, schedule, u19, u16 })) {
      const lists = html.match(/<div class="sx-gamelist[^"]*"/g) ?? [];
      expect(lists.length, name).toBeGreaterThan(0);
      for (const l of lists) expect(l, name).toContain('sx-fest-games');
      expect(html, name).toMatch(/<a class="sx-game-name" href="\/tournaments\/festival\/2026\/teams\/[a-z0-9-]+"/);
    }
  });

  it('keeps those links tappable on a touch screen, where the site’s other game rows send a tap to the game', () => {
    const css = readFileSync(path.join(REPO, 'app', 'globals.css'), 'utf8');
    expect(css).toContain('@media (hover: none), (pointer: coarse) { .sx-fest-games a.sx-game-name { pointer-events: auto; } }');
  });

  it('underlines the "Now:" team of an open placement side, so it reads as a link without relying on colour', async () => {
    // Each pool has one result, so every side of a final is open and names who holds the place.
    const first = new Set(FILE.divisions.flatMap((d) => d.pools).map((p) => FILE.games.find((g) => g.poolId === p.id)!.key));
    const html = await renderAt(festivalWith((g) => first.has(g.key)), () => DivisionPage(params({ division: 'u19' })));
    const now = html.match(/Now: <a [^>]*>/g) ?? [];
    expect(now.length).toBeGreaterThan(0);
    for (const a of now) expect(a).toContain('class="sx-link"');
  });
});

describe('a club’s name (DESIGN §74.1)', () => {
  const clubLinks = (html: string) => [...html.matchAll(/href="\/national-clubs\/([a-z0-9-]+)([^"]*)"/g)].map((x) => ({ club: x[1]!, anchor: x[2]! }));
  const every = [...Object.entries(PAGES), ...TEAM_PAGES];
  const clubOf = new Map(festivalClubs().flatMap((c) => c.teamIds.map((id) => [id, c] as const)));

  it('leads from every page to the club’s one page, opened at the festival, and never to one under the event', () => {
    for (const [name, html] of every) {
      expect(html, name).not.toMatch(/href="\/tournaments\/[^"/]+\/[^"/]+\/clubs\//);
      // /clubs has a club's players, not its tournaments.
      expect(html, name).not.toContain('href="/clubs/');
      for (const { club, anchor } of clubLinks(html)) {
        expect(hasNationalClubPage(club), `${name}: ${club}`).toBe(true);
        expect(anchor, `${name}: ${club}`).toBe('#festival-2026');
      }
    }
  });

  it('is a link on a team’s page and the Clubs tab for a club the registry has, plain text for one made from a team’s name', () => {
    const rows = new Map(clubs.split('<li class="min-w-0 border-t border-hairline py-2 first:border-t-0" data-fest-club="').slice(1).map((r) => [r.slice(0, r.indexOf('"')), r]));
    expect([...rows.keys()].sort()).toEqual(festivalClubs().map((c) => c.slug).sort());
    for (const c of festivalClubs()) expect(clubLinks(rows.get(c.slug)!), c.slug).toHaveLength(c.curated ? 1 : 0);
    for (const t of FILE.teams) expect(clubLinks(TEAM_PAGES.get(t.slug)!), t.slug).toHaveLength(clubOf.get(t.id)!.curated ? 1 : 0);
    expect(festivalClubs().filter((c) => !c.curated).map((c) => c.name)).toEqual(['Stars', 'Stripes']);
  });

  it('leads to a page that has the festival at that anchor, with the team it was tapped on', async () => {
    const pages = new Map<string, string>();
    for (const t of FILE.teams) {
      const [link] = clubLinks(TEAM_PAGES.get(t.slug)!);
      if (!link) continue;
      if (!pages.has(link.club)) pages.set(link.club, render(await NationalClubRoute(params({ club: link.club }))));
      const at = pages.get(link.club)!.split('id="festival-2026"');
      expect(at, link.club).toHaveLength(2);
      expect(at[1], link.club).toContain(`href="${BASE}/teams/${t.slug}"`);
    }
    expect(pages.size).toBeGreaterThan(40);
  });

  it('HTC is two clubs: Connecticut’s at the U16s, and California’s, each with its own hometown and page', () => {
    const row = (slug: string) => {
      const from = clubs.indexOf(`data-fest-club="${slug}"`);
      const to = clubs.indexOf('data-fest-club="', from + 1);
      return clubs.slice(from, to === -1 ? undefined : to);
    };
    for (const html of [row('htc-fhc'), htc]) {
      expect(textOf(html)).toContain('Madison, Conn.');
      expect(textOf(html)).not.toContain('San Diego');
      expect(clubLinks(html).map((l) => l.club)).toEqual(['htc-fhc']);
    }
    expect(textOf(row('htc-ca'))).toContain('San Diego');
    expect(clubLinks(row('htc-ca')).map((l) => l.club)).toEqual(['htc-ca']);
  });
});

describe('a club’s profile (hometown, a brief description and the club’s website)', () => {
  it('is on each of its team pages as on its own page', async () => {
    for (const html of [team, render(await NationalClubRoute(params({ club: 'sf-hawks' })))]) {
      const text = textOf(html);
      expect(text).toContain('San Francisco, Calif.');
      // The description is the registry's (national-clubs.json); the website is its page's on this site
      // (data/field-hockey/clubs.json).
      expect(text).toContain('A San Francisco youth club with fall, winter and spring seasons');
      expect(html).toMatch(/href="https:\/\/sfyouthfieldhockey\.com\/"[^>]*>Club website/);
    }
  });

  it('is not made up for a team of no club: its page names the team alone', () => {
    const page = TEAM_PAGES.get('adult-stars')!;
    expect(page).not.toContain('Club website');
    expect(page).not.toContain('Club Instagram');
  });
});

describe('a division without placement games', () => {
  it('says "Pool play only" in its header, and the hub’s division list links its pools where others link a bracket', () => {
    expect(stripTags(u16)).toContain('Pool play only');
    expect(stripTags(u19)).not.toContain('Pool play only');
    expect(u16).toContain('id="pools"');
    const list = hub.split('aria-labelledby="divisions"')[1]!.split('</section>')[0]!;
    const row = (short: string) => list.split('<li').find((li) => li.includes(`>${short}</a>`)) ?? '';
    for (const [short, slug] of [['U16', 'u16'], ['U14 Co-Ed', 'u14-coed'], ['Adult', 'adult']]) {
      expect(row(short), short).toMatch(new RegExp(`href="/tournaments/festival/2026/${slug}#pools"[^>]*>Pools<`));
      expect(row(short), short).not.toContain('#bracket');
    }
    expect(row('U19')).toMatch(/href="\/tournaments\/festival\/2026\/u19#bracket"[^>]*>Finals</);
    expect(row('U19')).not.toContain('#pools');
  });
});

describe('a pool table with a full tie', () => {
  // DESIGN §35.5: teams level on points, wins, goal difference and goals for share a rank (TourneyMachine lists them
  // alphabetically); the table prints it "=1", read as "tied 1".
  it('prints the shared rank as "=1", and a plain rank for a team alone at its place', () => {
    const base = poolTable(eventModel('festival'), FILE.divisions[0].pools[0].id);
    const pool = {
      ...base,
      rows: base.rows.map((r, i) => ({ ...r, rank: i < 2 ? 1 : i + 1, tied: i < 2 })),
    };
    const html = render(createElement(EventPoolTable, { pool }));
    const cells = [...html.matchAll(/<td class="sx-num sx-col-rank">(.*?)<\/td>/g)].map((m) => m[1]);
    const tied = '<span aria-hidden="true">=1</span><span class="sr-only"> tied 1</span>';
    expect(cells.slice(0, 3)).toEqual([tied, tied, '3']);
  });
});

describe('the schedule', () => {
  it('writes every game as a filterable row inside its slot and day', () => {
    expect(schedule.match(/data-fest-game="/g)?.length).toBe(FILE.games.length);
    expect(schedule.match(/data-fest-slot=""/g)?.length).toBe(new Set(FILE.games.map((g) => g.startUtc)).size);
    expect(schedule.match(/data-fest-day=""/g)?.length).toBe(3);
    // A pool game names both its teams for the filter.
    const pg = FILE.games.find((g) => g.kind === 'pool')!;
    const slugs = pg.sides.map((s) => FILE.teams.find((t) => t.id === s.teamId)!.slug).join(' ');
    expect(schedule).toContain(`data-fest-game="${slugs}"`);
  });
});

describe('the Clubs tab', () => {
  it('puts the California clubs first', () => {
    const text = stripTags(clubs);
    expect(text.indexOf('Northern California')).toBeGreaterThan(-1);
    expect(text.indexOf('Northern California')).toBeLessThan(text.indexOf('Southern California'));
    expect(text.indexOf('Southern California')).toBeLessThan(text.indexOf('Every other club'));
  });
});

describe('a team page', () => {
  it('marks its own row in the pool table, lights its division tab and has a Follow control', () => {
    expect(team).toContain('class="relative sx-self"');
    expect(team).toMatch(/<a class="sx-tab" aria-current="true" href="\/tournaments\/festival\/2026\/u16">/);
    expect(stripTags(team)).toContain('saved in this browser only');
  });

  // DESIGN §74.5: the pool table's record is the pool's games alone, the team's is every game it played.
  it('counts every game in the record, its final among them, a level one as a tie', () => {
    for (const t of FILE.teams) {
      const r = { w: 0, l: 0, t: 0 };
      for (const g of FILE.games) {
        const i = g.sides.findIndex((s) => s.teamId === t.id);
        if (i === -1) continue;
        const [own, other] = [g.score![i]!, g.score![1 - i]!];
        r[own > other ? 'w' : own < other ? 'l' : 't'] += 1;
      }
      expect(textOf(TEAM_PAGES.get(t.slug)!), t.slug).toContain(` Record ${r.w}-${r.l}-${r.t} · `);
    }
  });
});

describe('what a team page says is next', () => {
  /** The fact beside `label` in the page's summary list; null where it has none. */
  const fact = (html: string, label: string) => {
    const at = html.split('<dl')[1]!.split('</dl>')[0]!.split(`>${label}</dt>`)[1];
    return at === undefined ? null : textOf(at.split('</dd>')[0]!).trim();
  };
  const [beforeNit, afterNit] = ['2027-02-01', '2027-03-01'];
  const nitWords = (age: 'U16' | 'U19') => {
    const { start, end, place } = NITQ_SEASON.nit[age];
    return `National Indoor Tournament, ${dateSpan(start, end)}, ${place}`;
  };

  it('is its next game, by day, time, field and opponent, and nothing at all once the event is over', async () => {
    const thursday = FILE.games.find((g) => g.sides.some((s) => s.teamId === sfTeam.id))!;
    const opponent = FILE.teams.find((t) => t.id === thursday.sides.find((s) => s.teamId !== sfTeam.id)!.teamId)!.name;
    const field = FILE.fields.find((f) => f.id === thursday.fieldId)!.name;
    const before = await renderAt(AHEAD, () => TeamPage(params({ team: sfTeam.slug })));
    expect(fact(before, 'Next')).toMatch(new RegExp(`^Thu Nov 26, \\d+:\\d\\d [AP]M ET, ${field} v ${opponent}$`));
    for (const [slug, html] of TEAM_PAGES) expect(fact(html, 'Next'), slug).toBeNull();
  });

  it('is the final or placement game its place or a result will put it in, by the event’s own word for one', () => {
    const card = (key: 'festival' | 'winterescape', ahead: { placementAhead?: boolean; fedAhead?: string }) => {
      const m = eventModel(key);
      return { ...cardOf(m, m.file.teams[0]!.id), last: null, placementAhead: false, fedAhead: null, ...ahead };
    };
    expect(aheadWords(card('festival', { placementAhead: true }))).toBe('A Saturday final, set by its place in the pool');
    expect(aheadWords(card('winterescape', { placementAhead: true }))).toBe('A placement game, set by its place in the pool');
    expect(aheadWords(card('winterescape', { fedAhead: 'B1' }))).toBe('A placement game, set by its result in B1');
    expect(aheadWords(card('festival', {}))).toBe('No games on the schedule');
  });

  it('at a qualifier, says whether the team is through and how, and a team that is has the National Indoor Tournament next', async () => {
    const routes = festivalRoutes('nitq/collegeville');
    const { teams, divisions } = getFestival('nitq/collegeville');
    for (const d of divisions) {
      let through = 0;
      for (const t of teams.filter((x) => x.divisionKey === d.key)) {
        const html = render(await routes.Team(params({ team: t.slug })));
        const qualified = html.includes('data-nit-qualify="qualified"');
        if (qualified) through += 1;
        expect(fact(html, 'Qualifying'), t.slug).toMatch(qualified ? /^Qualified for the National Indoor Tournament · (1st in Pool [A-Z]|Won the 2nd v 3rd crossover, \d+–\d+ v .+)$/ : /^Did not qualify for the National Indoor Tournament · .+/);
        // Until its last day, by the day the files were read.
        const age = d.short as 'U16' | 'U19';
        const nitAhead = qualified && NITQ_SEASON.nit[age].end >= tournamentDataDay();
        expect(fact(html, 'Next'), t.slug).toBe(nitAhead ? nitWords(age) : null);
      }
      expect(through, d.short).toBe(12);
    }
  });

  it('is never a game of an event that is over', () => {
    const wrong: string[] = [];
    for (const { festivalKey } of liveEditions()) {
      const m = eventModel(festivalKey);
      if (m.file.games.some((g) => g.status !== 'final')) continue;
      for (const t of m.file.teams) {
        const card = cardOf(m, t.id);
        const none = card.last ? 'No more games on the schedule' : 'No games on the schedule';
        const nit = card.qualify?.state === 'qualified' ? nitWords(card.team.divisionShort.slice(0, 3) as 'U16' | 'U19') : none;
        const said = [aheadWords(card, beforeNit), aheadWords(card, afterNit)];
        const right = [nit, none];
        if (card.next !== null || said.join('|') !== right.join('|')) wrong.push(`${festivalKey} ${t.slug}: ${said.join('; ')}`);
      }
    }
    expect(wrong).toEqual([]);
  });
});

describe('the layout', () => {
  it('renders the marks stylesheet and its children', async () => {
    const html = render((await FestivalLayout({ children: createElement('p', null, 'child') })) as React.ReactElement);
    expect(html).toContain('@layer base{[data-fest-team]{--sx-fest-pin:none}');
    expect(html).toContain('<p>child</p>');
    // The way up (DESIGN §57.2): the tournaments index, then the series, before the page.
    expect(html).toMatch(/<nav aria-label="Breadcrumb"[^>]*>[\s\S]*href="\/tournaments"[\s\S]*href="\/tournaments\/festival"[\s\S]*<\/nav>[\s\S]*<p>child<\/p>/);
  });

  it('hides the tab bar and footer below the 48rem breakpoint (on a phone they read as the festival’s)', async () => {
    const html = render((await FestivalLayout({ children: null })) as React.ReactElement);
    expect(html).toContain('@media not all and (min-width:48rem){.sx-tabbar,.sx-foot{display:none}');
    expect(html).toContain('body{padding-bottom:calc(2rem + env(safe-area-inset-bottom))}');
  });
});
