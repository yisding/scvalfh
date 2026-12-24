/**
 * What each level's file says of itself (`source.notes`). They are data: written into data/<sport>/jv.json and
 * freshman.json word for word, the old paths in them included.
 */

import { INDEPENDENT_LEAGUES, LEAGUES_PROPER } from '../../catalog/leagues/leagues';

export const JV_NOTES = [
  `One entry per registry school, all ${LEAGUES_PROPER.length} leagues and the ${INDEPENDENT_LEAGUES.map((l) => l.name).join(', ')}. games are MaxPreps’ JV contests (the schedule feed read with the JV season id), built exactly as a varsity game is; sblive are si.com’s scored JV finals from each school’s JV team page.`,
  'The site shows lib/jv/jv-merge.ts over these two lists: MaxPreps first; si.com fills a score MaxPreps lacks, adds a game MaxPreps does not list, and is noted beside a MaxPreps score it disagrees with.',
  'A si.com JV side is one of ours only by its si.com JV team id (lib/jv/jv-teams.ts), never by name.',
  'JV games are kept apart from varsity: no varsity standings, leaders, ratings or postseason read them. games are stored unclassified; lib/jv/jv-standings.ts decides at load which JV table each counts for, from its varsity counterpart.',
  'A source with status carried-forward kept the previous file’s rows after a failed fetch; its own fetchedAt says when those rows were read.',
  'boxScores, where present, are the JV team’s box scores (team-contest-player-stats), one per MaxPreps JV final of the school’s whose row in its per-game JV stats table (stats) has a count above zero, read as the varsity ones in player-stats.json are and joined to jv-rosters.json and rosters.json on the career id. unreadBoxScores are finals whose box score could not be read and none is kept.',
];

export const FRESHMAN_NOTES = [
  `One entry per registry school, all ${LEAGUES_PROPER.length} leagues. games are MaxPreps’ freshman contests (the schedule feed read with the freshman season id), built exactly as a JV game is.`,
  'MaxPreps is the only source of the freshman level: sblive is empty and si.com unavailable for every school.',
  'Freshman games are kept apart from varsity and JV: no table, record, leader board, rating or postseason of either reads them, and the site keeps no freshman tables (owner decision, 2026-11-25).',
  'A source with status carried-forward kept the previous file’s rows after a failed fetch; its own fetchedAt says when those rows were read.',
];

export const TEAMSIDELINE_NOTES = [
  'One entry per registry school. games are the league\u2019s own second-level schedule page (lib/sports/shape.ts TeamsidelineSportSeason.pages.second), read as the varsity build reads its main page (lib/sources/teamsideline-games.ts); league says whether it was read this run.',
  'MaxPreps and si.com carry none of these schools, so both are unavailable for every team.',
  'JV games are kept apart from the main level: no table, leader board, rating or playoff picture of the main level reads them. games are stored unclassified; lib/jv/jv-standings.ts decides at load which second-level table each counts for, from its main-level counterpart.',
  'A league page that cannot be read keeps the previous file\u2019s games (league status carried-forward, with the previous read\u2019s fetchedAt).',
];
