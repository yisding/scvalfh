/**
 * The token contrast gate (DESIGN §10.9d, §4.1, §33).
 *
 * This suite PARSES app/globals.css and re-measures the pairs the design puts on a page against their floors
 * (AA 4.5:1 for text, 3:1 for a mark), in both modes, so a token edit that breaks a floor fails the suite rather
 * than shipping. It holds floors, not the measured numbers: a hex change that still clears its floor is a design
 * decision, not a failure.
 *
 * One exclusion is asserted as a fact, not left to reviewer memory: in LIGHT mode `--sx-loss` on `--sx-surface-3`
 * is BELOW the 3:1 mark floor. Plane 3 is chrome only (the selected switch segment, disabled controls); row hover
 * is plane 2, where loss clears it. Nothing on the site puts a result mark on plane 3; if a token edit lifts the
 * pair over the floor, the exclusion (and this test) can go. The club rankings' map has one of its own (DESIGN §78):
 * muted text never goes on the chosen state.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { REPO } from '../../support/helpers';

const CSS = readFileSync(path.join(REPO, 'app', 'globals.css'), 'utf8');

type Tokens = Record<string, string>;

/** Pull every `--sx-*: #hex` declaration out of one brace-delimited block. */
function block(startPattern: RegExp): string {
  const at = CSS.search(startPattern);
  if (at < 0) throw new Error(`globals.css: no block matching ${startPattern}`);
  const open = CSS.indexOf('{', at);
  let depth = 0;
  for (let i = open; i < CSS.length; i += 1) {
    if (CSS[i] === '{') depth += 1;
    else if (CSS[i] === '}') {
      depth -= 1;
      if (depth === 0) return CSS.slice(open + 1, i);
    }
  }
  throw new Error(`globals.css: unbalanced block for ${startPattern}`);
}

