/**
 * One official document through the transport, as a body or a failure. No failure is thrown: each is scoped to a
 * division.
 */

import type { RawResponse } from '../../../sources/http';
import { PdftotextMissingError } from '../../../sources/scval/pdf-text';
import type { ResourceKey, RunContext } from '../../contract';
import type { FetchFailure } from '../../read';
import { classifyFetchError } from '../../read';

/** classifyFetchError, plus this step's own skip: a machine with no pdftotext cannot read a grid. */
function failureOf(err: unknown): FetchFailure {
  if (err instanceof PdftotextMissingError) return { status: 'skipped', error: err.message };
  return classifyFetchError(err);
}

export async function fetchResource(ctx: RunContext, key: ResourceKey): Promise<{ ok: RawResponse } | { failed: FetchFailure }> {
  try {
    return { ok: await ctx.transport.get(key) };
  } catch (err) {
    return { failed: failureOf(err) };
  }
}
