#!/usr/bin/env tsx
/**
 * Download every registry school's MaxPreps mascot and write it to public/mascots/ as the square
 * WebP tiles `TeamMonogram` draws (DESIGN §12.4): `<slug>-<px>.webp` for every px in
 * src/catalog/schools/mascots.ts' MASCOT_FILE_SIZES, i.e. each tile size (20–64px) at 1× and 2×, so the browser
 * shows each file pixel for pixel. Each size is resized from the full source, then lightly
 * sharpened, since a downscale to 20–48px softens every edge.
 *
 *   pnpm fetch-mascots                 every team
 *   pnpm fetch-mascots --only <slug>   one team (repeatable)
 *   pnpm fetch-mascots --dry-run       fetch and process, write nothing
 *
 * The teams are this build's registry: a school only the soccer and basketball registries hold (Gunn, Mountain
 * View, MacDonald, Milpitas, Wilcox, the fourteen BVAL schools field hockey does not have, the fourteen WCAL
 * and WBAL schools only the soccer registry holds, the PAL's sixteen and the SCCAL's six, the PCAL's and the PSAL's
 * schools field hockey does not have, and the WCAL's Bellarmine and Serra and the PCAL's and PSAL's basketball-only
 * schools, only the basketball registry's) is fetched with
 * `SCVAL_SPORT=soccer pnpm fetch-mascots --only <slug>` (one `--only` per slug; `SCVAL_SPORT=basketball` for a
 * basketball-only school, `SCVAL_SPORT=volleyball` for a volleyball-only one: Luis Valdez, Mt. Madonna, St. Abraham's
 * and Waldorf).
 * One public/mascots/ serves every sport's build.
 *
 * Self-hosted, never hotlinked: the site makes no third-party image request. The files are
 * committed, so a page never depends on MaxPreps being up. Run it when a team joins the registry
 * (tests/catalog/schools/mascots.test.ts fails until its tiles exist) or a school changes its logo; the twice-daily
 * cron never runs it.
 *
 * The source URL is MaxPreps' own: `image.maxpreps.io/school-mascot/{a}/{b}/{c}/{id}.gif`, where
 * `id` is the registry's MaxPreps GUID and `a b c` are its first three characters — the exact
 * address the standings and schedule feeds publish as `schoolMascotUrl` / `mascotUrl`, without its
 * size query (see `mascotUrl`). A school MaxPreps has no mascot for answers 404, which fails the run
 * rather than writing a placeholder. A school whose MaxPreps mascot is too small or blurred to draw
 * well takes the same mark from SOURCE_OVERRIDES instead, each entry naming its source and why. A logo
 * with no address that lasts (Wilcox's, from a Google Doc) is a file in scripts/season/mascot-sources/.
 *
 * Every MaxPreps gif is an opaque logo on white (an override with transparency is flattened onto
 * white the same way). The tile keeps the white (a logo drawn for a white page loses its outline on
 * a dark one), trims the white margin around the art, and re-centres it with an even inset so the
 * tile's rounded corners never clip it. A logo on a solid colour block (Leigh, Del Mar, Westview)
 * or a full-bleed square (Bishop's, Canyon Crest) is drawn to the edge instead; see `framing`.
 *
 * A JV slot team (src/domain/levels/jv-teams.ts JV_OUTSIDE_TEAMS: York, which plays Santa Catalina's PCAL JV games)
 * has no registry row or MaxPreps mascot; its tiles (`<mascot>-<px>.webp`) are drawn the same way from
 * the logo it names (`--only york`).
 *
 * Node's built-in fetch ignores HTTPS_PROXY; behind a proxy run it with NODE_USE_ENV_PROXY=1.
 */

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import sharp, { type Color, type Sharp } from 'sharp';

