/** Girls volleyball's entries in the off-campus table (./shape.ts). Read 2026-12-24. */

import { aaaGames } from './aaa';
import { mountainViewAtLosAltos } from './mountain-view';
import type { OffCampusTable } from './shape';

/** The AAA's 2026 varsity schedule. Marshall's and KIPP San Francisco's home matches are at other gyms. */
const AAA_SCHEDULE = 'https://docs.google.com/spreadsheets/d/1dWBZC5vUx4Law3ikCArFCAk1Nf-O-RUIxhwlIndi4JU/edit';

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
  games: {
    ...aaaGames(AAA_SCHEDULE, 'burton', 'Burton', [
      'da944396-437f-4302-bba2-eef847bded77',
      '998e1a44-4d75-47dd-8b75-98a301c2a476',
    ]),
    ...aaaGames(AAA_SCHEDULE, 'oconnell', 'O’Connell', [
      '38247739-11cd-4189-b756-ec75438b1b80',
      'ca197102-a4ef-4735-8087-edfcb3d69b41',
    ]),
    ...aaaGames(AAA_SCHEDULE, 'sf-international', 'SF International', [
      '72e1a5b7-8cf8-4c98-9f06-e3c2a1393227',
      '7001202c-01bd-483a-8228-eff09b5900c5',
    ]),
    ...aaaGames(AAA_SCHEDULE, 'wallenberg', 'Wallenberg', [
      '56a43ed7-1f3b-49ae-828d-941910ccbbaa',
      'f20148b0-088b-4cbb-af8e-860e22e34c8d',
    ]),
    ...aaaGames(AAA_SCHEDULE, { place: 'Ruth Asawa School of the Arts' }, 'RASOTA, Ruth Asawa School of the Arts', ['5c4990c0-c9ab-4566-8227-103542dee085']),
    ...aaaGames(AAA_SCHEDULE, { place: 'Kezar Pavilion' }, 'Kezar Pavilion', ['3f7c2e91-9aef-4764-9197-217af4d0d624']),
  },
  mistakenNotes: {},
};
