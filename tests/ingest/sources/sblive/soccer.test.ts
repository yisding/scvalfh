/** si.com for the girls soccer build (tests/support/sblive-winter.ts). */
import { describeWinterSblive } from '../../../support/sblive-winter';

describeWinterSblive({
  sport: 'soccer',
  segment: 'girls-soccer',
  teamCount: 138,
  noJv: [
    'eastside', 'monterey-bay-academy', 'summit-tahoma', 'summit-prep', 'kipp-navigate',
    'balboa-sf', 'ica-sf', 'ruth-asawa-sota', 'burton', 'marshall-sf', 'mission-sf', 'oconnell',
    'oakwood',
  ],
  namesakes: [
    'Fremont', 'Independence', 'Lincoln', 'Live Oak', 'Los Altos', 'Mountain View', 'Oak Grove', 'Pioneer',
    'Santa Clara', 'Mercy', 'Notre Dame', 'El Camino', 'Jefferson',
    'Marina', 'St. Francis', 'Cristo Rey', 'The Nueva School',
    'Marshall', 'Washington', 'Burton',
    'Oakwood',
  ],
  page: { file: 'girls-soccer-team-364703-homestead-mustangs.html', slug: 'homestead', sbliveTeamId: '364703' },
});
