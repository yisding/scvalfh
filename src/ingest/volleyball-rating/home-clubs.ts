/**
 * What the sources do not say about Northern California's clubs, decided by hand from the captured events (each entry's
 * evidence is the printed names it joins).
 *
 * - A club is its USA Volleyball code and region (./team-code.ts). A few clubs' teams carry a second code, a typing error
 *   or the code of an earlier year; and some print their name in a form no coded team does.
 * - A club that plays the region's leagues with no code at all is known here by a name in small letters, `richmond-sol`.
 * - `CLUB_SLUGS` ties a club to its record in data/volleyball/clubs.json, checked by tests/data/volleyball-rating-file.test.ts.
 *   It is kept here, not read from club-rosters.json: that file changes with every refresh, and a rating must not.
 */

import { HOME_REGION } from './team-code';

/** A club's other codes, to the code it is known by. */
export const SAME_CLUB: Readonly<Record<string, string>> = {
  // Printed with the same club name.
  '11619-NC': 'SUPCA-NC', // NorCal Supreme Volleyball
  '13193-NC': 'NRVSE-NC', // North State Volleyball Academy
  '45980-NC': 'GSVBC-NC', // Golden State Volleyball Club
  '96003-NC': 'ATHNA-NC', // Athena VBC
  'B14W3-NC': 'ECLPS-NC', // Eclipse, the Eclipse Girls teams
  'CHOWG-NC': 'CGVBC-NC', // Chowchilla Gold Volleyball Club, the code of 2024-25
  'DANVB-NC': 'DANVC-NC', // Danville Volleyball Club
  'EVLVE-NC': 'EVOLV-NC', // Evolve VBC, the code of 2022-23
  'JVAHG-NC': 'SEVBC-NC', // Shasta Elite Volleyball Club
  'LBNBR-NC': 'ALVBC-NC', // Albany Berkeley Volleyball Club, the code of 2022-23
  'LBPVC-NC': 'BNSLA-NC', // Los Banos Power Volleyball Club
  'LMNTV-NC': 'ELMNT-NC', // Element Volleyball Club, the code of 2022-23
  'LTVBA-NC': 'PINNO-NC', // Lake Tahoe Volleyball Academy, Pinnacle Tahoe until 2023
  'MONTB-NC': 'MONTE-NC', // Monterey Bay Volleyball Club
  'NORCO-NC': 'NOCST-NC', // North Coast Volleyball Club
  'PIVC1-NC': 'PCIGN-NC', // Pacifica Ignite Volleyball Club
  'TWIST-NC': 'TWSTR-NC', // Twisters Volleyball Club
  'U7SGA-NC': 'STAOA-NC', // THE Oakland Volleyball Program
  'WVBN4-NC': 'STAVB-NC', // Stockton Aces Volleyball Club
  'WYBBT-NC': 'VLSDK-NC', // B.A.S. Volleyball Club, the Storm teams
  // Printed with no club name, or another year's, but with the same team names.
  'ALBVC-NC': 'ALVBC-NC', // ABV Flash, two letters of the code changed about: Flash 14 Katie, 15 Dave, 15 Isabella and 16 Caroline under both
  'APEXX-NC': 'XPAEV-NC', // Apex Volleyball Club - San Jose
  '96729-NC': 'PLUMA-NC', // PVC Sarah, plumas volleyball club
  'BAEG1-NC': 'BAEAG-NC', // Bay Area Eagles 10U
  'MATRX-NC': 'COVCC-NC', // Matrix 14U Kaitlin 2026, as Chico Matrix's Matrix 14U Olivia 2025
};

/** Codes that stand for no club: the region's own select sides, picked from every club. */
export const NOT_A_CLUB: ReadonlySet<string> = new Set(['NCAHP-NC']);

/** Club names, in `plainName` form, that no team with a code prints, to the club they are. */
export const PRINTED_CLUBS: Readonly<Record<string, string>> = {
  'academy volleyball volleyball club': 'ACDVP-NC',
  'aquila vbc': 'AQLVB-NC',
  'club lassen': 'LCVC5-NC',
  'eclipse vbc': 'ECLPS-NC',
  'evolve volleyball club': 'EVOLV-NC',
  lassen: 'LCVC5-NC',
  'lassen club volleyball company': 'LCVC5-NC',
  motherlode: 'LMTAD-NC',
  'sac performance vc': 'SPVCV-NC',
  'sand city vbc': 'SANDC-NC',
  'sand santa volleyball club': 'SACVC-NC',
  'sf juniors': 'SFJRS-NC',
  // Clubs of the region's leagues whose teams have no code.
  'coleville volleyball club': 'coleville',
  'elite faith vbc': 'elite-faith',
  'lumos volleyball club': 'lumos',
  'mariposa club volleyball association': 'mariposa-club',
  rsol: 'richmond-sol',
};

/** The names of the clubs with no code, as the rating prints them. */
export const UNCODED_CLUBS: Readonly<Record<string, string>> = {
  coleville: 'Coleville Volleyball Club',
  'elite-faith': 'Elite Faith VBC',
  lumos: 'Lumos Volleyball Club',
  'mariposa-club': 'Mariposa Club Volleyball Association',
  'richmond-sol': 'Richmond SOL',
};

