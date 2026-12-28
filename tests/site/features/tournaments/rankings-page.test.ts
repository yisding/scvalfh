/**
 * /rankings (app/rankings, DESIGN §78) as the server writes it from the committed file: a row a club, in the Overall
 * order, each club's link to a page there is, the parts the browser's code looks for, no person's name, the ways in, and
 * no page in another sport's build or without the file. The words of a row are rankings-view.test.ts's.
 */

import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import ClubsIndexRoute from '../../../../app/clubs/page';
import NationalIndexRoute from '../../../../app/national-clubs/page';
import RankingsRoute, { generateMetadata } from '../../../../app/rankings/page';
import sitemap from '../../../../app/sitemap';
import TournamentsRoute from '../../../../app/tournaments/page';
import { MAP_STATES, US_STATES } from '../../../../src/site/features/tournaments/rankings/us-states';
import { FOOTER_LINKS, MORE_LINKS, TOP_LINKS } from '../../../../src/site/shell/nav-links';
import { getClubRankings } from '../../../../src/store/tournaments/club-rankings';
import { clubPagePath, hasNationalClubPage } from '../../../../src/store/tournaments/national-club-directory';
import { nationalArchive } from '../../../../src/store/tournaments/national-club-archive';
import { getNationalClubs } from '../../../../src/store/tournaments/national-clubs';
import { REPO } from '../../../support/helpers';
import { decodeEntities, textOf } from '../../../support/html-text';

const render = (node: React.ReactElement) => renderToStaticMarkup(node);
const file = getClubRankings()!;
const html = render(createElement(RankingsRoute));

/** The page's clubs, as its rows and dots number them. */
const clubs = [...file.clubs, ...file.waiting];
/** The rows as written, by club, in the page's order. */
const every = [...html.matchAll(/<li id="c-([^"]+)" data-c="(\d+)"([^>]*)>([^]*?)<\/details>/g)].map((m) => ({
  slug: m[1]!,
  index: Number(m[2]),
  unplaced: m[3]!.includes('data-un'),
  waiting: m[3]!.includes('data-wait'),
  html: m[4]!,
}));
const rows = every.filter((r) => !r.waiting);
const waiting = every.filter((r) => r.waiting);
const summary = (r: { html: string }) => textOf(/<summary[^]*?<\/summary>/.exec(r.html)![0]).replace(/\s+/g, ' ').trim();
/** An element of the browser's contract, to the first close of its tag. */
const part = (name: string, tag = '[a-z]+') => new RegExp(`<(${tag})\\b[^>]*data-rk="${name}"[^>]*>([^]*?)</\\1>`).exec(html)?.[0];

