/**
 * The sport seam (src/catalog/sports/, docs/sports/one-build-per-sport.md): the field hockey definition's season ids,
 * source addresses and stat lines, each pinned to its literal value, so a change to the definition (a new season's ids,
 * scripts/season/discover-season.ts) is one a person confirms here. The other sports' pins are in each sport's own
 * tests, such as ./volleyball.test.ts and ../leagues/soccer.test.ts. A tuning constant or a site name is not pinned:
 * the code is its one statement.
 */
import { describe, expect, it } from 'vitest';

import * as format from '../../../src/catalog/sports/deciders';
import { leagueSportWords } from '../../../src/catalog/leagues/league-names';
import { FIELD_STAT_KEYS, GOALIE_STAT_KEYS } from '../../../src/domain/players/player-stats-schema';
import * as season from '../../../src/catalog/sports/current-season';
import { CCS_ICAL_URL } from '../../../src/ingest/sources/ccs';
import { CIFSS_SEASON_FROM, CIFSS_SPORT_ID } from '../../../src/ingest/sources/cifss';
import { POLITE_USER_AGENT } from '../../../src/ingest/sources/http';
import { SBLIVE_GAME_PATH_PREFIX } from '../../../src/ingest/sources/sblive/games';
import { VNN_SUMMARY_RE } from '../../../src/ingest/sources/vnn-ics';
import { FIELD_HOCKEY, FIELD_HOCKEY_GIRLS_SEASON } from '../../../src/catalog/sports/field-hockey';
import { GENDER_NAME, PROGRAM_WORDS, SPORT, SPORT_AUDIENCE, SPORT_SEASON, MAXPREPS_SPORT_SEASON } from '../../../src/catalog/sports/current';

describe('the current sport', () => {
  it('is girls varsity field hockey, fall 2026', () => {
    expect(SPORT).toBe(FIELD_HOCKEY);
    expect(SPORT_SEASON).toBe(FIELD_HOCKEY_GIRLS_SEASON);
    expect(SPORT_SEASON.sport).toBe(SPORT);
    expect(GENDER_NAME).toBe('Girls');
    expect(PROGRAM_WORDS).toBe('girls varsity');
    expect(SPORT_AUDIENCE).toBe('girls varsity field hockey');
  });

  it("keeps MaxPreps' stored season words consistent with the sport they name", () => {
    expect(SPORT_SEASON.label).toBe(
      `${GENDER_NAME} ${SPORT_SEASON.level} ${SPORT.maxpreps.sportName} ${SPORT_SEASON.term} ${SPORT_SEASON.year}`,
    );
    expect(MAXPREPS_SPORT_SEASON?.genderSport).toBe(`${SPORT_SEASON.gender},${SPORT.id.replace(/-/g, '')}`);
  });
});

describe('how the sport ends a game (Sport.scoring), mirrored in src/catalog/sports/deciders for client modules', () => {
  it('is sudden-victory overtime, a shootout where a game must have a winner, and ties otherwise', () => {
    expect(SPORT.scoring).toMatchObject({ allowsTies: true, overtime: 'sudden-victory', tiebreak: { words: 'a shootout', tag: 'SO' } });
    expect(format.SPORT_HAS_NO_TIES).toBe(!SPORT.scoring.allowsTies);
    expect(format.SPORT_TIEBREAK_WORDS).toBe(SPORT.scoring.tiebreak?.words);
    expect(format.SPORT_TIEBREAK_TAG).toBe(SPORT.scoring.tiebreak?.tag);
    expect(format.SPORT_OVERTIME_IS_SUDDEN_VICTORY).toBe(true);
    expect(format.SPORT_COUNTS_OVERTIMES).toBe(true);
  });
});

describe('src/catalog/sports/current-season.ts, derived from the sport', () => {
  it('gives field hockey’s season exactly', () => {
    expect(season.SBLIVE_WEB).toBe('https://www.si.com/high-school/stats/california/field-hockey');
    expect(season.MAXPREPS_SPORT_WEB).toBe('https://www.maxpreps.com/ca/field-hockey');
    expect(season.BOOTSTRAP_URL).toBe('https://www.maxpreps.com/ca/field-hockey/');
    expect(season.SEASON_YEAR).toBe('26-27');
    expect(season.SEASON_LABEL).toBe('Girls Varsity Field Hockey Fall 26-27');
    expect(season.SEASON_CALENDAR_YEAR).toBe('2026');
    expect(season.SEASON_DISPLAY).toBe('Fall 2026');
    expect(season.SPORT_SEASON_ID).toBe('e302eb3e-1a32-4f2d-934b-6f9d454f721e');
    expect(season.ALL_SEASON_ID).toBe('bfacc9ec-145e-4659-ba7e-0824d163d5fc');
    expect(season.GENDER_SPORT).toBe('girls,fieldhockey');
    expect(season.TEAM_LEVEL).toBe('Varsity');
    expect(season.JV_SPORT_SEASON_ID).toBe('fae4fc22-6de6-47ae-972d-e290b0ec31ef');
    expect(season.CCS_BRACKET_URL).toBe(
      'https://www.maxpreps.com/tournament/3jB4uWWtwk20vrdggAkzMA/field-hockey-26/' +
        '2026-central-coast-section-field-hockey-championship.htm',
    );
    expect(season.SOURCE_LINKS).toEqual({
      maxpreps: 'https://www.maxpreps.com/ca/field-hockey/',
      sblive: 'https://www.si.com/high-school/stats/california/field-hockey',
      ccs: 'https://cifccs.org/sports/fh/index',
      ccsCalendar: 'https://cifccs.org/calendar/Field_Hockey?print=ical',
      cifss: 'https://www.cifsshome.org/widget/schedule-score',
    });
  });
});

describe('the sources, derived from the sport', () => {
  it('build field hockey’s URLs, ids and patterns exactly', () => {
    expect(SBLIVE_GAME_PATH_PREFIX).toBe('/california/field-hockey/games/');
    expect(CIFSS_SPORT_ID).toBe(30);
    expect(CIFSS_SEASON_FROM).toBe('2026-08-01');
    expect(CCS_ICAL_URL).toBe('https://cifccs.org/calendar/Field_Hockey?print=ical');
    expect(VNN_SUMMARY_RE.source).toBe('^(Girls (Varsity|JV) Field Hockey) (vs|at) (.+)$');
    expect(POLITE_USER_AGENT).toMatch(/^scvalfh\/1\.0 \(NorCal girls field hockey scoreboard; unofficial fan site; /);
  });
});

describe('the player-stat lines, per sport', () => {
  it("keep the field hockey player-stat lines, in display order", () => {
    expect(FIELD_STAT_KEYS).toEqual([
      'gamesPlayed', 'minutes', 'goals', 'assists', 'points', 'shots', 'shotsOnGoal', 'gameWinningGoals', 'steals',
    ]);
    expect(GOALIE_STAT_KEYS).toEqual([
      'gamesPlayed', 'minutes', 'overtimeMinutes', 'opponentShotsOnGoal', 'saves', 'goalsAgainst', 'shutouts', 'wins',
      'losses', 'ties',
    ]);
    expect([SPORT.stats.pointsPerGoal, SPORT.stats.pointsPerAssist]).toEqual([2, 1]);
  });
});

describe('the words, derived from the sport', () => {
  it("add the sport to a league's name unless the name already says it", () => {
    expect(leagueSportWords('scval')).toBe('Santa Clara Valley Athletic League girls varsity field hockey');
    expect(leagueSportWords('sunset')).toMatch(/field hockey league, girls varsity$/i);
  });
});
