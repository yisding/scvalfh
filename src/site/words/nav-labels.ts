import { SECOND_LEVEL } from './level-words';

/**
 * One name per destination: the header nav, the phone bar, the More sheet and the footer index (src/site/shell/
 * nav-links.ts) and the pages that link to a section all print these words.
 */
export const NAV_LABELS = {
  scores: 'Scores',
  standings: 'Standings',
  playoffs: 'Playoffs',
  teams: 'Teams',
  leaders: 'Leaders',
  // The second level: 'JV', or the VAL's '6th/7th' (level-words.ts).
  jv: SECOND_LEVEL.short,
  history: 'History',
  about: 'About',
  report: 'Report an error',
  // The club season's hub (/club-season, DESIGN §40): volleyball's.
  clubSeason: 'Club season',
  // The club tournaments and the clubs in them (DESIGN §57, §59): field hockey's.
  tournaments: 'Tournaments',
  clubs: 'Clubs',
  // The two lists of clubs (DESIGN §75.3): this site's own state's, at /clubs, and every other state's.
  californiaClubs: 'California clubs',
  nationalClubs: 'National clubs',
  // The national club rating's clubs in order (/rankings, DESIGN §78): field hockey's.
  rankings: 'Club rankings',
  // Every NCAA field hockey team in order (/college-rankings, DESIGN §83): field hockey's.
  collegeRankings: 'College rankings',
} as const;