describe('the list', () => {
  it('has a row for each club of the file: those with an overall place in order, then the rest', () => {
    expect(rows.map((r) => r.slug).sort()).toEqual(file.clubs.map((c) => c.slug).sort());
    const placed = rows.filter((r) => !r.unplaced);
    expect(placed).toHaveLength(file.counts.overall);
    expect(placed.map((r) => file.clubs[r.index]!.views.overall!.rank)).toEqual(placed.map((_, i) => i + 1));
    expect(rows.slice(0, placed.length)).toEqual(placed);
    for (const r of rows) {
      expect(file.clubs[r.index]!.slug).toBe(r.slug);
      expect(summary(r), r.slug).toContain(file.clubs[r.index]!.name);
    }
    expect(textOf(html)).toContain(`${file.clubs.length - file.counts.overall} clubs with no overall place yet`);
  });

  it('opens on a club’s place in every view', () => {
    for (const r of rows) {
      const c = file.clubs[r.index]!;
      const lines = [...r.html.matchAll(/<tr data-v="(\w+)"[^>]*>([^]*?)<\/tr>/g)];
      expect(lines.map((m) => m[1]), r.slug).toEqual(['overall', 'hs', 'u14', 'u16', 'u19']);
      for (const [, view, cells] of lines) {
        const s = c.views[view as 'overall'];
        const [rank, likely, goals, last] = [...cells!.matchAll(/<td>([^<]*)<\/td>/g)].map((m) => m[1]);
        // An empty cell is the no-value dash, written by the stylesheet.
        expect(rank, `${r.slug} ${view}`).toBe(s ? String(s.rank) : '');
        expect(likely, `${r.slug} ${view}`).toBe(s ? (s.range[0] === s.range[1] ? `${s.range[0]}` : s.range.join('–')) : '');
        // Goals are an age group's alone.
        expect(goals === '', `${r.slug} ${view}`).toBe(!s || view === 'overall' || view === 'hs');
        expect(last, `${r.slug} ${view}`).toBe(String(c.last[view as 'overall'] ?? ''));
      }
    }
  });

  it('has every club ranked last season and not yet in this one after them, by last season’s place, with no number of this season’s', () => {
    expect(waiting.map((r) => r.slug)).toEqual(file.waiting.map((c) => c.slug));
    expect(every).toEqual([...rows, ...waiting]);
    expect(textOf(html).includes('Ranked last season, not yet this season')).toBe(waiting.length > 0);
    for (const r of waiting) {
      const c = file.waiting[r.index - file.clubs.length]!;
      expect(r.unplaced, r.slug).toBe(true);
      expect(r.html, r.slug).toMatch(/^<details name="club"><summary class="sx-rk-row"><span class="sx-rk-no"><span><\/span>/);
      expect(summary(r), r.slug).toContain(`${c.name} ${c.place} `);
      expect(summary(r), r.slug).toMatch(/ \d+(st|nd|rd|th)( at U-1[469])? last season$/);
      // Last season's places alone, and no table for one: the line above it says that one.
      const lines = [...r.html.matchAll(/<tr data-v="(\w+)"[^>]*>([^]*?)<\/tr>/g)];
      const had = (['overall', 'hs', 'u14', 'u16', 'u19'] as const).flatMap((view) => (c.last[view] ? [[view, String(c.last[view])]] : []));
      expect(lines.map(([, view, cells]) => [view, ...[...cells!.matchAll(/<td>([^<]*)<\/td>/g)].map((m) => m[1])]), r.slug).toEqual(had.length > 1 ? had : []);
      expect(r.html.includes('<table>'), r.slug).toBe(had.length > 1);
      expect(textOf(r.html), r.slug).toContain('Not ranked yet this season: ');
    }
  });

  it('links each club to the page it has, a joint squad to its clubs’ too, and one without a page to none', () => {
    for (const r of every) {
      // A waiting club's next tournament is the club page's, tested there.
      const links = [...r.html.replace(/<p>Next: [^]*?<\/p>/, '').matchAll(/<a [^>]*href="([^"]+)"/g)].map((m) => m[1]!);
      const { near } = clubs[r.index]!;
      expect(!near || r.html.includes('Nearest in the list: '), r.slug).toBe(true);
      const { clubs: registry } = getNationalClubs();
      const members = registry.find((c) => c.slug === r.slug)!.joint?.members ?? [];
      const linked = (slugs: readonly string[]) => slugs.flatMap((slug) => (hasNationalClubPage(slug) ? [clubPagePath(slug)] : []));
      const apart = registry.filter((c) => c.joint?.together === false && c.joint.members.includes(r.slug) && clubs.some((x) => x.slug === c.slug)).map((c) => `#c-${c.slug}`);
      expect(links, r.slug).toEqual([...linked(members), ...apart, ...linked([r.slug]), ...(near ? [`#c-${near.slug}`] : [])]);
    }
  });

  it('has RUSH Devils, RUSH and VCRD once each, RUSH Devils first of California’s waiting clubs, and each leading to the others (§52.2)', () => {
    const rowOf = (slug: string) => every.find((r) => r.slug === slug)!;
    const textIn = (slug: string) => textOf(rowOf(slug).html).replace(/\s+/g, ' ');
    expect(every.filter((r) => /\b(rush|vcrd)\b/.test(r.slug)).map((r) => r.slug).sort()).toEqual(['rush', 'rush-devils', 'vcrd']);
    expect(textIn('rush-devils')).toContain('RUSH Devils is the joint squad of RUSH and VCRD , whose own games do not count here.');
    for (const [slug, other] of [['rush', 'VCRD'], ['vcrd', 'RUSH']] as const) {
      expect(textIn(slug)).toContain(`Its teams with ${other} play as RUSH Devils , ranked apart.`);
      expect(rowOf(slug).html).toContain('href="#c-rush-devils" data-near="rush-devils"');
    }
    // A mark on the map for each, and none for a second town.
    for (const slug of ['rush', 'rush-devils', 'vcrd']) {
      const at = clubs.findIndex((c) => c.slug === slug);
      expect(html, slug).toMatch(new RegExp(`<circle data-i="${at}" `));
      expect(html, slug).not.toMatch(new RegExp(`<circle data-also="${at}" `));
    }
    if (clubs.findIndex((c) => c.slug === 'rush-devils') >= file.clubs.length) expect(file.waiting.find((c) => c.state === 'CA')!.slug).toBe('rush-devils');
  });

  it('has Alpha, Empower and Alpha/Empower once each, in the one town each is in, and each leading to the others (§52.2)', () => {
    const rowOf = (slug: string) => every.find((r) => r.slug === slug)!;
    const textIn = (slug: string) => textOf(rowOf(slug).html).replace(/\s+/g, ' ');
    expect(every.filter((r) => /^(alpha|empower)/.test(r.slug)).map((r) => r.slug).sort()).toEqual(['alpha-empower', 'alpha-hockey', 'empower-fha']);
    expect(textIn('alpha-empower')).toContain('Alpha/Empower is the joint squad of Alpha Hockey and Empower Field Hockey , whose own games do not count here.');
    for (const [slug, other] of [['alpha-hockey', 'Empower Field Hockey'], ['empower-fha', 'Alpha Hockey']] as const) {
      expect(textIn(slug)).toContain(`Its teams with ${other} play as Alpha/Empower , ranked apart.`);
      expect(rowOf(slug).html).toContain('href="#c-alpha-empower" data-near="alpha-empower"');
    }
    expect(html).not.toContain('data-also=');
    expect(textOf(html)).not.toContain('A joint squad has one in its second town too.');
  });

  it('says what the list holds where a search finds nothing', () => {
    expect(part('none', 'p')).toContain('hidden=""');
    expect(textOf(part('none', 'p')!)).toContain(`A club is listed once it has played ${file.minGames} games at one age group, this season or last.`);
  });
});