function tokensIn(source: string): Tokens {
  const out: Tokens = {};
  for (const m of source.matchAll(/(--sx-[a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{6})\s*;/g)) {
    out[m[1]] = m[2].toLowerCase();
  }
  return out;
}

const light = tokensIn(block(/^:root\s*\{/m));
const darkToggle = tokensIn(block(/^:root\[data-theme="dark"\]\s*\{/m));
const darkMedia = tokensIn(block(/:root:where\(:not\(\[data-theme="light"\]\)\)\s*\{/));

function relativeLuminance(hex: string): number {
  const v = hex.replace('#', '');
  const ch = [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16) / 255);
  const lin = ch.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

function ratio(tokens: Tokens, fg: string, bg: string): number {
  const f = tokens[fg];
  const g = tokens[bg];
  if (!f) throw new Error(`globals.css: missing token ${fg}`);
  if (!g) throw new Error(`globals.css: missing token ${bg}`);
  return Math.round(contrast(f, g) * 100) / 100;
}

const PLANES = ['--sx-surface', '--sx-surface-2', '--sx-surface-3'] as const;
const INKS = ['--sx-text', '--sx-text-2', '--sx-text-3'] as const;
const AA = 4.5;
const MARK_FLOOR = 3;

describe('globals.css token map', () => {
  it('parses the planes, inks and borders in both modes', () => {
    for (const token of [...PLANES, ...INKS, '--sx-bg', '--sx-border', '--sx-border-strong']) {
      expect(light[token], `light ${token}`).toMatch(/^#[0-9a-f]{6}$/);
      expect(darkToggle[token], `dark ${token}`).toMatch(/^#[0-9a-f]{6}$/);
    }
  });

  it('applies the same dark values under the toggle and under prefers-color-scheme', () => {
    // Two literal blocks exist on purpose (the toggle must win over the OS in both directions);
    // they must never drift apart.
    expect(darkMedia).toEqual(darkToggle);
  });
});

describe('contrast floors', () => {
  it('clears AA for every ink on every plane, in both modes', () => {
    for (const mode of [
      { name: 'light', tokens: light },
      { name: 'dark', tokens: darkToggle },
    ]) {
      for (const ink of INKS) {
        for (const plane of [...PLANES, '--sx-bg']) {
          expect(
            ratio(mode.tokens, ink, plane),
            `${mode.name}: ${ink} on ${plane}`,
          ).toBeGreaterThanOrEqual(AA);
        }
      }
    }
  });

  it('clears AA for every chip ink on its own wash, in both modes', () => {
    const chips: Array<[string, string]> = [
      ['--sx-win-ink', '--sx-win-wash'],
      ['--sx-loss-ink', '--sx-loss-wash'],
      ['--sx-tie-ink', '--sx-tie-wash'],
      ['--sx-accent-ink', '--sx-accent-wash'],
    ];
    for (const tokens of [light, darkToggle]) {
      for (const [ink, wash] of chips) {
        expect(ratio(tokens, ink, wash), `${ink} on ${wash}`).toBeGreaterThanOrEqual(AA);
      }
    }
  });

  it('clears the 3:1 mark floor for every mark on every plane it renders on', () => {
    const marks = ['--sx-win', '--sx-loss', '--sx-tie', '--sx-bar', '--sx-accent'];
    for (const tokens of [light, darkToggle]) {
      for (const mark of marks) {
        for (const plane of ['--sx-surface', '--sx-surface-2', '--sx-bg']) {
          expect(ratio(tokens, mark, plane), `${mark} on ${plane}`).toBeGreaterThanOrEqual(
            MARK_FLOOR,
          );
        }
      }
    }
  });

  it('clears 3:1 for the accent link ink and the focus ring', () => {
    for (const tokens of [light, darkToggle]) {
      expect(ratio(tokens, '--sx-focus', '--sx-surface')).toBeGreaterThanOrEqual(MARK_FLOOR);
      expect(ratio(tokens, '--sx-focus', '--sx-bg')).toBeGreaterThanOrEqual(MARK_FLOOR);
      // The accent must read against its own wash (DESIGN §6.6).
      expect(ratio(tokens, '--sx-accent', '--sx-accent-wash')).toBeGreaterThanOrEqual(MARK_FLOOR);
    }
  });
});

describe('floors added by the 2026-11-12 refresh (DESIGN §33)', () => {
  const MODES = [
    { name: 'light', tokens: light },
    { name: 'dark', tokens: darkToggle },
  ];
  const floor = (pairs: Array<[string, string]>, min: number) => {
    for (const mode of MODES) {
      for (const [fg, bg] of pairs) {
        expect(ratio(mode.tokens, fg, bg), `${mode.name}: ${fg} on ${bg}`).toBeGreaterThanOrEqual(
          min,
        );
      }
    }
  };

  it('clears AA for every new text pair on the page planes', () => {
    floor(
      [
        // The solid W chip: a white letter on the green fill (dark measures 4.68).
        ['--sx-on-fill', '--sx-win-fill'],
        // The outlined L chip's letter, on the page and on a strip / hovered row.
        ['--sx-loss-ink', '--sx-bg'],
        ['--sx-loss-ink', '--sx-surface-2'],
        // The primary button and the selected calendar day: page colour on ink.
        ['--sx-bg', '--sx-text'],
        // The qualification label.
        ['--sx-win-ink', '--sx-bg'],
        // A hovered link, the word "Today", the selected phone-bar label.
        ['--sx-accent-ink', '--sx-bg'],
        ['--sx-accent-ink', '--sx-surface-2'],
        // The losing score in a final.
        ['--sx-zero', '--sx-bg'],
        ['--sx-zero', '--sx-surface-2'],
      ],
      AA,
    );
  });

  it('clears 3:1 for the W chip fill and the strong border', () => {
    floor(
      [
        ['--sx-win-fill', '--sx-bg'],
        ['--sx-win-fill', '--sx-surface-2'],
        ['--sx-border-strong', '--sx-surface'],
        ['--sx-border-strong', '--sx-surface-2'],
      ],
      MARK_FLOOR,
    );
  });

  it('clears AA for text on the navy band and 3:1 for its marks', () => {
    floor(
      [
        ['--sx-band-text', '--sx-band'],
        ['--sx-band-text', '--sx-band-2'],
        ['--sx-band-muted', '--sx-band'],
        ['--sx-band-muted', '--sx-band-2'],
      ],
      AA,
    );
    floor(
      [
        ['--sx-band-accent', '--sx-band'],
        ['--sx-band-line', '--sx-band'],
      ],
      MARK_FLOOR,
    );
  });
});

describe('the club rankings’ map (DESIGN §78)', () => {
  const MODES = [light, darkToggle];

  it('clears AA for the text and the numbers on every ground of the map', () => {
    for (const tokens of MODES) {
      for (const [fg, bg] of [
        // A club's name and a white number, over a state with a ranked club and over the chosen one.
        ['--sx-band-text', '--sx-band-3'],
        ['--sx-band-text', '--sx-band-land'],
        // The current club's number, on its light disc.
        ['--sx-band', '--sx-band-accent'],
        // A number on a white disc.
        ['--sx-band', '--sx-band-text'],
      ] as const) {
        expect(ratio(tokens, fg, bg), `${fg} on ${bg}`).toBeGreaterThanOrEqual(AA);
      }
    }
  });

  it('clears 3:1 for its marks: a passed club’s dot, the ring of one not passed, the current club', () => {
    for (const tokens of MODES) {
      for (const mark of ['--sx-band-text', '--sx-band-muted', '--sx-band-accent']) {
        for (const ground of ['--sx-band', '--sx-band-2', '--sx-band-3', '--sx-band-land']) {
          expect(ratio(tokens, mark, ground), `${mark} on ${ground}`).toBeGreaterThanOrEqual(MARK_FLOOR);
        }
      }
    }
  });

  it('draws a dot or its ring in no other colour: the band’s line colour is under 3:1 on a state', () => {
    for (const tokens of MODES) expect(ratio(tokens, '--sx-band-line', '--sx-band-3')).toBeLessThan(MARK_FLOOR);
    const rules = [...CSS.matchAll(/^.*\[data-rk="dots"\][^{]*\{([^}]*)\}/gm)].flatMap((m) => [...m[1]!.matchAll(/(?:fill|stroke): var\((--sx-[\w-]+)\)/g)].map((v) => v[1]!));
    expect(rules.length).toBeGreaterThan(5);
    // The band itself and a state's plain ground are the inside of a ring and the line round a solid dot.
    expect(new Set(rules)).toEqual(new Set(['--sx-band-text', '--sx-band-muted', '--sx-band', '--sx-band-3']));
  });

  it('muted text is under AA on the chosen state, so none is set there', () => {
    for (const tokens of MODES) expect(ratio(tokens, '--sx-band-muted', '--sx-band-land')).toBeLessThan(AA);
  });
});

describe('the named exclusion (DESIGN §4.1)', () => {
  it('light loss-on-plane-3 is below 3:1, so plane 3 stays chrome-only', () => {
    expect(ratio(light, '--sx-loss', '--sx-surface-3')).toBeLessThan(MARK_FLOOR);
    // Row hover/press is plane 2, where the same mark clears the floor.
    expect(ratio(light, '--sx-loss', '--sx-surface-2')).toBeGreaterThanOrEqual(MARK_FLOOR);
    // In dark mode there is no exclusion at all.
    expect(ratio(darkToggle, '--sx-loss', '--sx-surface-3')).toBeGreaterThanOrEqual(MARK_FLOOR);
  });
});
