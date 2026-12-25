/**
 * A USA Volleyball team code, `G16RROCK2NC`: a girls' 16s team, club RROCK's second, of the Northern California region.
 *
 * It says which club, age group and place in the club a team has, and most teams keep one all season, at every event and at
 * every company that runs one. Not all do: a club can hand a code on, or print two for one team, so ./same-team.ts reads the
 * name with it. The next season's code has the next age, so a club's 15s number 1 is followed into its 16s number 1.
 */

export interface TeamCode {
  /** The age group the team is registered in: 16 for a 16s team, whatever division it plays in. */
  age: number;
  /** The club, by its five-character code and region together: two regions may give one code to two clubs. */
  club: string;
  /** The team's number within the club's age group: 1 for its first team. Null when the code has none. */
  number: number | null;
  /** The USA Volleyball region, `NC` for Northern California. */
  region: string;
}

/** The region the rating ranks: Northern California's clubs, and those of northern Nevada that belong to it. */
export const HOME_REGION = 'NC';

const CODE = /^G(\d\d)([A-Z0-9]{5})(\d{0,2})([A-Z]{2})$/;

/** The code as the sources should print it, or null when the text is no girls' team code. */
export function tidyCode(text: string | null | undefined): string | null {
  const code = (text ?? '').trim().toUpperCase();
  return CODE.test(code) ? code : null;
}

export function readCode(code: string): TeamCode {
  const m = CODE.exec(code);
  if (!m) throw new Error(`volleyball rating: ${code} is no girls' team code`);
  const [, age, club, number, region] = m as unknown as [string, string, string, string, string];
  return { age: Number(age), club: `${club}-${region}`, number: number === '' ? null : Number(number), region };
}
