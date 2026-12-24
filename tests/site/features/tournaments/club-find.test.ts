/**
 * Finding a club on /national-clubs (src/site/features/tournaments/clubs/club-find.ts and FindClub.tsx, DESIGN §74.3):
 * the matching rule, then the rule over the committed list as the box reads it, each row's own text and the words its
 * `data-club-row` adds. A club is found by its name, its town, and every name its teams play under that the registry
 * knows. The team search on /teams leads here with its query, in field hockey's build alone.
 */

import { createElement, isValidElement, type ReactElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import NationalIndexRoute from '../../../../app/national-clubs/page';
import FindClub from '../../../../src/site/features/tournaments/clubs/FindClub';
import { clubWords, findsClub, otherNameWords } from '../../../../src/site/features/tournaments/clubs/club-find';
import { siteClubInfo } from '../../../../src/site/features/tournaments/event/site-clubs';
import { getNationalClubPages, siteClubsOfNational } from '../../../../src/store/tournaments/national-club-directory';
import { getNationalClubs } from '../../../../src/store/tournaments/national-clubs';
import { decodeEntities, stripTags } from '../../../support/html-text';

const html = renderToStaticMarkup(createElement(NationalIndexRoute));

/** The list's rows as the browser has them: `textContent`, which puts no space where a tag was, and the attribute. */
const rows = [...html.matchAll(/<li [^>]*data-club-row="([^"]*)"[^>]*>([^]*?)<\/li>/g)].map((m) => ({
  slug: /href="\/national-clubs\/([a-z0-9-]+)"/.exec(m[2]!)![1]!,
  text: decodeEntities(stripTags(m[2]!, '')),
  more: decodeEntities(m[1]!),
}));
/** The clubs the box leaves on the page for a query (FindClub.tsx's own test of a row). */
const found = (query: string) => rows.filter((r) => findsClub(`${clubWords(r.text)} ${r.more}`, query)).map((r) => r.slug);

describe('the rule', () => {
  it('reads words: lower case, accents off, anything but a letter or digit a space', () => {
    expect(clubWords('  Fer-de-Lance (FDL) ')).toBe('fer de lance fdl');
    expect(clubWords('Élan’s U16')).toBe('elan s u16');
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

  it('has a row for every club, each in a group the box can hide with it', () => {
    expect(rows.map((r) => r.slug).sort()).toEqual(clubs.map((c) => c.slug).sort());
    expect(found('')).toHaveLength(rows.length);
    const [before, ...groups] = html.split('data-club-group=""');
    expect(before).not.toContain('data-club-row');
    for (const g of groups) expect(g).toContain('data-club-row');
    // The words an attribute adds are not in the row's text already: the page carries no name twice.
    for (const r of rows) for (const w of r.more.split(' ').filter(Boolean)) expect(clubWords(r.text).split(' '), r.slug).not.toContain(w);
  });

  it('finds Fer De Lance by the short name its teams play under, and by its own', () => {
    expect(found('FDL')).toEqual(['fer-de-lance']);
    expect(found('fer de lance')).toEqual(['fer-de-lance']);
    expect(found('WC Eagles')).toEqual(['wc-eagles']);
    expect(found('San Francisco')).toContain('sf-hawks');
  });

  it('finds every club by its name, its town and each name the registry has for its teams', () => {
    const missed: string[] = [];
    for (const c of clubs) {
      for (const q of [c.name, c.region, c.ratingName, ...c.match, ...(c.usafh ?? [])]) {
        if (q !== undefined && !found(q).includes(c.slug)) missed.push(`${c.slug}: ${q}`);
      }
    }
    expect(missed).toEqual([]);
  });

  it('finds a club by the town its own page prints, when only its page at /clubs says it: RUSH by "San Diego"', () => {
    const sites = siteClubsOfNational();
    const missed = clubs.flatMap((c) => {
      const region = sites.has(c.slug) && c.region === undefined ? siteClubInfo(sites.get(c.slug)!)!.regionLabel : null;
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
    const box = renderToStaticMarkup(createElement(FindClub));
    expect(box).toMatch(/^<search class="sx-js-only/);
    const id = /<label for="([^"]+)"[^>]*>Find a club<\/label>/.exec(box)?.[1];
    expect(id).toBeTruthy();
    expect(box).toMatch(new RegExp(`<input id="${id}" type="search"`));
    expect(box).toContain('role="status"');
    // Nothing is counted before a query.
    expect(stripTags(box, '')).toBe('Find a club');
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
