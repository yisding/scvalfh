/**
 * data/<sport>/club-events.json, the club tournaments, leagues and national events of /club-calendar: field
 * hockey's and volleyball's, and null in every other build. This build's copy is chosen on the literal
 * `process.env.SCVAL_SPORT`, which the bundlers fold, so no other sport's file is in the build
 * (tests/architecture/sport-choices.test.ts). The module that imports this checks the file.
 */
import bundledClubEventsFieldHockey from '../../../data/field-hockey/club-events.json';
import bundledClubEventsVolleyball from '../../../data/volleyball/club-events.json';

export const bundledClubEvents: unknown = (process.env.SCVAL_SPORT || 'field-hockey') === 'field-hockey' ? bundledClubEventsFieldHockey : process.env.SCVAL_SPORT === 'volleyball' ? bundledClubEventsVolleyball : null;
