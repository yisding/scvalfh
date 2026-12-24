/**
 * The JV and freshman games MaxPreps lists at the wrong one of the two schools, by contest id, each with the school that
 * hosts and the evidence (./level-hosts.ts applies them). Every entry was read and checked by hand on 2026-12-24
 * against the game's NFHS event, the ticket page its row links, the league's schedule and the varsity game of the same
 * day. The sentence an entry carries names what puts the game at the other school; a ticket page is named only where no
 * stream or schedule does the same.
 *
 * Not here, because the sources disagree or only one weak one speaks: a game whose ticket and stream name different
 * schools, and a game only its varsity game places. A tournament's ticket proves nothing about one game's home side.
 *
 * Each sport's table is a function, so a build makes the sentences of its own schools only.
 */

import { bySport } from '../../catalog/sports/current';
import { getTeamBySlug } from '../../catalog/teams/teams';
import type { LevelHostFix, LevelHostFixes } from './level-hosts';

type League = 'BVAL' | 'PCAL' | 'SCVAL';

/** 'san-francisco-waldorf' is no registry school. */
const OUTSIDE: Readonly<Record<string, string>> = { 'san-francisco-waldorf': 'San Francisco Waldorf' };

function nameOf(slug: string): string {
  const name = getTeamBySlug(slug)?.name ?? OUTSIDE[slug];
  if (name === undefined) throw new Error(`level-host-fixes: unknown school ${slug}`);
  return name;
}

const possessive = (name: string): string => (name.endsWith('s') ? `${name}’` : `${name}’s`);

function hostFix(wrongHome: string, home: string, evidence: (host: string) => string): LevelHostFix {
  return { wrongHome, home, source: `${evidence(nameOf(home))}; MaxPreps lists ${nameOf(wrongHome)} as the host` };
}

const onChannel = (host: string): string => `The NFHS Network has the game on ${possessive(host)} channel`;

// Each takes the host MaxPreps lists, then the school that hosts.

const stream = (wrongHome: string, home: string): LevelHostFix => hostFix(wrongHome, home, onChannel);

const streamAndVarsity = (wrongHome: string, home: string): LevelHostFix =>
  hostFix(wrongHome, home, (host) => `${onChannel(host)}, and the varsity game that day is at ${host} too`);

/** The event has left the NFHS Network; the address MaxPreps links still names the channel it was on. */
const streamLinkAndVarsity = (wrongHome: string, home: string): LevelHostFix =>
  hostFix(wrongHome, home, (host) => `The varsity game that day is at ${host}, and the stream MaxPreps links for this game is on ${possessive(host)} channel`);

const streamAndSchedule = (wrongHome: string, home: string, league: League): LevelHostFix =>
  hostFix(wrongHome, home, (host) => `${onChannel(host)}, and the ${league}’s schedule has ${nameOf(wrongHome)} at ${host} that day`);

const scheduleAndVarsity = (wrongHome: string, home: string, league: League): LevelHostFix =>
  hostFix(wrongHome, home, (host) => `The ${league}’s schedule has ${nameOf(wrongHome)} at ${host} that day, where the varsity game is too`);

const ticketAndVarsity = (wrongHome: string, home: string): LevelHostFix =>
  hostFix(wrongHome, home, (host) => `The varsity game that day is at ${host}, and ${possessive(host)} own ticket page has this game there too`);