import { JV_OUTSIDE_TEAMS } from '../../src/domain/levels/jv-teams';
import { BVAL_BASKETBALL_SEEDS } from '../../src/catalog/teams/registry/basketball/bval';
import { PCAL_BASKETBALL_SEEDS } from '../../src/catalog/teams/registry/basketball/pcal';
import { AAA_BASKETBALL_SEEDS } from '../../src/catalog/teams/registry/basketball/aaa';
import { CCS_INDEPENDENTS_BASKETBALL_SEEDS } from '../../src/catalog/teams/registry/basketball/independents';
import { PSAL_BASKETBALL_SEEDS } from '../../src/catalog/teams/registry/basketball/psal';
import { SCVAL_BASKETBALL_SEEDS } from '../../src/catalog/teams/registry/basketball/scval';
import { WCAL_BASKETBALL_SEEDS } from '../../src/catalog/teams/registry/basketball/wcal';
import { BVAL_SOCCER_SEEDS } from '../../src/catalog/teams/registry/soccer/bval';
import { PAL_SOCCER_SEEDS } from '../../src/catalog/teams/registry/soccer/pal';
import { PCAL_SOCCER_SEEDS } from '../../src/catalog/teams/registry/soccer/pcal';
import { AAA_SOCCER_SEEDS } from '../../src/catalog/teams/registry/soccer/aaa';
import { PSAL_SOCCER_SEEDS } from '../../src/catalog/teams/registry/soccer/psal';
import { SCCAL_SOCCER_SEEDS } from '../../src/catalog/teams/registry/soccer/sccal';
import { SCVAL_SOCCER_SEEDS } from '../../src/catalog/teams/registry/soccer/scval';
import { WBAL_SOCCER_SEEDS } from '../../src/catalog/teams/registry/soccer/wbal';
import { WCAL_SOCCER_SEEDS } from '../../src/catalog/teams/registry/soccer/wcal';
import { VAL_SOCCER_SEEDS } from '../../src/catalog/teams/registry/val-soccer/val';
import { AAA_VOLLEYBALL_SEEDS } from '../../src/catalog/teams/registry/volleyball/aaa';
import { CCS_INDEPENDENTS_VOLLEYBALL_SEEDS } from '../../src/catalog/teams/registry/volleyball/independents';
import { PAL_VOLLEYBALL_SEEDS } from '../../src/catalog/teams/registry/volleyball/pal';
import { PCAL_VOLLEYBALL_SEEDS } from '../../src/catalog/teams/registry/volleyball/pcal';
import { PSAL_VOLLEYBALL_SEEDS } from '../../src/catalog/teams/registry/volleyball/psal';
import { SCCAL_VOLLEYBALL_SEEDS } from '../../src/catalog/teams/registry/volleyball/sccal';
import { MASCOT_FILE_SIZES } from '../../src/catalog/schools/mascots';
import { CHROME_USER_AGENT, HttpClient } from '../../src/ingest/sources/http';
import { TEAMS } from '../../src/catalog/teams/teams';
import type { Team } from '../../src/model/team';
import { runCliIfMain } from '../lib/cli';
import { IS_FIELD_HOCKEY } from '../../src/catalog/sports/current';

const USAGE = 'Usage: pnpm fetch-mascots [--only <slug>]... [--dry-run]';

/** Where the art kept in the repo is named from (`mascot-sources/…`). */
const HERE = import.meta.dirname;
const MASCOT_DIR = path.resolve(HERE, '..', '..', 'public', 'mascots');

const WHITE = { r: 255, g: 255, b: 255, alpha: 1 };
/** The art's inset on each side, as a fraction of the tile: clears a quarter-side corner radius. */
const INSET = 0.08;

const SBLIVE = 'https://assets.scorebooklive.com/uploads/production';

/**
 * Where one school's logo is read from: an address, or a file under scripts/ for a logo with no lasting address.
 * `background` (hex) is the colour the logo is flattened onto in place of white, for a logo drawn in white for a
 * coloured page (Monterey Bay Academy's): on white it would vanish. `crop` (source pixels) cuts the mark out of a
 * wider lockup first (Sunnyvale Middle School's Spartan helmet, out of its "sms spartans" wordmark).
 */
type MascotSource = ({ url: string; file?: undefined } | { file: string; url?: undefined }) & {
  background?: string;
  crop?: { left: number; top: number; width: number; height: number };
};

/** Cupertino Union's and Sunnyvale's school sites' image CDN (f_auto serves a WebP or PNG for this Accept). */
const FINALSITE = 'https://resources.finalsite.net/images/f_auto,q_auto';

/**
 * Schools drawn from another source than MaxPreps, by slug. Only for a MaxPreps mascot that does
 * not hold up as a 128px tile, and only from a source carrying the SAME mark: SBLive / si.com
 * (already a data source, DESIGN §12.8) has many schools' logos at 750–1536px, or the school's own
 * site. Where SBLive's logo is a different design from MaxPreps', it is not used here: which mark a
 * school goes by is not this script's call (Lassen and Patrick Henry are the owner's choices). Nor is
 * a sharper copy whose art is wider (Sage Creek): it draws smaller in a 24px row tile, where most
 * tiles are. Some MaxPreps
 * uploads are distorted (squeezed into a square, or narrowed): where SBLive has the same mark at its
 * true proportions it is used (Huntington Beach); Lassen, Mira Mesa, Redwood and Saratoga use the
 * school's own site, as Monta Vista does.
 */
