/**
 * What a data refresh must leave true of the files it wrote, for each sport this run checks (./sport.ts): every
 * committed file of the build loads through its validating loader, the files list the registry's teams, and the joins
 * the pages read hold. Each sport's build is loaded the way its own pages load it: SCVAL_SPORT set, the module graph
 * reset, the loaders imported afresh.
 *
 * Nothing here names a team, a player, a count or a day of one season, and every check holds for a file with no
 * finals, no playoff games and no stats yet. The fixed logic these files are read by is tested on fixtures elsewhere
 * (tests/ingest, tests/domain, tests/store).
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { localDateKey } from '../../src/core/dates';
import { withholdImplausibleStarts } from '../../src/domain/levels/level-rows';
import { isPlaceholderName, isPlaceholderRow } from '../../src/domain/names/placeholder-name';
import type { SportId } from '../../src/catalog/sports/current';
import type { Game } from '../../src/model/game';
import { REFRESH_SPORTS } from './sport';
import { importSeason } from '../support/season';

async function load(sport: SportId) {
  vi.stubEnv('SCVAL_SPORT', sport);
  vi.resetModules();
  return {
    current: await import('../../src/catalog/sports/current'),
    features: await import('../../src/catalog/sports/features'),
    leagues: await import('../../src/catalog/leagues/leagues'),
    teams: await import('../../src/catalog/teams/teams'),
    // Each of these validates its bundled data/<sport>/ file at import.
    data: await importSeason(),
    official: await import('../../src/ingest/official/official-schema'),
    playerStats: await import('../../src/store/players/player-stats'),
    jv: await import('../../src/store/levels/jv'),
    jvOfficial: await import('../../src/domain/levels/jv-official'),
    jvProfiles: await import('../../src/store/levels/jv-profiles'),
    freshman: await import('../../src/store/levels/freshman'),
    rosters: await import('../../src/store/players/rosters'),
    captures: await import('../../src/ingest/player-registry/roster-captures'),
    jvRosters: await import('../../src/store/levels/jv-rosters'),
    clubs: await import('../../src/store/clubs/clubs'),
    commits: await import('../../src/store/players/commits'),
    schools: await import('../../src/catalog/schools/schools'),
    clubView: {
      ...(await import('../../src/site/features/clubs/club-view')),
      ...(await import('../../src/site/features/clubs/clubs-index-view')),
    },
    commitView: await import('../../src/site/features/commits/commit-view'),
    commitLine: await import('../../src/site/shared/players/commit-line'),
    clubLines: await import('../../src/site/shared/players/club-lines'),
    recruitingView: await import('../../src/site/features/recruiting/recruiting-view'),
    bracketsView: await import('../../src/site/shared/brackets/published-brackets-view'),
    bracketLink: await import('../../src/site/shared/brackets/bracket-link'),
    copyRules: await import('../../scripts/checks/lib/copy/other-sport-words'),
  };
}

describe.each(REFRESH_SPORTS)('%s: the committed data files', (sport) => {
  let m: Awaited<ReturnType<typeof load>>;

  beforeAll(async () => {
    m = await load(sport);
  }, 120_000);

  afterAll(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  /** The fixtures of every league whose official schedule this build bundles. */
  const bundledFixtures = () =>
    [...new Set(m.leagues.ALL_DIVISIONS.filter((d) => d.official.mode === 'bundled').map((d) => d.leagueId))].flatMap((id) =>
      m.official.loadBundledFixtures(id),
    );

  it('the snapshot is this sport’s season, of the registry’s teams, every game at one address of its own', () => {
    const snapshot = m.data.getSnapshot();
    expect(m.current.SPORT_ID).toBe(sport);
    expect(snapshot.teams.map((t) => t.slug)).toEqual(m.teams.TEAMS.map((t) => t.slug));
    const season = m.current.MAXPREPS_SPORT_SEASON;
    if (season) expect([snapshot.season.genderSport, snapshot.season.sportSeasonId]).toEqual([season.genderSport, season.sportSeasonId]);
    const games = m.data.getGames();
    expect(games.filter((g) => !g.slug).map((g) => g.contestId)).toEqual([]);
    expect(new Set(games.map((g) => g.slug)).size).toBe(games.length);
    expect(new Set(games.map((g) => g.contestId)).size).toBe(games.length);
    // A game counts for a table of this build, or for none; and a postseason game for none.
    const divisions = new Set<string>(m.leagues.ALL_DIVISIONS.map((d) => d.id));
    for (const g of games) {
      if (g.countsFor !== null) {
        expect(divisions.has(g.countsFor), g.contestId).toBe(true);
        expect(g.postseason, g.contestId).toBeNull();
      }
    }
  });

  it('the player stats, the JV file and the rosters are of the same teams, and a school has an address', () => {
    const slugs = m.teams.TEAMS.map((t) => t.slug).sort();
    expect(m.playerStats.getPlayerStats().teams.map((t) => t.slug).sort()).toEqual(slugs);
    expect(m.jv.getJvFile().teams.map((t) => t.slug).sort()).toEqual(slugs);
    expect(m.rosters.getRosters().teams.map((t) => t.slug).sort()).toEqual(slugs);
    expect(m.jv.getJvFile().sportSeasonId).toBe(m.current.MAXPREPS_SPORT_SEASON?.jvSportSeasonId ?? null);
    for (const team of m.teams.TEAMS) {
      expect(m.playerStats.getTeamPlayerStats(team.slug), team.slug).toBeDefined();
      expect(m.rosters.getEnrichedTeamRoster(team.slug), team.slug).toBeDefined();
      expect(m.schools.schoolAddress(team.slug).street, team.slug).not.toBe('');
    }
  });

  it('lists players only in a build that lists them, and never prints a row as "null" or a stand-in under another number', () => {
    const rosters = m.rosters.getAllEnrichedRosters();
    if (!m.features.LISTS_PLAYERS) {
      expect(rosters.every((t) => t.players.length === 0)).toBe(true);
      expect(m.rosters.getAllJvSquads().every((t) => t.players.length === 0)).toBe(true);
      expect(m.playerStats.getPlayerStats().teams.every((t) => t.players.length === 0)).toBe(true);
      return;
    }
    // A stand-in keeps the number of its own MaxPreps row, which a coach may change without naming anybody.
    const entered = new Set(m.captures.readRosterCapture().teams.flatMap((t) => t.players.map((p) => `${t.slug} ${p.fullName} ${p.jersey}`)));
    for (const t of rosters) {
      for (const p of t.players) {
        expect(p.fullName, t.slug).not.toMatch(/\bnull\b/);
        if (p.firstName === null && /^Player #/.test(p.fullName)) expect(entered.has(`${t.slug} ${p.fullName} ${p.jersey}`), `${t.slug} ${p.fullName}`).toBe(true);
      }
    }
  });

  it('reads a stat line under its roster row’s name, never under the stand-in a source names', () => {
    if (!m.features.LISTS_PLAYERS) return;
    for (const team of m.teams.TEAMS) {
      const standIns = m.rosters.placeholderNames(team.slug);
      const stats = m.playerStats.getTeamPlayerStats(team.slug)!;
      for (const line of stats.players) expect(standIns.has(line.fullName), `${team.slug} ${line.fullName}`).toBe(false);
      for (const line of (stats.games ?? []).flatMap((g) => g.players)) expect(standIns.has(line.name), `${team.slug} ${line.name}`).toBe(false);
    }
  });

  it('serves a box score by its contest and team, and holds one only for a game of that team', () => {
    const games = new Map(m.data.getSnapshot().games.map((g) => [g.contestId, g]));
    for (const t of m.playerStats.getPlayerStats().teams) {
      for (const box of t.games ?? []) {
        expect(m.playerStats.getBoxScore(box.contestId, t.slug as (typeof m.teams.TEAMS)[number]['slug'])).toBe(box);
        // A box score is read only for a final in the run's snapshot; a later snapshot can only have dropped the
        // game (a contest MaxPreps deleted), never made it another team's.
        const game = games.get(box.contestId);
        if (game) expect([game.home.slug, game.away.slug], `${t.slug} ${box.contestId}`).toContain(t.slug);
      }
    }
  });

  it('shows a school’s own JV list or offers it, beside MaxPreps’ exactly when MaxPreps lists a JV player', () => {
    if (!m.features.LISTS_PLAYERS) return;
    const listedOnMaxPreps = (slug: string) => {
      const e = m.captures.readRosterCapture('jv').teams.find((t) => t.slug === slug);
      // A row that is only MaxPreps' stand-in ("Player Name", "Player #11") names nobody: the list leaves it off.
      const named = e?.players.some((p) => !(isPlaceholderRow(p) || isPlaceholderName(p.fullName.replace(/^null\s+/, ''))));
      return !!e && (e.status === 'ok' || e.status === 'carried-forward') && !!named && !!e.rosterUrl && !!e.fetchedAt;
    };
    const site = new Set(m.captures.readJvSiteRosters().teams.map((t) => t.slug));
    for (const team of m.teams.TEAMS) {
      const roster = m.jvRosters.getJvRoster(team.slug);
      // A team has a JV roster exactly when either source lists its players.
      expect(roster !== null, team.slug).toBe(site.has(team.slug) || listedOnMaxPreps(team.slug));
      if (!roster || !site.has(team.slug)) continue;
      // MaxPreps' is named as the other list only when it lists a JV player who is not on varsity.
      const onMaxPreps = m.rosters.getJvSquad(team.slug)!.lists.find((l) => l.source === 'maxpreps')?.count ?? 0;
      if (onMaxPreps > 0) expect(listedOnMaxPreps(team.slug), team.slug).toBe(true);
      expect([roster.source, roster.other?.source ?? 'none'].sort(), team.slug).toEqual(onMaxPreps > 0 ? ['maxpreps', 'school-site'] : ['none', 'school-site']);
      // The fuller list is the one shown.
      if (roster.other) expect(roster.players.length >= roster.other.count, team.slug).toBe(true);
    }
  });

  it('lets no JV game the sources list count for a varsity table or a postseason', () => {
    for (const g of m.jv.getJvMerge().games) {
      expect(g.countsFor, g.contestId).toBeNull();
      expect(g.postseason, g.contestId).toBeNull();
    }
  });

  it('lists every JV row of the file, or leaves it out with a reason and no page', () => {
    const { unset, copies } = m.jv.getJvUnlisted();
    const left = [...m.jv.getJvCorrections().excluded, ...unset, ...copies];
    for (const d of left) {
      expect(d.reason, d.game.contestId).not.toBe('');
      expect(m.jv.getJvGameSlug(d.game.contestId), d.game.contestId).toBeUndefined();
    }
    for (const d of copies) expect(m.jv.getJvGameSlug(d.copyOf), d.game.contestId).toBeDefined();
    const rows = new Set(m.jv.getJvFile().games.map((g) => g.contestId));
    const listed = m.jv.getJvGames().filter((g) => rows.has(g.contestId));
    expect(listed.length + left.filter((d) => rows.has(d.game.contestId)).length).toBe(rows.size);
    // A start no school game has is not shown; a league's schedule may give the game its own.
    for (const [id, start] of withholdImplausibleStarts(m.jv.getJvCorrections().games).withheld) {
      const g = listed.find((x) => x.contestId === id);
      if (g) expect(g.isTimeTba || g.dateLocal.slice(11, 16) !== start, id).toBe(true);
    }
  });

  it('gives every JV slot of a bundled schedule exactly one JV game, and adds none the schedule does not list', () => {
    const fixtures = bundledFixtures();
    const merge = m.jv.getJvOfficialMerge();
    expect(merge.slots).toBe(fixtures.filter((f) => f.jv).length);
    expect(merge.matched + merge.moved + merge.added.length).toBe(merge.slots);
    const withoutJv = new Set(fixtures.filter((f) => !f.jv).map((f) => f.id));
    for (const id of merge.added) expect(withoutJv.has(m.jvOfficial.officialJvFixtureId(id) ?? ''), id).toBe(false);
    for (const slot of merge.claims.values()) expect(withoutJv.has(slot.fixtureId), slot.fixtureId).toBe(false);
    // A game listed from the schedule is a league game with no score: still to be played, or its day passed unreported.
    const today = localDateKey(m.jv.getJvFetchedAt());
    const slotOf = new Map(m.jvOfficial.jvSlotsOf(m.data.getSnapshot().games, m.data.getOfficialFixtures()).map((s) => [s.fixtureId, s]));
    const added = m.jv.getJvGames().filter((g) => m.jvOfficial.isOfficialJvContestId(g.contestId));
    expect(added).toHaveLength(merge.added.length);
    for (const g of added) {
      expect(g.status, g.contestId).toBe(m.jvOfficial.jvSlotIsPast(slotOf.get(m.jvOfficial.officialJvFixtureId(g.contestId)!)!, today) ? 'score-pending' : 'scheduled');
      expect([g.home.score, g.away.score], g.contestId).toEqual([null, null]);
      expect(g.countsFor, g.contestId).toBe(g.leagueDivision);
      expect(m.jv.getJvClassification(g.contestId), g.contestId).toMatchObject({ kind: 'league', via: 'official-fixture' });
    }
  });

  it('lists a school every JV league game its schedule gives it, each counted for its own division', () => {
    const fixtures = bundledFixtures().filter((f) => f.jv);
    // A bundle carries a JV slot on every fixture of a division or on none.
    const scheduled = new Set(fixtures.map((f) => f.division));
    for (const team of m.teams.TEAMS.filter((t) => scheduled.has(t.division))) {
      const league = m.jv.getJvGamesForTeam(team.slug).filter((g) => g.countsFor !== null);
      const expected = fixtures.filter((f) => f.homeSlug === team.slug || f.awaySlug === team.slug).length;
      // A coach may list a league game twice or on a day no slot claims; never fewer than the schedule's. A school
      // with no JV slot has none: within a scheduled division only a slot's game counts (src/domain/levels/jv-standings.ts rule 0).
      if (expected === 0) expect(league.map((g) => g.contestId), team.slug).toEqual([]);
      else expect(league.length, team.slug).toBeGreaterThanOrEqual(expected);
      expect(league.every((g) => g.countsFor === team.division), team.slug).toBe(true);
    }
  });

  it('lists every freshman game once, at its own URL, apart from varsity and the JV', () => {
    const fr = m.freshman;
    if (!fr.hasFreshmanLevel()) {
      expect([fr.getFreshmanFile(), fr.getFreshmanGames(), fr.getFreshmanGameSlugs(), fr.getFreshmanFetchedAt()]).toEqual([null, [], [], null]);
      return;
    }
    const file = fr.getFreshmanFile()!;
    expect(file.teams.map((t) => t.slug)).toEqual(m.teams.TEAMS.map((t) => t.slug));
    const games = fr.getFreshmanGames();
    const slugs = fr.getFreshmanGameSlugs();
    expect(new Set(slugs).size).toBe(games.length);
    for (const [i, g] of games.entries()) {
      // No freshman game counts for a table or a postseason, and no placeholder of MaxPreps' is printed as a name.
      expect(g.countsFor, g.contestId).toBeNull();
      expect(g.postseason, g.contestId).toBeNull();
      expect(fr.getFreshmanGameBySlug(slugs[i])).toBe(g);
      expect(fr.freshmanGameHref(g)).toBe(`/freshman/game/${slugs[i]}`);
      for (const side of [g.home, g.away]) expect(side.name).not.toMatch(/^Non Freshman Opponent$|^Freshman Opponent$/);
    }
    const varsity = new Set(m.data.getSnapshot().games.map((g) => g.contestId));
    expect(games.some((g) => varsity.has(g.contestId))).toBe(false);
    // Every row of the file is listed or left out with a reason, and a row left out has no page. A school's own site can
    // list a game MaxPreps does not.
    const rows = new Set(file.games.map((g) => g.contestId));
    expect(games.filter((g) => rows.has(g.contestId)).length + fr.getFreshmanDropped().length).toBe(rows.size);
    for (const d of fr.getFreshmanDropped()) {
      expect(d.reason, d.game.contestId).not.toBe('');
      expect(fr.freshmanGameHref(d.game), d.game.contestId).toBeUndefined();
    }
    // A school's games and a day's games are the same rows.
    for (const team of m.teams.TEAMS) {
      for (const g of fr.getFreshmanGamesForTeam(team.slug)) expect(fr.getFreshmanGamesOn(g.dateKey), team.slug).toContain(g);
    }
    expect(fr.getFreshmanDates()).toEqual([...new Set(games.map((g) => g.dateKey))].sort());
  });

  it('draws each published bracket once, of registry teams, and links every bracket game of ours to its card', () => {
    const snapshot = m.data.getSnapshot();
    const brackets = snapshot.playoffs?.brackets ?? [];
    // Before a bracket is published there is none to draw.
    if (brackets.length === 0) return;
    expect(new Set(brackets.map((b) => b.bracketId)).size).toBe(brackets.length);
    const drawn = m.bracketsView.tournamentBracketsView(brackets, snapshot.games, m.data.getToday());
    expect(new Set(drawn.brackets.map((b) => b.id)).size).toBe(drawn.brackets.length);
    for (const b of drawn.brackets) {
      const slugs = b.rounds.flatMap((r) => r.ties.flatMap((t) => t.lines.map((l) => l.slug))).filter((slug) => slug !== null);
      for (const slug of slugs) expect(m.teams.getTeamBySlug(slug), `${b.name} ${slug}`).toBeDefined();
    }
    const cards = new Map(drawn.brackets.flatMap((b) => b.rounds.flatMap((r) => r.ties.map((t) => [t.contestId, t.id] as const))));
    const inBrackets = new Set(brackets.flatMap((b) => b.matchups.map((x) => x.contestId)));
    for (const g of snapshot.games.filter((x) => x.bracket?.published && inBrackets.has(x.contestId))) {
      expect(cards.get(g.contestId), g.contestId).toBeDefined();
      expect(m.bracketLink.getBracketLink(g)?.href, g.contestId).toBe(`/playoffs#${cards.get(g.contestId)}`);
    }
  });

  it('a league read from its own site holds a round robin’s games and its bracket’s, each from that site', () => {
    const season = m.current.SPORT_SEASON;
    if (season.primary !== 'teamsideline') return;
    const [league] = m.leagues.LEAGUE_IDS.map((id) => m.leagues.getLeague(id));
    const [division] = league.divisions;
    const pairsOf = (division.expectedTeams * (division.expectedTeams - 1)) / 2;
    const rounds = league.postseason.kind === 'league-tournament' ? league.postseason.rounds.length : 0;
    /**
     * At most `meetings` league games a pair, and at most the bracket's games, every one read from the league's page. A
     * game put off may keep its old row beside the new one, so the league games counted are those with a score.
     */
    const holdsTheSeason = (games: readonly Game[], scheduleId: string): void => {
      const playoffs = games.filter((g) => /-g\d+$/.test(g.contestId));
      const regular = games.filter((g) => !/-g\d+$/.test(g.contestId) && g.status === 'final');
      for (const g of games) {
        expect(g.contestId.startsWith(`teamsideline:${scheduleId}-`), g.contestId).toBe(true);
        expect(g.provenance.scores, g.contestId).toBe('teamsideline');
      }
      const meetings = new Map<string, number>();
      for (const g of regular) {
        const pair = [g.home.slug, g.away.slug].sort().join('~');
        meetings.set(pair, (meetings.get(pair) ?? 0) + 1);
      }
      for (const [pair, n] of meetings) expect(n, pair).toBeLessThanOrEqual(division.meetings ?? 1);
      expect(regular.length).toBeLessThanOrEqual(pairsOf * (division.meetings ?? 1));
      expect(playoffs.length).toBeLessThanOrEqual(rounds);
    };
    const snapshot = m.data.getSnapshot();
    holdsTheSeason(snapshot.games, season.pages.main.scheduleId);
    // A game before the playoffs is a league game; a playoff game counts for no table.
    for (const g of snapshot.games) expect(g.countsFor, g.contestId).toBe(g.postseason === null ? division.id : null);
    expect(snapshot.playoffs).toBeNull();
    expect(snapshot.sources.map((s) => s.id)).toEqual(['teamsideline']);
    const second = m.jv.getJvFile();
    holdsTheSeason(second.games, season.pages.second.scheduleId);
    for (const t of second.teams) expect([t.maxpreps.status, t.sblive.status], t.slug).toEqual(['unavailable', 'unavailable']);
  });

  it('joins every club tie, commitment and profile to a row of a roster, and lists no school without one on /recruiting', () => {
    if (!m.features.HAS_RECRUITING) return;
    const file = m.clubs.getClubsFile();
    expect(file.season).toBe(m.rosters.getRosters().season);
    for (const a of [...file.affiliations, ...file.jvAffiliations]) {
      expect(m.clubs.getClub(a.club), a.club).toBeDefined();
      expect(m.clubs.getAffiliatedPlayer(a).fullName).toBe(a.fullName);
    }
    // A JV tie joins its person's row on the school's JV squad, and is shown there and on its club's page, marked JV.
    for (const a of file.jvAffiliations) {
      expect(m.clubs.getAffiliatedPlayer(a).level, a.fullName).toBe('jv');
      const shown = m.clubLines.jvPlayerClubGroups(a.teamSlug, a.playerId).flatMap((g) => g.clubs.map((c) => `${g.status} ${c.slug}`));
      expect(shown, `${a.teamSlug} / ${a.fullName}`).toContain(`${a.status} ${a.club}`);
    }
    for (const club of new Set(file.jvAffiliations.map((a) => a.club))) {
      const jvRows = m.clubView.buildClubPageView(club)!.groups.flatMap((g) => g.rows).filter((r) => r.facts[0] === 'JV');
      const tied = [...new Set(file.jvAffiliations.filter((a) => a.club === club).map((a) => m.rosters.shownNameOf(a.fullName, a.teamSlug)))].sort();
      expect([...new Set(jvRows.map((r) => r.name))].sort(), club).toEqual(tied);
      for (const r of jvRows) expect(r.school.href, club).toMatch(/#jv-roster$/);
    }
    // A commitment is on its player's row, naming a sport only when it is not this build's.
    for (const c of m.commits.getCommitments()) {
      const line = m.commitLine.playerCommitLine(c.teamSlug, c.playerId);
      expect(line, `${c.teamSlug} / ${c.fullName}`).toBeDefined();
      expect(line!.sport).toBe(c.sport === m.current.SPORT.id ? null : m.commitLine.SPORT_WORDS[c.sport]);
      expect(line!.college.href).toBe(`/commits#${m.commitLine.commitAnchor(c)}`);
    }
    // A commitment of a player only her school's list names is on a row of that list, and /recruiting shows it.
    const schools = m.recruitingView.buildRecruitingView().regions.flatMap((r) => r.leagues.flatMap((l) => l.schools));
    const bySchoolList = new Set<string>(m.rosters.getAllEnrichedRosters().filter((t) => t.record === 'school').map((t) => t.slug));
    for (const c of m.commits.getCommitments().filter((x) => m.commits.getCommittedPlayer(x).athleteIds.length === 0)) {
      const who = `${c.teamSlug} / ${c.fullName}`;
      expect(bySchoolList.has(c.teamSlug), who).toBe(true);
      expect(m.commits.getCommittedPlayer(c), who).toMatchObject({ key: c.playerId, playerId: c.playerId, fullName: c.fullName, level: 'varsity' });
      const row = schools.find((s) => s.slug === c.teamSlug)?.rows.find((r) => r.key === c.playerId);
      expect(row?.commitment ?? null, who).not.toBeNull();
    }
    const profiles = [
      ...m.rosters.getAllEnrichedRosters().flatMap((t) => t.players.flatMap((p) => p.profiles)),
      ...m.jvProfiles.getJvProfilesFile().teams.flatMap((t) => t.players.flatMap((p) => p.profiles)),
    ];
    expect(profiles.every((p) => p.sport !== m.current.SPORT.id)).toBe(true);
    const view = m.recruitingView.buildRecruitingView();
    for (const region of view.regions) {
      for (const league of region.leagues) for (const school of league.schools) expect(school.rows.length, school.slug).toBeGreaterThan(0);
    }
  });

  it('says nothing was searched while the clubs file is a placeholder, and claims no tie in a sport without ties', () => {
    if (!m.features.HAS_RECRUITING) return;
    const view = m.clubView.buildClubsIndexView();
    expect(view.researched).toBe(m.clubs.getClubsFile().notes.length > 0 || view.clubCount > 0);
    if (!view.researched) {
      expect(view.regionsWithoutClubsSentence).toBeNull();
      expect(view.regionsNotSearchedSentence).toBeNull();
    }
    if (view.clubCount === 0) expect(view.regions).toEqual([]);
    if (m.current.SPORT.scoring.allowsTies) return;
    // A player's commitment in another sport ("1 in soccer" in the /commits lede's by-sport count) is a fact about the
    // player, not this site naming another build's program. Only that count, and only in the /commits lede, is taken
    // out, so any other use of the word ("this soccer site", or "No. 1 in soccer" in another lede) is still found.
    const sportWords = [
      ...new Set(m.commits.getCommitsFile().commitments.filter((c) => c.sport !== m.current.SPORT.id).map((c) => m.commitLine.SPORT_WORDS[c.sport])),
    ];
    const commitsLede = sportWords.reduce(
      (text, w) => text.replace(new RegExp(`\\b\\d+ in ${w}\\b`, 'g'), ' '),
      m.commitView.buildCommitsView().lede,
    );
    const words = [
      view.lede,
      commitsLede,
      m.recruitingView.buildRecruitingView().lede,
      ...m.recruitingView.buildRecruitingView().regions.map((r) => r.summary),
    ].join(' ');
    expect(m.copyRules.noTiesSportClaims(words)).toEqual([]);
  });
});
