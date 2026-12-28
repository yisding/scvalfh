/**
 * The team page's postseason copy: one label, one sentence, a link and the honesty line for a team's postseason, by its
 * league's postseason kind. Read by src/site/features/teams/postseason-line.ts, which wraps it in its pairing- and
 * bracket-aware lines. Server-only: it reads the snapshot through src/store/season/games.
 */

import { getGames } from '../../../store/season/games';
import { getLeaguePairings, getLeagueTournament, getPlayoffs, isPlayoffPictureReady } from '../../../store/season/postseason';
import { getStandingFor } from '../../../store/season/standings';
import { getToday } from '../../../store/season/snapshot';
import { dateSpan, leagueClock, shortDate } from '../../../core/dates';
import { listWords, numberWord, ordinalWord } from '../../../core/words';
import { getCcsSeeds } from '../../../store/postseason/ccs-bracket';
import { SDS_BRACKETS_FILE } from '../../../store/postseason/sds-brackets-file';
import { sdsDivisionTeams } from '../../../domain/postseason/sds-division-teams';
import { requireCcs } from '../../../catalog/leagues/config/sections';
import type { LeagueConfig, PairingConfig, PostseasonConfig } from '../../../catalog/leagues/config/shape';
import { findLeague, getDivision, outsideTournamentOf } from '../../../catalog/leagues/leagues';
import { pairingWindow } from '../../../catalog/leagues/league-rules';
import { unbracketedQualifiersOf } from '../../../catalog/leagues/stages';
import { tournamentOutcome, tournamentOutcomeCopy } from '../../../domain/postseason/league-tournament';
import { postseasonHref, atFinalSite } from '../../../domain/postseason/postseason-kind';
import { ccsOutcomeFor } from '../../../domain/postseason/play-in-outcomes';
import { outcomesFor, pairingDatesLabel, playoffOutcomeLabel } from '../../../domain/standings/ladder';
import { PICTURE_NOT_YET_LABEL, pictureNotYetRule } from '../../../domain/standings/picture';
import { getTeamById, getTeamBySlug } from '../../../catalog/teams/teams';
import { eventFinish, eventFinishCopy } from '../../shared/brackets/outside-tournament-bracket-view';
import { ccsField } from './ccs-field';
import { playInRuleSentence } from './play-in-rule';
import { shootoutWords } from './shootout-words';
import { unbracketedFinish } from './unbracketed-view';

export interface TeamPostseasonLine {
  label: string;
  sentence: string;
  href: string;
  linkText: string;
  /**
   * The honesty line under the card, or null where nothing is projected: 'Projected from the table today;
   * nothing here is official.' for a CCS ladder and for a league tournament still projected from the table;
   * 'From the results as posted; nothing here is official.' once that tournament has results; for a CCS ladder
   * team whose play-in or crossover is final, 'From the results as posted; CCS’s bracket is the official record.'
   * (src/domain/postseason/play-in-outcomes.ts); null for the EAL (every team is in; nothing is
   * projected), a San Diego league (the Section places teams) and the Sunset.
   */
  caveat: string | null;
}

const PROJECTED_CAVEAT = 'Projected from the table today; nothing here is official.';
const RESULTS_CAVEAT = 'From the results as posted; nothing here is official.';
// A CCS league's own play-in or crossover result is a fact, not a projection; the berth it leads to is still the
// CCS committee's to record, and its bracket is where that record is.
const CCS_RESULTS_CAVEAT = 'From the results as posted; CCS’s bracket is the official record.';

/**
 * §10.5 copy; null for an unknown ref AND for a team with gp 0 (never placed by merit), except in a league
 * with no postseason at all (the Sunset), where the line is the league's note whatever the team has played:
 * it says no place leads anywhere, which is as true before a team's first game as after its last.
 */