const SOURCE_OVERRIDES: Readonly<Record<string, MascotSource & { why: string }>> = {
  'pacific-grove': {
    // The same gif with the version MaxPreps' own schedule rows give it (read 2026-11-25).
    url: 'https://image.maxpreps.io/school-mascot/5/0/4/5041038f-a821-4209-90af-196b6d756e48.gif?version=635449103400000000',
    why: "MaxPreps' unversioned address answers 403; the versioned one its schedule rows publish serves the logo",
  },
  'design-tech': {
    url: `${SBLIVE}/school/31801-v3/image/design-tech-dragons-brand-refresh-brand-identity.png`,
    why: "MaxPreps' mascot gif answers 403 at every address (read 2026-11-25); SBLive's school logo is the school's dragon",
  },
  'monta-vista': {
    // The school's own site footer logo (1788×1371 PNG, the matador with "MV").
    url: 'https://mvhs.fuhsd.org/uploaded/themes/default_17/images/monta_vista_footer.png',
    why: "MaxPreps' mascot is a 68×68 gif on a purple gradient, blurred at every tile size",
  },
  'rancho-bernardo': {
    url: `${SBLIVE}/team/458945-v3/image/Rancho_Bernardo__CA__Broncos_Logo.png`,
    why: "MaxPreps' bronco is 146×133 with a blurred gradient; SBLive's is the same bronco at 800px",
  },
  'la-costa-canyon': {
    url: `${SBLIVE}/team/459043-v3/image/La_Costa_Canyon__CA__Mavericks_Logo.png`,
    why: "MaxPreps' is a dithered 136×131 gif; SBLive's is the same mark at 1240px",
  },
  saratoga: {
    // The school site's footer logo (300×300 PNG, transparent).
    url: 'https://wordpress-multisite-production-public.s3.amazonaws.com/wp-content/uploads/sites/269/2025/04/FOOTER-LOGO.png',
    why: "MaxPreps' is 196×161 on a textured navy square; the school site has the same falcon on its own",
  },
  marina: {
    url: `${SBLIVE}/school/11317/image/marina__ca__vikings_logo_720.png`,
    why: "MaxPreps' is a 413×212 wide lockup with a grey border line; SBLive's stacks the same viking and wordmark square at 720px",
  },
  'huntington-beach': {
    url: `${SBLIVE}/school/11316/image/Huntington_Beach__CA__Oilers_Logo.png`,
    why: "MaxPreps' derrick is squashed into a 387×382 square with a blurred halo; SBLive's keeps its proportions",
  },
  'mira-mesa': {
    // The school site's footer logo (300×300 PNG, transparent).
    url: 'https://wordpress-multisite-production-public.s3.amazonaws.com/wp-content/uploads/sites/383/2025/07/FOOTER-LOGO-24.png',
    why: "MaxPreps' M and wordmark are squeezed horizontally (about 0.8× the school site's width at the same height)",
  },
  redwood: {
    // The Tamalpais district's own Redwood logo (125×140; f_auto serves a PNG for this Accept).
    url: 'https://resources.finalsite.net/images/f_auto,q_auto/v1697390927/tamdistrictorg/qpfipyp1egiheycbyy2p/RedwoodLogo.png',
    why: "the school district's official copy of the R and redwood, cleaner than MaxPreps' gif",
  },
  lassen: {
    // The school's own "We Are Lassen" bear (1200×1200), the same design MaxPreps carries squeezed.
    url: 'https://cmsv2-assets.apptegy.net/uploads/24330/logo/27143/We_are_Lassen-web.png',
    why: "MaxPreps' copy of the bear is squeezed to about 0.85× its width; the school site's is not",
  },
  'patrick-henry': {
    // The school site's footer emblem (300×300 PNG, transparent): the crest it uses on its site and
    // social media, chosen by the site owner. MaxPreps' patriot head is squeezed out of proportion.
    url: 'https://wordpress-multisite-production-public.s3.amazonaws.com/wp-content/uploads/sites/364/2025/07/FOOTER-LOGO-2.png',
    why: "MaxPreps' patriot head is squeezed; the school uses this crest on its site and social media",
  },
  'live-oak': {
    url: `${SBLIVE}/school/12140/image/acorn.png`,
    why: "MaxPreps' is 150×122; SBLive's is the same acorn at 245×208",
  },
  // ----- The winter registries' schools (src/catalog/teams/registry/soccer/scval.ts, src/catalog/teams/registry/basketball/scval.ts) -----
  'mountain-view': {
    // The school site's header logo (163×160 PNG, transparent).
    url: 'https://files.smartsites.parentsquare.com/10943/header_logo_img_fer16dvi67m09lapopp.png',
    why: "MaxPreps' helmet is a screenshot with a grey margin and a black frame line around it; the school site has the same helmet on its own",
  },
  macdonald: {
    // Santa Clara Unified's own MacDonald mascot (1080×1080; f_auto serves a JPEG for this Accept).
    url: 'https://resources.finalsite.net/images/f_auto,q_auto/v1691613259/santaclarausdorg/wgahasard3c7bbxnly3a/MacDonaldHighSchoolMascot.png',
    why: "MaxPreps' is a squeezed screenshot of an image search, its close and lens buttons over the condor; the district's is the same condor, without the wordmark",
  },
  wilcox: {
    // The logo at the head of the school's own basketball schedule (288×160 PNG), a Google Doc with no image
    // address that lasts, so the file is kept here. Chosen by the site owner over Santa Clara Unified's copy
    // (the W and bolt without the lettering around them), 2026-11-11:
    // https://docs.google.com/document/d/11blNJqJgnrz_vsAoR_q-C3eSv9wlOXxTCRJccGl2clg
    file: 'mascot-sources/wilcox.png',
    why: "MaxPreps' is a small JPEG blown up to 400×294, blurred and blocky; the school's schedule has the same lettered W and bolt, drawn cleanly",
  },
  'basis-silicon-valley': {
    // The profile picture of the school's athletics Instagram (@bisv.athletics): the "BISV Athletics · Bobcats"
    // roundel, cut from a screenshot of the enlarged picture (713×713, outside the circle transparent). Instagram's
    // image addresses are signed and expire, so the file is kept here. Chosen by the site owner, 2026-11-28.
    file: 'mascot-sources/basis-silicon-valley.png',
    why: "the owner's choice: the athletics department's own roundel in place of MaxPreps' bobcat on red",
  },
  chartwell: {
    // The school site's "Chartwell Athletics · 1983" roundel (213×247; f_auto serves a WebP for this Accept).
    url: 'https://resources.finalsite.net/images/f_auto,q_auto/v1635278287/chartwell/npglios0xs4kgqbkdnyh/Asset3.png',
    why: "MaxPreps has no mascot for Chartwell and si.com no logo (its tile was the initials CW); the owner's choice, 2026-11-28",
  },
  'monterey-bay-academy': {
    // The school site's footer seal (an SVG drawn all in white), on the navy the site sets it on: its header and
    // footer background, the theme's --color-1 rgb(0, 51, 73) (montereybayacademy.org/shared/main.css, read 2026-11-28).
    url: 'https://www.montereybayacademy.org/pics/footer_logo.svg',
    background: '#003349',
    why: "MaxPreps has no mascot for Monterey Bay Academy and si.com no logo (its tile was the initials MBA); the owner's choice, 2026-11-28",
  },
  'ruth-asawa-sota': {
    // The school's "Ruth Asawa Dragons · SOTA Athletics" logo (2048×2048 PNG, white on black), posted on its SFUSD
    // page in 2026-08. Cut to the dragon roundel above the lettering, on the logo's own black.
    url: 'https://www.sfusd.edu/sites/default/files/2026-08/Asawa-Dragon-athleticlogo.png',
    crop: { left: 0, top: 0, width: 2048, height: 1545 },
    background: '#000000',
    why: "MaxPreps' mascot is still The Academy's wolf: the team became Ruth Asawa SOTA's, the Dragons, in 2026-27 (src/catalog/schools/table/sfs.ts)",
  },
  // ----- The VAL's middle schools (src/catalog/teams/registry/val-soccer/val.ts) -----
  // MaxPreps carries none of them and the VAL publishes no logos, so each is the logo on the school's own site
  // (read 2026-11-28; until then their tiles were their initials). The owner's request, 2026-11-28.
  blach: {
    url: 'https://files.smartsites.parentsquare.com/9657/header_logo_img_vcd18u6qptgncpnpoep.png',
    why: "the school site's header logo, the Blach falcon (450×300)",
  },
  egan: {
    url: 'https://files.smartsites.parentsquare.com/9659/header_logo_img_quecfv0ejoqh7lfdbna.png',
    why: "the school site's header logo, the Egan viking (900×900)",
  },
  columbia: {
    url: `${FINALSITE}/v1745931908/sesdorg/ph3qd0yadwmq6zqtzta9/ColumbiaMiddlePrimaryLogoImage.jpg`,
    why: "the school site's primary logo, the Columbia bulldog over its name (360×350)",
  },
  'sunnyvale-ms': {
    url: `${FINALSITE}/v1745954329/sesdorg/zatfgjcac3k3wxnyrj0i/SunnyvaleMiddlePrimaryLogoImage.png`,
    crop: { left: 0, top: 0, width: 282, height: 290 },
    why: "the Spartan helmet of the school site's primary logo (1015×290, the helmet beside \"sms spartans\")",
  },
  crittenden: {
    url: 'https://cdnsm5-ss12.sharpschool.com/UserFiles/Servers/Server_13544126/Image/logo/crittendenLogo1.jpg',
    why: "the school site's header logo, the Crittenden panther (1369×648)",
  },
  graham: {
    url: 'https://cdnsm5-ss12.sharpschool.com/UserFiles/Servers/Server_8768019/Templates/assets/graham_logo_jun_11.png',
    why: "the school site's header logo, the Graham bear (620×601)",
  },
  'cupertino-ms': {
    url: `${FINALSITE}/v1642772373/cusdk8org/ec9swbijrnf63ldva0gb/BearPridePaw.png`,
    why: "the school site's header logo, the \"Bear Pride CMS\" paw (3085×2807)",
  },
  hyde: {
    url: `${FINALSITE}/v1642706664/cusdk8org/feak67gtwqtghjimfx9s/HYDE_LIONS_2019.png`,
    why: "the school site's header logo, the Hyde lion (600×538)",
  },
  kennedy: {
    url: `${FINALSITE}/v1675194157/cusdk8org/rjaeyvvkghcxybrfz8uc/KennedyMiddleSchool.png`,
    why: "the school site's header logo, the Kennedy cougar paw (2250×2250)",
  },
  lawson: {
    url: `${FINALSITE}/v1642772373/cusdk8org/pvhiefai1tw2ujmuaitp/lawson.jpg`,
    why: "the school site's header logo, the \"Lawson Lightning\" wordmark (191×74, the only copy the site has)",
  },
  miller: {
    url: `${FINALSITE}/v1655413514/cusdk8org/myac7k9yffes5dotqzr4/miller_logo_2022.png`,
    why: "the school site's header logo, the Miller mustang roundel (1020×1020)",
  },
  // Two volleyball-only CCS schools (2026-12-13) MaxPreps has no mascot for (its gif answers 404).
  'mt-madonna': {
    url: 'https://www.mountmadonnaschool.org/wp-content/uploads/2024/05/MMS-Main-Logo-Blue-New.svg',
    crop: { left: 0, top: 0, width: 640, height: 600 },
    why: "MaxPreps has no mascot (404); the hawk seal of the school site's main logo (an SVG, the seal beside \"Mount Madonna School\")",
  },
  'waldorf-peninsula': {
    url: 'https://images.squarespace-cdn.com/content/v1/686d4aa06d9aee036a7ecdcb/d858299b-2c64-42ce-9921-645856f642d2/favicon.ico',
    why: "MaxPreps has no mascot (404); the school site's own \"WSP\" square, its site icon (a 1250×1250 PNG; its header logo is a white wordmark)",
  },
};

