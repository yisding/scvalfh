/**
 * Prints lib/redirects.ts' list as JSON: next.config.ts runs it in a process of its own, so that the data the list is made
 * from is gone once it is printed. The build's sport is SCVAL_SPORT, as everywhere.
 */
import { siteRedirects } from '../lib/redirects';

process.stdout.write(JSON.stringify(siteRedirects()));
