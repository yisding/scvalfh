/** Girls volleyball's entries in the off-campus table (./shape.ts). Read 2026-12-24. */

import type { ContestId } from '../../model/ids';
import { aaaGames } from './aaa';
import { mountainViewAtLosAltos } from './mountain-view';
import type { OffCampusTable } from './shape';

/** The AAA's 2026 varsity schedule. Marshall's and KIPP San Francisco's home matches are at other gyms. */
const AAA_SCHEDULE = 'https://docs.google.com/spreadsheets/d/1dWBZC5vUx4Law3ikCArFCAk1Nf-O-RUIxhwlIndi4JU/edit';

/**
 * Matches of a tournament day that MaxPreps gives a host, where one of the two schools has other matches the same day at
 * another school or a neutral site. No note on the match itself says whose gym it was in; a tournament can use several.
 */
const tournamentDay = (matches: readonly ContestId[]): OffCampusTable['games'] =>
  Object.fromEntries(matches.map((id) => [id, {
    at: null,
    source: 'A tournament match, by the two schools’ other matches that day; MaxPreps lists one of them as host and does not say whose gym it was in',
    url: null,
  }]));

/** Monterey's matches at the Monterey Bay JV Championship, Oct 24. */
const harborJvChampionship = (matches: readonly ContestId[]): OffCampusTable['games'] =>
  Object.fromEntries(matches.map((id) => [id, {
    at: 'harbor',
    source: 'A match of the Monterey Bay JV Championship at Harbor High School, as MaxPreps’ location note on another match of that day says',
    url: null,
  }]));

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
    ...tournamentDay([
      'bd090b54-7e72-479a-8567-0ac52ebe2966',
      'af5141ed-a517-4037-81ec-aeb2752566ac',
      '43e0bd06-4c1e-4f18-abda-ca1674bcac68',
      '6a4d6d06-aaff-4f78-95fd-671dfd2527c8',
      'efb198ec-6eed-41a0-ab96-eb100758bdba',
      'a3883ff3-f4b8-48cb-92bd-e6afb17f1a40',
      'a71a18b7-8767-48f6-9115-a0845a0b1636',
      '30924b7b-ef66-47d9-8cf4-33b0c41bcdd6',
      '9652cb71-9dc1-42fb-a72e-4f2093c1487a',
      'a42e8191-69f6-4cc1-8014-f37daae55aac',
      '1facc0f2-0072-44d5-bda0-7e5de69b4c39',
      '7a853adb-c7f2-49b1-ae86-8bca6252c8b5',
      '4fa3b5db-a4ad-45e8-8a94-ef37ee1437c8',
      '55a908b8-76b4-42f5-ad18-1c91c017d9b1',
      'cbb9abb5-9cd4-4278-8f3b-a3d8e347125f',
      'e9a3931f-17e8-46b3-8f79-ae039602b659',
      '5cb5f2f7-e7eb-446e-9890-c6edeab64cd3',
      'cfd47d53-49c1-4446-a448-acd5cec98b8a',
      'dda8a769-d7b2-428c-b782-cc380a7bbdc6',
      '26dd50a1-41bc-4b22-9cf6-6316c66fab36',
      'cb69c809-75ae-483c-bb15-786bfad5653c',
      'd49afe61-81ed-4fab-91dc-1892dfd008e3',
      '8127aefa-61c5-4bac-a059-c482ade2e9af',
      'eb49e22c-b886-4fc1-b869-cce97e64c4f8',
      '74461039-36f4-41cf-aef6-782287055d3f',
      '70a3523c-17e5-4a42-93a6-e8f14bfb3f08',
      '998c2744-9d67-4e60-9f3e-40142efae22f',
      '587aa189-de6a-45d7-a0ff-433b50ebbf73',
      '992ca7c6-df00-4129-93fe-9ba53901147a',
      'a11261e9-d1f2-42b2-8c7a-492fb1024345',
      'd78c662d-2900-4096-a0e3-acc7e83bd8a2',
      '21a8a21e-296c-4880-83a7-1f9235915039',
      'ce4aa54c-c218-43b5-9ba7-6a23d86d2115',
      'd8d5ada7-1989-4188-bae0-f3c81a6fdb67',
      'd0855d09-68b4-4428-a967-0c0f335140dc',
      '74e9a461-f02f-4bd5-980e-8b1ed78d1553',
      'ceec7861-3e1f-4b78-b0bd-46d2759d35d5',
      '50d572b5-9357-4a78-99e1-639c455e4b9a',
    ]),
    // JV.
    ...tournamentDay([
      'b6592f41-7e7a-4400-9e1d-326fa47d30b8',
      '34124ab4-d9bc-4165-9da3-b5101f25bfdc',
      '4e9fac7f-2cf3-463f-bba8-1d9810dc5812',
      'e94f8939-6a87-45e1-a233-89310e59e3c1',
      '3bfa0c9d-af1c-415d-b0c4-b3396c288eae',
      'ade4ad78-fac0-4306-8750-5c5629af9f13',
      'f2035f33-4f75-41f8-b147-1174c5244092',
      '93939e0a-2543-40d7-a26e-10e68975759f',
      '47b20d0c-6c64-4f69-9632-d9975dd8b1f2',
      '7cda2faf-ecb1-4329-98fc-618db0a12622',
      '88dd7014-9079-42ff-9d69-55e8ce314af7',
      '4aeb77e3-fce3-4da9-87a7-a361b5779558',
      '52f5c2dc-f760-419f-9fdf-2cbd243f3c7b',
      '599786d9-5585-4a1d-b9ff-b4880ecd287e',
      'eafd1cf2-c369-48d2-9c4c-4bddf20b9175',
      'c5523f8f-87e0-4f63-bbaf-f54158f558b4',
      'dc3a69b8-011b-4144-ac3d-7fb3369c75cc',
      '778ee908-f960-4e7e-b266-231184593051',
      'ecd43b3e-024f-4bf7-a089-ff4724076b5f',
      '43078a26-f801-40b9-8952-83dce28e2a25',
      '4622c70f-e7f2-4ff3-88aa-50b91aac7e2d',
      '46f2be7d-dfba-4396-bb20-05d46a54c336',
      '78e35afb-f488-42d5-9f36-4f2b7628a1c6',
      '05cc11ef-2095-48c1-8f4c-b8f6164f207b',
    ]),
    // Matches of a tournament whose place MaxPreps' notes on the same teams' other matches of the day name.
    'bf4c2b0b-2da5-44f1-893c-f5247e06a309': {
      at: 'san-jose',
      source: 'A match of San Jose High School’s Bulldog Classic, as MaxPreps’ location notes on the two schools’ other matches that day say',
      url: null,
    },
    ...harborJvChampionship(['1ab89469-05e2-4aa0-94fd-c11197eb0163', 'dffb0a29-a52c-4890-947a-f2905d69e537', 'ea050fb3-7f69-4e69-91ba-98cc09a3b673']),
  },
  mistakenNotes: {
    '89c2e64a-9768-4b2c-94a8-71a849f44d3a': {
      host: 'watsonville',
      note: 'alisal high school',
      source: 'MaxPreps’ location note names the visitor’s school, Alisal',
      url: 'https://www.nfhsnetwork.com/events/watsonville-high-school-watsonville-ca/gam28fb634384',
    },
  },
};
