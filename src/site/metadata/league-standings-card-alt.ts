import { LEAGUES } from '../../catalog/leagues/leagues';
import { ordersByRecord } from '../../domain/standings/order';
import { RECORD_HEAD } from '../words/score-words';

/**
 * The alt both routes that render this card export (`export const alt = LEAGUE_STANDINGS_CARD_ALT`):
 * the same card, so the same words. Static, because a per-league alt would need
 * `generateImageMetadata`, which changes the image URL shape. In a file of its own because the Worker loads the two
 * routes when it starts, and the card imports the data (docs/deployment.md, "Cloudflare Workers", "Start-up").
 */
export const LEAGUE_STANDINGS_CARD_ALT = `League standings card: each division’s leaders with ${
  LEAGUES.every((l) => ordersByRecord(l.rules)) ? 'winning percentage' : 'points'
} and ${RECORD_HEAD}`;
