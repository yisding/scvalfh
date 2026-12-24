import type { TournamentEdition } from '../../../../domain/tournaments/editions';
import { TOURNAMENTS_PATH, seriesPath } from '../../../../domain/tournaments/editions';
import { seriesName } from '../../../../store/tournaments/tournaments';

/** The way up from an edition's pages: the tournaments index, then its series. */
export function editionCrumbs(e: Pick<TournamentEdition, 'series'>): Array<{ label: string; href: string }> {
  return [
    { label: 'Tournaments', href: TOURNAMENTS_PATH },
    { label: seriesName(e.series), href: seriesPath(e.series) },
  ];
}