const fieldHockey = (): LevelHostFixes => ({
  'b8858971-7732-4dd7-a9b9-c6987c6303bb': stream('helix', 'point-loma'),
  '23af2e23-86b1-42b8-b200-fe144dae0d73': stream('mt-carmel', 'university-city'),
  '24578b86-3077-4a1f-9993-69406b3e5d2f': stream('rancho-bernardo', 'san-marcos'),
  '3226c263-1344-4a19-baa7-0613177e09b3': streamAndVarsity('homestead', 'palo-alto'),
  '43f0b52a-94ac-4e76-9e43-7c481cafe8f0': streamAndVarsity('convent-sacred-heart', 'marin-catholic'),
  '746a8301-b0d1-4a4c-8e26-e0cc376d20b6': streamLinkAndVarsity('mitty', 'christopher'),
  'ba163e17-ab46-4ff2-b58f-32fc8793442d': streamAndVarsity('carmel', 'prospect'),
  'cc8f1b77-6ff4-4466-a181-50bf6e08d7e6': streamAndVarsity('mission-vista', 'mt-carmel'),
  '7f3a4ca4-f672-4e3c-b72e-0b237fbb2654': streamLinkAndVarsity('cupertino', 'prospect'),
  'cd7d7d91-08b4-4b02-b6c7-dad40f87ca05': streamAndVarsity('berkeley', 'marin-catholic'),
  'fc5a4177-89c8-4d2b-b517-525a8402abf8': streamAndSchedule('carmel', 'hollister', 'PCAL'),
  'db168212-3be2-4aaf-9833-cdc40281afa6': streamAndVarsity('bella-vista', 'chico'),
  '405b7213-b579-4537-9f55-4870c238e73f': streamLinkAndVarsity('rancho-buena-vista', 'westview'),
  '79473913-e2dd-40fa-aafd-7bd651919254': streamAndVarsity('leland', 'westmont'),
  'bfc5294b-9399-44c6-9199-15a596b46806': streamLinkAndVarsity('fallbrook', 'poway'),
  'e5cb6dd1-9995-4a50-9951-f90bb1bb228a': streamLinkAndVarsity('mitty', 'palo-alto'),
  '02d02bc4-28e5-42b7-bd6f-25f134d7c0d0': stream('canyon-crest-academy', 'scripps-ranch'),
  '06cf48da-daec-4ad8-9809-8c50d26acd6d': stream('mission-vista', 'poway'),
  '634b8aa0-6b87-4fd6-94a7-b411b71fe06c': stream('cathedral-catholic', 'mt-carmel'),
  '9e78a8ba-6fce-4646-aefa-0188b5c1cb37': streamAndVarsity('davis', 'pleasant-valley'),
  '3a60bdbc-eb1d-46e1-b86d-089eba3bffb1': streamAndVarsity('fremont', 'prospect'),
  '53e9a9d1-2f1d-4bbd-ac8d-05394e2c8767': streamLinkAndVarsity('bella-vista', 'fremont'),
  '78f9a698-f51d-4b0b-9006-6837555586f8': streamAndVarsity('monta-vista', 'palo-alto'),
  'b88b6e62-0739-4fc7-81b8-f0e4a04bee1f': streamAndVarsity('carmel', 'monterey'),
  'aa4f73e2-0e56-498c-ad4d-1a7ad971c094': streamAndVarsity('san-pasqual', 'westview'),
  '82e3edc8-41f9-44c9-b42f-52f369d3aea3': streamAndVarsity('cupertino', 'homestead'),
  '4a5b0eb0-58f1-4872-8e98-3279a6d2b1c6': streamLinkAndVarsity('marin-academy', 'marin-catholic'),
  '68f29ed8-ff63-476d-9b67-b06d48dc4e38': streamAndVarsity('gilroy', 'leigh'),
  '7927cb55-0e4e-4fcb-aa42-00e9180fc679': streamAndVarsity('chico', 'pleasant-valley'),
  'ff16048c-9022-4811-9a3a-0701ac41170f': stream('branham', 'prospect'),
  '633a0652-095d-4699-a992-f55e58388ce4': streamAndVarsity('bonita-vista', 'helix'),
  '467a50bf-71df-4ac7-898b-8cd9a82ab6d8': streamLinkAndVarsity('la-costa-canyon', 'san-marcos'),
  '87ee032e-f17e-4e14-83b7-07e3f82208a9': streamAndVarsity('eastlake', 'helix'),
  '26324981-d520-49f0-a32e-439f09232113': streamAndVarsity('cupertino', 'homestead'),
  '7972ae3b-e531-4a7b-ad07-3c9426cc0f74': streamAndVarsity('la-costa-canyon', 'mt-carmel'),
  '9a2fb75b-1bc9-43d4-be04-5cc6adb5520a': streamAndVarsity('rancho-bernardo', 'san-marcos'),
});

