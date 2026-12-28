/**
 * Where an archived team's name leads (src/store/tournaments/club-pages.ts archivedTeamClubPage, DESIGN §74.1): the one
 * page of the club it plays for, opened at the event. The ties are read here straight from the archive's files (a hand
 * tie, `club` or `joint`) and the registry's rule (tieTeam), and the link is held to them: a program's team leads to its
 * parent's page, a joint squad's to the squad's own, a team tied to no club nowhere. A /clubs club's leads to its
 * tournament page the same way (siteClubTournamentPage). No other sport's build has a link.
 *
 * That the anchor each link names is on the page is tests/site/features/tournaments/club-page.test.ts.
 */

import { afterEach, describe, expect, it, vi } from 'vitest';

import { isRatedArchiveDivision } from '../../../src/domain/club-rating/rated-events';
import { archiveAddress } from '../../../src/domain/tournaments/editions';
import { rootClub, tieArchivedTeam, tieTeam } from '../../../src/domain/tournaments/national-club-registry';
import type { PastDivision, PastEdition, PastTeam } from '../../../src/domain/tournaments/past-results-schema';
import { archivedTeamClubPage, siteClubTournamentPage } from '../../../src/store/tournaments/club-pages';
import { nationalArchive } from '../../../src/store/tournaments/national-club-archive';
import { clubPagePath, getNationalClubPage, siteClubsOfNational } from '../../../src/store/tournaments/national-club-directory';
import { getNationalClubs } from '../../../src/store/tournaments/national-clubs';
import { clubOfPath } from '../../support/club-paths';

const registry = getNationalClubs();
const clubOf = (slug: string) => registry.clubs.find((c) => c.slug === slug)!;

interface Row {
  e: PastEdition;
  d: PastDivision;
  t: PastTeam;
  at: string;
}
const rows: Row[] = nationalArchive().flatMap((e) => e.divisions.flatMap((d) => d.teams.map((t) => ({ e, d, t, at: `${e.id} ${d.name} ${t.name}` }))));
const link = ({ e, d, t }: Row) => archivedTeamClubPage(e, d.slug, t.key);
/** The registry club whose page a link leads to: 'wc-eagles'. */
const slugOf = (href: string) => clubOfPath(href)!;

/** The link of a team by its edition, its division's name and its own. */
function teamAt(id: string, division: string, team: string) {
  const row = rows.find((r) => r.e.id === id && r.d.name === division && r.t.name === team);
  if (!row) throw new Error(`no ${team} in ${id} ${division}`);
  return link(row);
}

