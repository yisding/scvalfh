/** Girls soccer's entries in the off-campus table (./shape.ts). Read 2026-12-31. */

import type { OffCampusTable } from './shape';

const SCCAL_SCHEDULE = 'https://sccal.org/wp-content/uploads/pdf/2026-2027-SCCAL-Girls-Soccer.pdf';

/** A home game of `host` on the SCCAL's schedule, whose MaxPreps `note` names the visitor's school, `noted`. */
const sccalHome = (host: string, schoolName: string, noted: string, note: string) => ({
  host,
  note,
  source: `The SCCAL’s schedule has this game at ${schoolName}; MaxPreps’ location note names the visitor’s school, ${noted}`,
  url: SCCAL_SCHEDULE,
});

export const SOCCER_OFF_CAMPUS: OffCampusTable = {
  notes: {
    'ace-charter': {
      '@ independence': 'independence',
      '@ independence football field': 'independence',
      'independence football field': 'independence',
    },
    castilleja: { 'rich may field': { place: 'Rich May Field' } },
    'cindy-avitia': { 'overfelt hs': 'overfelt' },
    'cristo-rey-san-jose': {
      // A boys' school, so not in this sport's registry.
      'bellarmine hs': { place: 'Bellarmine College Prep' },
      'sheppard park 480 rough & ready road, san jose…': { place: 'Sheppard Park' },
      'watson park n 22nd st & jackson st, san jose, ca': { place: 'Watson Park' },
    },
    'design-tech': {
      '@ belmont sports complex': { place: 'Belmont Sports Complex' },
      'venue: belmont sports complex': { place: 'Belmont Sports Complex' },
    },
    'ica-sf': { 'game played at franklin sq park (2500 17th st)': { place: 'Franklin Square Park' } },
    'kipp-esperanza': {
      'los robles mcnaire field': { place: 'Los Robles McNair Field' },
      'rich may field, epa': { place: 'Rich May Field' },
    },
    'kipp-navigate': { 'at mt. pleasant hs': 'mt-pleasant' },
    'kipp-san-jose': {
      'game played at independence football field': 'independence',
      'game played at independence stadium': 'independence',
      'independence football field': 'independence',
      'venue: independence high school': 'independence',
    },
    'luis-valdez': { 'yerba buena high school': 'yerba-buena' },
    'mercy-burlingame': { 'murray field': { place: 'Murray Field' } },
    'notre-dame-belmont': {
      '@ koret field': { place: 'Koret Field' },
      'notre dame de namur university': { place: 'Notre Dame de Namur University' },
    },
    'notre-dame-san-jose': {
      '@ del monte park / jv only': { place: 'Del Monte Park' },
      '@milpitas hs / field #2 / (nd-home | ghs-away)': 'milpitas',
      'del monte park': { place: 'Del Monte Park' },
      'del monte park / jv only': { place: 'Del Monte Park' },
      'watson park turf': { place: 'Watson Park' },
    },
    nueva: { '@ skyline college': { place: 'Skyline College' } },
    oakwood: { 'morgan hill complex': { place: 'Morgan Hill Complex' } },
    'pacific-collegiate': { 'harbor high school': 'harbor', 'santa cruz hs': 'santa-cruz' },
    // Each of these two notes names the visitor's school, and no schedule says which of the two hosts.
    pioneer: { 'abraham lincoln high school': null },
    presentation: { 'willow glen high school': null },
    'sacred-heart-cathedral': {
      '@ beach chalet #3': { place: 'Beach Chalet fields' },
      'at james p. lang field': { place: 'James P. Lang Field' },
      'beach chalet fields': { place: 'Beach Chalet fields' },
      'margaret hayward playground': { place: 'Margaret Hayward Playground' },
    },
    'sacred-heart-prep': { '@shp - dollinger field / jv friendly': 'sacred-heart-prep' },
    // The note names the visitor's school, and no schedule says which of the two hosts.
    'saint-francis': { 'leland high school': null },
    sobrato: { 'morgan hill complex': { place: 'Morgan Hill Complex' } },
    'st-ignatius': { 'fairmont field': { place: 'Fairmont Field' } },
    'summit-prep': { 'played at woodside hs': 'woodside' },
    'summit-shasta': { 'gellert park (daly city)': { place: 'Gellert Park' } },
    'summit-tahoma': { '@ oak grove': 'oak-grove', 'oak grove hs': 'oak-grove' },
    'thomas-more': {
      'tms home game at latino college prep': 'latino-college-prep',
      'tms home game played at latino college prep': 'latino-college-prep',
    },
    watsonville: { 'watzonville high school': 'watsonville' },
  },
  seasons: {},
  games: {
    // Two tournaments' last days, each on more than one school's field: no source says which field these two were on.
    'aa1e6f16-b2b9-4c12-931d-000f3245e665': {
      at: null,
      source: 'A Silicon Valley Classic game, by its ticket; MaxPreps lists Castilleja as host and does not say whose field it was on',
      url: 'https://gofan.co/event/7118610',
    },
    '91451c36-e982-4c00-a4be-25168c613013': {
      at: null,
      source: 'A Silicon Valley Christmas Cup game, by its ticket; MaxPreps lists Woodside as host and does not say whose field it was on',
      url: 'https://gofan.co/event/7091689',
    },
  },
  mistakenNotes: {
    'c5396ff0-1b81-41d8-824d-733978f2bc27': sccalHome('scotts-valley', 'Scotts Valley', 'Aptos', 'aptos high school'),
    '12fe5acd-68ea-4c32-af85-b66545e69ee7': sccalHome('scotts-valley', 'Scotts Valley', 'Aptos', 'aptos high school'),
    '8f0d9bc2-d918-4aa0-b515-24b8e05d6eaa': sccalHome('scotts-valley', 'Scotts Valley', 'Soquel', 'soquel hs'),
    'deaa15da-3f11-4cda-ae8c-d4bbca89dcae': sccalHome('scotts-valley', 'Scotts Valley', 'Soquel', 'soquel hs'),
    '40626bb5-9710-47c0-af87-9c0f8f5b676f': sccalHome('scotts-valley', 'Scotts Valley', 'San Lorenzo Valley', 'san lorenzo valley high school'),
    '9e677d8f-d133-496f-b018-6edbb471762d': sccalHome('scotts-valley', 'Scotts Valley', 'Harbor', 'harbor high school'),
    '75bfe3d0-4e23-462d-88f8-1d377dc1192a': sccalHome('scotts-valley', 'Scotts Valley', 'Harbor', 'harbor high school'),
    '8f758dbb-cbb9-42ef-9b77-47390eb8c98d': sccalHome('scotts-valley', 'Scotts Valley', 'Santa Cruz', 'santa cruz hs'),
    '45ffdef7-0ad5-444c-a023-62063b792518': sccalHome('scotts-valley', 'Scotts Valley', 'Santa Cruz', 'santa cruz hs'),
    'b62cca9a-11dc-45d2-be8a-ae2c0e4e4ce2': sccalHome('san-lorenzo-valley', 'San Lorenzo Valley', 'Santa Cruz', 'santa cruz hs'),
  },
};
