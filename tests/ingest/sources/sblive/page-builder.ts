/**
 * si.com pages for the tests, HTML-escaped exactly as si.com escapes them, so unescaping, decoding and the schema are
 * all exercised. Field names and shapes are copied from live captures of a team's games page ("teams/Games"), a day's
 * scoreboard ("games/GenderSportIndex") and a league's standings ("organizations/Standings").
 */

/** The escaping si.com actually applies to the attribute value. */
export function escapeAttr(json: string): string {
  return json.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export function page(className: string, props: unknown): string {
  return (
    '<!DOCTYPE html><html><body>\n' +
    `<div data-react-class="${className}" data-react-props="${escapeAttr(JSON.stringify(props))}"></div>\n` +
    '</body></html>'
  );
}

export const teamNode = (over: Record<string, unknown> = {}) => ({
  id: '6528121',
  date: '2026-09-23T16:00:00.000-07:00',
  statusId: 3,
  shortStatusText: 'F',
  gameTypeLabel: 'League',
  locationText: 'Los Altos, CA',
  webPath: '/california/field-hockey/games/6528121-cupertino-vs-los-altos',
  titleText: 'Los Altos vs Cupertino',
  featured: {
    locationDescriptor: 'vs',
    isHome: true,
    result: 'WIN',
    scoreText: '4',
    standing: { overallRecord: '4-3-2', leagueRecord: '1-0' },
    team: {
      name: 'Los Altos',
      webPath: '/california/field-hockey/teams/458850-los-altos-eagles',
    },
  },
  opponent: {
    scoreText: '0',
    isHome: false,
    team: {
      name: 'Cupertino',
      webPath: '/california/field-hockey/teams/458665-cupertino-pioneers',
    },
  },
  ...over,
});

export const teamGamesProps = (nodes: unknown[]) => ({
  query: {
    team: {
      id: '458850',
      name: 'Los Altos',
      webPath: '/california/field-hockey/teams/458850-los-altos-eagles',
      standing: { overallRecord: '4-3-2', leagueRecord: '1-0' },
      games: { nodes },
    },
  },
  variables: { id: '458850', schoolYear: '2026-2027', paginating: false },
  application: { env: 'production' },
});
