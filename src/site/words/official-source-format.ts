import type { OfficialSourceId } from '../../model/ids';

/**
 * What kind of document a league's official schedule is, as a link label names it: the BVAL
 * sheet is a Google Doc, the rest are PDFs. A `Record` over every `OfficialSourceId`, so a new
 * source fails typecheck until someone classifies it. The /standings link
 * (`officialScheduleLabel`) and the /about health card (`officialSourceLabel`) both read it.
 */
const OFFICIAL_SOURCE_FORMAT: Readonly<Record<OfficialSourceId, 'PDF' | 'Google Doc'>> = {
  'scval-pdf': 'PDF',
  'bval-docx': 'Google Doc',
  'pcal-pdf': 'PDF',
  'mcal-pdf': 'PDF',
};

export function officialSourceFormat(source: OfficialSourceId): 'PDF' | 'Google Doc' {
  return OFFICIAL_SOURCE_FORMAT[source];
}
