/**
 * The Zod contract of data/field-hockey/club-places.json (DESIGN §78): where the clubs the rating ranks are, for the map of
 * /rankings. Written by hand, from pages that say it. Every club ranked this season or last is in it, and beside a joint
 * squad ranked as one (§52.2) each of its clubs: with a spot (`clubs`), or without one and why (`unplaced`). A new one fails
 * tests/data/club-places-file.test.ts until it is in either.
 *
 * `place` is what the page prints. It is the registry's `region` (data/field-hockey/national-clubs.json) where that has
 * one, else a `note` says why not. With `precision: 'town'` it is the town the spot is the middle of. With `'area'` it
 * names an area, never a single town: what the club's page says is a county or several towns, or the page that says a
 * town is not one to rest on; the spot is then a town in the area, which `note` names.
 *
 * `state` is only there when it is not the registry's, which follows USA Field Hockey's rankings.
 *
 * A spot is from a published town, never from the pin of USA Field Hockey's club finder: its robots.txt keeps programs out,
 * and a pin may be someone's home. No quote, link or note holds a person's name.
 */

import { z } from 'zod';

import { calendarDateKey, httpsUrl, slugId } from '../../core/schema-primitives';
import { ClubEvidenceSchema } from '../tournaments/national-clubs-schema';
import { inLower48 } from './us-projection';

const text = z.string().min(1);

export const ClubPlaceSchema = z.strictObject({
  slug: slugId,
  place: text,
  state: z.string().regex(/^[A-Z]{2}$/).optional(),
  /** Longitude, then latitude. */
  lonlat: z.tuple([z.number(), z.number()]).refine(inLower48, 'not in the lower 48 states: longitude first, west negative'),
  precision: z.enum(['town', 'area']),
  /** The page that says so, and its words. */
  source: ClubEvidenceSchema,
  note: text.optional(),
});

export const ClubPlacesFileSchema = z
  .strictObject({
    checkedOn: calendarDateKey,
    /** Where the spots' coordinates are from. */
    sources: z.array(z.object({ url: httpsUrl, what: text })).min(1),
    clubs: z.array(ClubPlaceSchema).min(1),
    unplaced: z.array(z.strictObject({ slug: slugId, why: text })),
  })
  .superRefine((f, ctx) => {
    const seen = new Set<string>();
    for (const { slug } of [...f.clubs, ...f.unplaced]) {
      if (seen.has(slug)) ctx.addIssue({ code: 'custom', path: ['clubs'], message: `${slug} is listed twice` });
      seen.add(slug);
    }
  });

export type ClubPlace = z.infer<typeof ClubPlaceSchema>;
export type ClubPlacesFile = z.infer<typeof ClubPlacesFileSchema>;
