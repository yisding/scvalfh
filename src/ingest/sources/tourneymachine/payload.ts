/**
 * TourneyMachine's tournament feed, as far as it is read (zod).
 *   - Divisions, pools and games share one integer sequence and are keyed by it as a string; teams and fields by hex. A
 *     team's and a pool's IDDivision is the integer; a division's own is the hex its page address takes.
 *   - A placement game's BT1S/BT2S name the pool it is fed from by that pool's hex id, and BT1SPP/BT2SPP the place in
 *     it.
 *   - `S` is the venue's own wall clock. S1/S2 are 0/0 before a result, so there is a score only when F (final) or I
 *     (scoring started) is set.
 *   - A pool's IDTeams is already in rank order. A team's Color changes at random on every request and is dropped, or
 *     every run would commit.
 */

import { z } from 'zod';

const TmDivisionSchema = z.looseObject({
  Name: z.string(),
  IDPools: z.array(z.number().int()),
  IDGames: z.array(z.number().int()),
  BracketWebPage: z.string().nullable().optional(),
});

const TmPoolSchema = z.looseObject({
  IDPool: z.string().min(1),
  IDDivision: z.number().int(),
  Name: z.string().min(1),
  IDTeams: z.array(z.string()),
});

const TmTeamSchema = z.looseObject({
  IDDivision: z.number().int(),
  Name: z.string().min(1),
  WinsPool: z.number().int(),
  LossesPool: z.number().int(),
  TiesPool: z.number().int(),
  PointsPool: z.number().int(),
  ScoreForPool: z.number().int(),
  ScoreAgainstPool: z.number().int(),
  ScoreDifferentialPool: z.number().int(),
});

const TmFacilitySchema = z.looseObject({ IDFacility: z.string().min(1), Name: z.string().min(1), IDComplex: z.string().optional() });

const TmComplexSchema = z.looseObject({
  Name: z.string(),
  Address: z.string(),
  City: z.string(),
  State: z.string(),
  Zip: z.string(),
  Lat: z.number(),
  Long: z.number(),
});

const TmGameSchema = z.looseObject({
  GN: z.string().min(1),
  IDT1: z.string(),
  T1: z.string(),
  IDT2: z.string(),
  T2: z.string(),
  S: z.string(),
  IDF: z.string(),
  S1: z.number().int(),
  S2: z.number().int(),
  F: z.boolean(),
  I: z.boolean(),
  BR: z.boolean(),
  BT1S: z.string(),
  BT1SPP: z.string(),
  BT2S: z.string(),
  BT2SPP: z.string(),
  LP: z.number(),
  TP: z.number(),
  Team1Exhibition: z.boolean(),
  Team2Exhibition: z.boolean(),
});

export const TmTournamentSchema = z.looseObject({
  IDTournament: z.string().min(1),
  Name: z.string().min(1),
  StartDate: z.string(),
  EndDate: z.string(),
  IDDivisions: z.array(z.number().int()),
  IDComplexes: z.array(z.string()).min(1),
  DivisionDictionary: z.record(z.string(), TmDivisionSchema),
  PoolDictionary: z.record(z.string(), TmPoolSchema),
  TeamDictionary: z.record(z.string(), TmTeamSchema),
  ComplexDictionary: z.record(z.string(), TmComplexSchema),
  FacilityDictionary: z.record(z.string(), TmFacilitySchema),
  GameDictionary: z.record(z.string(), TmGameSchema),
});

export type TmTournament = z.infer<typeof TmTournamentSchema>;
