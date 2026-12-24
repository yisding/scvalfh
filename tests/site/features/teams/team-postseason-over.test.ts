/**
 * Team pages once the postseason is over, on the frozen end-of-season snapshot (tests/fixtures/field-hockey-2026-final,
 * helpers.ts stubFinal2026Snapshot): every team's postseason line, and the empty Next card under it, is read from the
 * results and the snapshot's day, so a data refresh moves them with no copy to edit by hand. The invariant here is
 * what keeps that true: once a team's postseason has had its last day, its line projects nothing, promises no game,
 * and says no event "is under way". The frozen snapshot is a finished season, so every case below always runs; no
 * school is named, only what each kind of postseason must read like.
 *
 * - CCS and San Diego Section bracket teams read their finish ('CCS Division 1 champion', 'Lost in the CCS
 *   Division 2 semifinal', 'Won the Open Division final'), and a team that went out early ends with how its bracket
 *   ended, never the next round as still to come (src/site/features/teams/postseason-line.ts bracketAwareLine).
 * - A CCS or San Diego team in no bracket reads 'Not in the CCS field' / 'Not in the San Diego Section playoffs'
 *   (src/site/features/playoffs/team-postseason-line.ts).
 * - The EAL's Super Regional and the Tournament of Champions read the team's finish off the event's bracket
 *   (src/site/shared/brackets/outside-tournament-bracket-view.ts eventFinish).
 * - The MCAL tournament's teams below the line read it in the past tense once it is complete.
 */
import { beforeAll, describe, expect, it } from 'vitest';

import { stubFinal2026Snapshot } from '../../../support/helpers';
import { importSeason, type Season } from '../../../support/season';

type Data = Season;
type Leagues = typeof import('../../../../src/catalog/leagues/leagues');
type Teams = typeof import('../../../../src/catalog/teams/teams');
type View = typeof import('../../../../src/site/features/teams/team-view');
type Sections = typeof import('../../../../src/catalog/leagues/config/sections');

stubFinal2026Snapshot();

let data: Data;
let leagues: Leagues;
let teams: Teams;
let view: View;
let sections: Sections;

beforeAll(async () => {
  data = await importSeason();
  leagues = await import('../../../../src/catalog/leagues/leagues');
  teams = await import('../../../../src/catalog/teams/teams');
  view = await import('../../../../src/site/features/teams/team-view');
  sections = await import('../../../../src/catalog/leagues/config/sections');
}, 600_000);

/** The last day of a league's postseason, by its kind. */
function postseasonLastDay(leagueId: string): string {
  const league = leagues.getLeague(leagueId as Parameters<Leagues['getLeague']>[0]);
  const ps = league.postseason;
  switch (ps.kind) {
    case 'ccs-ladder':
      return sections.ccsLastDay(sections.CCS!.keyDates);
    case 'league-tournament':
      return [...ps.rounds].map((r) => r.date).sort().at(-1)!;
    case 'unbracketed-tournament':
    case 'section-playoffs':
      return ps.dates.last;
    case 'no-postseason':
      return leagues.outsideTournamentOf(league.sectionId)?.window.last ?? '0000-00-00';
  }
}