const soccer = (): LevelHostFixes => ({
  'e3bee0db-a893-49c4-a2e3-a57b15339f28': { wrongHome: 'menlo', home: 'fremont', source: 'The NFHS Network has the game on Fremont’s channel, and MaxPreps’ own note puts it at Fremont High School; MaxPreps lists Menlo School as the host' },
  '4e784b4a-cea3-412f-b038-be447e9d2594': { wrongHome: 'menlo-atherton', home: 'newark-memorial', source: 'Newark Memorial’s own ticket page has the game at Newark Memorial High School; MaxPreps lists Menlo-Atherton as the host' },
  'e5d39bf2-f7cd-404a-b85e-47caf9f31034': { wrongHome: 'san-mateo', home: 'terra-nova', source: 'The PAL’s schedule has San Mateo at Terra Nova that day, the varsity game at 12:00 and the JV game at 2:00; MaxPreps lists San Mateo as the host' },
});

const basketball = (): LevelHostFixes => ({
  '5bec0228-983e-4b71-a8d3-1b4114bf21b2': streamAndVarsity('capuchino', 'el-camino-ssf'),
});

/**
 * The league's schedule has three of these the other way round (044c3f1d, 41a4301d, b67fb943): the two schools swapped
 * their dates, so the pair's other match was at the other school than scheduled too, at both levels.
 */
