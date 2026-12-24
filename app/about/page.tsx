import type { Metadata } from 'next';

import { AboutPage, aboutMetadata } from '../../src/site/features/about/pages/AboutPage';

/** /about — where the data comes from and how it is used (src/site/features/about/pages/AboutPage.tsx). */
export const metadata: Metadata = aboutMetadata();

export default function Page() {
  return <AboutPage />;
}
