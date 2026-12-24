/**
 * data/<sport>/snapshot.json, the season as the data job last read it: games, standings and playoff rows. This
 * build's copy is chosen on the literal `process.env.SCVAL_SPORT`, which the bundlers fold, so no other sport's
 * file is in the build (tests/architecture/sport-choices.test.ts).
 *
 * Nothing else belongs here: proxy.ts reaches this file on a request through src/store/redirects/games.ts, which
 * takes the file unchecked, so no check and no node:fs may come with it.
 */
import bundledSnapshotBasketball from '../../../data/basketball/snapshot.json';
import bundledSnapshotFieldHockey from '../../../data/field-hockey/snapshot.json';
import bundledSnapshotSoccer from '../../../data/soccer/snapshot.json';
import bundledSnapshotValSoccer from '../../../data/val-soccer/snapshot.json';
import bundledSnapshotVolleyball from '../../../data/volleyball/snapshot.json';

export const bundledSnapshot: unknown = process.env.SCVAL_SPORT === 'basketball' ? bundledSnapshotBasketball : process.env.SCVAL_SPORT === 'volleyball' ? bundledSnapshotVolleyball : process.env.SCVAL_SPORT === 'val-soccer' ? bundledSnapshotValSoccer : process.env.SCVAL_SPORT === 'soccer' ? bundledSnapshotSoccer : bundledSnapshotFieldHockey;
