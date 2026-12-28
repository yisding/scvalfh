/**
 * The clubs' logo tiles in public/club-logos/ (DESIGN §80): their sizes and what each file is called. Shared by
 * src/site/ui/ClubLogo.tsx, which draws one, scripts/season/fetch-club-logos.ts, which writes them, and
 * tests/data/club-logos-file.test.ts, which checks they are all there. The schools' are src/catalog/schools/mascots.ts.
 */

/** The CSS sizes a logo is drawn at: 32 in a list, 64 in a page's header (48 on a phone, which CSS draws). */
export const CLUB_LOGO_SIZES = [32, 64] as const;
export type ClubLogoSize = (typeof CLUB_LOGO_SIZES)[number];

/** Every file's size in pixels: each CSS size at 1× and 2×, without repeats. */
export const CLUB_LOGO_FILE_SIZES: readonly number[] = [...new Set(CLUB_LOGO_SIZES.flatMap((s) => [s, s * 2]))].sort((a, b) => a - b);

/** The public path of one club's tile drawn at `px` pixels. */
export function clubLogoFile(slug: string, px: number): string {
  return `/club-logos/${slug}-${px}.webp`;
}

/** The widest a trimmed logo may be for its height: past it, the lettering in a 64px square is under 21px high. */
export const MAX_LOGO_RATIO = 3;
