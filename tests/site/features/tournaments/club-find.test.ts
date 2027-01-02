/**
 * Finding a club on /national-clubs (src/site/features/tournaments/clubs/club-find.ts and FindClub.tsx, DESIGN §74.3):
 * the matching rule, then the rule over the committed list as the box reads it, each row's own text and the words its
 * `data-club-row` adds, and over California's clubs, which the box has (§75.3). A club is found by its name, its town,
 * and every name its teams play under that the registry knows. The team search on /teams leads here with its query, in
 * field hockey's build alone.
 */

import { createElement, isValidElement, type ReactElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import NationalIndexRoute from '../../../../app/national-clubs/page';
import FindClub from '../../../../src/site/features/tournaments/clubs/FindClub';
import { clubWords, findsClub, otherNameWords } from '../../../../src/site/features/tournaments/clubs/club-find';
import type { NationalIndexView } from '../../../../src/site/features/tournaments/clubs/national-index-view';
import { NationalClubsIndexPage } from '../../../../src/site/features/tournaments/clubs/NationalClubsIndexPage';
import { siteClubInfo } from '../../../../src/site/features/tournaments/event/site-clubs';
import { getClubSlugs } from '../../../../src/store/clubs/clubs';
import { getClubRankings } from '../../../../src/store/tournaments/club-rankings';
import { getNationalClubPages, siteClubsOfNational } from '../../../../src/store/tournaments/national-club-directory';
import { getNationalClubs } from '../../../../src/store/tournaments/national-clubs';
import { clubOfPath } from '../../../support/club-paths';
import { decodeEntities, stripTags } from '../../../support/html-text';

const html = renderToStaticMarkup(createElement(NationalIndexRoute));

/** The list's rows as the browser has them: `textContent`, which puts no space where a tag was, and the attribute. */
const rows = [...html.matchAll(/<li [^>]*data-club-row="([^"]*)"[^>]*>([^]*?)<\/li>/g)].map((m) => ({
  slug: /href="\/national-clubs\/([a-z0-9-]+)"/.exec(m[2]!)![1]!,
  text: decodeEntities(stripTags(m[2]!, '')),
  more: decodeEntities(m[1]!),
}));
/** The box as the page has it, with the California clubs it finds beside the list's (DESIGN §75.3). */
const box = elementsOf(NationalClubsIndexPage()).find((e) => e.type === FindClub) as ReactElement<{ california: NationalIndexView['california'] }>;
const { california } = box.props;
/** The registry club, or this site's own, that a California row leads to. */
const californian = (href: string) => clubOfPath(href) ?? href.replace('/clubs/', '');
/** The clubs found for a query (FindClub.tsx's own test of a row, and of a California club). */
const found = (query: string) => [
  ...rows.filter((r) => findsClub(`${clubWords(r.text)} ${r.more}`, query)).map((r) => r.slug),
  ...california.filter((c) => findsClub(`${clubWords(`${c.name} ${c.town ?? ''} California`)} ${c.find}`, query)).map((c) => californian(c.href)),
];

describe('the rule', () => {
  it('reads words: lower case, accents and apostrophes off, anything else but a letter or digit a space', () => {
    expect(clubWords('  Fer-de-Lance (FDL) ')).toBe('fer de lance fdl');
    expect(clubWords('Élan’s U16')).toBe('elans u16');
    expect(clubWords('—')).toBe('');
  });

  it('finds a club when every word of the query starts one of its words, in any order', () => {
    const club = clubWords('San Francisco Hawks');
    for (const q of ['hawks', 'HAWK', 'san fr', 'hawks san', 'San-Francisco', '']) expect(findsClub(club, q), q).toBe(true);
    // Not inside a word, and not when one word is another club's.
    for (const q of ['awks', 'francisco eagles', 'hawksbill']) expect(findsClub(club, q), q).toBe(false);
  });

  it('carries of a club’s other names only the words its own lacks, each once', () => {
    expect(otherNameWords('FDL FHC', ['fdl', 'fer de lance', 'Fer De Lance FHC'])).toBe('fer de lance');
    expect(otherNameWords('RUSH', ['rush'])).toBe('');
  });
});

