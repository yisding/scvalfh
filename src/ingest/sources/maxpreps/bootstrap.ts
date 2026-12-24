/**
 * The ids a MaxPreps league page carries in its `__NEXT_DATA__` script: the sport season the site is on now, which
 * scripts/season/discover-season.ts and the pipeline compare with the season configured.
 */

import { z } from 'zod';

import { BOOTSTRAP_URL } from '../../../catalog/sports/current-season';
import { MaxPrepsError } from './error';

/**
 * The bootstrap read of https://www.maxpreps.com/ca/field-hockey/ (DATA-SOURCES §1.1h).
 * `.query.ssid` is [U]; `navBarProps.genderSportData.allSeasonId` is [V] and lives under
 * navBarProps, NOT layoutProps.
 */
export const BootstrapNextDataSchema = z.looseObject({
  query: z
    .looseObject({
      ssid: z.string().optional(),
      sportSeasonId: z.string().optional(),
      allSeasonId: z.string().optional(),
      gendersport: z.string().optional(),
      teamLevel: z.string().optional(),
    })
    .optional(),
  props: z
    .looseObject({
      pageProps: z
        .looseObject({
          navBarProps: z
            .looseObject({
              genderSportData: z
                .looseObject({
                  allSeasonId: z.string().optional(),
                  genderSportId: z.string().optional(),
                  teamLevel: z.string().optional(),
                })
                .optional(),
            })
            .optional(),
        })
        .optional(),
    })
    .optional(),
});

export interface Bootstrap {
  sportSeasonId: string | null;
  allSeasonId: string | null;
  genderSport: string | null;
  teamLevel: string | null;
}

/**
 * ⚠️ The tag carries `crossorigin="anonymous"` BETWEEN `id` and `type`, so a regex that assumes
 * `type=` follows `id=` immediately fails (DATA-SOURCES §1.1h, verdicts 5/9/11).
 */
export const NEXT_DATA_RE = /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/;

export function extractNextData(html: string): unknown {
  const m = NEXT_DATA_RE.exec(html);
  if (!m) throw new MaxPrepsError('__NEXT_DATA__ script tag not found', { url: BOOTSTRAP_URL });
  try {
    return JSON.parse(m[1]) as unknown;
  } catch (err) {
    throw new MaxPrepsError(`__NEXT_DATA__ is not JSON: ${(err as Error).message}`, {
      url: BOOTSTRAP_URL,
    });
  }
}

export function parseBootstrap(html: string): Bootstrap {
  const parsed = BootstrapNextDataSchema.parse(extractNextData(html));
  const q = parsed.query;
  const gsd = parsed.props?.pageProps?.navBarProps?.genderSportData;
  return {
    sportSeasonId: q?.ssid ?? q?.sportSeasonId ?? null,
    allSeasonId: q?.allSeasonId ?? gsd?.allSeasonId ?? null,
    genderSport: q?.gendersport ?? gsd?.genderSportId ?? null,
    teamLevel: q?.teamLevel ?? gsd?.teamLevel ?? null,
  };
}
