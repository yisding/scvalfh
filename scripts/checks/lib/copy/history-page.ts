/**
 * What the archive page (/history/<season>) must say of each league.
 */

import type { LeagueHistory } from '../../../../src/domain/history/history-schema';
import { around, decodeEntities, sectionById } from '../built-html';

/**
 * What the history page's `<main>` gets wrong about `leagues` (src/store/history/history.ts getHistoryLeagues),
 * one message per problem: every league has its `<section id="<league>">`; an available league has
 * an anchor for each division and every varsity row's league record, and never says
 * "No standings available"; an unavailable league has that one plain line (the page's `sx-empty` line since the
 * 2026-11-12 refresh; it was an "Unavailable" card) with its reason, and no table and
 * no champion, winner or award, since nothing official was read for it.
 */
export function historyPageProblems(
  main: string,
  leagues: ReadonlyArray<{ id: string; entry: LeagueHistory }>,
): string[] {
  const problems: string[] = [];
  for (const { id, entry } of leagues) {
    const section = sectionById(main, id);
    if (!section) {
      problems.push(`no <section id="${id}">`);
      continue;
    }
    if (entry.status === 'available') {
      for (const d of entry.divisions) {
        if (!section.includes(`id="${d.division}"`)) problems.push(`${id}: no id="${d.division}" division anchor`);
        for (const row of d.standings.varsity) {
          if (!section.includes(`>${row.leagueRecord}<`)) {
            problems.push(`${id}/${d.division}: ${row.name}'s record ${row.leagueRecord} is not on the page`);
          }
        }
      }
      if (/No standings available/.test(section)) problems.push(`${id}: an available league says "No standings available"`);
    } else {
      if (!section.includes('No standings available')) problems.push(`${id}: unavailable league has no "No standings available" line`);
      if (!decodeEntities(section).includes(entry.reason.slice(0, 40))) problems.push(`${id}: the reason is not on the page`);
      if (/<table/.test(section)) problems.push(`${id}: an unavailable league shows a table`);
      // The Sunset's and the LA independents' cards name their postseason, the Tournament of Champions, to point
      // to its bracket (#toc): the event's name is no result, so it is read as a blank of the same length.
      const unnamed = section.replace(/Tournament of Champions/g, (name) => ' '.repeat(name.length));
      const award = /champion|winner|all-league|MVP|first team/i.exec(unnamed);
      if (award) problems.push(`${id}: an unavailable league shows a result or award — “…${around(section, award.index)}…”`);
    }
  }
  return problems;
}
