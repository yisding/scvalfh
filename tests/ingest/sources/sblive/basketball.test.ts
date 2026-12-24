/** si.com for the boys basketball build (tests/support/sblive-winter.ts). */
import { describeWinterSblive } from '../../../support/sblive-winter';

describeWinterSblive({
  sport: 'basketball',
  segment: 'basketball',
  teamCount: 158,
  noJv: [
    'monterey-bay-academy', 'summit-tahoma', 'kipp-navigate', 'stratford',
    'june-jordan', 'sterne', 'calvary-christian-sj', 'chesterton-st-james', 'hillbrook', 'khan-lab',
    'rise-university-prep', 'silicon-valley-international',
  ],
  // si.com's team search finds no boys basketball team for these two CCS independents (2026-12-07).
  noSblive: ['calvary-christian-sj', 'chesterton-st-james'],
  namesakes: [
    'Fremont', 'Independence', 'Lincoln', 'Live Oak', 'Los Altos', 'Mountain View', 'Oak Grove', 'Pioneer',
    'Santa Clara', 'El Camino', 'Jefferson', 'Serra',
    'Marina', 'St. Francis', 'Cristo Rey', 'The Nueva School', 'Oakwood', 'Trinity Christian',
    'Marshall', 'Washington', 'Burton',
  ],
  page: { file: 'basketball-team-155793-homestead-mustangs.html', slug: 'homestead', sbliveTeamId: '155793' },
});
