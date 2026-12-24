/**
 * When a league's table may speak for its postseason (owner, 2026-12-15): not before EVERY team in the league has
 * played a league game, or the median team has played two, whichever comes first. Until then a table of one or two
 * results per team (or of a few teams' results over a column of zeros) would put a qualification line, a projected
 * status, a seed or a crossover opponent on a handful of games, which reads as a prediction it is not.
 *
 * The rule is the LEAGUE's, not a division's: a CCS ladder and a league tournament both read every division of the
 * league together (the crossover pairs De Anza with El Camino), so one division's head start does not open the
 * picture for the other. The median is the lower one for an even count (the 8th of 16 teams), so "the median
 * team has played two" means more than half the league's teams have.
 *
 * Pure: it takes the games-played column (each team's counted LEAGUE games, `Standing.computed.gp`), so every sport's
 * build and any test applies the same rule. src/store/season/postseason.ts `isPlayoffPictureReady` reads it for a
 * league.
 */

/** The median team's league games before the picture opens, when some team has yet to play one. */
export const PICTURE_MEDIAN_GAMES = 2;

/** Whether a league whose teams have played these league games (one entry per team) shows its playoff picture. */
export function playoffPictureReady(gamesPlayed: readonly number[]): boolean {
  if (gamesPlayed.length === 0) return false;
  if (gamesPlayed.every((gp) => gp >= 1)) return true;
  const sorted = [...gamesPlayed].sort((a, b) => a - b);
  // The lower median: the middle team of an odd count, the lower of the two middle teams of an even one.
  return sorted[Math.ceil(sorted.length / 2) - 1] >= PICTURE_MEDIAN_GAMES;
}

/**
 * The sentence a page prints where the picture would be: 'Too early to project the SCVAL playoff picture: it
 * appears once every SCVAL team has played a league game, or most have played two.'
 */
export function pictureNotYetSentence(leagueShort: string): string {
  return (
    `Too early to project the ${leagueShort} playoff picture: it appears once every ${leagueShort} team has played ` +
    'a league game, or most have played two.'
  );
}

/** The team card's sentence while the picture is closed: 'No projection until every SCVAL team has played a league game, or most have played two.' */
export function pictureNotYetRule(leagueShort: string): string {
  return `No projection until every ${leagueShort} team has played a league game, or most have played two.`;
}

/** The status a team's card and a projection row read while the picture is closed. */
export const PICTURE_NOT_YET_LABEL = 'Too early to project';
