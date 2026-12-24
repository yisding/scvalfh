/**
 * The roster's disagreements as the list states them: where a source differs from the value shown, the line says what
 * each says (DESIGN §9: trust comes from showing the disagreement, not from silently picking a side).
 */

import { PROFILE_HOSTS } from '../../../domain/players/player-profile';
import { type MergedPlayer, type RowConflict, type RowSourceKind } from '../../../domain/players/roster-row';
import { classOf } from '../../../domain/players/class-years';
import { type MergedTeamRoster, getRosterSeason } from '../../../store/players/rosters';
import { PROFILE_WORDS } from '../../shared/players/profile-links';
import { gradeWord } from '../../words/grade-word';
import { positionWords } from '../../words/position-words';
import { elsewhereSource, hostLabel, seasonPage } from './roster-pages';

/**
 * How a conflict sentence names the source that disagrees. A MaxPreps roster page of an earlier
 * season is named by its URL instead (seasonPage below): the `maxpreps-career` and `maxpreps-jv`
 * kinds cover those pages too, since they give a dated class year the same way a career page does.
 * `news` covers student papers and local news alike (the Redwood Bark, BenitoLink), so it says
 * neither.
 */
const KIND_WORDS: Record<RowSourceKind, string> = {
  'maxpreps-roster': 'MaxPreps’ roster',
  'school-site': 'the school site',
  'school-pdf': 'the school’s roster PDF',
  news: 'a news story',
  'maxpreps-jv': 'MaxPreps’ JV roster',
  'maxpreps-freshman': 'MaxPreps’ freshman roster',
  'maxpreps-career': 'a MaxPreps career page',
  'maxpreps-team': 'MaxPreps’ team page',
  hudl: 'the team’s Hudl page',
  'recruiting-profile': 'the player’s recruiting profile',
  'scouting-site': 'a scouting site’s player page',
  placement: 'the page that places the player on the team',
};

/** Scouting services a `scouting-site` conflict may cite, by host, as a sentence names them. */
const SCOUTING_SITE_WORDS: Record<string, string> = {
  'prephoops.com': 'Prep Hoops',
  'on3.com': 'On3',
};

/**
 * How a conflict sentence names a page about one player, which KIND_WORDS' kind alone cannot: a
 * player's Hudl profile is not the team's Hudl page, and a recruiting profile or scouting page says
 * which site it is on ("the player’s NCSA profile", "the player’s Prep Hoops page").
 */
function conflictSourceLabel(c: Pick<RowConflict, 'kind' | 'source'>): string {
  const host = c.source === null ? null : hostLabel(c.source);
  if (host === null || c.source === null) return KIND_WORDS[c.kind];
  const on = (domain: string) => host === domain || host.endsWith(`.${domain}`);
  if (c.kind === 'hudl' && on('hudl.com') && /^\/profile\//.test(new URL(c.source).pathname)) {
    return 'the player’s Hudl profile';
  }
  if (c.kind === 'recruiting-profile') {
    const platform = (Object.keys(PROFILE_HOSTS) as Array<keyof typeof PROFILE_HOSTS>).find((k) => on(PROFILE_HOSTS[k]));
    return platform ? `the player’s ${PROFILE_WORDS[platform].link}` : KIND_WORDS[c.kind];
  }
  if (c.kind === 'scouting-site') {
    const site = Object.keys(SCOUTING_SITE_WORDS).find(on);
    return site ? `the player’s ${SCOUTING_SITE_WORDS[site]} page` : `the player’s page on ${host}`;
  }
  return KIND_WORDS[c.kind];
}

/** Seasons between a page's season ("2025-26") and the roster file's ("26-27"): 1. */
function seasonsSince(pageSeason: string): number {
  const current = /^(\d{2})-\d{2}$/.exec(getRosterSeason());
  const page = /^20(\d{2})-\d{2}$/.exec(pageSeason);
  return current && page ? Number(current[1]) - Number(page[1]) : 0;
}

const FIELD_WORDS: Record<RowConflict['field'], string> = {
  jersey: 'number',
  grade: 'grade',
  position: 'position',
  height: 'height',
};

