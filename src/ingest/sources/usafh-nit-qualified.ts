/**
 * USA Field Hockey's "NIT Qualified Teams" page (DESIGN §49.8, DATA-SOURCES §1.16j): the teams each National Indoor
 * Tournament Qualifier site has sent on so far, as USA Field Hockey posts them, a day or two after the site plays.
 *
 * The page is one rich-text block: an `<h4 id="U_16_Girls_NIT_Qualified_Teams_">` heading, then one `<table>` per
 * site whose head reads "Ursinus College | December 12 | Results" (the link opens the division on TourneyMachine), and
 * whose body cells are the team names, three to a row; then the same under `U_19_Girls_…`. Read 2026-12-20, when it
 * listed Collegeville's two divisions (tests/fixtures/nitq/usafh-qualified.html).
 *
 * Pure: string in, lists out. A page with neither heading, or a table whose head or cells cannot be read, throws:
 * the fetch keeps the committed lists rather than writing an empty one.
 */

import type { NitqOfficialList } from '../../domain/tournaments/nitq-schema';

function decode(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#39;|&rsquo;|&#8217;/g, '’')
    .replace(/&quot;/g, '"')
    // Last, so an escaped entity ("&amp;quot;") comes out as written and is not unescaped twice.
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

const HEADINGS: ReadonlyArray<{ age: NitqOfficialList['age']; id: string }> = [
  { age: 'U16', id: 'U_16_Girls_NIT_Qualified_Teams_' },
  { age: 'U19', id: 'U_19_Girls_NIT_Qualified_Teams_' },
];

/** Every list on the page, U-16's first, each in the page's order. */
export function parseNitQualified(html: string): NitqOfficialList[] {
  const starts = HEADINGS.map((h) => ({ ...h, at: html.indexOf(`<h4 id="${h.id}"`) }));
  if (starts.every((s) => s.at < 0)) throw new Error('usafh-nit-qualified: the page has neither age group’s heading');
  const lists: NitqOfficialList[] = [];
  for (const [i, s] of starts.entries()) {
    if (s.at < 0) continue;
    const later = starts.filter((o, j) => j !== i && o.at > s.at).map((o) => o.at);
    const section = html.slice(s.at, later.length > 0 ? Math.min(...later) : undefined);
    for (const [table] of section.matchAll(/<table\b[\s\S]*?<\/table>/g)) {
      const head = /<thead\b[\s\S]*?<\/thead>/.exec(table)?.[0];
      if (!head) throw new Error(`usafh-nit-qualified: a ${s.age} table has no head`);
      const heading = decode(head)
        // The link's own words, and a screen reader's after them: "| Results , opens in a new tab".
        .replace(/\|?\s*Results(\s*,\s*opens in a new tab)?\s*$/i, '')
        .replace(/\s*\|\s*$/, '')
        .trim();
      if (!heading) throw new Error(`usafh-nit-qualified: a ${s.age} table’s head is empty`);
      const link = /IDTournament=([A-Za-z0-9]+)/.exec(head);
      const body = /<tbody\b[\s\S]*?<\/tbody>/.exec(table)?.[0] ?? '';
      const teams = [...body.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/g)].map((m) => decode(m[1]!)).filter((t) => t.length > 0);
      if (teams.length === 0) throw new Error(`usafh-nit-qualified: ${s.age} "${heading}" lists no team`);
      lists.push({ age: s.age, heading, tournamentId: link ? link[1]! : null, teams });
    }
  }
  return lists;
}
