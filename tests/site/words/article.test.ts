/** The article before a name (src/site/words/article.ts): an acronym takes the one its first letter is read with. */
import { describe, expect, it } from 'vitest';

import { articleFor } from '../../../src/site/words/article';

describe('articleFor', () => {
  it('reads an acronym letter by letter', () => {
    for (const name of ['SCVAL', 'MCAL', 'SCCAL', 'EAL', 'LA', 'AAA/CIF San Francisco City Section playoffs']) expect(articleFor(name), name).toBe('an');
    for (const name of ['BVAL', 'PCAL', 'WCAL', 'WBAL', 'PAL', 'PSAL', 'VAL', 'CCS playoff game']) expect(articleFor(name), name).toBe('a');
  });

  it('reads any other name as a word', () => {
    for (const name of ['Avocado', 'El Camino Division league game', 'Independents']) expect(articleFor(name), name).toBe('an');
    for (const name of ['Sunset', 'Mission', 'Metro South Bay', 'North', 'Los Altos', 'non-league game']) expect(articleFor(name), name).toBe('a');
  });
});