/** Whether the rating ranks the club: one of the region's codes, or one of its leagues' clubs with none. */
export const isHomeClub = (club: string | null): boolean => club !== null && (club.endsWith(`-${HOME_REGION}`) || club in UNCODED_CLUBS);

/** Clubs with a record in data/volleyball/clubs.json, by its slug. */
export const CLUB_SLUGS: Readonly<Record<string, string>> = {
  '415CB-NC': 'club-415-volleyball',
  '805EL-NC': '805-elite-volleyball-club',
  'ABSOL-NC': 'absolute-volleyball-club',
  'ACDVP-NC': 'academy-volleyball',
  'ALVBC-NC': 'albany-berkeley-volleyball',
  'AURAV-NC': 'aura-volleyball-club',
  'BAEAG-NC': 'bay-area-eagles-volleyball-club',
  'BEACH-NC': 'city-beach-volleyball-club',
  'BLUEB-NC': 'blue-banner-volleyball',
  'DANVC-NC': 'danville-volleyball-club',
  'DVGVC-NC': 'diablo-valley-volleyball-club',
  'DYNAM-NC': 'dynamix-volleyball-club',
  'EBSVB-NC': 'east-bay-strike-volleyball-club',
  'ECLPS-NC': 'eclipse-volleyball-club',
  'ELMNT-NC': 'element-volleyball-club',
  'ENCOE-NC': 'encore-volleyball-club',
  'ENSPR-NC': 'enspire-volleyball-club',
  'FNTET-NC': 'infinite-training-volleyball-club',
  'FORCE-NC': 'synergyforce-volleyball-club',
  'FRISC-NC': 'cov-team-fb',
  'FUVBC-NC': 'fusion-volleyball',
  'GSVBC-NC': 'golden-state-volleyball-club',
  'HGHTV-NC': 'high-tide-volleyball-club',
  'HMGNV-NC': 'morgan-hill-volleyball-club',
  'HOLLR-NC': 'riptide-volleyball-club',
  'IMUAW-NC': 'imua-volleyball-club',
  'KALNI-NC': 'kalani-volleyball',
  'KAMIK-NC': 'kamikaze-volleyball-club',
  'LAIAT-NC': 'lakas-volleyball-club',
  'LGONE-NC': 'legacy-one-volleyball-club',
  'LNDVC-NC': 'legend-volleyball-club',
  'LTSEU-NC': 'sf-elite-volleyball-club',
  'MAINB-NC': 'main-beach-volleyball-club',
  'MARIN-NC': 'marin-volleyball-club',
  'MOUVI-NC': 'mountain-view-volleyball-club',
  'NCVCB-NC': 'northern-california-volleyball-club',
  'NNEJR-NC': 'northern-nevada-juniors-volleyball-club',
  'NOCST-NC': 'north-coast-volleyball-club',
  'NORCA-NC': 'norcal-volleyball-club',
  'NPSTM-NC': 'napa-storm-volleyball-club',
  'NSTAR-NC': 'norstar-volleyball',
  'OKRST-NC': 'oakland-rockstars',
  'OMNIV-NC': 'omni-volleyball-club',
  'PCIGN-NC': 'pacifica-ignite-volleyball-club',
  'PNADV-NC': 'panda-volleyball-club',
  'RAGWS-NC': 'rage-westside-volleyball-club',
  'RIPOR-NC': 'rage-volleyball-club',
  'RROCK-NC': 'red-rock-volleyball',
  'SACVC-NC': 'sand-santa-cruz-volleyball',
  'SANDC-NC': 'sand-city-volleyball-club',
  'SFJRS-NC': 'sf-juniors-volleyball-club',
  'SFSTA-NC': 'sf-stars',
  'SFTRM-NC': 'sf-tremors',
  'SLANB-NC': 'slainte-volleyball-club',
  'SMKLA-NC': 'smash-koala-volleyball',
  'SOLNO-NC': 'club-solano-volleyball',
  'SPKRT-NC': 'spikeright-volleyball-club',
  'SRTCH-NC': 'startouch-sports',
  'STNWH-NC': 'white-stone-volleyball-club',
  'STRAY-NC': 'stingray-volleyball-club',
  'STVAL-NC': 'stream-valley-volleyball-club',
  'TOUCH-NC': 'tropical-touch-volleyball-club',
  'TSRSN-NC': 'tstreet-sierra-nevada-volleyball-club',
  'TYRTS-NC': 'tyrants-volleyball-club',
  'UCELT-NC': 'union-volleyball-academy',
  'UVBAC-NC': 'urban-volleyball-athletic-club',
  'VAVBC-NC': 'valley-volleyball-academy',
  'VSION-NC': 'vision-volleyball-club',
  'VVIBE-NC': 'vibe-volleyball-club',
  'XPAEV-NC': 'apex-volleyball-club',
  'XTEAM-NC': 'x-team-volleyball',
};
