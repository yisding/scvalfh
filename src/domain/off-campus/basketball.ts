/** Boys basketball's entries in the off-campus table (./shape.ts). Read 2026-12-24. */

import { aaaGames } from './aaa';
import { mountainViewAtLosAltos } from './mountain-view';
import type { OffCampusTable } from './shape';

/** The AAA's varsity schedule as of Dec 22, 2026: KIPP San Francisco, Sterne and Wallenberg host at halls in the city. */
const AAA_SCHEDULE = 'https://docs.google.com/spreadsheets/d/1h1MQxPAbtXUD-RFhWUPbFZvzyzoS0tQL-KGZbOOsAkI/edit';

export const BASKETBALL_OFF_CAMPUS: OffCampusTable = {
  notes: {
    'apostles-lutheran': { '@ herman intermediate 5955 blossom ave. san jose': { place: 'Herman Intermediate School' } },
    aptos: {
      // The day before, the same tournament's bracket has Aptos at Gilroy.
      '3rd and final game of gilroy tournament': 'gilroy',
      'carmel high school': 'carmel',
      'gilroy high school': 'gilroy',
    },
    aragon: { 'game site: james lick hs': 'james-lick', 'game site: palo alto hs': 'palo-alto' },
    bellarmine: {
      'san leandro high school': { place: 'San Leandro High School' },
      'simply basketball showcase @ san leandro hs': { place: 'San Leandro High School' },
    },
    branham: { 'santa teresa high school': 'santa-teresa' },
    burlingame: { 'mills high school': 'mills' },
    capuchino: { '@ aragon high school': 'aragon' },
    carlmont: { '@ m-a': 'menlo-atherton' },
    carmel: { 'pacific grove high school': 'pacific-grove' },
    ceiba: { '@ moreland notre dame': { place: 'Moreland Notre Dame School' }, 'watsonville high school, gym #2': 'watsonville' },
    chartwell: { '@monterey sports center': { place: 'Monterey Sports Center' } },
    'chesterton-st-james': { '@ nativity school 1250 laurel st. menlo park': { place: 'Nativity School, Menlo Park' } },
    'cindy-avitia': {
      '@ kipp esperanza': 'kipp-esperanza',
      '@ overfelt hs 1835 cunningham ave. san jose': 'overfelt',
      'overfelt gym': 'overfelt',
      'overfelt gym - • 1835 cunningham ave, san jose…': 'overfelt',
    },
    'design-tech': { 'club oracle, 250 oracle pkwy, redwood city': { place: 'Club Oracle' } },
    'everett-alvarez': { 'salinas high school': 'salinas' },
    harker: { 'game site: james lick hs': 'james-lick' },
    hollister: { 'north salinas high school': 'north-salinas', 'salinas high': 'salinas', 'salinas high school': 'salinas' },
    independence: { 'james lick invitational. (thomas more is away…': 'james-lick' },
    kehillah: { ofjcc: { place: 'Oshman Family JCC' } },
    'khan-lab': {
      '@ cubberley': { place: 'Cubberley Community Center' },
      '@ cubberley center 4000 middlefield ave. palo…': { place: 'Cubberley Community Center' },
      '@ cubberly gym- 4000 middlefield rd, palo alto…': { place: 'Cubberley Community Center' },
    },
    'kipp-navigate': { 'at mt. pleasant hs': 'mt-pleasant' },
    'kipp-san-jose': { 'game played at independence small gym': 'independence' },
    'kipp-sf': {
      'willie mays b&g': { place: 'Willie Mays Boys & Girls Club' },
      'willie mays boys & girls club': { place: 'Willie Mays Boys & Girls Club' },
    },
    kirby: {
      '@holy cross': { place: 'Holy Cross School' },
      '@scotts valley middle school': { place: 'Scotts Valley Middle School' },
      'active sports - enterprise sports club': { place: 'Enterprise Sports Club' },
      'branciforte middle school': { place: 'Branciforte Middle School' },
      'holy cross school gym': { place: 'Holy Cross School' },
      'scotts valley middle': { place: 'Scotts Valley Middle School' },
    },
    'los-gatos': { 'gunn hs': 'gunn', 'los altos high school-los altos': 'los-altos' },
    'lycee-francais': { '@ burton gym': 'burton' },
    lynbrook: { 'los altos high school-los altos': 'los-altos' },
    mills: { '@ palo alto high school': 'palo-alto' },
    milpitas: { 'gunn hs': 'gunn' },
    mitty: { 'oakland technical high school': { place: 'Oakland Technical High School' } },
    'mountain-view': { 'at los altos hs': 'los-altos', 'gunn hs': 'gunn', 'los altos high school-los altos': 'los-altos' },
    'mt-pleasant': { 'james lick invitational': 'james-lick' },
    // The NFHS Network has the game on Pajaro Valley's own channel.
    'pajaro-valley': { 'north salinas high school': null },
    palma: { 'salinas high school': 'salinas' },
    riordan: { 'ohlone college': { place: 'Ohlone College' }, 'salesian hs - richmond': { place: 'Salesian High School, Richmond' } },
    'sacred-heart-cathedral': { usf: { place: 'University of San Francisco' } },
    salinas: { 'hollister high school': 'hollister' },
    saratoga: { 'los altos high school-los altos': 'los-altos' },
    serra: { 'acalanes hs': { place: 'Acalanes High School' } },
    'sf-christian': {
      'all games played at pacific bay high school': 'pacific-bay-christian',
      'pacific bay christian': 'pacific-bay-christian',
    },
    sobrato: { 'gilroy high school (bob hagen tournament)': 'gilroy', 'gilroy high school (bob hagen tournamwnt': 'gilroy' },
    'south-san-francisco': { 'el camino high school-south san francisco': 'el-camino-ssf' },
    // A church's gym; the note does not say which.
    sterne: { 'greek orthodox': null },
    stevenson: { 'pacific grove high school': 'pacific-grove' },
    'summit-prep': { 'woodside high school': 'woodside', 'woodside hs old gym': 'woodside' },
    'summit-shasta': { 'ssf jv trny': null },
    'terra-nova': { 'el camino high school-south san francisco': 'el-camino-ssf' },
    wallenberg: { 'kezar pavilion': { place: 'Kezar Pavilion' } },
    'washington-sf': { 'kezar pavilion': { place: 'Kezar Pavilion' } },
  },
  seasons: { 'mountain-view': mountainViewAtLosAltos },
  games: {
    ...aaaGames(AAA_SCHEDULE, { place: 'Willie Mays Boys & Girls Club' }, 'the Willie Mays Boys & Girls Club', [
      '4323eab3-9e51-4276-9014-42f1af0b8b78',
      '292b466b-37c5-4587-a761-a79aa00969d6',
      'e235c3e2-7d42-44bc-b4dc-d0ec8501c0d8',
    ]),
    ...aaaGames(AAA_SCHEDULE, { place: 'Kezar Pavilion' }, 'Kezar Pavilion', ['03de2f23-42fb-49f2-b664-97a04623ae67']),
    // As the note of Sterne's Feb 10 game has it: a church's gym, and not which.
    ...aaaGames(AAA_SCHEDULE, null, '“Greek Orthodox”, not at the school', [
      'a7a71042-2686-4ba3-be7d-b8bd201c2409',
      'ffb99eb9-aa14-4eaf-a675-c1263c5eaeec',
      '2f68fcc7-4f9c-4609-a04d-869867b7b804',
      'f6672639-dd12-422f-afbc-f40d7e8e599f',
    ]),
    ...aaaGames(AAA_SCHEDULE, 'sf-international', 'SF International', ['38efe3e9-5b3e-4b61-8bae-a591ef013836']),
    '4ac4b004-4d2b-4dee-baf4-e39b83030e7f': {
      at: 'menlo-atherton',
      source:
        'The NFHS Network has this game on Menlo-Atherton High School’s channel, on a day of the Menlo-Atherton JV Tournament both teams played in',
      url: 'https://www.nfhsnetwork.com/events/menloatherton-high-school-atherton-ca/gam62949ee4a7',
    },
    // A Saturday's freshman games are all at one school, another each week; MaxPreps has Gunn in two at this hour.
    '6ebb4224-1a40-4980-8971-d24d647a6969': {
      at: null,
      source: 'MaxPreps names no place for this game, and has the day’s other SCVAL freshman games at Palo Alto High School',
      url: null,
    },
  },
  mistakenNotes: {},
};
