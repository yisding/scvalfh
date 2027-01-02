'use client';

import { useRankings } from '../tournaments/rankings/use-rankings';
import { COLLEGES, unpack, type CollegeData } from './college-view';

/** Works /college-rankings (use-rankings.ts). Plain props only (tests/architecture/client-boundary.test.ts). */
export default function CollegeControls({ data }: { data: CollegeData }) {
  useRankings(data, unpack, COLLEGES);
  return null;
}
