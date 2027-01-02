'use client';

import { CLUBS, unpack, type RankingsData } from './rankings-view';
import { useRankings } from './use-rankings';

/** Works /rankings (use-rankings.ts). Plain props only (tests/architecture/client-boundary.test.ts). */
export default function RankingsControls({ data }: { data: RankingsData }) {
  useRankings(data, unpack, CLUBS);
  return null;
}
