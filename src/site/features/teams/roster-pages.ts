/**
 * What a page a roster value was read from is: whether the value came from the squad's list of record or from another page,
 * and a MaxPreps roster page of another season by its URL.
 */

import type { MergedPlayer } from '../../../domain/players/roster-row';

/**
 * A MaxPreps roster page of a given season ("/field-hockey/25-26/roster/", "/field-hockey/jv/25-26/
 * roster/"): what it is, so a label says "MaxPreps 2025-26 roster" rather than "career". null for
 * anything else (a career page, a current-season page with no year in its path).
 */
export function seasonPage(url: string): { season: string; jv: boolean; label: string } | null {
  // Any sport's: field hockey's "/field-hockey/25-26/roster/", soccer's "/soccer/girls/winter/jv/25-26/roster/".
  const m = /^https:\/\/www\.maxpreps\.com\/.+?\/(?:(jv|freshman)\/)?(\d{2})-(\d{2})\/roster\/?$/.exec(url);
  if (!m) return null;
  const season = `20${m[2]}-${m[3]}`;
  const level = m[1] === 'jv' ? ' JV' : m[1] === 'freshman' ? ' freshman' : '';
  return { season, jv: m[1] === 'jv', label: `${season}${level} roster` };
}

/** A provenance tag that is not the squad's list of record: the page the value was read from. */
export function elsewhereSource(tag: MergedPlayer['provenance'][keyof MergedPlayer['provenance']]) {
  return tag !== null && tag !== 'list' ? tag : null;
}

export function hostLabel(url: string): string | null {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return null;
  }
}
