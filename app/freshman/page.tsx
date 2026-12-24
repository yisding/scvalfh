import { FreshmanHubPage, freshmanHubMetadata } from '../../src/site/features/levels/pages/FreshmanHubPage';

/**
 * /freshman — the freshman hub (src/site/features/levels/pages/FreshmanHubPage.tsx). A 404 in a build without the
 * level.
 */
export const metadata = freshmanHubMetadata;

export default function Page() {
  return <FreshmanHubPage />;
}
