/**
 * The Winter Escape pages (/tournaments/winter-escape/2027, app/tournaments/**, DESIGN §54, §57, §74), rendered on the
 * committed data: the same pages as the festival's (src/site/features/tournaments/event/pages/*), with the event's own
 * params, metadata, links, follow hooks and copy. Its Open division is pool play alone, with no pool winner named; its
 * 7v7 divisions have placement games, never "finals"; no points or tiebreak rule is claimed (the club packet states
 * none); and its California teams get the hub's California section.
 *
 * What a page says before the first game and once every game is final is held on two edited copies of the file, which
 * the model's getter gives the pages while `renderAt` renders them, so that it holds on every day of the event.
 */

import type { Metadata } from 'next';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import NationalClubRoute from '../../../../app/national-clubs/[club]/page';
import { placementSummary } from '../../../../src/site/features/tournaments/event/division-view';
import { buildEventModel } from '../../../../src/site/features/tournaments/event/model/build-model';
import { fedLabel, sidesOf } from '../../../../src/site/features/tournaments/event/model/sides';
import type { EventModel } from '../../../../src/site/features/tournaments/event/model/event-model';
import {
  finalLabel,
  placementGame,
} from '../../../../src/site/features/tournaments/event/model/placement-bracket';
import { gameRow } from '../../../../src/site/features/tournaments/event/model/game-rows';
import { placementPath } from '../../../../src/site/features/tournaments/event/model/placement-path';
import { teamCard } from '../../../../src/site/features/tournaments/event/model/team-card';
import { teamGame } from '../../../../src/site/features/tournaments/event/model/team-games';
import { EventNotice } from '../../../../src/site/features/home/EventNotice';
import { MORE_LINKS } from '../../../../src/site/shell/nav-links';
import { TournamentsIndexPage } from '../../../../src/site/features/tournaments/index/TournamentsPages';
import {
  festivalClubOfTeam,
  festivalClubs,
  festivalDivisionSlugs,
  festivalTeamSlugs,
  getFestival,
} from '../../../../src/store/tournaments/live-event-files';
import { hasNationalClubPage } from '../../../../src/store/tournaments/national-club-directory';
import { FESTIVAL_EVENTS, placementNouns } from '../../../../src/domain/tournaments/live-events';
import type { FestivalFile } from '../../../../src/domain/tournaments/event-file-schema';
import { stripTags } from '../../../support/html-text';
import { festivalRoutes, params } from '../../../support/tournament-routes';

/** An edited copy's model, given to every page in place of the committed file's while `renderAt` renders one. */
const given = vi.hoisted(() => ({ model: null as EventModel | null }));
vi.mock('../../../../src/site/features/tournaments/event/model/build-model', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../../../src/site/features/tournaments/event/model/build-model')>();
  return { ...real, eventModel: (key: Parameters<typeof real.eventModel>[0]) => given.model ?? real.eventModel(key) };
});

const FILE = getFestival('winterescape');
const EVENT = FESTIVAL_EVENTS.winterescape;
const R = festivalRoutes('winterescape');
const BASE = R.base;
const {
  Layout: WinterEscapeLayout,
  Division: DivisionPage,
  Team: TeamPage,
  hubMetadata,
  scheduleMetadata,
  clubsMetadata,
  divisionMetadata,
  divisionParams,
  teamMetadata,
  teamParams,
} = R;
const render = (node: React.ReactElement) => renderToStaticMarkup(node);
const words = (html: string) => stripTags(html).replace(/\s+/g, ' ');

const modelOf = (file: FestivalFile) =>
  buildEventModel(file, { clubs: festivalClubs('winterescape'), clubOfTeam: festivalClubOfTeam('winterescape') }, EVENT);
async function renderAt(model: EventModel, page: () => Promise<React.ReactElement>): Promise<string> {
  given.model = model;
  try {
    return render(await page());
  } finally {
    given.model = null;
  }
}