const volleyball = (): LevelHostFixes => ({
  'a1223930-8995-419a-88ff-c4118ab74b83': stream('notre-dame-belmont', 'notre-dame-san-jose'),
  'd51cd1ef-eb89-4b59-b314-edc238ec00d3': stream('alisal', 'north-salinas'),
  '97a659dc-1647-415d-a4ff-a2ac5bb3266d': stream('everett-alvarez', 'soledad'),
  '9abdb648-d47c-4a02-bb63-83051fd7bbab': streamAndVarsity('branham', 'harker'),
  'c56fbfd6-2a31-492d-9d55-01948cfcfb86': streamAndVarsity('castilleja', 'presentation'),
  'f4d3d84e-a238-4567-805c-30864a330e36': streamAndVarsity('fremont', 'kings-academy'),
  '278ed2cc-5bae-47f6-b869-573e22c9f267': streamLinkAndVarsity('mercy-burlingame', 'san-mateo'),
  '93e13f32-eecc-4d19-ae7a-0a2ce0a9a3ca': streamAndVarsity('monte-vista-christian', 'scotts-valley'),
  '31c52bce-5c03-472a-a650-3d13189fc5de': streamAndVarsity('palma', 'seaside'),
  '252b0831-1164-46eb-ba9b-b8ab6b214367': streamLinkAndVarsity('san-francisco-waldorf', 'westmoor'),
  '6a4c848f-db35-423b-904d-422562692d15': streamAndVarsity('north-monterey-county', 'hollister'),
  '7866d558-8381-42e9-acab-275b930469a1': stream('north-salinas', 'soledad'),
  'a49a956d-58a8-4d9c-97b0-40c19a5353b5': streamAndVarsity('jefferson', 'priory'),
  'a61bb3e7-6584-4c6b-b841-80732c6cd01e': streamAndVarsity('mercy-burlingame', 'mills'),
  'fcb39345-7f7a-42e0-8b94-078a2c842ab3': streamAndVarsity('andrew-hill', 'independence'),
  '45af6e9f-1f7d-4ba1-a8c1-d01e067837be': streamAndVarsity('salinas', 'santa-cruz'),
  'ca39a84b-80f4-4007-adc8-dc52d953269d': streamAndVarsity('carmel', 'soquel'),
  'cf495e0e-0171-4a27-ba8e-c20ebd69b224': streamAndVarsity('evergreen-valley', 'harker'),
  'fdf91f48-f636-43b1-8c44-b4bc422f5f9f': streamAndVarsity('los-gatos', 'kings-academy'),
  '07aa1cf7-d1f9-42da-be6c-5dcfa8cce9f0': streamAndVarsity('gonzales', 'seaside'),
  '6f4f26fa-c438-431d-9c6f-79fef381d0a4': streamAndVarsity('gunderson', 'leigh'),
  '03ff82fe-5120-4561-8ffd-34a656d3efad': streamAndVarsity('latino-college-prep', 'university-prep'),
  '064a4bb0-c7e8-460e-8349-41ad40540b1c': streamAndVarsity('kehillah', 'pinewood'),
  '082f036a-8704-4bc0-b59a-76f6c556439a': streamAndVarsity('san-lorenzo-valley', 'soquel'),
  '39fa6ed3-2071-4c06-b7bd-d042dfec3178': stream('everett-alvarez', 'pajaro-valley'),
  '3ddd5c63-ae8b-4615-af14-c5f62731b29a': streamAndVarsity('monterey', 'seaside'),
  '574b2c69-99e0-4fe6-bdfd-b5e9c89fe55c': streamAndVarsity('leigh', 'los-altos'),
  '88d8083c-80be-479c-9033-e2a33d7f9b2d': streamAndVarsity('castilleja', 'palma'),
  'b210a2b5-099d-45c3-a985-cc09c073b6c2': streamAndVarsity('lincoln', 'independence'),
  '04135c9a-7f55-45cf-b782-605247533cf3': streamAndVarsity('mt-pleasant', 'oak-grove'),
  '25a7405b-ed82-4140-96b5-a6eb2a40a6b6': streamAndVarsity('alisal', 'hollister'),
  '74dc4c0b-6a92-4296-9d01-8076047ad7f2': streamAndVarsity('hillsdale', 'sequoia'),
  'a2d0a899-b29a-4494-bf29-1be44ec5901d': streamAndVarsity('leland', 'santa-teresa'),
  'a3e2cc7d-1540-430a-ad96-82cee7f119a5': streamAndVarsity('el-camino-ssf', 'mills'),
  'c3726322-db76-4c1c-966f-525555818385': streamAndVarsity('independence', 'james-lick'),
  'd675802d-13a0-41aa-8d4b-cbdb5943f271': streamAndVarsity('carmel', 'king-city'),
  'dbb83016-5859-4038-8f4f-abe50c227918': streamAndVarsity('leigh', 'santa-cruz'),
  '0667abec-4e85-4212-9d54-e1924dbc3032': streamAndVarsity('burlingame', 'hillsdale'),
  '0b6c4729-0ec9-4569-a7b8-89f0600538ba': ticketAndVarsity('mills', 'south-san-francisco'),
  '2990a61c-f1b5-431d-81c3-db66fc8a8644': streamLinkAndVarsity('aptos', 'scotts-valley'),
  '48a68ba6-dee8-4562-a961-4a4299a84708': streamAndVarsity('pacific-grove', 'salinas'),
  '84db21f3-d28a-4a47-9ae0-6b0bca1276c1': scheduleAndVarsity('cupertino', 'los-altos', 'SCVAL'),
  '9e922cef-ac19-43e6-bc96-867526f429cd': scheduleAndVarsity('north-salinas', 'seaside', 'PCAL'),
  'a837086a-ffdc-4878-882d-59f3d057505d': streamAndVarsity('monterey', 'palma'),
  'dae328ba-2fb4-44a8-9b21-304654ce893e': streamAndVarsity('gonzales', 'soledad'),
  'f04fd905-9fee-4bf9-b2d4-570daa18ad0d': streamAndVarsity('san-lorenzo-valley', 'santa-cruz'),
  '75f2a1f2-08cb-41cd-9bca-2cfcfe3171e3': ticketAndVarsity('independence', 'piedmont-hills'),
  'a2984748-6102-4b74-8edd-02dde4291cf0': streamLinkAndVarsity('lincoln', 'evergreen-valley'),
  '3bde7dae-630b-49aa-9f1e-840254b05447': streamAndVarsity('soledad', 'rancho-san-juan'),
  '4e314792-4f58-4f2f-aa44-600c97b7cc6f': streamAndVarsity('salinas', 'hollister'),
  '59ff615a-7351-402c-b8d8-6249ee29986f': streamAndVarsity('alisal', 'king-city'),
  '8512bd2e-12e4-45e2-89a4-e43adf5ddcae': streamAndVarsity('independence', 'overfelt'),
  'b78a6e54-fa96-4b0c-a636-feb43fdc5f4d': streamAndSchedule('everett-alvarez', 'north-salinas', 'PCAL'),
  'c4475724-20af-459c-98a1-38297f748cab': streamAndVarsity('carlmont', 'hillsdale'),
  'c44eb784-cabd-4a06-9469-853e71377101': scheduleAndVarsity('piedmont-hills', 'silver-creek', 'BVAL'),
  '1b45803b-f1df-4db2-bea9-c607da3a12d2': streamAndVarsity('los-gatos', 'salinas'),
  '4ddb61ca-03b8-4a32-a4c1-d84f3677e69d': streamAndVarsity('wilcox', 'fremont'),
  '7da27ac3-eb4a-4142-92f4-df25f7861c94': streamAndVarsity('aptos', 'pajaro-valley'),
  '09edaf3d-b233-4a8b-bf55-cb409ae8cf9c': streamAndVarsity('gunderson', 'prospect'),
  '3dd08378-3395-4784-8e7c-8cf0275ced0c': streamAndVarsity('piedmont-hills', 'santa-teresa'),
  '5fd04f77-a172-47a8-b5cd-a18767e98682': streamAndSchedule('anzar', 'trinity-christian', 'PCAL'),
  'a1800be4-5be0-43ab-9f59-a14255699658': ticketAndVarsity('jefferson', 'south-san-francisco'),
  'c0dd3eee-002d-456e-bbdf-24ee6cfed324': streamAndVarsity('eastside', 'priory'),
  'c7360d0c-e1b8-460f-a02c-dc1467b497c7': streamAndVarsity('mills', 'westmoor'),
  '044c3f1d-0ec6-4616-be4b-ed706dc3dfa7': streamAndVarsity('gonzales', 'rancho-san-juan'),
  '48a6a26a-ad6d-4e37-a983-9379865dad6f': streamAndVarsity('king-city', 'soledad'),
  '8ae0b799-0b81-4222-9789-b0e6b7ea7187': streamLinkAndVarsity('greenfield', 'seaside'),
  '13783253-0cf2-41bc-a98b-ea387cecbe81': scheduleAndVarsity('gilroy', 'silver-creek', 'BVAL'),
  '8a1d6e63-876f-4079-aefd-a96572c9c2c9': streamLinkAndVarsity('burlingame', 'carlmont'),
  'ba3f728f-8bff-44ab-9eb9-0fd4177b6ced': streamAndVarsity('castilleja', 'notre-dame-san-jose'),
  'efc5ace9-daca-4c1b-8c33-7b2845edd8cc': streamAndVarsity('south-san-francisco', 'woodside'),
  'fafd1edb-c97e-47db-8690-aaa9ac426f02': streamAndVarsity('lincoln', 'prospect'),
  '24a6b0bf-663b-4682-8a3d-c99dc8c8b124': streamAndVarsity('monte-vista-christian', 'pacific-grove'),
  '5ce615cb-d235-4a2d-a012-18a04187d17b': streamAndVarsity('stevenson', 'rancho-san-juan'),
  '612f89eb-4e28-49d6-956e-740b149c8650': streamAndSchedule('everett-alvarez', 'pajaro-valley', 'PCAL'),
  '698ba73f-5341-4aa7-8c00-9ebf9279a3bd': streamAndVarsity('gonzales', 'king-city'),
  '12962514-67bf-4707-86e6-849777295ccd': streamAndSchedule('greenfield', 'pajaro-valley', 'PCAL'),
  '2e7929cd-4ce8-48cf-a19e-e4efc1270486': streamAndVarsity('king-city', 'rancho-san-juan'),
  '2e94066d-7fc3-4e01-acd8-7c10342da343': streamAndVarsity('capuchino', 'hillsdale'),
  '541e078f-5f15-4b3b-95ac-253b3f337f91': streamAndVarsity('jefferson', 'mills'),
  '8fbd4347-4fb3-4c03-a049-e0396a3fe2e2': streamAndVarsity('el-camino-ssf', 'woodside'),
  '971160bb-9041-4608-8c72-24d442051865': streamAndVarsity('aragon', 'carlmont'),
  'f18fd942-53e9-4817-ac76-29fc95c1c330': streamAndVarsity('thomas-more', 'nueva'),
  '2ba089ba-7e77-4619-88d5-dfba11eb0d1a': streamAndVarsity('kirby', 'trinity-christian'),
  '96732851-bf2e-47c3-aa80-d7e62dcaca67': streamAndVarsity('monterey', 'salinas'),
  '01f39272-5af3-401f-b33f-12ff0bfb0b91': streamAndVarsity('carmel', 'pacific-grove'),
  '0c032e6b-ff11-4b3b-9c9c-292b1a0a466d': streamAndVarsity('santa-cruz', 'scotts-valley'),
  '85dc0f3c-17b0-4661-8764-2394adfcb400': streamAndVarsity('carlmont', 'sequoia'),
  'b67fb943-e3ae-4772-8e03-f9a98b61834d': streamAndVarsity('aptos', 'harbor'),
  'f5c46fe6-df9e-4151-9453-4b7eb9fe5680': streamAndVarsity('notre-dame-san-jose', 'priory'),
  '3182579c-3e18-4247-bc35-b9a28347c1a9': streamAndVarsity('oakwood', 'trinity-christian'),
  '3d2232f7-3fc9-4ce8-a21e-db705fb34fb4': streamAndVarsity('andrew-hill', 'south-san-francisco'),
  '339b6543-cc75-47c0-a47e-3409cc68405e': streamAndVarsity('kings-academy', 'harker'),
  'be58f024-18f2-4a03-aa68-adc064f63f6f': streamAndSchedule('marina-mariners', 'north-salinas', 'PCAL'),
  'da5ea652-0026-4a80-a387-bb3f1f2fd3b2': streamAndVarsity('everett-alvarez', 'seaside'),
  'e9d87513-9c19-4375-adb4-a44374991e8d': streamAndVarsity('alisal', 'gonzales'),
  'fd740166-cdb7-419d-a366-5862a642e9dd': streamAndVarsity('watsonville', 'rancho-san-juan'),
  '2666f4ad-d5bd-4a88-b3d8-ac47479b46db': streamAndVarsity('castilleja', 'priory'),
  '41a4301d-bc56-476f-ab3d-bb073fde2253': streamAndVarsity('harbor', 'scotts-valley'),
  '6cf6f41c-44dc-44c2-b514-2dfb5bbf1624': streamAndVarsity('eastside', 'notre-dame-san-jose'),
  '861357fa-3713-4975-a2aa-940861638746': streamLinkAndVarsity('james-lick', 'overfelt'),
  'baae5e2e-44e7-4788-80c1-57484899308b': streamAndVarsity('andrew-hill', 'oak-grove'),
  'c7c1fbd9-8e02-4e2e-8c90-241d17c5485a': streamLinkAndVarsity('live-oak', 'prospect'),
  'dc5961f2-6175-42a3-babd-830e46183e71': streamLinkAndVarsity('gilroy', 'santa-teresa'),
  '71fcdee4-ae6b-495d-bbb6-604e25829b55': streamLinkAndVarsity('alisal', 'rancho-san-juan'),
  'e9d71cf2-245b-4628-a6bb-465f0a155363': streamAndVarsity('monte-vista-christian', 'hollister'),
  '063242be-9cdf-458d-91db-766a0dbecea0': streamLinkAndVarsity('mt-pleasant', 'overfelt'),
  '45377d30-a894-40dc-a606-7647827eb4b0': streamAndVarsity('andrew-hill', 'james-lick'),
  '70cca73b-fc93-492f-90d7-7bf473cb4799': streamAndVarsity('lincoln', 'del-mar'),
  'c75025dd-0b6b-4e5b-99ed-4c0ec8747ffd': scheduleAndVarsity('santa-teresa', 'silver-creek', 'BVAL'),
  'e2909128-0503-49fe-b2e6-7ef2f2ecf4f1': streamAndVarsity('half-moon-bay', 'sequoia'),
  'e8de9efd-80e9-429f-93a5-5e7a89f8dc74': streamAndVarsity('capuchino', 'carlmont'),
  'd30f58dd-3650-47c3-94a6-f5efaf253f3f': streamAndVarsity('aptos', 'pacific-grove'),
  '16f6f2b8-1f09-484f-8a07-7702f25ad9e8': streamAndVarsity('pajaro-valley', 'seaside'),
  '3a927eb9-f412-4b5d-8300-63b6b8aa3c43': scheduleAndVarsity('pacific-grove', 'palma', 'PCAL'),
  '43b3016f-f277-45de-b27d-bb1c2e3ec052': streamAndVarsity('castilleja', 'pinewood'),
  'b6984f5d-40ff-4efc-a9b8-016487fb9d7d': streamAndVarsity('crystal-springs', 'notre-dame-san-jose'),
  'bef106e6-0554-447a-a30b-035e7514cd0a': stream('scotts-valley', 'soquel'),
  'c0191406-f3ee-470b-85ba-053e672ad6b0': streamAndSchedule('greenfield', 'marina-mariners', 'PCAL'),
  '1c309e04-a830-4f91-9089-2e3b5d6b66aa': ticketAndVarsity('santa-cruz', 'soquel'),
  '15b00f55-b50c-4a2e-8d65-423467302d1d': streamAndSchedule('north-salinas', 'pajaro-valley', 'PCAL'),
  '251a3e5b-fbc1-494d-a4ed-f7103fe738c9': streamAndVarsity('jefferson', 'south-san-francisco'),
  '3cf53899-298f-4f7a-8f6a-6c400e0571f0': streamAndVarsity('alisal', 'north-monterey-county'),
  '60edd4f0-d80d-4823-8cef-fb7e49b3f187': streamAndVarsity('half-moon-bay', 'hillsdale'),
  '74b6f7ef-8fb3-476f-b222-1047627c3f7c': streamAndVarsity('monte-vista-christian', 'monterey'),
  '980bf0a2-5a55-4b03-a759-80a0f1ad59ee': streamAndSchedule('marina-mariners', 'pacific-collegiate', 'PCAL'),
  'd6d5e679-25f1-4682-a2c9-4242fafbf69b': scheduleAndVarsity('overfelt', 'san-jose', 'BVAL'),
  '8757eca5-9dd1-4da4-8ed5-1512d6667c1e': scheduleAndVarsity('pacific-collegiate', 'seaside', 'PCAL'),
  'bd2dd5f1-0a7b-4580-bb8e-20c37570b353': scheduleAndVarsity('cupertino', 'homestead', 'SCVAL'),
  '951810a1-e772-4870-bb23-c0a9f3d661d5': streamAndVarsity('los-altos', 'sacred-heart-prep'),
});

