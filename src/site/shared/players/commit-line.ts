/**
 * A roster row's commitment line, and a sport's name inside a sentence.
 */

import { SPORT_ID } from '../../../catalog/sports/current';
import type { CommitSport, CommitStatus, Commitment } from '../../../domain/players/commits-schema';
import type { TeamSlug } from '../../../model/ids';
import { commitProgram, getPlayerCommitment } from '../../../store/players/commits';
import { collegeDisplayName } from '../../../domain/players/commits-schema';
import { capitalized } from '../../words/capitalized';

/**
 * A sport in words, lower case, as it reads mid-sentence ("St. Lawrence soccer", "a lacrosse
 * commitment"); sportLabel() capitalizes it to start a line. The order is COMMIT_SPORTS'.
 */
export const SPORT_WORDS: Record<CommitSport, string> = {
  'field-hockey': 'field hockey',
  lacrosse: 'lacrosse',
  soccer: 'soccer',
  basketball: 'basketball',
  volleyball: 'volleyball',
  'beach-volleyball': 'beach volleyball',
  softball: 'softball',
  'track-and-field': 'track and field',
  'cross-country': 'cross country',
  'swimming-and-diving': 'swimming and diving',
  'water-polo': 'water polo',
  rowing: 'rowing',
  golf: 'golf',
  tennis: 'tennis',
  'ice-hockey': 'ice hockey',
  gymnastics: 'gymnastics',
  equestrian: 'equestrian',
  'acrobatics-and-tumbling': 'acrobatics and tumbling',
  stunt: 'stunt',
  'competitive-cheer': 'competitive cheer',
  'competitive-dance': 'competitive dance',
  'flag-football': 'flag football',
  rugby: 'rugby',
  wrestling: 'wrestling',
  fencing: 'fencing',
  bowling: 'bowling',
  triathlon: 'triathlon',
  rifle: 'rifle',
  skiing: 'skiing',
  squash: 'squash',
  sailing: 'sailing',
  baseball: 'baseball',
  football: 'football',
};

/** "Field hockey", "Lacrosse": a sport at the start of a line. */
export function sportLabel(sport: CommitSport): string {
  return capitalized(SPORT_WORDS[sport]);
}

/**
 * The id of a commitment's row on /commits: the team slug and the person's registry id, never a name. The id
 * is the person's, so it holds across roster refreshes (MaxPreps reissues its own row ids every season) and
 * whichever list her team's roster is read from.
 */
export function commitAnchor(c: Pick<Commitment, 'teamSlug' | 'playerId'>): string {
  return `${c.teamSlug}-${c.playerId}`;
}

/**
 * A roster row's commitment line: "Committed: Stanford", or, in another sport, "Committed: St.
 * Lawrence (soccer)", linking the player's row on /commits.
 */
export interface RosterCommitLine {
  status: CommitStatus;
  label: 'Committed' | 'Signed';
  /**
   * The same words for the link's accessible name: "Pat Example’s college commitment: Stanford", or
   * "Pat Example’s college soccer commitment: St. Lawrence".
   */
  srLabel: string;
  college: { slug: string; name: string; href: string };
  /** The sport in words when it is not field hockey ("soccer"), shown after the college; else null. */
  sport: string | null;
}

/**
 * null for a row without a MaxPreps athleteId (or a listed row's key) or a player no source says has committed — most
 * rows.
 */
export function playerCommitLine(teamSlug: TeamSlug, playerId: string): RosterCommitLine | null {
  const c = getPlayerCommitment(teamSlug, playerId);
  if (c === null) return null;
  const { college } = commitProgram(c);
  const sport = c.sport === SPORT_ID ? null : SPORT_WORDS[c.sport];
  const what = c.status === 'signed' ? 'signing' : 'commitment';
  return {
    status: c.status,
    label: c.status === 'signed' ? 'Signed' : 'Committed',
    srLabel: sport === null ? `college ${what}` : `college ${sport} ${what}`,
    college: { slug: college.slug, name: collegeDisplayName(college), href: `/commits#${commitAnchor(c)}` },
    sport,
  };
}
