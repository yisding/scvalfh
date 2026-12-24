import { FRESHMAN } from './freshman';
import { JV } from './jv';
import type { LevelRow } from './level';
import type { LevelDayView } from './level-list-view';
import { LevelFootnote } from './LevelFootnote';
import { LevelGameList } from './LevelGameList';

/**
 * A day page's games below varsity, each level's block under the varsity slate or one league's slice of it, then the
 * level's footnote: the JV's (`#jv`, `#jv-socal`) and the freshman teams' (`#freshman`).
 */
export function JvDayGames({ view }: { view: LevelDayView }) {
  return (
    <>
      <LevelGameList level={JV} rows={view.rows} />
      <LevelFootnote level={JV} marks={view} />
    </>
  );
}

export function FreshmanDayGames({ rows }: { rows: readonly LevelRow[] }) {
  return (
    <>
      <LevelGameList level={FRESHMAN} rows={rows} />
      <LevelFootnote level={FRESHMAN} />
    </>
  );
}
