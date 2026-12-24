import { SectionHeader } from '../../ui/SectionHeader';
import { AWARDS_URL } from '../../../store/redirects/awards';
import { IS_FIELD_HOCKEY } from '../../../catalog/sports/current';

/**
 * The home page's pointer to the 2026 NCFH.net Awards, published on Stick Together on Dec 8, 2026. The post was
 * drafted here at /draft/awards and now lives only on Stick Together, so this is the site's one link to it (the
 * draft's old address redirects there: src/store/redirects/awards.ts).
 *
 * The same face as the festival notice (src/site/features/home/EventNotice.tsx): a section head with the heading, where
 * and when beside it, and one link at the right. A heading row, not a filled banner: navy is the band's alone and the
 * tint is for group strips (tests/architecture/design-rules.test.ts). The link is off-site, so it carries ExternalLink's arrow
 * and opens in a new tab.
 *
 * Field hockey's build only. It has no window: it stays until it is taken out.
 */

/**
 * Whether the notice is on `/`. It is the first of the home page's notices, so it alone takes the first-section
 * spacing (`data-first`); the festival notices under it (EventNotice.tsx) read this and keep the regular spacing.
 */
export const AWARDS_NOTICE_SHOWN = IS_FIELD_HOCKEY;

export function AwardsNotice() {
  if (!AWARDS_NOTICE_SHOWN) return null;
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