/** Every slug the winter registries and the VAL's hold: an override may name one in a build whose registry does not. */
const WINTER_SLUGS: ReadonlySet<string> = new Set(
  [
    ...VAL_SOCCER_SEEDS,
    ...SCVAL_SOCCER_SEEDS, ...SCVAL_BASKETBALL_SEEDS, ...BVAL_SOCCER_SEEDS, ...BVAL_BASKETBALL_SEEDS,
    ...WCAL_SOCCER_SEEDS, ...WBAL_SOCCER_SEEDS, ...PAL_SOCCER_SEEDS, ...SCCAL_SOCCER_SEEDS, ...WCAL_BASKETBALL_SEEDS,
    ...PCAL_SOCCER_SEEDS, ...PSAL_SOCCER_SEEDS, ...PCAL_BASKETBALL_SEEDS, ...PSAL_BASKETBALL_SEEDS,
    ...AAA_SOCCER_SEEDS, ...AAA_BASKETBALL_SEEDS, ...CCS_INDEPENDENTS_BASKETBALL_SEEDS,
    ...PAL_VOLLEYBALL_SEEDS, ...SCCAL_VOLLEYBALL_SEEDS, ...PCAL_VOLLEYBALL_SEEDS, ...PSAL_VOLLEYBALL_SEEDS,
    ...AAA_VOLLEYBALL_SEEDS, ...CCS_INDEPENDENTS_VOLLEYBALL_SEEDS,
  ].map((s) => s.slug),
);