/** The file before the first game: none has a score, and no placement game has a team. */
function fileAhead(): FestivalFile {
  const file = structuredClone(FILE) as FestivalFile;
  for (const g of file.games) {
    g.status = 'scheduled';
    g.score = null;
    if (g.kind === 'placement') for (const side of g.sides) side.teamId = null;
  }
  return file;
}
/** The file with every game final: 2–1 to its first side, but each "1st v 1st" level. */
function fileOver(): FestivalFile {
  const file = fileAhead();
  const pools = new Map(file.divisions.flatMap((d) => d.pools).map((p) => [p.id, p.teamIds]));
  const byNumber = [...file.games].sort((a, b) => a.startUtc.localeCompare(b.startUtc));
  for (const g of byNumber) {
    for (const side of g.sides) {
      if (side.source) side.teamId = pools.get(side.source.poolId)![side.source.place - 1]!;
      if (side.from) {
        const fed = file.games.find((x) => x.divisionKey === g.divisionKey && x.number === side.from!.game)!;
        side.teamId = fed.sides[side.from.outcome === 'winner' ? 0 : 1]!.teamId;
      }
    }
    g.status = 'final';
    g.score = g.sides.every((side) => side.source?.place === 1) ? [1, 1] : [2, 1];
  }
  return file;
}
const AHEAD = modelOf(fileAhead());
const OVER = modelOf(fileOver());

const hub = render(await R.Hub());
const schedule = render(await R.Schedule());
const clubs = render(await R.Clubs());
const open = render(await DivisionPage(params({ division: 'open' })));
const u10 = render(await DivisionPage(params({ division: 'u10' })));
const u12 = render(await DivisionPage(params({ division: 'u12' })));
const u14 = render(await DivisionPage(params({ division: 'u14' })));
const openTeam = render(await TeamPage(params({ team: 'open-norcal-wolves' })));
const u10Team = render(await TeamPage(params({ team: 'u10-styx-10' })));
const PAGES = { hub, schedule, clubs, open, u10, u12, u14, openTeam, u10Team };
/** The pages whose words the event's state changes, before its first game and after its last. */
const statePages = async (m: EventModel) => ({
  hub: await renderAt(m, () => R.Hub()),
  u10: await renderAt(m, () => DivisionPage(params({ division: 'u10' }))),
  u12: await renderAt(m, () => DivisionPage(params({ division: 'u12' }))),
  u14: await renderAt(m, () => DivisionPage(params({ division: 'u14' }))),
  open: await renderAt(m, () => DivisionPage(params({ division: 'open' }))),
  u10Team: await renderAt(m, () => TeamPage(params({ team: 'u10-styx-10' }))),
  u12Team: await renderAt(m, () => TeamPage(params({ team: 'u12-premier' }))),
});
const ahead = await statePages(AHEAD);
const over = await statePages(OVER);
const EVERY_STATE = [
  ...Object.entries(PAGES),
  ...Object.entries(ahead).map(([name, html]) => [`${name}, ahead`, html] as const),
  ...Object.entries(over).map(([name, html]) => [`${name}, over`, html] as const),
];

/** The sections of a page by the id of their heading, in reading order; and one section's markup. */
const sections = (html: string) => [...html.matchAll(/<section aria-labelledby="([a-z0-9-]+)"/g)].map((x) => x[1]);
const sectionOf = (html: string, id: string) => {
  const from = html.indexOf(`<section aria-labelledby="${id}"`);
  expect(from, id).toBeGreaterThan(-1);
  const to = html.indexOf('<section aria-labelledby=', from + 1);
  return html.slice(from, to === -1 ? undefined : to);
};
const clubLinks = (html: string) => [...html.matchAll(/href="\/national-clubs\/([a-z0-9-]+)([^"]*)"/g)].map((x) => ({ club: x[1]!, anchor: x[2]! }));

