/** Field hockey's entries in the off-campus table (./shape.ts). Read 2026-12-24. */

import type { OffCampusTable } from './shape';

export const FIELD_HOCKEY_OFF_CAMPUS: OffCampusTable = {
  notes: {
    'archie-williams': { '@ red hill community park': { place: 'Red Hill Community Park' } },
    'convent-sacred-heart': { '@ paul goode field': { place: 'Paul Goode Field' } },
    'lick-wilmerding': { '@ city college of sf': { place: 'City College of San Francisco' } },
    'mission-vista': { 'game played at vista high school': 'vista' },
    // York has no field hockey team of its own in the registry.
    'santa-catalina': {
      'game will be played at york school': { place: 'York School' },
      'played at york school under sunny skies, high…': { place: 'York School' },
    },
  },
  seasons: {},
  games: {},
  mistakenNotes: {},
};
