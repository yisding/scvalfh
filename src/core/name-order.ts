/**
 * Names in alphabetical order, capitals and accents aside ("Élan" beside "Elan").
 *
 * One collator for every comparison. `localeCompare` with options makes a collator per call, which holds memory outside
 * the JavaScript heap, where the garbage collector does not count it (eslint.config.mjs refuses it).
 */
const NAMES = new Intl.Collator('en', { sensitivity: 'base' });

export const compareNames = (a: string, b: string): number => NAMES.compare(a, b);
