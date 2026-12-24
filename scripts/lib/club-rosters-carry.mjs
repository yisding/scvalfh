/**
 * Keep what a club-roster copy knew about a team when its source stops listing the team's players (owner decision,
 * 2026-12-12: "If clubs or teams empty their rosters maybe in preparation for the new season keep what we know about
 * their players and maintain ties for now").
 *
 * Shared by the club-roster fetches (scripts/by-hand/fetch-club-rosters*.mjs). After a fetch has read its source, each team of
 * the file it replaces is looked for among the teams just read: by its page, or on TM2Sign and The Passport, whose
 * team ids last from event to event, by the same id (a Passport team is read at the latest event it played, so a team
 * that moved to a later event is found there, not carried). Then:
 *
 * - `emptied`: the team was read again and its page lists nobody (no player and none hidden or too young), where the
 *   file it replaces listed players. Its last-read players are kept.
 * - `gone`: the team is no longer in a league the fetch reads, where the file it replaces listed players for it. The
 *   whole team is kept, with its league's entry if the new read has none.
 *
 * A carried team says so (`carriedForward`: why, the day its players were last listed and the day the source first
 * stopped listing them), and once its source lists players again the fresh read replaces it. Teams of a league the
 * fetch does not read (the hand-kept ones) are not this function's: each script keeps them as before.
 */

/** @typedef {{ reason: 'emptied' | 'gone', lastListed: string, since: string }} CarriedForward */
/** @typedef {{ league: string, teamId: number | string, url: string, hidden: number, tooYoung: number, players: unknown[], carriedForward?: CarriedForward }} Team */
/** @typedef {{ id: string }} League */

/** The hosts whose team ids are the same team in every event. */
const STABLE_ID_HOSTS = /^https:\/\/(tm2sign\.com|api\.the-passport\.com)\//;

/** @param {Team} t */
const idKey = (t) => {
  const m = STABLE_ID_HOSTS.exec(t.url);
  return m ? `${m[1]}#${t.teamId}` : null;
};

/**
 * The team's id within its league, on any source: the file holds one team per source, league and id (the schema's
 * duplicate check), and a page can change while the team does not (an Athlete One team's address names its flight,
 * so a team moved to another flight of its league has a new one). A source that numbers teams by their place on a
 * list (field hockey's SportsRecruits lists) matches by that place.
 * @param {Team} t
 */
const leagueKey = (t) => `${new URL(t.url).host}|${t.league}|${t.teamId}`;

/** @param {Team} t */
const listsNobody = (t) => t.players.length === 0 && t.hidden === 0 && t.tooYoung === 0;

/**
 * @param {{ previous: { fetchedAt?: string, teams?: Team[], leagues?: League[] } | null, teams: Team[], leagues: League[], readLeagues: Set<string>, today: string }} args
 *   `previous`: the file being replaced; `teams` and `leagues`: what this fetch read (its own part of the file);
 *   `readLeagues`: the leagues this fetch reads, the only ones whose teams it carries; `today`: the read's day (YYYY-MM-DD).
 * @returns {{ teams: Team[], leagues: League[], emptied: number, gone: number, note: string | null }}
 */
export function carryForward({ previous, teams, leagues, readLeagues, today }) {
  const prevDay = (previous?.fetchedAt ?? today).slice(0, 10);
  /** @param {Team} old @param {'emptied' | 'gone'} reason @returns {CarriedForward} */
  const mark = (old, reason) => ({
    reason,
    lastListed: old.carriedForward?.lastListed ?? prevDay,
    since: old.carriedForward?.since ?? today,
  });
  const byUrl = new Map(teams.map((t, i) => [t.url, i]));
  const byLeagueId = new Map(teams.map((t, i) => [leagueKey(t), i]));
  const byId = new Map();
  teams.forEach((t, i) => {
    const k = idKey(t);
    if (k !== null && !byId.has(k)) byId.set(k, i);
  });
  const out = [...teams];
  const outLeagues = [...leagues];
  const haveLeague = new Set(leagues.map((l) => l.id));
  let emptied = 0;
  let gone = 0;
  /** Keep a team the read no longer has, with its league's entry where the read has none. @param {Team} old */
  const carryGone = (old) => {
    out.push({ ...old, carriedForward: mark(old, 'gone') });
    gone += 1;
    if (!haveLeague.has(old.league)) {
      const entry = (previous?.leagues ?? []).find((l) => l.id === old.league);
      if (entry) {
        outLeagues.push(entry);
        haveLeague.add(old.league);
      }
    }
  };
  for (const old of previous?.teams ?? []) {
    if (!readLeagues.has(old.league) || old.players.length === 0) continue;
    const k = idKey(old);
    // The same team in the same league (by page, or by id where the page changed), else on a stable-id source the
    // same team at another event.
    const same = byUrl.get(old.url) ?? byLeagueId.get(leagueKey(old));
    if (same !== undefined) {
      const now = out[same];
      if (listsNobody(now) && !now.carriedForward) {
        out[same] = { ...now, players: old.players, carriedForward: mark(old, 'emptied') };
        emptied += 1;
      }
      continue;
    }
    const moved = k === null ? undefined : byId.get(k);
    // A team that moved to another event and lists nobody there is carried on its old page, not filled into the new one.
    if (moved === undefined || listsNobody(out[moved])) carryGone(old);
  }
  const n = emptied + gone;
  const note =
    n === 0
      ? null
      : `Carried forward (owner decision, 2026-12-12: keep what we know while clubs empty their rosters for a new season): ${n} team${n === 1 ? '' : 's'} whose source no longer lists the players an earlier read did keep those players, marked carriedForward (${emptied} whose page now lists nobody, ${gone} no longer in the league's team list); a later read that lists players replaces them.`;
  return { teams: out, leagues: outLeagues, emptied, gone, note };
}

/** The file's notes without an earlier run's carry-forward note, with this run's where it has one. */
export function withCarryNote(/** @type {string[]} */ notes, /** @type {string | null} */ note) {
  const kept = notes.filter((n) => !n.startsWith('Carried forward '));
  return note === null ? kept : [...kept, note];
}
