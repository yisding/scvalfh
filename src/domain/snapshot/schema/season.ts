/**
 * The season a snapshot is of (src/model/season.ts): its window, sections, leagues and divisions.
 */

import { z } from 'zod';
import { id, sectionId } from './ids';

const seasonWindow = z.object({
  firstGame: z.string().nullable(),
  lastLeagueGame: z.string().nullable(),
  lastGame: z.string().nullable(),
});

export const SeasonSchema = z.object({
  year: z.string(),
  label: z.string(),
  sportSeasonId: z.string(),
  allSeasonId: z.string(),
  genderSport: z.enum(['girls,fieldhockey', 'girls,soccer', 'boys,basketball', 'girls,volleyball']),
  teamLevel: z.enum(['Varsity', 'JV', '7th/8th Grade']),
  sections: z.array(
    z.object({
      id: sectionId,
      name: z.string().min(1),
      maxprepsSectionId: z.string().min(1).nullable(),
      holdsChampionship: z.boolean(),
    }),
  ),
  leagues: z.array(
    z.object({
      id,
      sectionId,
      name: z.string().min(1),
      shortName: z.string().min(1),
      divisions: z.array(
        // null where MaxPreps has no table for the division (the San Diego Section's Valley); checked against config
        // (#6).
        z.object({ id, label: z.string().min(1), maxprepsLeagueId: z.string().min(1).nullable() }),
      ),
      postseasonKind: z.enum(['ccs-ladder', 'league-tournament', 'unbracketed-tournament', 'no-postseason', 'section-playoffs']),
      window: seasonWindow,
    }),
  ),
  window: seasonWindow,
});
