/**
 * The resolver behind data/players.json (../registry-schema.ts): every source's rows in, one record per person out.
 *
 * Pure. It is handed the rows, the curation file and the previous registry, and returns the file, so it runs the same on
 * three made-up rows as on the committed data. The order rows arrive in never matters. The phases, in order; each module's
 * header states its rule and the reason for it:
 *
 *   scope                 which seasons this build reads, and which it carries forward
 *   rows                  what a person has decided about a row, applied
 *   previous-registry     a stat line that alone lists a player is read under the names she had
 *   split-careers         1. a MaxPreps career id is a person, unless its names could not be one person's
 *   link-careers          the rows of a career, of a decision and of a previous player are one player
 *   link-names            2, 3. one name on one team is one player, when the class years do not contradict
 *   draft-players         a player's identifiers and stints from her rows (stints: which source each field is read from)
 *   assign-ids            an id stays with the person it named
 *   remember-gone         a player no source lists any more is kept
 *   recruiting-pages      her own pages say her class year
 *   player-records        her official name, and the class year her sources agree on (class-years)
 *   review, look-alikes   4. what is only suggested, never joined: nicknames, near spellings, other sports and schools
 *
 * Held by tests/ingest/player-registry/build and, on the committed data, `pnpm build-players --check`.
 */

import type { PlayersFile } from '../registry-schema';
import { assignIds } from './assign-ids';
import { distinctCareers, driftReporter, type BuildOptions } from './decisions';
import { draftPlayers } from './draft-players';
import { linkCareers } from './link-careers';
import { linkNames } from './link-names';
import { playerRecords } from './player-records';
import { playersFile } from './players-file';
import { carriedRows, withNamesBefore, withoutClubPeople } from './previous-registry';
import { addRecruitingPages } from './recruiting-pages';
import { rememberGone } from './remember-gone';
import { playerOfRow, reviewList, settledReviews } from './review';
import { curatedRows } from './rows';
import { buildScope } from './scope';
import type { BuildInput } from './sightings';
import { splitCareers } from './split-careers';

export function buildRegistry(input: BuildInput, { onDrift = () => {} }: BuildOptions = {}): PlayersFile {
  const { identity } = input;
  const drift = driftReporter(onDrift);
  const areDistinct = distinctCareers(identity);
  const scope = buildScope(input.built, input.sightings);
  const { previous, clubIds } = withoutClubPeople(input.previous);
  const before = previous?.players ?? [];

  // Which rows are one player.
  const { rows: curated, sameAs } = curatedRows(carriedRows(before, scope, areDistinct), input.sightings, identity, drift);
  const { rows, strangers, reviews: careerReviews } = splitCareers(withNamesBefore(curated, before));
  const clusters = linkCareers(rows, strangers, sameAs, before, drift);
  const nameReviews = linkNames(rows, clusters, areDistinct);

  // Who each player is, and who was here before and is in no source now.
  const drafts = draftPlayers(rows, clusters);
  const ids = assignIds(drafts, before, sameAs);
  rememberGone(drafts, ids, before, scope);
  addRecruitingPages(drafts, ids, before, { accounts: input.accounts ?? [], clubIds });
  const players = playerRecords(drafts, ids, before, identity, drift);

  // What a person should look at.
  const found = settledReviews([...careerReviews, ...nameReviews], rows, clusters, playerOfRow(drafts, ids, clusters));
  const review = reviewList(found, players, previous?.review ?? [], identity, scope);
  return playersFile(input, players, review);
}
