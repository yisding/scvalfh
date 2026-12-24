/**
 * What a league's configured strings may say (src/catalog/leagues/leagues.ts, src/catalog/leagues/config/): every string a league could render,
 * held to the site's honesty rules. No school is called withdrawn or cancelled, no SoCal page borrows the CCS's
 * vocabulary or a seed word, "Gabilan" stays data, and a group in no league cites no league rule. The rules are held
 * for whatever the config says today; none of them pins a sentence.
 *
 * The shape rules of the config (assertLeagues) are tests/catalog/leagues/league-config-invariants.test.ts.
 */

import { describe, expect, it } from 'vitest';

import { LEDGER_VIEW } from '../../../src/domain/corrections/ledger';
import { DATA_QUALITY } from '../../../src/catalog/leagues/config/data-quality';
import { SECTIONS } from '../../../src/catalog/leagues/config/sections';
import type { LeagueConfig, SectionConfig } from '../../../src/catalog/leagues/config/shape';
import {
  ALL_DIVISIONS,
  INDEPENDENT_LEAGUES,
  LEAGUES,
  getDivision,
  getLeague,
  getSection,
} from '../../../src/catalog/leagues/leagues';
import { SEED_CLAIM, umpireOfficialClaims } from '../../../scripts/checks/lib/copy/league-claims';

/** Every string a league could render (Gabilan check). */
function renderedStrings(l: LeagueConfig): string[] {
  const out: string[] = [
    l.name, l.shortName, l.cities, l.alignmentSource, ...l.links.map((x) => x.label), l.membershipNote ?? '',
  ];
  for (const d of l.divisions) {
    out.push(d.label, ...d.searchAliases, d.knownCause ?? '', d.home.lineLabel ?? '', d.ladderLine?.label ?? '');
    if (d.official.mode === 'none') out.push(d.official.note);
  }
  const r = l.rules;
  out.push(
    r.citations.points, r.citations.order, r.citations.doubleRoundRobin, r.citations.overtime,
    r.citations.coChampions, r.citations.incomplete ?? '', ...Object.values(r.citations.stages).map(String),
    r.coChampionsLabel, r.unresolvedSuffix,
  );
  for (const rung of l.postseason.ladder) out.push(rung.label, rung.phrase, rung.badge, rung.legend);
  const ps = l.postseason;
  switch (ps.kind) {
    case 'ccs-ladder':
      out.push(ps.citation);
      for (const p of ps.pairings) out.push(p.label, ...p.seatLabels);
      break;
    case 'league-tournament':
      out.push(ps.name, ps.titleNote, ps.finalSite?.label ?? '', ...Object.values(ps.citations).filter((c): c is string => c !== null), ...ps.rounds.map((x) => x.pairing));
      break;
    case 'unbracketed-tournament':
      out.push(ps.name, ps.note, ...Object.values(ps.citations));
      break;
    case 'no-postseason':
      out.push(ps.note, ps.sourceLabel, ...Object.values(ps.citations));
      break;
    case 'section-playoffs':
      out.push(ps.name, ps.note, ps.qualificationLine, ps.sourceLabel, ...ps.divisions.map((d) => d.name), ...Object.values(ps.citations));
      break;
  }
  out.push(...l.keyDates.map((k) => k.label));
  // The league's section prints too, wherever the league's rules or postseason are explained.
  const section: SectionConfig = getSection(l.sectionId);
  out.push(section.name, section.briefLabel, section.rulesSource.name, section.noChampionshipNote ?? '');
  if (section.shootout) out.push(section.shootout.words, section.shootout.citation);
  return out;
}

const SOCAL_IDS = ['sunset', 'city', 'north-county', 'metro', 'independents'];
const socal = (): LeagueConfig[] => LEAGUES.filter((l) => SOCAL_IDS.includes(l.id));