function mascotSource(team: Pick<Team, 'id' | 'slug'>): MascotSource {
  const override = SOURCE_OVERRIDES[team.slug];
  if (override) return override;
  const id = team.id.toLowerCase();
  // No width/height query: with both, MaxPreps crops a non-square logo to fill the square (cover,
  // not contain), which cut the sides off Cupertino's 1012×903 logo and pushed the art off centre.
  // The bare URL serves the file at its native size and sharp does the resizing.
  return { url: `https://image.maxpreps.io/school-mascot/${id[0]}/${id[1]}/${id[2]}/${id}.gif` };
}

interface Args {
  only: string[];
  dryRun: boolean;
  help: boolean;
}

function parseArgs(argv: readonly string[]): Args {
  const args: Args = { only: [], dryRun: false, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--dry-run') args.dryRun = true;
    else if (a === '--help' || a === '-h') args.help = true;
    else if (a === '--only' && argv[i + 1]) args.only.push(argv[(i += 1)]);
    else throw new Error(`unknown argument ${a}\n${USAGE}`);
  }
  return args;
}

interface Framing {
  /** Inset the art by INSET (false: draw it to the tile's edge). */
  pad: boolean;
  /** What fills the tile around the art. */
  background: Color;
  /** A logo on a colour block: the block's border colour (`centredBlock` centres the art in it). */
  block?: { r: number; g: number; b: number };
}

