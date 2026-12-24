import type { Metadata } from 'next';

import { RecruitingPage, recruitingMetadata } from '../../src/site/features/recruiting/pages/RecruitingPage';

/** /recruiting — every school's recruiting data on one page (src/site/features/recruiting/pages/RecruitingPage.tsx). */
export const metadata: Metadata = recruitingMetadata();

export default function Page() {
  return <RecruitingPage />;
}