describe('params', () => {
  it('prerenders every division and team of the event, and nothing else', () => {
    expect(divisionParams().map((p) => p.division)).toEqual(festivalDivisionSlugs('winterescape'));
    expect(teamParams().map((p) => p.team)).toEqual(festivalTeamSlugs('winterescape'));
    expect(teamParams().length).toBe(FILE.teams.length);
  });
});

describe('metadata', () => {
  const all: Array<[string, Promise<Metadata> | Metadata]> = [
    [BASE, hubMetadata()],
    [`${BASE}/schedule`, scheduleMetadata()],
    [`${BASE}/clubs`, clubsMetadata()],
    [`${BASE}/open`, divisionMetadata(params({ division: 'open' }))],
    [`${BASE}/u12`, divisionMetadata(params({ division: 'u12' }))],
    [`${BASE}/teams/open-norcal-wolves`, teamMetadata(params({ team: 'open-norcal-wolves' }))],
  ];

  it('every page: its title, an "Unofficial." description, its own canonical, and the root OG card', async () => {
    for (const [path, pending] of all) {
      const meta = await pending;
      expect(meta.title, path).toBeTruthy();
      expect(String(meta.title), path).not.toMatch(/National Hockey Festival|Shooting Star|Indoor/);
      expect(String(meta.description), path).toMatch(/Unofficial\.$/);
      expect(String(meta.description), path).not.toMatch(/finals|crossover/i);
      expect(meta.alternates?.canonical, path).toBe(path);
      expect(meta.openGraph?.url, path).toBe(path);
      expect(meta.openGraph?.images, path).toBeTruthy();
    }
    expect((await all[0][1]).title).toBe('NFHCA Winter Escape Showcase 2027');
  });

  it('says "placement games" only of a division that has them', async () => {
    expect(String((await all[3][1]).description)).not.toContain('placement games');
    expect(String((await all[4][1]).description)).toContain('placement games');
  });

  it('an unknown param gets a not-found title, not a throw', async () => {
    expect((await divisionMetadata(params({ division: 'nope' }))).title).toBe('Division not found');
    expect((await teamMetadata(params({ team: 'nope' }))).title).toBe('Team not found');
  });
});