/**
 * How a trimmed logo sits in its square tile, from the pixels on its border:
 *
 *  - A logo printed on a solid colour block (Leigh's green, Del Mar's and Westview's black) has a
 *    near-uniform, non-white border. Its own border colour fills the tile, so a wide block reads as a
 *    full tile rather than a band across a white one. It is drawn to the edge, padded first so the art
 *    sits in the middle (`centredBlock`): a block's own margin is seldom even (Westview's W sat low in it,
 *    Woodside's high).
 *  - Art that otherwise runs to the edge of a near-square box (under a fifth of the border
 *    near-white: a multi-coloured full-bleed square) is drawn to the edge on white.
 *  - Everything else is inset on white, clear of the rounded corners.
 */
async function framing(img: Sharp): Promise<Framing> {
  const { data, info } = await img.clone().raw().toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;
  const inset: Framing = { pad: true, background: WHITE };
  if (width === 0 || height === 0) return inset;
  const edge: Array<[number, number, number]> = [];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (x !== 0 && y !== 0 && x !== width - 1 && y !== height - 1) continue;
      const o = (y * width + x) * channels;
      edge.push([data[o], data[o + 1], data[o + 2]]);
    }
  }
  const median = (c: 0 | 1 | 2) => edge.map((p) => p[c]).sort((a, b) => a - b)[edge.length >> 1];
  const [r, g, b] = [median(0), median(1), median(2)];
  const nearMedian = edge.filter((p) => Math.abs(p[0] - r) + Math.abs(p[1] - g) + Math.abs(p[2] - b) <= 60);
  const medianIsWhite = r > 235 && g > 235 && b > 235;
  if (!medianIsWhite && nearMedian.length / edge.length >= 0.85) {
    return { pad: false, background: { r, g, b, alpha: 1 }, block: { r, g, b } };
  }
  const white = edge.filter((p) => p[0] > 235 && p[1] > 235 && p[2] > 235).length;
  const ratio = width / height;
  if (ratio >= 0.85 && ratio <= 1.18 && white / edge.length < 0.2) return { pad: false, background: WHITE };
  return inset;
}

/** A pixel's distance from a colour block's colour past which it is the logo's art, not the block. */
const BLOCK_ART_DISTANCE = 90;

/**
 * A logo on a colour block (`framing`'s first case), padded square with its art in the middle: on each axis the
 * narrower margin is widened to match the wider one, then the shorter side to match the longer. Nothing is cropped,
 * so the art keeps its size and a block's own texture (Bishop's dithered red, Alisal's glow) stays as it was; the
 * padding is the mean colour of the block's outer band (its outer 4%, less any art there), what the padding meets,
 * which a dithered or noisy block averages to once downscaled. Not the whole block's: Homestead's dark-green oval
 * is near enough its black to count as block, and tinted the fill.
 * Not sharp's `trim`, which stops at the first speck of noise: the art is the box of pixels further than
 * BLOCK_ART_DISTANCE (summed over r, g, b) from the border's median colour, counting a row or column only once 2%
 * of it (at least 2 pixels) is art, so a stray speck does not widen the box (San Mateo's gif has a 4-pixel smudge
 * along its bottom edge).
 */
