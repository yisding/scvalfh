/** Boys basketball's entries in the off-campus table (./shape.ts). Read 2026-12-31. */

import type { ContestId } from '../../model/ids';
import { aaaGames } from './aaa';
import { mountainViewAtLosAltos } from './mountain-view';
import type { OffCampusTable } from './shape';

/** The AAA's varsity schedule as of Dec 22, 2026: KIPP San Francisco, Sterne and Wallenberg host at halls in the city. */
const AAA_SCHEDULE = 'https://docs.google.com/spreadsheets/d/1h1MQxPAbtXUD-RFhWUPbFZvzyzoS0tQL-KGZbOOsAkI/edit';

/** Salinas High School's freshman tournament of Dec 3-5 and JV tournament of Dec 10-12: each game's NFHS event. */
const atSalinas = (events: Readonly<Record<ContestId, string>>): OffCampusTable['games'] =>
  Object.fromEntries(Object.entries(events).map(([id, event]) => [id, {
    at: 'salinas',
    source: 'The NFHS Network has this game on Salinas High School’s channel, as a tournament game',
    url: `https://www.nfhsnetwork.com/events/salinas-high-school-salinas-ca-2/${event}`,
  }]));

const NEWARK_MEMORIAL = { place: 'Newark Memorial High School' };

