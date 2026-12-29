/**
 * A logo as it was published → the square WebP tiles the site draws: the schools' (scripts/season/fetch-mascots.ts, DESIGN
 * §12.4) and the clubs' (scripts/season/fetch-club-logos.ts, DESIGN §80).
 *
 * A logo is flattened onto white, trimmed and re-centred with an even inset, so the tile's rounded corners never clip it;
 * one on a solid colour block or a full-bleed square is drawn to the edge (`framing`). The white stays: a logo drawn for
 * a white page loses its outline on a dark one.
 */

import sharp, { type Color, type Sharp } from 'sharp';

const WHITE = { r: 255, g: 255, b: 255, alpha: 1 };
/** The art's inset on each side, as a fraction of the tile: clears a quarter-side corner radius. */
const INSET = 0.08;

/**
 * What a logo needs before it is drawn. `background` (hex) is the colour it is flattened onto in place of white, for a
 * logo drawn in white for a coloured page (Monterey Bay Academy's): on white it would vanish. `crop` (source pixels) cuts
 * the mark out of a wider lockup first (Sunnyvale Middle School's Spartan helmet, out of its "sms spartans" wordmark).
 */
export interface LogoArt {
  background?: string;
  crop?: { left: number; top: number; width: number; height: number };
}

export interface LogoTiles {
  /** The tiles, in the order of the sizes asked for. */
  tiles: Buffer[];
  /** The trimmed art's width over its height: a wordmark three times as wide as it is tall is a third of a tile high. */
  ratio: number;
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

/** One source image → a square WebP tile of each size in `sizes`. */
export async function logoTiles(source: Uint8Array, { background = '#ffffff', crop }: LogoArt, sizes: readonly number[]): Promise<LogoTiles> {
  // First frame only, flattened onto white (a few gifs carry a transparent index, an override PNG
  // may be transparent throughout) or the override's background, then that margin cut, as its own pass:
  // chained, sharp trims first, and a transparent margin is never cut (Chartwell's sat 9px high).
  // Lossless PNG between the passes. An SVG is rasterized at 4× its 72dpi size (sharp ignores `density`
  // for a raster), so even a small viewBox resizes down to 128px.
  const cropped = crop ? await sharp(source, { animated: false, density: 288 }).extract(crop).png().toBuffer() : source;
  const flattened = await sharp(cropped, { animated: false, density: 288 }).flatten({ background }).png().toBuffer();
  let flat: Buffer = await sharp(flattened).trim({ background, threshold: 24 }).png().toBuffer();
  const { width, height } = await sharp(flat).metadata();
  // A logo on a colour of its own is inset on that colour, as one on white is: drawn to the edge, a round seal
  // runs into the tile's border.
  const frame: Framing = background === '#ffffff' ? await framing(sharp(flat)) : { pad: true, background };
  // A colour block: centred in its own margin, so the art sits in the middle of the tile rather than where the block
  // had it.
  if (frame.block) flat = await centredBlock(flat, frame.block);
  const tiles = await Promise.all(
    sizes.map((size) => {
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
  return { tiles, ratio: width / height };
}
