/**
 * A TM2Sign team roster's address, and the team's row id in it: the one reader of that address (docs/MULTI-SPORT.md,
 * "Club volleyball on the volleyball build", "Players between school and club"). A tie made from a league roster cites
 * `https://tm2sign.com/api/public/scheduler-teams/<id>/roster` (source kind `league-roster`), and `<id>` is the team's
 * row id in the event's feed: the key that joins the tie to a team of an event file (src/domain/clubs/club-teams.ts), the
 * kept copy's team (src/ingest/club-rosters/moved-ties.ts) and the comparison's `rosterSource` (src/ingest/club-rosters/club-rosters.ts).
 *
 * A leaf with no import, so the site's pages may load it: src/ingest/sources/tm2sign/requests.ts, which builds the address
 * (`rosterUrl`), is build-only (tests/architecture/build-only-boundary.test.ts) and re-exports `rosterTeamId` from here.
 */

/** Exactly the addresses `rosterUrl` (src/ingest/sources/tm2sign/requests.ts) writes. */
export const TM2_ROSTER_ADDRESS = /^https:\/\/tm2sign\.com\/api\/public\/scheduler-teams\/(\d+)\/roster$/;

/** The team's row id out of a roster address (`rosterUrl`'s inverse), or null for any other address. */
export function rosterTeamId(url: string): number | null {
  const m = TM2_ROSTER_ADDRESS.exec(url);
  return m ? Number(m[1]) : null;
}
