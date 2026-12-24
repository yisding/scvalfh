import type { Metadata } from 'next';

import { getClubSlugs } from '../../../src/store/clubs/clubs';
import { ClubPage } from '../../../src/site/features/clubs/pages/ClubPage';
import { clubMetadata } from '../../../src/site/features/clubs/pages/club-metadata';

/**
 * /clubs/[slug] — one page per club of the build's clubs.json, in src/store/clubs/clubs.ts' display order, drawn by
 * src/site/features/clubs/pages/ClubPage.tsx. All are prerendered; anything else is a 404 rather than a runtime render.
 */
export const dynamicParams = false;

export function generateStaticParams() {
  return getClubSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<'/clubs/[slug]'>): Promise<Metadata> {
  const { slug } = await params;
  return clubMetadata(slug);
}

export default async function Page({ params }: PageProps<'/clubs/[slug]'>) {
  const { slug } = await params;
  return <ClubPage slug={slug} />;
}