describe('archivedTeamClubPage', () => {
  it('leads to the club’s page at the event, by the event’s address and not its file’s id', () => {
    expect(teamAt('ncc-2026', 'U14 Girls', 'WC Eagles')).toEqual({ name: 'WC Eagles', href: '/national-clubs/wc-eagles#ncc-2026', california: false });
    // The festival's files are 'national-hockey-festival-…'; its pages are /tournaments/festival/….
    expect(teamAt('national-hockey-festival-2025', 'U-14 Co-Ed', 'Hayward Hawks U14')!.href).toBe('/clubs/hayward-hawks#festival-2025');
    for (const r of rows) {
      const { series, edition } = archiveAddress(r.e);
      const to = link(r);
      if (to) expect(to.href, r.at).toBe(`${clubPagePath(slugOf(to.href))}#${series}-${edition}`);
    }
  });

  it('names a club with a page, as the page is headed, whose list has the team', () => {
    let linked = 0;
    for (const r of rows) {
      const to = link(r);
      if (!to) continue;
      linked += 1;
      const page = getNationalClubPage(slugOf(to.href));
      expect(page, r.at).toBeDefined();
      expect(to.name, r.at).toBe(page!.club.name);
      expect(page!.own.some(({ team }) => team.kind === 'archive' && team.edition.id === r.e.id && team.division.slug === r.d.slug && team.teamKey === r.t.key), r.at).toBe(true);
    }
    expect(linked).toBeGreaterThan(5000);
  });

  it('follows the file’s own tie in every division, the boys’ and adult teams the rating leaves out too', () => {
    const tied = rows.filter((r) => r.t.club !== null);
    expect(tied.some((r) => !isRatedArchiveDivision(r.e.id, r.d.name))).toBe(true);
    for (const r of tied) expect(siteClubsOfNational().get(slugOf(link(r)!.href)), r.at).toBe(r.t.club);
    expect(teamAt('cal-cup-2026', 'U12 Mixed', 'Hayward Hawks')!.href).toBe('/clubs/hayward-hawks#cal-cup-2026');
  });

  it('gives a joint squad’s team the squad’s page, not a member’s', () => {
    const joint = rows.filter((r) => r.t.joint);
    expect(joint.length).toBeGreaterThan(0);
    for (const r of joint) {
      const squad = clubOf(slugOf(link(r)!.href)).joint!;
      expect(squad.members.map((m) => siteClubsOfNational().get(m)).sort(), r.at).toEqual([...r.t.joint!].sort());
    }
    expect(teamAt('ncc-2026', 'U16 Girls', 'Rush Devils')).toEqual({ name: 'RUSH Devils', href: '/national-clubs/rush-devils#ncc-2026', california: true });
  });

  it('gives a program’s team its parent’s page', () => {
    const programs = rows.filter((r) => isRatedArchiveDivision(r.e.id, r.d.name) && clubOf(tieTeam(registry, r.t.name).club ?? '')?.programOf !== undefined);
    expect(new Set(programs.map((r) => tieTeam(registry, r.t.name).club))).toEqual(new Set(['norcal-wolves', 'omega-blue']));
    for (const r of programs) expect(slugOf(link(r)!.href), r.at).toBe(rootClub(registry, tieTeam(registry, r.t.name).club!));
  });

  it('ties every team the registry’s rule ties, in a division the rating reads or a younger one, and no other without a hand tie', () => {
    let young = 0;
    for (const r of rows) {
      if (r.t.club !== null || r.t.joint) continue;
      const rated = isRatedArchiveDivision(r.e.id, r.d.name);
      const club = rated || /\bU-?(8|9|10|11|12)\b/i.test(r.d.name) ? tieArchivedTeam(registry, r.t.name, r.e.id).club : null;
      if (!rated && club !== null) young += 1;
      const to = link(r);
      expect(to && slugOf(to.href), r.at).toBe(club === null ? null : rootClub(registry, club));
    }
    expect(young).toBeGreaterThan(100);
    // "Storm" is a name many clubs give a team: MetroWest's at the Winter Escapes, and Cleveland's at a qualifier in Michigan.
    expect(teamAt('winter-escape-2026', 'OPEN DIVISION', 'Storm')!.name).toBe('MetroWest Storm');
    expect(teamAt('winter-escape-2025', 'OPEN DIVISION', 'Storm')!.name).toBe('MetroWest Storm');
    expect(teamAt('nitq-brighton-2025', 'U-16 Girls', 'Storm')!.name).toBe('Cleveland Field Hockey Club - Storm');
  });

  it('leads every team of the National Club Championships to a club', () => {
    const ncc = rows.filter((r) => r.e.series === 'ncc');
    expect(new Set(ncc.map((r) => r.e.id)).size).toBeGreaterThanOrEqual(2);
    expect(ncc.filter((r) => link(r) === null).map((r) => r.at)).toEqual([]);
  });

  it('is null for a team, division or edition the archive does not have', () => {
    const ncc = nationalArchive().find((e) => e.id === 'ncc-2026')!;
    expect(archivedTeamClubPage(ncc, 'u14-girls', 'no-such-team')).toBeNull();
    expect(archivedTeamClubPage(ncc, 'no-such-division', 'wc-eagles')).toBeNull();
    expect(archivedTeamClubPage({ id: 'ncc-1999', series: 'ncc' }, 'u14-girls', 'wc-eagles')).toBeNull();
  });
});

describe('siteClubTournamentPage', () => {
  const ncc = { id: 'ncc-2026', series: 'ncc' };

  it('leads from a /clubs club to its one page at the event, a squad’s member to its own', () => {
    expect(siteClubTournamentPage(ncc, 'htc')).toEqual({ name: 'HTC CA', href: '/clubs/htc#ncc-2026', california: true });
    // RUSH's page has its own events, and the top of it stands in for one that RUSH Devils, a club of its own, played (§52.2).
    expect(siteClubTournamentPage({ id: 'cal-cup-2026', series: 'cal-cup' }, 'rush')).toEqual({ name: 'RUSH', href: '/clubs/rush#cal-cup-2026', california: true });
    expect(siteClubTournamentPage(ncc, 'rush')).toEqual({ name: 'RUSH', href: '/clubs/rush', california: true });
    for (const [national, site] of siteClubsOfNational()) {
      if (getNationalClubPage(national)) expect(slugOf(siteClubTournamentPage(ncc, site)!.href), site).toBe(national);
    }
    expect(siteClubTournamentPage(ncc, 'no-such-club')).toBeNull();
  });
});

describe('another sport’s build', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('has no link', async () => {
    vi.stubEnv('SCVAL_SPORT', 'volleyball');
    vi.resetModules();
    const other = await import('../../../src/store/tournaments/club-pages');
    expect(other.archivedTeamClubPage({ id: 'ncc-2026', series: 'ncc' }, 'u14-girls', 'wc-eagles')).toBeNull();
    expect(other.siteClubTournamentPage({ id: 'ncc-2026', series: 'ncc' }, 'rush')).toBeNull();
  });
});