async function centredBlock(img: Buffer, edge: { r: number; g: number; b: number }): Promise<Buffer> {
  const { data, info } = await sharp(img).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;
  const rows = new Uint32Array(height);
  const cols = new Uint32Array(width);
  const sum = [0, 0, 0];
  let blockPixels = 0;
  const bandX = Math.max(1, Math.round(width * 0.04));
  const bandY = Math.max(1, Math.round(height * 0.04));
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const o = (y * width + x) * channels;
      const [r, g, b] = [data[o], data[o + 1], data[o + 2]];
      if (Math.abs(r - edge.r) + Math.abs(g - edge.g) + Math.abs(b - edge.b) > BLOCK_ART_DISTANCE) {
        rows[y] += 1;
        cols[x] += 1;
      } else if (x < bandX || y < bandY || x >= width - bandX || y >= height - bandY) {
        sum[0] += r;
        sum[1] += g;
        sum[2] += b;
        blockPixels += 1;
      }
    }
  }
  /** The padding before and after on one axis that centres its art. */
  const centring = (counts: Uint32Array, across: number): [number, number] => {
    const min = Math.max(2, Math.round(across * 0.02));
    const first = counts.findIndex((n) => n >= min);
    if (first < 0) return [0, 0];
    const after = [...counts].reverse().findIndex((n) => n >= min);
    return [Math.max(0, after - first), Math.max(0, first - after)];
  };
  const [left, right] = centring(cols, height);
  const [top, bottom] = centring(rows, width);
  const w = width + left + right;
  const h = height + top + bottom;
  const fill = blockPixels === 0 ? edge : { r: sum[0] / blockPixels, g: sum[1] / blockPixels, b: sum[2] / blockPixels };
  return sharp(img)
    .extend({
      left: left + Math.floor(Math.max(0, h - w) / 2),
      right: right + Math.ceil(Math.max(0, h - w) / 2),
      top: top + Math.floor(Math.max(0, w - h) / 2),
      bottom: bottom + Math.ceil(Math.max(0, w - h) / 2),
      background: { r: Math.round(fill.r), g: Math.round(fill.g), b: Math.round(fill.b), alpha: 1 },
    })
    .png()
    .toBuffer();
}

/** One source image (a MaxPreps gif or an override) → the square WebP tiles, in MASCOT_FILE_SIZES order. */
async function mascotTiles(source: Uint8Array, { background = '#ffffff', crop }: Pick<MascotSource, 'background' | 'crop'>): Promise<Buffer[]> {
  // First frame only, flattened onto white (a few gifs carry a transparent index, an override PNG
  // may be transparent throughout) or the override's background, then that margin cut, as its own pass:
  // chained, sharp trims first, and a transparent margin is never cut (Chartwell's sat 9px high).
  // Lossless PNG between the passes. An SVG is rasterized at 4× its 72dpi size (sharp ignores `density`
  // for a raster), so even a small viewBox resizes down to 128px.
  const cropped = crop ? await sharp(source, { animated: false, density: 288 }).extract(crop).png().toBuffer() : source;
  const flattened = await sharp(cropped, { animated: false, density: 288 }).flatten({ background }).png().toBuffer();
  let flat: Buffer = await sharp(flattened).trim({ background, threshold: 24 }).png().toBuffer();
  // A logo on an override's colour is inset on that colour, as one on white is: drawn to the edge, a round seal
  // runs into the tile's border.
  const frame: Framing = background === '#ffffff' ? await framing(sharp(flat)) : { pad: true, background };
  // A colour block: centred in its own margin, so the art sits in the middle of the tile rather than where the block had it.
  if (frame.block) flat = await centredBlock(flat, frame.block);
  return Promise.all(
    MASCOT_FILE_SIZES.map((size) => {
      const pad = frame.pad ? Math.round(size * INSET) : 0;
      const inner = size - 2 * pad;
      return sharp(flat)
        .resize(inner, inner, { fit: 'contain', background: frame.background, kernel: 'lanczos3' })
        .extend({ top: pad, bottom: pad, left: pad, right: pad, background: frame.background })
        .toBuffer()
        // Sharpened after the resize, as its own pass: chained onto it, sharp would sharpen first.
        // `smartSubsample` keeps thin coloured strokes from bleeding at 20–48px.
        .then((tile) =>
          sharp(tile).sharpen({ sigma: 0.5, m1: 0.5, m2: 1.5 }).webp({ quality: 90, effort: 6, smartSubsample: true }).toBuffer(),
        );
    }),
  );
}