describe('the page', () => {
  it('has one h1, and an h2 for the clubs without a place, for those not yet in this season and for how to read it', () => {
    expect([...html.matchAll(/<h([1-6])[^>]*>/g)].map((m) => m[1])).toEqual(['1', '2', '2', '2']);
    expect(textOf(html)).toContain('Club rankings');
    expect(html.indexOf('id="how-to-read"')).toBeGreaterThan(html.lastIndexOf('</details>'));
    // A hundred and more rows down: the title has a link there.
    expect(html.indexOf('href="#how-to-read"')).toBeLessThan(html.indexOf('data-rk="tabs"'));
    expect(html.indexOf('href="#how-to-read"')).toBeGreaterThan(html.indexOf('<h1'));
  });

  it('is provisional while no championship has been played', () => {
    const text = textOf(html);
    expect(text.includes('Provisional: no championship has been played yet.')).toBe(!file.championships);
    expect(text.includes(' overall so far, most likely ')).toBe(!file.championships);
    expect(text).toContain('not USA Field Hockey’s rankings');
    expect(generateMetadata()).toMatchObject({ title: 'Club rankings', alternates: { canonical: '/rankings' } });
    expect(generateMetadata().description).toMatch(new RegExp(`^Where ${file.clubs.length} girls’ .* Unofficial\\.$`));
  });

  it('draws every state and the south of Canada from the map’s file, and a dot for each club with a spot', () => {
    const shapes = new Set([...readFileSync(path.join(REPO, 'public/maps/us-states.svg'), 'utf8').matchAll(/ id="([A-Z]{2})"/g)].map((m) => m[1]!));
    const drawn = [...html.matchAll(/<use data-s="([A-Z]{2})" href="\/maps\/us-states\.svg#([A-Z]{2})"/g)];
    expect(drawn.map((m) => m[1])).toEqual(drawn.map((m) => m[2]));
    expect(new Set(drawn.map((m) => m[1]))).toEqual(shapes);
    expect([...shapes].sort()).toEqual(Object.keys(MAP_STATES).sort());
    expect([Object.keys(US_STATES).length, shapes.size]).toEqual([51, 60]);
    const dots = [...html.matchAll(/<circle data-i="(\d+)" cx="([\d.]+)" cy="([\d.]+)"/g)];
    expect(dots.map((m) => Number(m[1])).sort((a, b) => a - b)).toEqual(clubs.flatMap((c, i) => (c.at ? [i] : [])));
    for (const [, i, x, y] of dots) expect([Number(x), Number(y)]).toEqual(clubs[Number(i)]!.at);
    const others = [...html.matchAll(/<circle data-also="(\d+)" cx="([\d.]+)" cy="([\d.]+)"/g)].map(([, i, x, y]) => [Number(i), Number(x), Number(y)]);
    expect(others.sort((a, b) => a[0]! - b[0]!)).toEqual(clubs.flatMap((c, i) => (c.also ?? []).map((spot) => [i, ...spot.at])));
  });

  it('has a state to choose for each state of a club, with the number of rows it has: California first, and Canada’s provinces last', () => {
    const options = [...part('state', 'select')!.matchAll(/<option value="([A-Z]*)"[^>]*>([^<]*)<\/option>/g)].map((m) => [m[1]!, decodeEntities(m[2]!)]);
    const states = clubs.flatMap((c) => c.state ?? []);
    expect(options.slice(0, 2).map((o) => o[0])).toEqual(['', 'CA']);
    expect(options.slice(1).map((o) => o[0]).sort()).toEqual([...new Set(states)].sort());
    for (const [code, label] of options.slice(1)) expect(label).toBe(`${MAP_STATES[code!]!.name} (${states.filter((s) => s === code).length})`);
    expect(options[0]![1]).toBe('US and Canada');
    const names = options.slice(2).map(([code, name]) => `${code! in US_STATES ? 1 : 2} ${name}`);
    expect(names).toEqual([...names].sort());
  });

  it('has each part the browser’s code looks for, once, and what needs that code hidden without it', () => {
    const root = path.join(REPO, 'src/site/features/tournaments/rankings');
    const wanted = new Set<string>(['root']);
    for (const f of readdirSync(root)) {
      if (!/^(rankings-list|rankings-map)\.ts$/.test(f)) continue;
      const code = readFileSync(path.join(root, f), 'utf8');
      for (const m of code.matchAll(/\bpart(?:<[^>]*>)?\('(\w+)'\)/g)) wanted.add(m[1]!);
    }
    expect(wanted.size).toBeGreaterThan(8);
    for (const name of wanted) expect(html.split(`data-rk="${name}"`), name).toHaveLength(2);
    for (const name of ['tabs', 'tools', 'findbtn', 'over', 'say', 'tally']) expect(new RegExp(`<[^>]*data-rk="${name}"[^>]*>`).exec(html)![0], name).toContain('sx-js-only');
  });

  it('has in each row what the browser’s code writes to, once', () => {
    const count = (of: string, what: RegExp) => [...of.matchAll(what)].length;
    for (const r of every) {
      // The row's own element, its `details` and its `summary` are read as each other's first child.
      expect(r.html, r.slug).toMatch(/^<details name="club"><summary class="sx-rk-row">/);
      // The rank's two halves, the labels, the sentence and the figures.
      expect(r.html, r.slug).toMatch(/<span class="sx-rk-no"><span>[^<]*<\/span>\s*<small[^>]*>[^<]*<\/small><\/span>/);
      for (const name of ['sx-rk-no', 'sx-rk-tg', 'sx-rk-co', 'sx-rk-st']) expect(count(r.html, new RegExp(`class="${name}"`, 'g')), `${r.slug} ${name}`).toBe(1);
      expect(count(r.html, /data-say=""/g), r.slug).toBe(1);
      // Where the club stands: the line in two parts, that a change of age group writes anew.
      if (!r.waiting) expect(r.html, r.slug).toMatch(/<p class="sx-rk-st"><b>[^<]*<\/b>\s*<span>[^<]*<\/span><\/p>/);
    }
    const tally = part('tally', 'div')!;
    const buttons = [...tally.matchAll(/<button[^>]* data-s="([A-Z]{2})"[^>]*>([^]*?)<\/button>/g)];
    expect(buttons.map((m) => m[1])).toContain('CA');
    for (const [, code, inside] of buttons) expect([count(inside!, /data-t=""/g), count(inside!, /data-n=""/g)], code).toEqual([1, 1]);
  });

  it('names no player, and gives no address or number to reach anyone by', () => {
    // Every name a roster here prints: the archive's (DESIGN §45), the high school rosters' and the clubs' own.
    const names = new Set<string>();
    for (const e of nationalArchive()) for (const d of e.divisions) for (const r of d.rosters ?? []) for (const p of r.players) names.add(p.name);
    for (const f of ['rosters.json', 'jv-rosters.json', 'club-rosters.json']) {
      const rosters = JSON.parse(readFileSync(path.join(REPO, 'data/field-hockey', f), 'utf8')) as {
        teams: Array<{ players?: Array<{ firstName?: string; lastName?: string }> }>;
      };
      for (const t of rosters.teams) for (const p of t.players ?? []) names.add(`${p.firstName ?? ''} ${p.lastName ?? ''}`.trim());
    }
    const full = [...names].filter((n) => /\S+\s+\S+/.test(n)).map((n) => n.toLowerCase());
    expect(full.length).toBeGreaterThan(1000);
    // The whole markup, and the file, from which the page hands the browser its clubs.
    const all = `${decodeEntities(html)} ${JSON.stringify(file)}`;
    expect(full.filter((n) => all.toLowerCase().includes(n))).toEqual([]);
    expect(all).not.toMatch(/[\w.+-]+@[\w-]+\.\w/);
    expect(all).not.toMatch(/\(?\b\d{3}\)?[-. ]\d{3}[-. ]\d{4}\b/);
  });
});