describe('the clubs on /national-clubs', () => {
  const clubs = getNationalClubPages().map((p) => p.club);

  it('has a row for every club from another state, each in a group the box can hide with it, and California’s to find', () => {
    expect(rows.map((r) => r.slug)).not.toContain('sf-hawks');
    const own = new Set(california.map((c) => californian(c.href)));
    expect([...rows.map((r) => r.slug), ...clubs.map((c) => c.slug).filter((slug) => own.has(slug))].sort()).toEqual(clubs.map((c) => c.slug).sort());
    expect(rows.filter((r) => own.has(r.slug))).toEqual([]);
    // Every club of /clubs, the ones with no tournament too, once, at its own page.
    expect(california.filter((c) => c.href.startsWith('/clubs/')).map((c) => c.href.slice(7)).sort()).toEqual([...getClubSlugs()].sort());
    expect(new Set(california.map((c) => c.href)).size).toBe(california.length);
    const [before, ...groups] = html.split('data-club-group=""');
    expect(before).not.toContain('data-club-row');
    for (const g of groups) expect(g).toContain('data-club-row');
    // The words an attribute adds are not in the row's text already: the page carries no name twice.
    for (const c of california) for (const w of c.find.split(' ').filter(Boolean)) expect(clubWords(`${c.name} ${c.town ?? ''}`).split(' '), c.name).not.toContain(w);
    for (const r of rows) for (const w of r.more.split(' ').filter(Boolean)) expect(clubWords(r.text).split(' '), r.slug).not.toContain(w);
  });

  it('finds Fer De Lance by the short name its teams play under, and by its own', () => {
    expect(found('FDL')).toEqual(['fer-de-lance']);
    expect(found('fer de lance')).toEqual(['fer-de-lance']);
    expect(found('WC Eagles')).toEqual(['wc-eagles']);
    expect(found('San Francisco')).toContain('sf-hawks');
    expect(found('California')).toHaveLength(california.length);
    expect(found('HTC').sort()).toEqual(['htc-ca', 'htc-fhc']);
  });

  it('finds every club by its name, its town and each name the registry has for its teams', () => {
    const missed: string[] = [];
    for (const c of clubs) {
      for (const q of [c.name, c.region, ...(c.alsoNamed ?? []), ...c.match, ...(c.usafh ?? [])]) {
        if (q !== undefined && !found(q).includes(c.slug)) missed.push(`${c.slug}: ${q}`);
      }
    }
    expect(missed).toEqual([]);
  });

  it('finds a club by the name it had here before, on /rankings too, one that shortens "Field Hockey" among them (§76.13)', () => {
    const { clubs: ranked, waiting } = getClubRankings()!;
    const listed = [...ranked, ...waiting];
    const onRankings = (query: string) => listed.filter((c) => findsClub(clubWords([c.name, ...c.find].join(' ')), query)).map((c) => c.slug);
    for (const [name, slug] of [['CFHC', 'cfhc'], ['WCUFHA', 'wcufha'], ['JHS FHC', 'jhs'], ['St James FHC', 'st-james'], ['BRAVE FHC', 'brave'], ['Centercourt FHC', 'centercourt'], ['Raiders FH', 'raiders']] as const) {
      expect(found(name), name).toContain(slug);
      expect(onRankings(name), name).toContain(slug);
    }
    const inRankings = new Set(listed.map((c) => c.slug));
    const missed = clubs.filter((c) => inRankings.has(c.slug)).flatMap((c) => (c.alsoNamed ?? []).filter((n) => !onRankings(n).includes(c.slug)).map((n) => `${c.slug}: ${n}`));
    expect(missed).toEqual([]);
  });

  it('finds a California club by its area too: RUSH by "San Diego"', () => {
    const sites = siteClubsOfNational();
    const missed = clubs.flatMap((c) => {
      const region = sites.has(c.slug) ? siteClubInfo(sites.get(c.slug)!)!.regionLabel : null;
      return region !== null && !found(region).includes(c.slug) ? [`${c.slug}: ${region}`] : [];
    });
    expect(missed).toEqual([]);
  });

  it('finds a club by a program of its, whose teams are on its page: "NorCal Wolves" is NorCal Impact', () => {
    const onPages = new Set(getNationalClubPages().flatMap((p) => p.own.map((t) => t.club)));
    const programs = getNationalClubs().clubs.filter((c) => c.programOf !== undefined && onPages.has(c.slug));
    expect(programs.map((c) => c.slug)).toContain('norcal-wolves');
    for (const c of programs) expect(found(c.name), c.name).toContain(c.programOf);
  });
});

describe('the box', () => {
  it('is a search field with a label, told apart from the list it filters, and absent without JavaScript', () => {
    const markup = renderToStaticMarkup(createElement(FindClub, { california }));
    expect(markup).toMatch(/^<search class="sx-js-only/);
    const id = /<label for="([^"]+)"[^>]*>Find a club<\/label>/.exec(markup)?.[1];
    expect(id).toBeTruthy();
    expect(markup).toMatch(new RegExp(`<input id="${id}" type="search"`));
    expect(markup).toContain('role="status"');
    // Nothing is counted before a query.
    expect(stripTags(markup, '')).toBe('Find a club');
    expect(html.indexOf('<search')).toBeGreaterThan(0);
    expect(html.indexOf('<search')).toBeLessThan(html.indexOf('data-club-row'));
  });
});

/** Every element of `node`'s tree as its page returns it, without rendering a component. */
function elementsOf(node: ReactNode): ReactElement<Record<string, unknown>>[] {
  if (Array.isArray(node)) return node.flatMap(elementsOf);
  if (!isValidElement<Record<string, unknown>>(node)) return [];
  return [node, ...elementsOf(node.props.children as ReactNode)];
}

describe('the team search on /teams', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('leads to this list in field hockey’s build, and nowhere in another', async () => {
    for (const [sport, to] of [
      ['field-hockey', '/national-clubs'],
      ['soccer', undefined],
      ['volleyball', undefined],
    ] as const) {
      vi.stubEnv('SCVAL_SPORT', sport);
      vi.resetModules();
      const { TeamsPage } = await import('../../../../src/site/features/teams/pages/TeamsPage');
      const finders = elementsOf(TeamsPage()).filter((e) => e.props.listId === 'team-list' && e.props.mode === 'filter');
      expect(finders, sport).toHaveLength(1);
      expect(finders[0]!.props.clubSearch, sport).toBe(to);
    }
  }, 120_000);
});
