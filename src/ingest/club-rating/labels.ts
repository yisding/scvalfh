/**
 * What a club calls a team: the words of its name once the club, the age group and the filler are off ("U16 WC Eagles
 * Ruby" → "ruby", "AGH U14 Elite 1" → "elite 1", "Gateway Red Stars U19" → "red stars"). A club gives its teams the same
 * names at every age group and season, so what one stood for last year says something of the next team to carry it, which a
 * team known only by its own full name at one age group and surface (§61) does not. A number or a colour (`mark`) says
 * something at any club: a "1" is above its club's other teams more often than a "2".
 *
 * A name tied to its club whole, that starts with none of the registry's prefixes for it ("Havoc Blue", "SB Owls"), keeps the
 * club's word in its label. One name in 25 does; taking it off moves the forecasts' margin error by about .001 (§76.2).
 */

import { clubMatchText, matchesPrefix } from '../../domain/tournaments/national-club-match';

export interface TeamLabel {
  /** The words left of the name, or '' for a team that has only its club's name. */
  own: string;
  /** The number or colour among them, or ''. */
  mark: string;
}

const FILLER = new Set(['fhc', 'fh', 'field', 'hockey', 'club', 'indoor', 'team', 'girls', 'coed', 'co', 'ed', 'hky', 'hc', 'u', 'the', 'of', 'fc']);

const COLOURS = new Set(
  ['black', 'white', 'red', 'blue', 'gold', 'green', 'orange', 'purple', 'pink', 'silver', 'gray', 'navy', 'yellow', 'teal', 'maroon', 'violet', 'lime', 'royal'],
);

/** One word two ways. */
const SAME: Readonly<Record<string, string>> = { grey: 'gray', i: '1', ii: '2', iii: '3' };

/** A last letter as a number, as Junior Premier Hockey's "_A" and "_B". */
const LETTERS: Readonly<Record<string, string>> = { a: '1', b: '2', c: '3' };

/** The label of what is left of a team's name (lower case) once its club's prefix is off. */
export function labelOfRest(rest: string): TeamLabel {
  const words = rest
    // The division a rated event adds after a name two squads share (`separateDivisions`).
    .replace(/\([^)]*(?:division|pool|tier|wave|league|elite|region)[^)]*\)/g, ' ')
    .replace(/\bu\s?-?\s?\d\d\b|\b\d\d\s?-?\s?u\b|\b1[4689]s?\b/g, ' ')
    .replace(/[^a-z0-9']+/g, ' ')
    .split(' ')
    .filter((w) => w !== '' && !FILLER.has(w))
    .map((w) => SAME[w] ?? w);
  const mark = words.find((w) => /^[1-9]$/.test(w)) ?? words.find((w) => COLOURS.has(w)) ?? LETTERS[words.at(-1) ?? ''] ?? '';
  return { own: words.join(' '), mark };
}

/** A reader of team names over the registry's prefixes: the longest the name starts with comes off, whichever club it ties. */
export function labelReader(prefixes: readonly string[]): (team: string) => TeamLabel {
  const longestFirst = [...prefixes].sort((a, b) => b.length - a.length);
  const read = new Map<string, TeamLabel>();
  return (team) => {
    let label = read.get(team);
    if (!label) {
      const text = clubMatchText(team);
      const prefix = longestFirst.find((p) => matchesPrefix(text, p)) ?? '';
      read.set(team, (label = labelOfRest(text.slice(prefix.length))));
    }
    return label;
  };
}