const freshmanBasketball = (): LevelHostFixes => ({
  '0b93f378-59c5-4c71-bf91-ad8f73360d01': { wrongHome: 'watsonville', home: 'sobrato', source: 'Ann Sobrato’s own ticket page has the game at Ann Sobrato High School; MaxPreps lists Watsonville as the host' },
  'c2d63c0e-1979-4bc9-bf78-6601b1a2ad63': stream('stevenson', 'salinas'),
  '7962cce1-ae8a-4f25-92ff-522af1f9e143': { wrongHome: 'hollister', home: 'salinas', source: 'The NFHS Network has the game on Salinas’ channel, and the PCAL’s schedule and the varsity game that day are at Salinas too; MaxPreps lists Hollister as the host' },
});

const none = (): LevelHostFixes => ({});

/** This build's JV games at the other school than MaxPreps lists. */
export const JV_HOST_FIXES: LevelHostFixes = bySport<() => LevelHostFixes>({
  'field-hockey': fieldHockey,
  soccer,
  basketball,
  volleyball,
  'val-soccer': none,
})();

/** This build's freshman games at the other school than MaxPreps lists. */
export const FRESHMAN_HOST_FIXES: LevelHostFixes = bySport<() => LevelHostFixes>({
  'field-hockey': none,
  soccer: none,
  basketball: freshmanBasketball,
  volleyball: none,
  'val-soccer': none,
})();