export function getTeamPostseasonLine(ref: string): TeamPostseasonLine | null {
  const team = getTeamBySlug(ref) ?? getTeamById(ref);
  if (!team) return null;
  const row = getStandingFor(team.slug);
  if (!row) return null;
  const league = findLeague(team.league);
  if (!league) return null;
  const ps = league.postseason;
  if (ps.kind === 'no-postseason') {
    // The Sunset and the LA independents: the CIF Southern Section holds no field hockey championship
    // (Blue Book 2026-27 Bylaws 2011.1 and 3500.2), so their postseason is the section's outside tournament (the
    // Tournament of Champions, DESIGN §24.13). One rung covers every place; the label says whether this team is
    // one of the tournament's entrants, and the sentence is the config note (which names the event) plus one
    // sentence saying so. Never a "top N": the field is the organizer's, not a table's.
    const event = outsideTournamentOf(league.sectionId);
    const entrant = event !== null && event.entrants.includes(team.slug);
    const count = event ? numberWord(event.entrants.length) : '';
    // Once the event has a result for this team, its finish is the line ('Won the Tournament of Champions',
    // 'Fourth in the Tournament of Champions'), read from its bracket's games on every refresh.
    const finish = event?.bracket && entrant
      ? eventFinish(event.bracket.games, getGames({ postseason: true }).filter((g) => g.postseason?.kind === 'outside-tournament'), team.slug)
      : null;
    if (event && finish) {
      const words = eventFinishCopy(finish, team.slug, event.name, shootoutWords(league.id));
      return { ...words, href: `/playoffs#${event.id}`, linkText: event.name, caveat: RESULTS_CAVEAT };
    }
    // 'was' once the event's last day has passed.
    const be = event && getToday() > event.window.last ? (entrant ? 'was' : 'was not') : entrant ? 'is' : 'is not';
    return {
      label: event
        ? `${entrant ? 'In' : 'Not in'} the ${event.name}`
        : playoffOutcomeLabel(row.division, outcomesFor(row)),
      sentence: event
        ? `${ps.note} ${team.name} ${be} one of its ${count} teams.`
        : ps.note,
      href: event ? `/playoffs#${event.id}` : postseasonHref(league),
      linkText: event ? event.name : 'Postseason',
      caveat: null,
    };
  }
  if (row.computed.gp === 0) return null;
  const statuses = outcomesFor(row);
  // Before every team in the league has played a league game, or the median team two (src/store/season/postseason.ts
  // isPlayoffPictureReady), no table place is a postseason status: the label says it is too early, and the
  // sentence keeps the league's rule and adds when the picture opens. Results (a seeded field, a played game)
  // still speak below; only the table's projection waits.
  const ready = isPlayoffPictureReady(league.id);
  const notYet = pictureNotYetRule(league.shortName);
  const label = ready ? playoffOutcomeLabel(row.division, statuses) : PICTURE_NOT_YET_LABEL;

  switch (ps.kind) {
    case 'section-playoffs': {
      // The San Diego Section's playoffs (Green Book 2026-27 Bylaw 2000.1): the Section places teams from its power
      // rankings, so a league place is no route except 1st (a designated champion's play-in). The sentence is the
      // config's one qualification line, then the team's own playoff division from the Section's 2026 Divisions sheet;
      // never the EAL's "top N" template, and no seed. Once the Section's brackets are published
      // (data/field-hockey/sds-brackets-2026.json), a team in none of them is out of the playoffs: the line says so,
      // since the qualification rule decides nothing then. A team in a bracket reads its bracket game instead
      // (src/site/features/teams/postseason-line.ts bracketAwareLine).
      const seeding = league.keyDates.find((d) => d.id === 'seeding-meeting');
      if (SDS_BRACKETS_FILE.divisions.length > 0 && (!seeding || getToday() >= seeding.date)) {
        const placed = SDS_BRACKETS_FILE.divisions.flatMap(sdsDivisionTeams);
        if (!placed.includes(team.slug)) {
          const names = listWords(SDS_BRACKETS_FILE.divisions.map((d) => d.label));
          return {
            label: `Not in the ${ps.name}`,
            sentence:
              `The Section placed ${numberWord(placed.length)} teams in its ${names} brackets` +
              `${seeding ? ` after its ${shortDate(seeding.date)} seeding meeting` : ''}; ${team.name} was not one of them, ` +
              `so its season ended with its last game.`,
            href: postseasonHref(league),
            linkText: ps.name,
            caveat: null,
          };
        }
      }
      const division = ps.playoffDivisionOf[team.slug];
      const divisionSentence = division
        ? ` The Section lists ${team.name} in Division ${division}; Open Division teams are drawn from Division I at the end of the regular season.`
        : '';
      return {
        label,
        sentence: `${ps.qualificationLine}${divisionSentence}${ready ? '' : ` ${notYet}`}`,
        href: postseasonHref(league),
        linkText: ps.name,
        caveat: null,
      };
    }
    case 'league-tournament': {
      const round = (id: string) => ps.rounds.find((r) => r.id === id);
      const qf = round('qf-1');
      const playIn = round('play-in');
      const final = round('final');
      const qualifiers = numberWord(ps.qualifiers);
      const byes = ps.byes.length === 2 ? `${ps.byes[0]}-${ps.byes[1]}` : ps.byes.join(', ');
      // The table's words while the picture is projected from it; once the tournament is seeded or under way, the
      // team's own outcome from the results (src/domain/postseason/league-tournament.ts tournamentOutcome: in the
      // final, lost in the semifinal, champion…, DESIGN §24.13). The optional play-in clause is dropped once its day
      // has passed.
      const projection = getLeagueTournament(league.id);
      const playInClause = playIn && getToday() <= playIn.date ? ` (a play-in ${shortDate(playIn.date)} only if needed)` : '';
      const ladder = {
        label,
        sentence:
          `Top ${qualifiers} make the ${ps.name}: quarterfinals ${qf ? shortDate(qf.date) : ''}` +
          `${playInClause}, final ` +
          `${final ? shortDate(final.date) : ''}${atFinalSite(ps)}; seeds ${byes} get byes to the semifinals.` +
          `${ready ? '' : ` ${notYet}`}`,
      };
      const words = tournamentOutcomeCopy(tournamentOutcome(projection, team.slug), team.slug, league, ladder);
      return {
        ...words,
        href: postseasonHref(league),
        linkText: ps.name,
        // A projection only until the first tournament result is in; then the picture is the results'.
        caveat: projection.status !== 'projected' ? RESULTS_CAVEAT : ready ? PROJECTED_CAVEAT : null,
      };
    }
    case 'unbracketed-tournament': {
      // Once the event has a result for this team (its day's schedule in config, `bracket`), its finish is the line:
      // 'Won the Super Regional', 'Fifth in the Super Regional' (DESIGN §22: still no seed).
      const finish = ps.bracket
        ? eventFinish(
            ps.bracket.games,
            getGames({ postseason: true }).filter((g) => g.postseason?.kind === 'league-postseason' && g.postseason.leagueId === league.id),
            team.slug,
          )
        : null;
      if (finish) {
        const words = eventFinishCopy(finish, team.slug, ps.name, shootoutWords(league.id));
        return { ...words, href: postseasonHref(league), linkText: 'Postseason', caveat: RESULTS_CAVEAT };
      }
      // With no bracket published, the team's last result in the event's days is the line (./unbracketed-view.ts).
      const played = ps.bracket ? null : unbracketedFinish(ps, league.id, getGames({ postseason: true }), team);
      if (played) return { ...played, href: postseasonHref(league), linkText: 'Postseason', caveat: RESULTS_CAVEAT };
      // The rule and the dates, never a bracket or a seed (DESIGN §22); past tense once the event's last day has
      // passed. The field is the league's published words where its rules give them (the AAA's: two divisions' top
      // places), else the top N; "every <league> team is one of the N" only where the field takes every team (the
      // EAL's).
      const field = ps.published ? ps.published.field : `The top ${numberWord(ps.qualifiers)} schools`;
      const everyone = league.divisions.every((d) => unbracketedQualifiersOf(ps, d.id) >= d.expectedTeams);
      if (getToday() > ps.dates.last) {
        return {
          label,
          sentence: everyone
            ? `${field} played the ${ps.name}, ${dateSpan(ps.dates.first, ps.dates.last)}, and every ${league.shortName} team was one of the ${numberWord(ps.qualifiers)}; no result of ${team.name}’s is posted.`
            : `${field} played the ${ps.name}, ${dateSpan(ps.dates.first, ps.dates.last)}; no result of ${team.name}’s is posted.`,
          href: postseasonHref(league),
          linkText: 'Postseason',
          caveat: null,
        };
      }
      // Where the field takes every team (the EAL's), being in it is no projection: the label stands before the picture
      // opens.
      const open = ready || everyone;
      return {
        label: open ? playoffOutcomeLabel(row.division, statuses) : label,
        sentence: (ps.published
          ? `${field} play the ${ps.name}, ${dateSpan(ps.dates.first, ps.dates.last)}: ${ps.published.format}.`
          : ps.site
            ? `${field} play the ${ps.name}, ${dateSpan(ps.dates.first, ps.dates.last)}, and every ${league.shortName} team is one of the ${numberWord(ps.qualifiers)}; ${ps.site.basis} has the games at ${ps.site.label} on ${shortDate(ps.site.day)}.`
            : `${field} play the ${ps.name}, ${dateSpan(ps.dates.first, ps.dates.last)}; its format and site are not published yet.`) +
          (open ? '' : ` ${notYet}`),
        href: postseasonHref(league),
        linkText: 'Postseason',
        caveat: null,
      };
    }
    case 'ccs-ladder': {
      // Once CCS has seeded the field (./ccs-field.ts), a team in none of its divisions is out of the playoffs, a play-in
      // loser too: the line says so instead of an at-large hope the committee has already settled. A team in the field
      // reads its bracket game instead (src/site/features/teams/postseason-line.ts bracketAwareLine).
      const { keyDates, tournament } = requireCcs();
      const seededOn = keyDates.seedingMeeting.slice(0, 10);
      const field = ccsField({ seeds: getCcsSeeds(), playoffs: getPlayoffs(), tournament, seededOn, today: getToday() });
      if (field && !field.slugs.has(team.slug)) {
        return {
          label: 'Not in the CCS field',
          sentence: `CCS seeded its ${numberWord(field.size)}-team field on ${shortDate(seededOn)} without ${team.name}, so its season ended with its last game.`,
          href: postseasonHref(league),
          linkText: 'CCS playoffs',
          caveat: null,
        };
      }
      // A final play-in is the team's outcome, its own label and sentence ('Won the play-in', 'Lost the play-in';
      // src/domain/postseason/play-in-outcomes.ts); a final crossover keeps the ladder's label and adds its result to
      // the sentence.
      const outcome = ccsOutcomeFor(team.slug, { pairings: getLeaguePairings(league.id) });
      if (outcome?.kind === 'play-in' && outcome.label) {
        return {
          label: outcome.label,
          sentence: outcome.sentence,
          href: postseasonHref(league),
          linkText: 'CCS playoffs',
          caveat: CCS_RESULTS_CAVEAT,
        };
      }
      const crossover = ps.pairings.find((p) => p.tag === 'scval-crossover');
      const playIn = ps.pairings.find((p) => p.tag === 'bval-play-in');
      // The crossover sentence is for a team those games are about: an automatic berth (the crossover orders them), the
      // 4th-place play-in, or the 5th-place at-large candidate. A team below that (SCVAL 'out', 6th or lower) has no
      // game left that changes its place, so it reads the ladder's own words instead
      // (src/catalog/leagues/config/field-hockey/scval.ts SCVAL rung 'No automatic berth'; DESIGN §15.8 "never
      // eliminat…").
      const candidate = statuses.some((s) => s === 'aq' || s === 'play-in' || s === 'at-large');
      let sentence: string;
      if (!ready) {
        sentence = notYet;
      } else if (crossover && candidate) {
        // 'Thu Oct 29 and Fri Oct 30' in 2026: two of the four crossovers moved a day ahead of the schedule.
        // 'were' once the last day of the window has passed (the tense rule of the team page's league copy).
        const over = ps.pairings.every((p) => getToday() > pairingWindow(p).last);
        sentence = `The ${league.shortName} crossover and the 4th-place play-in ${over ? 'were' : 'are'} ${pairingDatesLabel(ps.pairings)}.`;
        // 'Archbishop Mitty beat St. Ignatius 2–0 in the #1 v #1 crossover on Thu Oct 29; CCS uses it when it seeds.'
        if (outcome?.kind === 'crossover') sentence = `${sentence} ${outcome.sentence}`;
      } else if (playIn && statuses.includes('play-in')) {
        sentence = `${playInClause(league, ps, playIn)}.`;
      } else if (statuses[0] === 'no-aq-route' || statuses[0] === 'out') {
        sentence = 'No automatic berth; at-large berths are the CCS committee’s call.';
      } else if (statuses.includes('play-in')) {
        // A play-in or league tournament that is no pairing (the SCCAL's, the WBAL's): the rung's own rule.
        sentence = `${playInRuleSentence(row.division)} CCS seeds the field on ${shortDate(seededOn)}.`;
      } else {
        // An automatic-berth place (BVAL Mt. Hamilton 1-3, PCAL 1-2): no league states a sentence of its own for it. The
        // place's berth, never the league's: a league with a play-in or a tournament decides one or more that way.
        sentence = `This automatic CCS berth goes by final place; CCS seeds the field on ${shortDate(seededOn)}.`;
      }
      return {
        label,
        sentence,
        href: postseasonHref(league),
        linkText: 'CCS playoffs',
        caveat: outcome ? CCS_RESULTS_CAVEAT : ready ? PROJECTED_CAVEAT : null,
      };
    }
  }
}

/**
 * The BVAL-style play-in, as one clause with no closing stop: 'Mt. Hamilton #4 plays at the Santa
 * Teresa champion Sat Oct 31, 11 AM, for BVAL’s fourth automatic CCS berth', the ordinal from the
 * league's configured `autoBerths`. The team page ends it
 * with a period; the home page's phase lead adds the CCS seeding meeting.
 */
export function playInClause(
  league: Pick<LeagueConfig, 'shortName'>,
  ps: Extract<PostseasonConfig, { kind: 'ccs-ladder' }>,
  playIn: PairingConfig,
): string {
  return (
    `${playIn.seatLabels[1]} plays at the ${getDivision(playIn.seats[0].division).label} champion ` +
    `${shortDate(playIn.date)}${playIn.time ? `, ${leagueClock(playIn.time)}` : ''}, for ${league.shortName}’s ` +
    `${ordinalWord(ps.autoBerths)} automatic CCS berth`
  );
}