describe('the ways in', () => {
  it('are the More sheet and the footer, straight after Clubs, and not the header', () => {
    for (const links of [MORE_LINKS, FOOTER_LINKS]) {
      const i = links.findIndex((l) => l.href === '/clubs');
      expect(links[i + 1]).toEqual({ href: '/rankings', label: 'Club rankings' });
      expect(links.filter((l) => l.href === '/rankings')).toHaveLength(1);
    }
    expect(TOP_LINKS.map((l) => l.href)).not.toContain('/rankings');
  });

  it('are a line of text on both lists of clubs and on the tournaments’ index', () => {
    for (const route of [ClubsIndexRoute, NationalIndexRoute, TournamentsRoute]) {
      const found = [...render(createElement(route)).matchAll(/<a [^>]*href="\/rankings"[^>]*>([^<]*)<\/a>/g)].map((m) => m[1]);
      expect(found).toEqual(['Club rankings and map']);
    }
  });

  it('are the sitemap, which has the last day of play counted', async () => {
    const entries = (await sitemap()).filter((e) => new URL(e.url).pathname === '/rankings');
    expect(entries).toHaveLength(1);
    expect(entries[0]!.lastModified).toEqual(new Date(file.asOf));
  });
});

describe('a joint squad that is one with its clubs (`joint.together`, §52.2), which none is now', () => {
  const STORES = ['../../../../src/store/tournaments/club-rankings', '../../../../src/store/tournaments/national-clubs'] as const;
  afterEach(() => {
    for (const store of STORES) vi.doUnmock(store);
    vi.resetModules();
  });

  it('has one row and a dot in each of its towns, and says whose squad it is', async () => {
    const MEMBERS = ['alpha-hockey', 'empower-fha'];
    const { place, at } = clubs.find((c) => c.slug === 'empower-fha')!;
    const kept = <T extends (typeof clubs)[number]>(list: readonly T[]): T[] =>
      list
        .filter((c) => !MEMBERS.includes(c.slug))
        .map((c) => ({
          ...c,
          near: c.near && MEMBERS.includes(c.near.slug) ? null : c.near,
          ...(c.slug === 'alpha-empower' ? { also: [{ slug: 'empower-fha', name: 'Empower', place, at: at! }] } : {}),
        }));
    const registry = getNationalClubs();
    const joined = { ...registry, clubs: registry.clubs.map((c) => (c.slug === 'alpha-empower' ? { ...c, joint: { ...c.joint!, together: true } } : c)) };
    vi.resetModules();
    vi.doMock(STORES[0], () => ({ getClubRankings: () => ({ ...file, clubs: kept(file.clubs), waiting: kept(file.waiting) }) }));
    vi.doMock(STORES[1], () => ({ getNationalClubs: () => joined }));
    const { RankingsPage } = await import('../../../../src/site/features/tournaments/rankings/RankingsPage');
    const made = render(createElement(RankingsPage));
    const [, i, row] = /<li id="c-alpha-empower" data-c="(\d+)"[^>]*>([^]*?)<\/details>/.exec(made)!;
    expect(textOf(row!).replace(/\s+/g, ' ')).toContain('Alpha/Empower is the joint squad of Alpha Hockey and Empower Field Hockey .');
    expect(row).not.toContain('do not count here');
    expect([...made.matchAll(/<circle data-also="(\d+)" cx="([\d.]+)" cy="([\d.]+)"/g)].map((m) => m.slice(1))).toEqual([[i, ...at!.map(String)]]);
    expect(textOf(made)).toContain('A joint squad has one in its second town too.');
    expect(textOf(made)).not.toContain('play as Alpha/Empower');
  });
});

