/**
 * The Zod contract of data/field-hockey/club-logos.json (DESIGN §80, DATA-SOURCES §1.21): where each club's logo was read,
 * and which clubs with a website have none, and why. scripts/season/fetch-club-logos.ts draws the tiles from it, and
 * src/store/tournaments/club-logos.ts reads from it which clubs have one.
 *
 * A club is named by its page's slug: its /clubs slug where it has one, else its /national-clubs one. So a club known by
 * two registry slugs has one logo.
 */

import { z } from 'zod';

import { calendarDateKey, httpUrl, isHttpsUrl, slugId } from '../../core/schema-primitives';

const text = z.string().min(1);
const pixel = z.number().int().min(0);

const ClubLogoSchema = z
  .strictObject({
    club: slugId,
    /** Where the logo was found: a page of the club's website, its entry in a directory of clubs, or its Instagram profile. */
    page: httpUrl,
    /** The logo's address. */
    image: z.string().refine(isHttpsUrl, 'expected an https URL').optional(),
    /** Or the art, kept in scripts/season/club-logo-sources/ for want of an address that lasts; `note` says why. */
    file: z.string().regex(/^[a-z0-9-]+\.(png|jpg|webp|svg)$/).optional(),
    /** The colour the art is drawn on, where that is not white: its own ground, or for art in white its page’s. */
    background: z.string().regex(/^#[0-9a-f]{6}$/).optional(),
    /** The part of the image that is the club's mark, in its pixels, where the whole is a wide line of words. */
    crop: z.strictObject({ left: pixel, top: pixel, width: pixel.min(1), height: pixel.min(1) }).optional(),
    note: text.optional(),
  })
  .refine((l) => (l.image === undefined) !== (l.file === undefined), 'expected one of `image` and `file`')
  .refine((l) => l.file === undefined || l.note !== undefined, 'a kept file needs a `note` saying why it is kept');

/** Why a club with a website has no logo here. */
export const NO_LOGO_REASONS = ['robots', 'refused', 'unreachable', 'social-only', 'too-wide', 'not-its-own', 'none-found'] as const;

export const ClubLogosFileSchema = z
  .strictObject({
    /** The day the websites were last read. */
    readOn: calendarDateKey,
    notes: z.array(text),
    /** The clubs with a logo, A–Z by slug. */
    logos: z.array(ClubLogoSchema),
    /** The clubs with a website and no logo here, A–Z by slug, each with why (the file's notes say what each word means). */
    without: z.array(z.strictObject({ club: slugId, why: z.enum(NO_LOGO_REASONS), note: text.optional() })),
  })
  .superRefine((f, ctx) => {
    const seen = new Set<string>();
    for (const { club } of [...f.logos, ...f.without]) {
      if (seen.has(club)) ctx.addIssue({ code: 'custom', message: `${club} is listed twice` });
      seen.add(club);
    }
  });

export type ClubLogosFile = z.infer<typeof ClubLogosFileSchema>;
export type ClubLogoSource = ClubLogosFile['logos'][number];
