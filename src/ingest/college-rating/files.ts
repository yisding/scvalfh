/** Where the college ranking's files are, and how the committed seasons are read. */

import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { CollegeCorrectionsSchema, type CollegeCorrection } from './corrections-schema';
import { CollegeResultsSchema, type CollegeResults } from './results-schema';
import { CollegeSchoolsSchema, type CollegeSchool } from './schools-schema';

export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

/** One file a season, named for the year of its fall. */
export const COLLEGE_RESULTS_DIR = 'data/field-hockey/college-results';
/** Kept by hand: games the boards have wrong or without a score. */
export const COLLEGE_CORRECTIONS_FILE = 'data/field-hockey/college-corrections.json';
/** Kept by hand: each school's name and place. */
export const COLLEGE_SCHOOLS_FILE = 'data/field-hockey/college-schools.json';
/** What the build writes and the page reads. */
export const COLLEGE_RANKINGS_FILE = 'data/field-hockey/college-rankings.json';

/** Every captured season, the first first. Throws when a year is missing between two: a season starts from the one before. */
export function readCollegeResults(root: string = REPO_ROOT): CollegeResults[] {
  const dir = path.join(root, COLLEGE_RESULTS_DIR);
  const seasons = readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => CollegeResultsSchema.parse(JSON.parse(readFileSync(path.join(dir, f), 'utf8'))));
  seasons.forEach((s, i) => {
    if (i > 0 && s.season !== seasons[i - 1]!.season + 1) throw new Error(`college results: no season between ${seasons[i - 1]!.season} and ${s.season}`);
  });
  return seasons;
}

/** The games to put right, of every season. */
export function readCollegeCorrections(root: string = REPO_ROOT): CollegeCorrection[] {
  return CollegeCorrectionsSchema.parse(JSON.parse(readFileSync(path.join(root, COLLEGE_CORRECTIONS_FILE), 'utf8'))).games;
}

/** What each school of the latest season is called, and where it is. */
export function readCollegeSchools(root: string = REPO_ROOT): { schools: CollegeSchool[] } {
  return CollegeSchoolsSchema.parse(JSON.parse(readFileSync(path.join(root, COLLEGE_SCHOOLS_FILE), 'utf8')));
}
