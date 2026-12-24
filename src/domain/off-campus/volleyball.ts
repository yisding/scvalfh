/** Girls volleyball's entries in the off-campus table (./shape.ts). Read 2026-12-24. */

import { mountainViewAtLosAltos } from './mountain-view';
import type { OffCampusTable } from './shape';

export const VOLLEYBALL_OFF_CAMPUS: OffCampusTable = {
  notes: {
    'ace-charter': {
      'independence small gym': 'independence',
      'senior night small gym @ indy': 'independence',
      'small gym': 'independence',
      'small gym @ indy': 'independence',
      'small gym at indy': 'independence',
    },
    capuchino: { "o'dowd tourney": null },
    cupertino: { 'menlo-atherton tournament': null },
    'design-tech': { '@ club oracle': { place: 'Club Oracle' } },
    'half-moon-bay': { 'shc tournament': null },
    harbor: { '@ gunn hs': 'gunn' },
    jefferson: {
      '@ war memorial community center in daly city': { place: 'War Memorial Community Center' },
      'match is hosted at war memorial community center': { place: 'War Memorial Community Center' },
    },
    'kipp-san-jose': { 'wolves den (independece small gym)': 'independence' },
    'latino-college-prep': { 'at overfelt hs': 'overfelt', 'at thomas more gym': 'thomas-more' },
    'luis-valdez': { 'at yerba buena hs': 'yerba-buena' },
    menlo: { 'dave mohs invitational': null },
    'mercy-burlingame': { "bishop o'dowd varsity volleyball invitational": null },
    mills: { 'sequoia tourney': null, 'shc tournament': null },
    'mountain-view': { 'at los altos': 'los-altos', 'los altos high school-los altos': 'los-altos' },
    'north-valley-baptist': {
      'at thomas more gym': 'thomas-more',
      'match will be played at crsj gym': 'cristo-rey-san-jose',
      'small gym @ indy': 'independence',
    },
    palma: { '@ gunn hs': 'gunn' },
    'rise-university-prep': { '@ bayview ymca san francisco ca.': { place: 'Bayview YMCA' } },
    'sf-christian': { 'all games played at pacific bay high school': 'pacific-bay-christian' },
    'south-san-francisco': { 'bearcat classic tournament': null, 'crusher invitational': null },
    'st-ignatius': { 'durango fall classic': null },
    'summit-prep': { "@ carlmont scots' gym. gym opens at 6:00": 'carlmont' },
    'summit-shasta': { 'aragon varsity tournament': 'aragon', 'shc tournament': null },
    'summit-tahoma': { 'oak grove hs': 'oak-grove' },
    'thomas-more': { 'priory tournament': null },
  },
  seasons: { 'mountain-view': mountainViewAtLosAltos },
  games: {},
  mistakenNotes: {},
};
