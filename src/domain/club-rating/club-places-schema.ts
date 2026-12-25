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
 * `state` is only there when it is not the registry's, which follows USA Field Hockey's rankings: those print "Canada" for a
 * Canadian club, so it has its province here (§79).
 *
 * `source` is the page that says where the club is, and its words. Where no page read says it, it is the owner's word: the
 * day it was given (`owner`), with the address the owner gave for it, if any (`link`, without a query string), and a
 * `note` that says so and whether the address was read. It gives way to a page that names a town.
 *
 * A spot is from a published town, never from the pin of USA Field Hockey's club finder: its robots.txt keeps programs out,
 * and a pin may be someone's home. No quote, link or note holds a person's name.
 */

import { z } from 'zod';

import { calendarDateKey, httpsUrl, slugId } from '../../core/schema-primitives';
import { ClubEvidenceSchema } from '../tournaments/national-clubs-schema';
import { onMap } from './us-projection';
import { isHomeCode } from '../../core/us-states';

const text = z.string().min(1);

/** A town that rests on the owner's word: no page read says it. */
const OwnerWordSchema = z.strictObject({
  owner: calendarDateKey,
  link: httpsUrl.refine((url) => !/[?#]/.test(url), 'an address without its query string').optional(),
});

export const ClubPlaceSchema = z.strictObject({
  slug: slugId,
  place: text,
  state: z.string().refine(isHomeCode, 'not the postal code of a state or a province').optional(),
  /** Longitude, then latitude. */
  lonlat: z.tuple([z.number(), z.number()]).refine(onMap, 'not in the lower 48 states or the south of Canada: longitude first, west negative'),
  precision: z.enum(['town', 'area']),
  source: z.union([ClubEvidenceSchema.strict(), OwnerWordSchema]),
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
    f.clubs.forEach((c, i) => {
      if ('owner' in c.source && !c.note) ctx.addIssue({ code: 'custom', path: ['clubs', i, 'note'], message: `${c.slug} rests on the owner's word: a note says so` });
    });
  });

export type ClubPlace = z.infer<typeof ClubPlaceSchema>;
export type ClubPlacesFile = z.infer<typeof ClubPlacesFileSchema>;
