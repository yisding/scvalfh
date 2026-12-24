/**
 * One league's bundled fixtures (data/<sport>/official/<league>-2026.json) put together from its divisions' documents, and
 * checked before anyone writes them: the schema, the league's config, and every division a double round robin
 * (src/ingest/official/validate.ts). Deterministic and offline: the same texts give the same bytes.
 *
 * What a league's document looks like is its own module's (`read`). What the leagues do differently here is said in
 * `BundleSpec`, never inferred.
 */

import { getDivision } from '../../../catalog/leagues/leagues';
import { hasOfficialDocument, type OfficialDocumentConfig } from '../../../catalog/leagues/official-documents';
import type { LeagueId, OfficialSourceId } from '../../../model/ids';
import {
  OFFICIAL_BUNDLE_SCHEMA,
  bundleToFixtures,
  compareBundleFixtures,
  parseOfficialBundle,
  type BundleFixture,
  type OfficialBundle,
} from '../official-schema';
import { assertDoubleRoundRobin } from '../validate';
import type { ReadSource, SourceDocument } from './source-texts';

export interface BundleSpec {
  league: LeagueId;
  source: OfficialSourceId;
  /** The day the documents were read and transcribed. */
  transcribedOn: string;
  documents: readonly SourceDocument[];
  /**
   * The address the bundle names a document by. `schedule` is the page a reader opens; `revision-check` is the download
   * the cron hashes, where the config gives one apart from the page.
   */
  documentUrl: 'schedule' | 'revision-check';
  /**
   * Refuse a document whose hash is not the config's `bundledSha256` before reading it. Without this the bundle's own check
   * (parseOfficialBundle) refuses it once every document is read.
   */
  checksConfiguredHash: boolean;
  /** One division's fixtures, and the revision date its document prints (null: it prints none). */
  read(document: SourceDocument, text: string, official: OfficialDocumentConfig): { fixtures: BundleFixture[]; revisedOn: string | null };
}

export function transcribeBundle(spec: BundleSpec, readSource: ReadSource): OfficialBundle {
  const { league, documents } = spec;
  const read = documents.map((document) => {
    const { division, sha256 } = document;
    const config = getDivision(division);
    if (!hasOfficialDocument(config)) throw new Error(`${division} has no official document`);
    const { official } = config;
    if (spec.checksConfiguredHash && official.bundledSha256 !== sha256) throw new Error(`${division}: bundledSha256 is not the document's`);
    const { fixtures, revisedOn } = spec.read(document, readSource(document.file), official);
    const url = spec.documentUrl === 'revision-check' ? (official.revisionCheckUrl ?? official.scheduleUrl) : official.scheduleUrl;
    return { fixtures, document: { division, url, sha256, revisionMarker: revisedOn === null ? null : `Revised ${revisedOn}` } };
  });
  const bundle = parseOfficialBundle(
    {
      schema: OFFICIAL_BUNDLE_SCHEMA,
      league,
      source: spec.source,
      transcribedOn: spec.transcribedOn,
      documents: read.map((r) => r.document),
      fixtures: read.flatMap((r) => r.fixtures).sort(compareBundleFixtures),
      events: [],
    } satisfies OfficialBundle,
    league,
  );
  const fixtures = bundleToFixtures(bundle);
  for (const { division } of documents) assertDoubleRoundRobin(fixtures.filter((f) => f.division === division), division);
  return bundle;
}