export interface RosterConflictLine {
  key: string;
  name: string;
  /** "number", "grade" … */
  field: string;
  /** What the list shows; null when it shows nothing for that field. */
  shown: string | null;
  /** What the other source shows, in the list's words ("freshman" on a 2025-26 roster). */
  other: string;
  /**
   * The grade that value means now, when the source is an earlier season's roster ("sophomore"
   * for a 2025-26 freshman); null when `other` is already this season's.
   */
  now: string | null;
  /**
   * true when `other` is this season's grade worked out from a dated class year on a MaxPreps
   * career page, which shows a class year, not this grade.
   */
  derived: boolean;
  /**
   * "the school site", "a news story", "MaxPreps' 2025-26 roster" …; for a `listBehind` line, the page the
   * grade shown was read from.
   */
  sourceLabel: string;
  /** null for a school's list no public page carries: the line names it and links nothing. */
  sourceUrl: string | null;
  /**
   * true for a grade the squad's list of record is a season behind on: the row shows the grade a person
   * recorded from `source` (`shown` names the class year too, "senior (class of 2027)"), `other` is the grade
   * the list still shows, and `listWords` names that list ("MaxPreps’ roster").
   */
  listBehind: boolean;
  /**
   * true for any value a person marked as right where the list of record is not: the row shows the value read
   * from `source`, `other` is what the list shows, and `listWords` names that list.
   */
  listOverruled: boolean;
  /**
   * true where the list of record names the player twice: `other` is what its other row says, and `listWords` names the
   * list.
   */
  listTwice: boolean;
  listWords: string | null;
}

/** A conflict's value in the list's own words, lower-cased for the middle of a sentence. */
function conflictValue(field: RowConflict['field'], value: string): string {
  if (field === 'grade' && /^\d+$/.test(value)) return gradeWord(Number(value)).toLowerCase();
  if (field === 'position') return positionWords(value.split(/\s*[,/]\s*/)).toLowerCase();
  return value;
}

/**
 * One recorded disagreement as the list states it. A grade from an earlier season's roster is
 * stored a season on (a 2025-26 freshman is stored as 10); the line says what that page shows and
 * what it means now, so it never prints a grade the page does not show.
 */
export function conflictLine(
  p: Pick<MergedPlayer, 'key' | 'fullName' | 'provenance'> & Partial<Pick<MergedPlayer, 'shownName'>>,
  c: RowConflict,
  i: number,
  record: MergedTeamRoster['record'] = 'maxpreps',
): RosterConflictLine {
  const page = c.source === null ? null : seasonPage(c.source);
  const base = {
    key: `${p.key}-${c.field}-${i}`,
    // The name the roster above shows for the player.
    name: p.shownName ?? p.fullName,
    field: FIELD_WORDS[c.field],
    shown: c.kept === null ? null : conflictValue(c.field, c.kept),
    sourceUrl: c.source,
    listBehind: false,
    listOverruled: false,
    listTwice: false,
    listWords: null,
  };
  const listWords = record === 'school' ? 'the school’s list' : 'MaxPreps’ roster';
  if (c.listTwice) {
    // The list names the player twice; the row shows its first row's value and the conflict holds the other's.
    return { ...base, other: conflictValue(c.field, c.other), now: null, derived: false, sourceLabel: listWords, listTwice: true, listWords };
  }
  if (c.listOverruled) {
    // The row shows the value a person marked as right from another page; the conflict holds the list's own.
    const from = elsewhereSource(p.provenance[c.field === 'position' ? 'positions' : c.field]);
    return {
      ...base,
      other: conflictValue(c.field, c.other),
      now: null,
      derived: false,
      sourceLabel: from ? conflictSourceLabel(from) : KIND_WORDS[c.kind],
      sourceUrl: from ? from.source : null,
      listOverruled: true,
      listWords,
    };
  }
  if (c.listBehind) {
    // The row shows the grade a person recorded from another page; the conflict holds the list's own, a season behind.
    const from = elsewhereSource(p.provenance.grade);
    return {
      ...base,
      shown: c.kept === null ? null : `${conflictValue('grade', c.kept)} (class of ${classOf(getRosterSeason(), Number(c.kept))})`,
      other: conflictValue('grade', c.other),
      now: null,
      derived: false,
      sourceLabel: from ? conflictSourceLabel(from) : KIND_WORDS[c.kind],
      sourceUrl: from ? from.source : null,
      listBehind: true,
      listWords,
    };
  }
  if (page) {
    const sourceLabel = `MaxPreps’ ${page.label}`;
    const since = seasonsSince(page.season);
    const then = Number(c.other) - since;
    if (c.field === 'grade' && /^\d+$/.test(c.other) && since > 0 && then >= 9) {
      return {
        ...base,
        other: conflictValue('grade', String(then)),
        now: conflictValue('grade', c.other),
        derived: false,
        sourceLabel,
      };
    }
    return { ...base, other: conflictValue(c.field, c.other), now: null, derived: false, sourceLabel };
  }
  return {
    ...base,
    other: conflictValue(c.field, c.other),
    now: null,
    derived: c.field === 'grade' && c.kind === 'maxpreps-career',
    sourceLabel: conflictSourceLabel(c),
  };
}
