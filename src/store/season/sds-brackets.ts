/**
 * The San Diego Section's published brackets, joined to this season's games. Both getters are null until the owner has
 * copied the Section's sheet into data/field-hockey/sds-brackets-2026.json, and no page draws a bracket until then.
 */

import type { LiveBracketDivision } from '../../domain/postseason/sds-bracket';
import { buildSdsBrackets } from '../../domain/postseason/sds-bracket';
import { getGames } from './games';
import { SDS_BRACKETS_FILE } from '../postseason/sds-brackets-file';

const file = SDS_BRACKETS_FILE;

/** The Section's published brackets joined to the snapshot's games; null while the file is the placeholder. */
export function getSdsBrackets(): LiveBracketDivision[] | null {
  if (file.divisions.length === 0) return null;
  return buildSdsBrackets(file, getGames({ postseason: true }));
}

/** The sheet the brackets were copied from and the day it was read; null while the file is the placeholder. */
export function getSdsBracketsSource(): { label: string; url: string; retrievedOn: string } | null {
  if (file.divisions.length === 0 || file.source === null || file.retrievedOn === null) return null;
  return { label: file.source.label, url: file.source.url, retrievedOn: file.retrievedOn };
}
