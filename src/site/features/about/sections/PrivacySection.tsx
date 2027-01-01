import SectionHeader from '../../../ui/SectionHeader';
import { RECORD_SLASH_WORDS } from '../../../words/score-words';
import { STORED_WORDS } from '../stored-things';

/** /about#a11y (and `#privacy`): what the site stores (stored-things.ts), and its accessibility floor. Static. */
export function PrivacySection() {
  return (
    <section id="a11y" className="sx-section">
      <span id="privacy" className="block" />
      <SectionHeader kicker="Privacy &amp; accessibility" />
      <div className="sx-prose">
        <p>
          This site stores {STORED_WORDS}. None of it is ever sent anywhere
          &mdash; there are no accounts, no analytics, no tracking cookies and no requests to other sites from any page.
        </p>
        <p>
          {`Every ${RECORD_SLASH_WORDS} is a letter and a written word, not color alone; every score and result has a full sentence for screen readers; the site’s text and background colors meet the WCAG AA contrast standard. Team badges, in school colors, are the exception.`}
        </p>
      </div>
    </section>
  );
}

export default PrivacySection;