describe('every page', () => {
  it('links only within /tournaments/winter-escape/2027 among the event pages', () => {
    expect(BASE).toBe('/tournaments/winter-escape/2027');
    for (const [name, html] of Object.entries(PAGES)) {
      expect(html, name).not.toMatch(/href="\/(?:tournaments\/)?(festival|shootingstar|nitq)/);
      expect(html, name).toContain(`href="${BASE}/schedule"`);
    }
  });

  // DESIGN §74.1.
  it('leads a club’s name to its one page, opened at this event, and none to a club page of the event’s own', () => {
    for (const [name, html] of EVERY_STATE) {
      expect(html, name).not.toMatch(/href="\/tournaments\/[^"/]+\/[^"/]+\/clubs\//);
      expect(html, name).not.toContain('href="/clubs/');
      for (const { club, anchor } of clubLinks(html)) {
        expect(hasNationalClubPage(club), `${name}: ${club}`).toBe(true);
        expect(anchor, `${name}: ${club}`).toBe('#winter-escape-2027');
      }
    }
    // On the Clubs tab each club the registry has, once; a club made from a team's name is plain text.
    const all = festivalClubs('winterescape');
    expect(clubs.match(/data-fest-club="/g)).toHaveLength(all.length);
    expect(clubLinks(clubs)).toHaveLength(all.filter((c) => c.curated).length);
  });

  it('calls the placement games placement games: no finals, no crossovers, no champion, no shoot-out', () => {
    for (const [name, html] of EVERY_STATE) {
      const text = words(html);
      // "final" is a game's status ("0 of 340 games final") and a pool's "final order"; a placement game is never one.
      expect(text, name).not.toMatch(/\bfinals\b|\bFinal:|\bcrossovers?\b/i);
      expect(text, name).not.toMatch(/champion|eliminat|shoot-out|head-to-head/i);
      expect(text, name).not.toMatch(/\bundefined\b|\bNaN\b/);
    }
    expect(placementNouns(EVENT)).toEqual({ many: 'placement games', title: 'Placement games', one: 'placement game' });
  });

  it('claims no points rule or tiebreak order: the packet states none', () => {
    for (const [name, html] of Object.entries(PAGES)) {
      expect(words(html), name).not.toMatch(/3 points|points for a win|goal difference, then|matches won/i);
    }
    expect(EVENT.tiebreak).toBe('points');
    for (const html of [open, u12]) {
      expect(words(html)).toContain('The event’s club packet gives no points or tiebreak order, so teams level on points share a rank (“=1”) here.');
      expect(html).toContain('teams level on points ranked equal');
    }
  });

  it('names every field by its letter and number', () => {
    const statuses = [...schedule.matchAll(/<div class="sx-game-status"><span>([^<]*)<\/span>/g)].map((x) => x[1]);
    expect(statuses.length).toBe(FILE.games.length);
    for (const s of statuses) expect(s).toMatch(/^Field [ABC]\d$/);
  });
});

describe('the hub', () => {
  it('ships a hidden "Your teams" card for every team, keyed off the event’s own <html> stamp', () => {
    expect(hub.match(/data-fest-card="/g)?.length).toBe(FILE.teams.length);
    expect(hub).toContain('html[data-wes-follow] [data-fest-empty]{display:none!important}');
    expect(hub).not.toMatch(/\[data-(fest|star|nitq)-follow/);
  });

  // DESIGN §74.6. The list of clubs is the Clubs tab's alone.
  it('leads with the reader’s teams and California’s while games are ahead, and with the age groups once none is', () => {
    expect(sections(ahead.hub)).toEqual(['your-teams', 'california', 'up-next', 'divisions', 'about']);
    expect(words(sectionOf(ahead.hub, 'divisions'))).toMatch(/^ ?Age groups U10 /);
    expect(words(ahead.hub)).toContain('Starts Fri Jan 15');
    expect(sections(over.hub)).toEqual(['divisions', 'california', 'your-teams', 'about']);
    expect(words(over.hub)).toContain('Final results');
  });

  it('names no 7v7 placement game as an age group’s final: the packet does not say which games decide the medals', () => {
    const divisions = words(sectionOf(over.hub, 'divisions'));
    expect(divisions).not.toMatch(/1st|2–1|1–1/);
    expect(divisions.match(/Pool play only\./g)).toHaveLength(1);
    expect(divisions).toMatch(/Pools — Open Pool play only\./);
  });

  it('has a California section: NorCal Impact’s Wolves in the north, HTC CA, Myto and RUSH Devils in the south', () => {
    const section = words(sectionOf(hub, 'california'));
    expect(section).toMatch(/Northern California 1 team NorCal Impact South Bay NorCal Wolves /);
    expect(section).toMatch(/Southern California 4 teams HTC CA/);
    for (const name of ['HTC CA 2', 'Myto', 'RUSH Devils']) expect(section).toContain(name);
    // HTC's East Coast teams are the Connecticut club's, not California's.
    expect(section).not.toContain('HTC East Coast');
    expect(clubLinks(sectionOf(hub, 'california')).map((l) => l.club)).toEqual(['norcal-impact', 'htc-ca', 'myto', 'rush-devils']);
  });

  it('leads each California club to a page that has this event, with the club’s teams here', async () => {
    for (const c of festivalClubs('winterescape').filter((x) => x.california)) {
      const [link] = clubLinks(clubs.slice(clubs.indexOf(`data-fest-club="${c.slug}"`)));
      const page = render(await NationalClubRoute(params({ club: link!.club })));
      expect(page.split('id="winter-escape-2027"'), c.slug).toHaveLength(2);
      for (const id of c.teamIds) {
        const { slug } = FILE.teams.find((t) => t.id === id)!;
        expect(page, slug).toContain(`href="${BASE}/teams/${slug}"`);
      }
    }
  });

  it('says whose event it is, what the divisions play, and that it has no live state', () => {
    const text = words(hub);
    expect(text).toContain('Every game is at the Boombah Sports Complex.');
    expect(text).toContain('Games last 55 minutes.');
    expect(text).toContain('The Open division is 11v11 for the classes of 2027 to 2030: five games for every team, and no pool winners are recognized.');
    expect(text).toContain('“will be awarded medals”');
    expect(text).toContain('Saturday’s 2 to 4 PM break');
    expect(text).toContain('only as to come or final');
    expect(hub).toContain(`href="${EVENT.rulesUrl}"`);
    expect(hub).toContain(`href="${EVENT.infoUrl}"`);
    expect(hub).toContain('href="https://performancesportevents.com/tournament/nfhca-winter-escape-showcase-2027/"');
  });

  it('lists the four divisions, the Open one last and without a placement link', () => {
    const open = FILE.divisions.find((d) => d.slug === 'open')!;
    const teams = FILE.teams.filter((t) => t.divisionKey === open.key).length;
    const games = FILE.games.filter((g) => g.divisionKey === open.key).length;
    const upTo = 'U10 7v7 .* Placement games — U10 U12 7v7 .* Placement games — U12 U14 7v7 .* Placement games — U14 ';
    const row = `Open 11v11 · ${teams} teams · ${open.pools.length} pools · `;
    expect(words(ahead.hub)).toMatch(new RegExp(`${upTo}${row}0 of ${games} games final Pools — Open`));
    expect(words(over.hub)).toMatch(new RegExp(`${upTo}${row}${games} games Pools — Open`));
  });
});

describe('the Open division', () => {
  it('is pool play only, says so, and names no pool winner', () => {
    const text = words(open);
    expect(text).toContain('Pool play only');
    expect(text).toContain(
      'No placement games in this division, and the showcase recognizes no pool winners in 11v11. Each team plays 5 games, all against teams of its own pool, so not every team of a pool meets.',
    );
    expect(open).not.toContain('id="bracket"');
    expect(text).not.toMatch(/pool winner is|wins the pool|won the pool/i);
  });

  it('a team page says its pool games are the whole schedule', () => {
    const text = words(openTeam);
    expect(text).toContain('Games 5 games');
    expect(text).toContain('No placement games for Pool A: its pool games are the whole schedule.');
  });
});

describe('the 7v7 divisions', () => {
  const m = AHEAD;
  const division = (slug: string) => FILE.divisions.find((d) => d.slug === slug)!;

  it('say in words which places meet, as TourneyMachine pairs them', () => {
    expect(placementSummary(m, division('u12'))).toBe(
      'After pool play, teams meet by pool place. Pool A: 1st v 4th and 2nd v 3rd. Pool B: 1st v 2nd and 3rd v 4th. Then B21 (winners of B1 and B2) and B22 (losers of B1 and B2). The event’s club packet says 7v7 “will be awarded medals”, and not which games decide them.',
    );
    expect(placementSummary(m, division('u14'))).toBe(
      'After pool play, teams meet by pool place. Pool B v Pool C: 1st v 1st, 2nd v 2nd, 3rd v 3rd, 4th v 4th and 5th v 5th. Pool A has no placement games. The event’s club packet says 7v7 “will be awarded medals”, and not which games decide them.',
    );
    expect(placementSummary(m, division('u10'))).toBe(
      'After pool play, teams meet by pool place. Pool A: 2nd v 3rd, 4th v 5th and 1st v U12 5th Place. TourneyMachine names the other side of P11 “U12 5th Place”, with no pool or team. The event’s club packet says 7v7 “will be awarded medals”, and not which games decide them.',
    );
    expect(words(u12)).toContain(placementSummary(m, division('u12')));
    expect(words(u10)).toContain(placementSummary(m, division('u10')));
  });

  it('draw the placement games, a fed side by the game that feeds it', () => {
    expect(u12).toContain('id="bracket"');
    const text = words(ahead.u12);
    expect(text).toContain('Placement games 6 games');
    expect(text).toContain('Winners of B1 and B2');
    expect(text).toContain('Winner of B1 To be decided');
    expect(text).toContain('Loser of B2 To be decided');
    expect(text).toContain('Pool A 1st To be decided');
    expect(fedLabel({ game: 'B1', outcome: 'winner' })).toBe('Winner of B1');
    expect(fedLabel({ game: 'B2', outcome: 'loser' })).toBe('Loser of B2');
  });

  it('label a placement game by what feeds it', () => {
    const game = (slug: string, number: string) => FILE.games.find((g) => g.divisionKey === division(slug).key && g.number === number)!;
    expect(finalLabel(game('u12', 'B1'), 'placement')).toBe('1st v 4th');
    expect(finalLabel(game('u12', 'B21'), 'placement')).toBe('Winners of B1 and B2');
    expect(finalLabel(game('u12', 'B22'), 'placement')).toBe('Losers of B1 and B2');
    expect(finalLabel(game('u10', 'P11'), 'placement')).toBe('1st v U12 5th Place');
  });

  it('a placement game level at the end shows its score and claims no shoot-out: the packet states no rule', () => {
    expect(EVENT.placementTie).toBe('unstated');
    const file = fileAhead();
    const u12 = division('u12');
    const b1 = file.games.find((g) => g.divisionKey === u12.key && g.number === 'B1')!;
    const [first, fourth] = [u12.pools[0].teamIds[0], u12.pools[0].teamIds[3]];
    b1.sides[0].teamId = first;
    b1.sides[1].teamId = fourth;
    b1.status = 'final';
    b1.score = [2, 2];
    const tied = modelOf(file);
    expect(sidesOf(tied, b1).map((side) => [side.score, side.result])).toEqual([['2', null], ['2', null]]);
    expect(gameRow(tied, b1).note).toBe('U12 · 1st v 4th · B1');
    expect(placementGame(tied, b1).note).toBeNull();
    const mine = teamGame(tied, b1, first);
    expect(mine.chip).toBe('T');
    expect(mine.note).toBe('1st v 4th · B1');
    // The game it feeds is not read ahead of TourneyMachine: its side stays "Winner of B1".
    const b21 = file.games.find((g) => g.divisionKey === u12.key && g.number === 'B21')!;
    expect(sidesOf(tied, b21)[0]).toMatchObject({ state: 'placeholder', team: null, name: 'Winner of B1' });
    for (const text of [gameRow(tied, b1).note, mine.note]) expect(text).not.toMatch(/shoot/i);
  });

  it('a U12 Pool A team’s path goes on to B21 or B22, and its schedule is not over between the two rounds', () => {
    const u12 = division('u12');
    const [first, fourth] = [u12.pools[0].teamIds[0], u12.pools[0].teamIds[3]];
    const then = (model: typeof m, id: string) => placementPath(model, id).entries.flatMap((e) => e.games).find((g) => g.number === 'B1')!.then;
    expect(then(m, first).map((fed) => [fed.number, fed.outcomeWords, fed.when, fed.field, fed.settled])).toEqual([
      ['B21', 'with a win', 'Sun Jan 17, 10:00 AM ET', 'Field C1', false],
      ['B22', 'with a loss', 'Sun Jan 17, 10:00 AM ET', 'Field C2', false],
    ]);
    expect(words(ahead.u12Team)).toContain(
      'Then B21 with a win (Sun Jan 17, 10:00 AM ET · Field C1) or B22 with a loss (Sun Jan 17, 10:00 AM ET · Field C2)',
    );
    expect(teamCard(m, first).fedAhead).toBeNull();

    // B1 is played, 3–1, and TourneyMachine has not named B21's or B22's teams yet.
    const file = fileAhead();
    const games = (number: string) => file.games.find((g) => g.divisionKey === u12.key && g.number === number)!;
    Object.assign(games('B1'), { status: 'final', score: [3, 1] });
    games('B1').sides[0].teamId = first;
    games('B1').sides[1].teamId = fourth;
    for (const g of file.games) if (g.kind === 'pool' && g.poolId === u12.pools[0].id) Object.assign(g, { status: 'final', score: [1, 0] });
    const built = () => modelOf(file);
    const between = built();
    for (const id of [first, fourth]) {
      expect(teamCard(between, id)).toMatchObject({ next: null, placementAhead: false, fedAhead: 'B1' });
      expect(then(between, id).map((fed) => fed.settled)).toEqual([false, false]);
    }
    // No side of B21 is read ahead from B1's score.
    expect(sidesOf(between, games('B21'))[0]).toMatchObject({ state: 'placeholder', team: null, name: 'Winner of B1' });

    // TourneyMachine names the winner in B21: that is its next game, and the path says so.
    games('B21').sides[0].teamId = first;
    const named = built();
    expect(teamCard(named, first)).toMatchObject({ fedAhead: null });
    expect(teamCard(named, first).next?.number).toBe('B21');
    expect(then(named, first).map((fed) => [fed.number, fed.settled])).toEqual([['B21', true], ['B22', false]]);
    // The loser's game is still unnamed: B22 is ahead of it.
    expect(teamCard(named, fourth)).toMatchObject({ next: null, fedAhead: 'B1' });
  });

  it('a team page says which placement game each place in its pool plays', () => {
    const text = words(ahead.u10Team);
    expect(text).toContain('Pool A’s final order decides which of these STYX 10 plays.');
    expect(text).toContain('If 1st in Pool A: plays U12 5th Place');
    expect(text).toContain('If 2nd in Pool A: plays Pool A 3rd');
    expect(text).toContain('If 5th in Pool A: plays Pool A 4th');
    expect(text).toContain('B2 in the placement games');
  });
});

describe('the layout, the notice and the menu', () => {
  it('ships the follow stylesheet keyed off data-wes-follow', async () => {
    const html = render((await WinterEscapeLayout({ children: createElement('main') })) as React.ReactElement);
    expect(html).toContain('[data-wes-follow~=');
    expect(html).not.toMatch(/\[data-(fest|star|nitq)-follow/);
    // It leads up to the series and /tournaments (DESIGN §57).
    expect(html).toMatch(/<nav aria-label="Breadcrumb"[^>]*>.*href="\/tournaments"/);
    expect(html).toContain('href="/tournaments/winter-escape"');
  });

  it('the home notice links the hub under its own hook, and promises no brackets', () => {
    const html = render(createElement(EventNotice, { event: 'winterescape', now: '2027-01-15T15:00:00Z' }));
    expect(html).toContain('data-wes-notice');
    expect(html).toContain(`href="${BASE}"`);
    expect(words(html)).toContain('NFHCA Winter Escape Showcase Sanford, Fla. · Jan 15–17 Results and pool tables');
    expect(render(createElement(EventNotice, { event: 'winterescape', now: '2026-12-20T15:00:00Z' }))).toBe('');
  });

  it('the More sheet keeps its way in: the Tournaments row, whose index links the hub', () => {
    expect(MORE_LINKS).toContainEqual({ href: '/tournaments', label: 'Tournaments' });
    expect(MORE_LINKS.map((l) => l.href)).not.toContain('/winterescape');
    expect(render(createElement(TournamentsIndexPage))).toContain(`href="${BASE}"`);
  });
});

/**
 * What the copy says of the event, held against the data here (ci) and not in tests/data/winterescape-file.test.ts
 * (which every refresh runs): a pairing redrawn or a sixth game added must not stop the scores updating, but should
 * fail ci so the copy is fixed. The refresh job runs these two describes as a warning (its "Copy check" step).
 */
describe('the event as the copy describes it', () => {
  const open = FILE.divisions.find((d) => d.slug === 'open')!;

  it('gives every Open team five games, all pool games inside its own pool', () => {
    const games = FILE.games.filter((g) => g.divisionKey === open.key);
    expect(games.every((g) => g.kind === 'pool')).toBe(true);
    const count = new Map<string, number>();
    for (const g of games) for (const s of g.sides) count.set(s.teamId!, (count.get(s.teamId!) ?? 0) + 1);
    expect(count.size).toBe(FILE.teams.filter((t) => t.divisionKey === open.key).length);
    expect([...new Set(count.values())]).toEqual([5]);
  });

  it('plays every game at one venue, on fields A1 to C4, in hourly slots of 55 minutes', () => {
    expect(FILE.tournament.venues).toBeUndefined();
    expect(FILE.fields.map((f) => f.name).join(' ')).toMatch(/^Field A1 .* Field C4$/);
    for (const g of FILE.games) expect(g.start.slice(14), g.number).toBe('00:00');
    expect(EVENT.statedGameMinutes).toBe(55);
  });

  it('has placement games in the 7v7 divisions alone, none between named teams of two pools', () => {
    expect(new Set(FILE.games.filter((g) => g.kind === 'placement').map((g) => g.divisionKey))).toEqual(
      new Set(FILE.divisions.filter((d) => d.format === '7v7').map((d) => d.key)),
    );
    expect(FILE.games.every((g) => g.kind !== 'crossover')).toBe(true);
  });

  it('lists no Open game in Saturday’s 2 to 4 PM showcase break', () => {
    const inBreak = FILE.games.filter((g) => /^2027-01-16T1[45]:/.test(g.start));
    expect(inBreak.every((g) => g.divisionKey !== open.key)).toBe(true);
  });
});

/** The names the pages print (ci, and the refresh's warning), as TourneyMachine and the organizers published them. */
describe('the event’s names as published on 2026-12-20', () => {
  it('is NFHCA Winter Escape 2027, Jan 15–17, at the Boombah Sports Complex in Sanford, Fla.', () => {
    const t = FILE.tournament;
    expect([t.id, t.name, t.startDate, t.endDate, t.timeZone, t.utcOffset]).toEqual([
      EVENT.tournamentId,
      'NFHCA Winter Escape 2027',
      '2027-01-15',
      '2027-01-17',
      'America/New_York',
      '-05:00',
    ]);
    expect([t.venue.name, t.venue.city, t.venue.state]).toEqual(['Boombah Sports Complex', 'Sanford', 'FL']);
    expect(words(hub)).toContain('Sanford, Fla.');
  });

  it('has the U10, U12 and U14 7v7 divisions, then the Open division', () => {
    expect(FILE.divisions.map((d) => [d.slug, d.name, d.short, d.format])).toEqual([
      ['u10', 'U10 7v7 Division', 'U10', '7v7'],
      ['u12', 'U12 7v7 Division', 'U12', '7v7'],
      ['u14', 'U14 7v7 Division', 'U14', '7v7'],
      ['open', 'OPEN Division', 'Open', '11v11'],
    ]);
  });

  it('lists the five California teams in the Open division, under four California clubs', () => {
    for (const slug of ['open-htc-ca', 'open-htc-ca-2', 'open-myto', 'open-norcal-wolves', 'open-rush-devils'])
      expect(
        FILE.teams.some((t) => t.slug === slug),
        slug,
      ).toBe(true);
    expect(
      festivalClubs('winterescape')
        .filter((c) => c.california)
        .map((c) => c.slug),
    ).toEqual(['htc-ca', 'myto', 'norcal-wolves', 'rush-devils']);
    const row = clubs.split('data-fest-club="').find((r) => r.startsWith('htc-ca"'))!;
    expect(words(row)).toContain('HTC CA 2');
  });

  it('has no stand-in entry among its teams', () => {
    for (const t of FILE.teams) expect(t.name).not.toMatch(/\bPlace\*?$/);
  });
});