describe('team pages after the postseason (the frozen 2026 snapshot)', () => {
  it('is a finished season: every league’s postseason has had its last day', () => {
    const today = data.getToday();
    for (const league of leagues.LEAGUES) expect(today > postseasonLastDay(league.id), league.id).toBe(true);
  });

  it('no team’s status projects, promises a game, or calls an event under way', () => {
    const stale = [
      /Projected from the table/,
      /\bis under way\b/,
      /at-large berths are the CCS committee/,
      /^Placed by the Section$/,
      /^At-large consideration$/,
      /^Automatic qualifier$/,
      /^(Super Regional place|In the Tournament of Champions)$/,
      /\bplays\b/,
      /\bgoes on to\b/,
      /\bwe list each\b|\bwe will list\b/i,
      /\bfollows?,/,
    ];
    const problems: string[] = [];
    for (const team of teams.TEAMS) {
      const page = view.buildTeamPageView(team.slug)!;
      const line = page.postseasonLine;
      const card = page.nextCard;
      const texts = [line?.label ?? '', line?.sentence ?? '', line?.caveat ?? '', card.kind === 'none' ? card.body : ''];
      for (const text of texts) {
        for (const pattern of stale) if (pattern.test(text)) problems.push(`${team.slug}: ${pattern} — “${text}”`);
      }
    }
    expect(problems).toEqual([]);
  });

  it('each CCS division has one champion and one runner-up, and every other CCS team lost in a round or was not in the field', () => {
    const ccs = teams.TEAMS.filter((t) => leagues.getLeague(t.league).postseason.kind === 'ccs-ladder');
    const lines = ccs.map((t) => view.buildTeamPageView(t.slug)!.postseasonLine);
    const labels = lines.map((line) => line?.label ?? 'NULL');
    for (const label of labels) {
      expect(label).toMatch(/^(CCS Division \d (champion|runner-up)|Lost in the CCS Division \d (quarterfinal|semifinal)|Not in the CCS field)$/);
    }
    const divisions = new Set(labels.flatMap((l) => /CCS Division \d/.exec(l)?.[0] ?? []));
    expect(divisions.size).toBeGreaterThan(0);
    for (const division of divisions) {
      expect(labels.filter((l) => l === `${division} champion`), division).toHaveLength(1);
      expect(labels.filter((l) => l === `${division} runner-up`), division).toHaveLength(1);
      // Two semifinals and four quarterfinals lose one team each: an eight-team bracket, whoever is in it.
      expect(labels.filter((l) => l === `Lost in the ${division} semifinal`), division).toHaveLength(2);
      expect(labels.filter((l) => l === `Lost in the ${division} quarterfinal`), division).toHaveLength(4);
    }
    // An early exit ends with how its bracket finished, never a later round as still to come.
    const early = lines.filter((line) => line && /^Lost in the CCS Division \d/.test(line.label));
    expect(early.length).toBeGreaterThan(0);
    for (const line of early) {
      const division = /CCS Division \d/.exec(line!.label)![0];
      expect(line!.sentence, line!.label).toMatch(new RegExp(` won ${division}\\.$`));
    }
  });

  it('San Diego Section teams read their finish, and never the word champion (DESIGN §24.5)', () => {
    const sds = teams.TEAMS.filter((t) => leagues.getLeague(t.league).postseason.kind === 'section-playoffs');
    expect(sds.length).toBeGreaterThan(0);
    for (const t of sds) {
      const line = view.buildTeamPageView(t.slug)!.postseasonLine!;
      expect(line.label, t.slug).toMatch(/^(Won the .+ final|Lost in the .+|Not in the San Diego Section playoffs)$/);
      expect(`${line.label} ${line.sentence}`, t.slug).not.toMatch(/champion/i);
    }
  });

  it('the Super Regional and the Tournament of Champions read each team’s finish', () => {
    const eal = teams.TEAMS.filter((t) => t.league === 'eal').map((t) => view.buildTeamPageView(t.slug)!.postseasonLine!.label);
    expect(eal.filter((l) => l === 'Won the Super Regional')).toHaveLength(1);
    expect(eal.filter((l) => l === 'Runner-up in the Super Regional')).toHaveLength(1);
    const toc = teams.TEAMS.filter((t) => t.league === 'sunset' || t.league === 'independents').map(
      (t) => view.buildTeamPageView(t.slug)!.postseasonLine!.label,
    );
    expect(toc.filter((l) => l === 'Won the Tournament of Champions')).toHaveLength(1);
    expect(toc.filter((l) => l === 'Runner-up in the Tournament of Champions')).toHaveLength(1);
    for (const l of [...eal, ...toc]) expect(l).not.toMatch(/eliminat|seed/i);
  });

  it('a league-tournament team that played no tournament game reads the finished tournament in the past tense', () => {
    const inTournament = new Set(
      data.getGames().filter((g) => g.postseason?.kind === 'mcal-tournament').flatMap((g) => [g.home.slug, g.away.slug]),
    );
    const below = teams.TEAMS.filter(
      (t) => leagues.getLeague(t.league).postseason.kind === 'league-tournament' && !inTournament.has(t.slug),
    );
    expect(below.length).toBeGreaterThan(0);
    for (const team of below) {
      const line = view.buildTeamPageView(team.slug)!.postseasonLine!;
      expect(line.sentence, team.slug).toMatch(/^The \S+ .+ tournament was played without .+; its season ended with its last league game\.$/);
      expect(line.sentence, team.slug).toContain(` was played without ${team.shortName};`);
    }
  });
});
