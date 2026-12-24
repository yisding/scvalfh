import { JvHubPage, jvHubMetadata } from '../../src/site/features/levels/pages/JvHubPage';

/** /jv — the JV hub (src/site/features/levels/pages/JvHubPage.tsx). One static page, no params. */
export const metadata = jvHubMetadata;

export default function Page() {
  return <JvHubPage />;
}