describe('a build without the page', () => {
  afterEach(() => {
    vi.doUnmock('../../../../src/store/tournaments/club-rankings');
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  const pageNow = () => import('../../../../src/site/features/tournaments/rankings/RankingsPage');

  it('is a 404 where the store has no file, as on the Worker', async () => {
    vi.resetModules();
    vi.doMock('../../../../src/store/tournaments/club-rankings', () => ({ getClubRankings: () => null }));
    const { RankingsPage, rankingsMetadata } = await pageNow();
    expect(rankingsMetadata()).toEqual({ title: 'Page not found' });
    expect(() => render(createElement(RankingsPage))).toThrow(/404/);
  });

  it('is a 404 in every other sport’s build, which reads nothing and links to none', async () => {
    for (const sport of ['soccer', 'basketball', 'volleyball', 'val-soccer']) {
      vi.stubEnv('SCVAL_SPORT', sport);
      vi.resetModules();
      const store = await import('../../../../src/store/tournaments/club-rankings');
      const { RankingsPage, rankingsMetadata } = await pageNow();
      const { rankingEntries } = await import('../../../../src/site/shell/sitemap/tournament-entries');
      const { RankingsLink } = await import('../../../../src/site/features/tournaments/RankingsLink');
      const nav = await import('../../../../src/site/shell/nav-links');
      expect(store.getClubRankings(), sport).toBeNull();
      expect(rankingsMetadata(), sport).toEqual({ title: 'Page not found' });
      expect(() => render(createElement(RankingsPage)), sport).toThrow(/404/);
      expect(rankingEntries(), sport).toEqual([]);
      expect(render(createElement(RankingsLink)), sport).toBe('');
      for (const links of [nav.MORE_LINKS, nav.FOOTER_LINKS, nav.TOP_LINKS]) expect(links.some((l) => l.href === '/rankings'), sport).toBe(false);
    }
  }, 120_000);
});
