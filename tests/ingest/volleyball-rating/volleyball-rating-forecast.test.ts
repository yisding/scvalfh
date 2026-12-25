/**
 * How well the volleyball club rating calls matches it has not seen (docs/design/volleyball-rating.md §77.4), as a floor under
 * 2023-24, the season no constant was chosen on. A change to the model, a constant or a capture that makes it worse than this
 * is worth a second look.
 */

import { expect, it } from 'vitest';

import { forecastSeason, scoreForecasts } from '../../../src/ingest/volleyball-rating/build';
import { readRatedMatches } from '../../../src/ingest/volleyball-rating/matches';
import { REPO } from '../../support/helpers';

it('calls three matches in four of a season it was not fitted to, and means the chances it gives', () => {
  const forecasts = forecastSeason(readRatedMatches(REPO), '2023-24', undefined, 4);
  const check = scoreForecasts(forecasts.filter((f) => f.match.teams.some((t) => t.home)));
  expect(check.matches).toBeGreaterThan(22_000);
  expect(check.hit).toBeGreaterThan(0.74);
  // A coin's is 0.693, a plain Elo's 0.58 (§77.4).
  expect(check.logLoss).toBeLessThan(0.515);
  for (const band of check.bands) expect(Math.abs(band.said - band.won), `favourites given ${band.from} and up`).toBeLessThan(0.02);
}, 120_000);