export const BASKETBALL_OFF_CAMPUS: OffCampusTable = {
  notes: {
    alisal: { '@ aisal high school gym': 'alisal' },
    'apostles-lutheran': { '@ herman intermediate 5955 blossom ave. san jose': { place: 'Herman Intermediate School' } },
    aptos: {
      // The day before, the same tournament's bracket has Aptos at Gilroy.
      '3rd and final game of gilroy tournament': 'gilroy',
      'gilroy high school': 'gilroy',
    },
    aragon: { 'game site: james lick hs': 'james-lick', 'game site: palo alto hs': 'palo-alto' },
    bellarmine: { 'newark memorial high school': NEWARK_MEMORIAL },
    branham: { 'santa teresa high school': 'santa-teresa' },
    burlingame: { 'el camino tournament': null, 'mills high school': 'mills' },
    capuchino: { '@ aragon high school': 'aragon' },
    carlmont: { '@ m-a': 'menlo-atherton' },
    ceiba: { '@ moreland notre dame': { place: 'Moreland Notre Dame School' }, 'watsonville high school, gym #2': 'watsonville' },
    chartwell: { '@monterey sports center': { place: 'Monterey Sports Center' } },
    'chesterton-st-james': { '@ nativity school 1250 laurel st. menlo park': { place: 'Nativity School, Menlo Park' } },
    'cindy-avitia': {
      '@ overfelt hs 1835 cunningham ave. san jose': 'overfelt',
      'overfelt gym': 'overfelt',
      'overfelt gym - • 1835 cunningham ave, san jose…': 'overfelt',
    },
    'design-tech': { 'club oracle, 250 oracle pkwy, redwood city': { place: 'Club Oracle' } },
    'everett-alvarez': { 'salinas high school': 'salinas' },
    harker: { 'game site: james lick hs': 'james-lick' },
    hillsdale: { 'sequoia hs': 'sequoia' },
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
    'marina-mariners': { '@ watsonville high school tournamrment': 'watsonville' },
    'marshall-sf': { 'kezar pavilion': { place: 'Kezar Pavilion' } },
    menlo: { 'st francis (la canada) hoopfest': null },
    mills: { '@ palo alto high school': 'palo-alto', 'san mateo high school': 'san-mateo' },
    milpitas: { 'gunn hs': 'gunn' },
    mitty: { 'newark memorial high school': NEWARK_MEMORIAL, 'oakland technical high school': { place: 'Oakland Technical High School' } },
    'mountain-view': { 'at los altos hs': 'los-altos', 'gunn hs': 'gunn', 'los altos high school-los altos': 'los-altos' },
    'mt-pleasant': { 'james lick invitational': 'james-lick' },
    'pajaro-valley': {
      '@ watsonville high school tournament': 'watsonville',
      // The NFHS Network has the game on Pajaro Valley's own channel.
      'north salinas high school': null,
    },
    palma: { 'salinas high school': 'salinas' },
    priory: { 'torrey pines holiday classic': null },
    riordan: { 'university of san francisco': { place: 'University of San Francisco' } },
    'sacred-heart-cathedral': { usf: { place: 'University of San Francisco' } },
    'saint-francis': { 'newark memorial high school': NEWARK_MEMORIAL },
    salinas: { 'hollister high school': 'hollister' },
    saratoga: { 'los altos high school-los altos': 'los-altos' },
    'sf-christian': {
      'all games played at pacific bay high school': 'pacific-bay-christian',
      'pacific bay christian': 'pacific-bay-christian',
    },
    sobrato: { 'gilroy high school (bob hagen tournamwnt': 'gilroy' },
    // The visitors' school.
    soledad: { 'hale school (perth, australia)': 'soledad' },
    'south-san-francisco': { 'el camino jv winter classic': null, 'el camino high school-south san francisco': 'el-camino-ssf' },
    // A church's gym; the note does not say which.
    sterne: { 'greek orthodox': null },
    stevenson: { 'pacific grove high school': 'pacific-grove' },
    'summit-prep': { 'woodside high school': 'woodside', 'woodside hs old gym': 'woodside' },
    'summit-shasta': { 'ssf jv trny': null },
    'terra-nova': { 'el camino high school-south san francisco': 'el-camino-ssf' },
    wallenberg: { 'kezar pavilion': { place: 'Kezar Pavilion' } },
    'washington-sf': { 'kezar pavilion': { place: 'Kezar Pavilion' } },
    watsonville: { 'watzonville high school': 'watsonville' },
    westmoor: { 'location milpitas high school': 'milpitas' },
    woodside: { 'sequoia high school': 'sequoia' },
  },
  seasons: { 'mountain-view': mountainViewAtLosAltos },
  games: {
    ...aaaGames(AAA_SCHEDULE, { place: 'Willie Mays Boys & Girls Club' }, 'the Willie Mays Boys & Girls Club', [
      '4323eab3-9e51-4276-9014-42f1af0b8b78',
      '292b466b-37c5-4587-a761-a79aa00969d6',
      'e235c3e2-7d42-44bc-b4dc-d0ec8501c0d8',
    ]),
    ...aaaGames(AAA_SCHEDULE, { place: 'Kezar Pavilion' }, 'Kezar Pavilion', ['03de2f23-42fb-49f2-b664-97a04623ae67']),
    ...aaaGames(AAA_SCHEDULE, { place: 'James Denman Middle School' }, '“Denman MS”, James Denman Middle School', [
      '0d7324ef-3ae4-4941-aecd-315c326e4bd2',
      'dac740d5-8fff-4c11-acf8-ab4071fd1740',
    ]),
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
    ...atSalinas({
      '1f0d41c4-3f35-4564-bb80-2ecb446f2a17': 'game7729396df',
      'c57ece51-aef0-4d8a-9ca4-18061b40432f': 'gam02894f3749',
      'a943a4ae-cd7d-41a4-a0f2-87d866990248': 'gam22c7ff797b',
      '62a36de4-6781-4c1a-a44c-ea3308447a58': 'gamd75771ec86',
      'c2d63c0e-1979-4bc9-bf78-6601b1a2ad63': 'gam21d7bca52d',
      '12d1c80b-bf71-4f11-9123-ad627d5bf8a8': 'gam099687071e',
      '6280f8d4-01e8-4ad4-9d7c-02163c1e1df8': 'gamfd397ff362',
      '31964bb1-e491-4f76-8d82-0e5154515195': 'gam7393662125',
      '7b1449ab-2416-42b7-a31d-6977c216003e': 'gam3debc8a24e',
      'ec98535c-0c1c-4ce1-9cf2-bce3f867e963': 'gamf8950d9f47',
      'd94f9f57-2b30-4768-ba58-51126aa91cf6': 'gam6290f27f6b',
      '01db72a4-c979-4a34-bef3-bcd07d203b67': 'gam4fe4034069',
    }),
    // The varsity game and the JV game before it, the only league game MaxPreps has at Jefferson's gym.
    ...Object.fromEntries(['4ab55d69-8bc8-4baa-9fa1-1e1df29aebce', '4b541835-6b72-46ed-a44c-3041e071eaaa'].map((id) => [id, {
      at: null,
      source: 'The PAL’s schedule has the place of this game still to be announced',
      url: 'https://drive.google.com/file/d/1nH7_Sv3IS85PbS-UXlxIDU4X6v3KNg1b/view',
    }])),
    // A Saturday's freshman games are all at one school, another each week; MaxPreps has Gunn in two at this hour.
    '6ebb4224-1a40-4980-8971-d24d647a6969': {
      at: null,
      source: 'MaxPreps names no place for this game, and has the day’s other SCVAL freshman games at Palo Alto High School',
      url: null,
    },
  },
  mistakenNotes: {},
};
