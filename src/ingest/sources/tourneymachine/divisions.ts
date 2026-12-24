/**
 * A division's name → its age, format, slug, short label and place in the order, the same for an event read from the
 * feed and one read from the pages.
 */

import type { FestivalDivision } from '../../../domain/tournaments/event-file-schema';
import { uniqueSlug } from '../../../domain/tournaments/event-names';

/** What a division's slug, short label and display order are made of. */
interface DivisionFacts {
  key: number;
  name: string;
  /** The age in its name (U-14 → 14); null for an adult or an open division. */
  age: number | null;
  /** Named "Open" with no age: the NFHCA Winter Escape's "OPEN Division" (the classes of 2027 to 2030, DESIGN §54). */
  open: boolean;
  format: FestivalDivision['format'];
  coed: boolean;
}

function divisionFacts(key: number, name: string, defaultFormat: DivisionFacts['format'] | null = null): DivisionFacts {
  const age = /\bu-?(\d+)\b/i.exec(name);
  const named = /\b(\d+)\s*v\s*(\d+)\b/i.exec(name);
  // A division whose name gives no format takes the event's stated one (Shooting Star's "U16 Team Division": the
  // organizer lists "U19 11v11, U16 11v11, U14 11v11"); a name that gives another format still fails.
  // The NITQ's "U-16 Girls" names none and is indoor hockey (src/domain/tournaments/live-events.ts defaultFormat 'Indoor').
  const format = named ? `${named[1]}v${named[2]}` : defaultFormat;
  if (format === null || !(named ? ['11v11', '7v7'] : ['11v11', '7v7', 'Indoor']).includes(format)) {
    throw new Error(`tourneymachine: division ${key} (${name}) names no 11v11 or 7v7 format`);
  }
  const open = !age && /\bopen\b/i.test(name);
  if (!age && !open && !/\badult/i.test(name)) throw new Error(`tourneymachine: division ${key} (${name}) names no age group`);
  return {
    key,
    name,
    age: age ? Number(age[1]) : null,
    open,
    format: format as DivisionFacts['format'],
    coed: /\bco-?ed\b/i.test(name),
  };
}

/** A division's qualifier when its age group has more than one: Co-Ed, else the format. */
const qualifier = (d: DivisionFacts): { slug: string; label: string } =>
  d.coed ? { slug: 'coed', label: 'Co-Ed' } : { slug: d.format.toLowerCase(), label: d.format };

/** Display order: youngest first, then an open division, and adults last; within an age, Co-Ed, then 7v7, then 11v11. */
function byDivisionOrder(a: DivisionFacts, b: DivisionFacts): number {
  const rank = (d: DivisionFacts) => (d.coed ? 0 : d.format === '7v7' ? 1 : 2);
  const age = (d: DivisionFacts) => d.age ?? (d.open ? 1_000 : Infinity);
  // Two adult divisions are level on age: Infinity less Infinity is NaN, so the tie is said outright.
  return (age(a) === age(b) ? 0 : age(a) - age(b)) || rank(a) - rank(b) || a.key - b.key;
}

/**
 * Each division's slug and short label, deterministically from the feed's names: 'u16' and 'U16' when the age group
 * has one division, 'u14-coed' / 'U14 Co-Ed', 'u14-7v7' / 'U14 7v7' and 'u14-11v11' / 'U14 11v11' when it has
 * several, 'adult' / 'Adult', 'open' / 'Open'. Returned in display order.
 */
export function divisionLabels(
  divisions: ReadonlyArray<{ key: number; name: string }>,
  defaultFormat: DivisionFacts['format'] | null = null,
): Array<DivisionFacts & { slug: string; short: string }> {
  const facts = divisions.map((d) => divisionFacts(d.key, d.name, defaultFormat)).sort(byDivisionOrder);
  const group = (d: DivisionFacts) => d.age ?? (d.open ? 'open' : 'adult');
  const perAge = new Map<number | string, number>();
  for (const d of facts) perAge.set(group(d), (perAge.get(group(d)) ?? 0) + 1);
  const taken = new Set<string>();
  return facts.map((d) => {
    const base = d.age === null ? (d.open ? 'open' : 'adult') : `u${d.age}`;
    const shortBase = d.age === null ? (d.open ? 'Open' : 'Adult') : `U${d.age}`;
    const shared = (perAge.get(group(d)) ?? 0) > 1;
    const q = qualifier(d);
    return {
      ...d,
      slug: uniqueSlug(shared ? `${base}-${q.slug}` : base, taken),
      short: shared ? `${shortBase} ${q.label}` : shortBase,
    };
  });
}

/**
 * A pool's name as the pages print it: the feed's own ('Pool K'), with a bare letter or two given its word
 * (Shooting Star names its pools 'A' to 'P': 'A' → 'Pool A'), so every row, heading and crossover note reads alike.
 */
export function poolName(name: string): string {
  const n = name.trim();
  return /^[A-Z]{1,2}\d?$/.test(n) ? `Pool ${n}` : n;
}