/**
 * `request()`, tried up to four times, 2s, 4s and 8s apart. MaxPreps' image host answers a share of a full run's
 * requests 403 and serves the same address on a later try (2026-11-28: a different handful of schools each run).
 */
async function fetchWithRetry<T>(request: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await request();
    } catch (e) {
      if (attempt === 4) throw e;
      await new Promise((resolve) => setTimeout(resolve, 1000 * 2 ** attempt));
    }
  }
}

export async function main(argv: readonly string[]): Promise<number> {
  const args = parseArgs(argv);
  if (args.help) {
    console.log(USAGE);
    return 0;
  }
  // Every registry team, then each JV slot team (York), which has no MaxPreps mascot of its own: its tiles
  // are drawn from the logo src/domain/levels/jv-teams.ts names.
  const targets: ReadonlyArray<{ slug: string; source: MascotSource }> = [
    ...TEAMS.map((t) => ({ slug: t.slug, source: mascotSource(t) })),
    ...Object.values(JV_OUTSIDE_TEAMS).map((t) => ({ slug: t.mascot, source: { url: t.mascotSource } })),
  ];
  // The overrides name every sport's schools. A field hockey build checks each is one of its own or a winter
  // registry's; a soccer or basketball build checks only the slugs it was given.
  const overrides = IS_FIELD_HOCKEY ? Object.keys(SOURCE_OVERRIDES).filter((s) => !WINTER_SLUGS.has(s)) : [];
  const unknown = [...args.only, ...overrides].filter((s) => !targets.some((t) => t.slug === s));
  if (unknown.length > 0) throw new Error(`not a registry slug or JV slot team: ${unknown.join(', ')}`);
  const teams = args.only.length > 0 ? targets.filter((t) => args.only.includes(t.slug)) : targets;

  const onLog = (line: string) => console.log(`  ${line}`);
  const http = new HttpClient({ onLog });
  // SBLive's asset CDN 403s a non-browser User-Agent, like si.com itself (src/ingest/sources/sblive/games.ts).
  const sblive = new HttpClient({ onLog, userAgent: CHROME_USER_AGENT });
  // Every team is tried, and every failure named, before any tile is written: a run fails whole.
  const settled = await Promise.allSettled(
    teams.map(async (team) => {
      const { url, file } = team.source;
      if (file !== undefined) return { team, tiles: await mascotTiles(readFileSync(path.join(HERE, file)), team.source) };
      const res = await fetchWithRetry(() => (url.startsWith(SBLIVE) ? sblive : http).bytes(url, 'image/gif,image/png,image/webp,image/*'))
        .catch((e: unknown) => {
          throw new Error(`${team.slug}: ${url}: ${e instanceof Error ? e.message : String(e)}`);
        });
      if (!res.contentType?.startsWith('image/')) {
        throw new Error(`${team.slug}: ${res.url} answered ${res.contentType ?? 'no content type'}`);
      }
      return { team, tiles: await mascotTiles(res.body, team.source) };
    }),
  );
  const failures = settled.flatMap((r) => (r.status === 'rejected' ? [r.reason instanceof Error ? r.reason.message : String(r.reason)] : []));
  if (failures.length > 0) throw new Error(`${failures.length} of ${teams.length} failed:\n${failures.join('\n')}`);
  const results = settled.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));

  if (!args.dryRun) mkdirSync(MASCOT_DIR, { recursive: true });
  let bytes = 0;
  for (const { team, tiles } of results) {
    tiles.forEach((tile, i) => {
      bytes += tile.length;
      if (!args.dryRun) writeFileSync(path.join(MASCOT_DIR, `${team.slug}-${MASCOT_FILE_SIZES[i]}.webp`), tile);
    });
    const override = SOURCE_OVERRIDES[team.slug];
    console.log(
      `${team.slug.padEnd(24)} ${tiles.length} tiles, ${tiles.reduce((n, t) => n + t.length, 0)} B${override ? `  (override: ${override.why})` : ''}`,
    );
  }
  console.log(
    `${args.dryRun ? 'would write' : 'wrote'} ${results.length * MASCOT_FILE_SIZES.length} tiles for ${results.length} teams (${bytes} bytes)`,
  );
  return 0;
}

runCliIfMain(import.meta.url, main);