describe('league copy: a school that fields no team', () => {
  it('never says a Red Bluff team was cancelled or withdrew', () => {
    const eal = getLeague('eal');
    const strings = [
      ...renderedStrings(eal), ...Object.values(DATA_QUALITY.sbliveIgnoredTeamIds),
      ...DATA_QUALITY.notCovered.map((n) => n.reason), ...Object.values(getDivision('eal').maxprepsExtraRows),
    ];
    for (const s of strings) expect(s, s).not.toMatch(/Red Bluff[^.;:]{0,80}\b(cancel\w*|withdr\w*|dropped|no (field hockey )?program)\b/i);
  });

  it('explains each school this site does not cover in a whole sentence, under at least one search key', () => {
    for (const n of DATA_QUALITY.notCovered) {
      expect(n.reason, n.name).toMatch(/^[A-Z].*\.$/);
      expect(n.keys.length, n.name).toBeGreaterThan(0);
    }
  });

  it('never calls a school with no games inactive, withdrawn, dropped or cancelled', () => {
    const strings = [
      ...DATA_QUALITY.notCovered.map((n) => n.reason), ...Object.values(LEDGER_VIEW.rejected),
      ...ALL_DIVISIONS.flatMap((d) => Object.values(d.maxprepsExtraRows)), ...socal().flatMap(renderedStrings),
    ];
    for (const s of strings) expect(s, s).not.toMatch(/\b(inactive|withdr\w*|dropped|cancel\w*|no (field hockey )?program)\b/i);
  });
});

describe('league copy: never configured, never rendered', () => {
  it('never configures Pacific Coast - Mission', () => {
    const mission = '6e1f97d4-5211-4d98-bf59-282cd754bc5c';
    expect(ALL_DIVISIONS.map((d) => d.maxprepsLeagueId)).not.toContain(mission);
    expect(ALL_DIVISIONS.map((d) => d.maxprepsName).join('|')).not.toMatch(/Mission/);
    expect(Object.keys(DATA_QUALITY.ignoredMaxprepsLeagueIds)).toContain(mission);
  });

  it('never puts "Gabilan" in a rendered string (it is data only, in maxprepsName/maxprepsSlug)', () => {
    for (const l of LEAGUES) {
      for (const s of renderedStrings(l)) expect(s, `${l.id}: ${s}`).not.toMatch(/gabilan/i);
    }
    for (const s of SECTIONS) expect(`${s.name} ${s.noChampionshipNote ?? ''}`).not.toMatch(/gabilan/i);
    expect(getDivision('pcal').maxprepsName).toBe('Pacific Coast - Gabilan');
  });

  it('never writes "eliminated"', () => {
    for (const l of LEAGUES) {
      for (const s of renderedStrings(l)) expect(s, `${l.id}: ${s}`).not.toMatch(/eliminat/i);
    }
  });
});

describe('league copy: SoCal copy is honest (DESIGN-socal §2.4 copy rules)', () => {
  const strings = socal().flatMap((l) => renderedStrings(l).map((text) => [l.id, text] as const)).filter(([, t]) => t);

  it('never says "at-large" or "automatic qualifier" (non-CCS pages), nor "eliminated"', () => {
    for (const [id, t] of strings) expect(t, `${id}: ${t}`).not.toMatch(/automatic qualifier|at-large|eliminat/i);
  });

  it('never prints a seed word, so never the Green Book’s play-in sentence', () => {
    for (const [id, t] of strings) {
      expect(SEED_CLAIM.test(t), `${id}: ${t}`).toBe(false);
      expect(t, `${id}: ${t}`).not.toMatch(/lowest-seeded/i);
    }
  });

  it('says "Sunset League" only beside "all-sports", and never "Sunset school(s)/member(s)"', () => {
    for (const [id, t] of strings) {
      for (const sentence of t.split(/(?<=[.;])\s+/)) {
        if (/\bSunset League\b/.test(sentence)) expect(sentence, `${id}: ${sentence}`).toMatch(/all-sports/);
      }
      expect(t, `${id}: ${t}`).not.toMatch(/\bSunset (school|member)s?\b/);
    }
  });

  it('never says a league’s own rules order a table it publishes no rules for, and never calls an umpires’ source official', () => {
    for (const [id, t] of strings) {
      expect(t, `${id}: ${t}`).not.toMatch(/rules require/i);
      expect(umpireOfficialClaims(t), `${id}: ${t}`).toEqual([]);
    }
  });
});

describe('league copy: the LA independents (DESIGN §24.9, §24.10)', () => {
  it('says only what is true of a group in no league: no citation claims a league rule', () => {
    for (const group of INDEPENDENT_LEAGUES) {
      const c = group.rules.citations;
      for (const text of [c.points, c.order, c.doubleRoundRobin, c.coChampions, c.stages['no-rule'] ?? '']) {
        expect(text, text).toMatch(/no league( exists| schedule| names| to publish)/i);
      }
    }
  });
});
