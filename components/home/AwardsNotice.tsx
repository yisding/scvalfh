import { SectionHeader } from '../ui/SectionHeader';
import { IS_FIELD_HOCKEY } from '../../lib/sports/current';

/**
 * The home page's pointer to the 2026 NCFH.net Awards, published on Stick Together on Dec 8, 2026. The post was
 * drafted here at /draft/awards and now lives only on Stick Together, so this is the site's one link to it.
 *
 * The same face as the festival notice (components/home/FestivalNotice.tsx): a section head with the heading, where
 * and when beside it, and one link at the right. A heading row, not a filled banner: navy is the band's alone and the
 * tint is for group strips (tests/ui/design-rules.test.ts). The link is off-site, so it carries ExternalLink's arrow
 * and opens in a new tab.
 *
 * Field hockey's build only. It has no window: it stays until it is taken out.
 */

/** The published post. */
export const AWARDS_URL = 'https://www.sticktogetherfh.com/ncfh-awards-2026/';

export function AwardsNotice() {
  if (!IS_FIELD_HOCKEY) return null;
  return (
    <section className="sx-section" data-first="" data-awards-notice="">
      <SectionHeader
        kicker="2026 NCFH.net Awards"
        meta="On Stick Together · Dec 8"
        action={{ href: AWARDS_URL, label: 'Read the awards', external: true }}
      />
    </section>
  );
}

export default AwardsNotice;
