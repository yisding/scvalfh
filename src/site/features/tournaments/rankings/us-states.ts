import { CANADA, PROVINCE_NAMES, US_STATE_NAMES } from '../../../../domain/club-rating/us-states';
import type { PageState } from './rankings-view';

/**
 * The states of public/maps/us-states.svg by postal code (DESIGN §78), and the provinces beside them (§79): each one's box
 * (left, top, right, bottom) and the point its name or a club with no known town goes at, in the map's units
 * (src/domain/club-rating/us-projection.ts). Measured from the shapes; but Ontario's box is its south alone, where its clubs
 * are, since the whole is wider than Texas.
 */
const SHAPES: Readonly<Record<string, Omit<PageState, 'name'>>> = {
  AK: { box: [-57.6, 465, 202.9, 604.1], label: [102.5, 523.2] },
  AL: { box: [641.5, 379.7, 710.8, 492.6], label: [671.6, 432.2] },
  AR: { box: [523, 352.2, 613.7, 434.7], label: [563.6, 391] },
  AZ: { box: [142.3, 313.3, 264.6, 456.3], label: [208, 382.4] },
  CA: { box: [18.5, 160, 162.8, 407], label: [82.1, 288.1] },
  CO: { box: [264.6, 237.2, 395.3, 340.7], label: [331.5, 289.9] },
  CT: { box: [871.2, 177.7, 902.2, 208.3], label: [885.9, 190.5] },
  DC: { box: [825.9, 265.3, 829.7, 269.9], label: [827.8, 267.3] },
  DE: { box: [844.9, 241.2, 863.7, 272.5], label: [853.3, 260] },
  FL: { box: [660.3, 464.9, 824, 606.2], label: [767.6, 516] },
  GA: { box: [689.2, 373.7, 786.9, 476], label: [736, 428] },
  HI: { box: [216.2, 528.1, 332.1, 603.1], label: [317.0, 587.7] },
  IA: { box: [487.5, 193.3, 596.1, 264.7], label: [539.9, 227.3] },
  ID: { box: [148.9, 35.9, 256, 209.6], label: [198.8, 146.6] },
  IL: { box: [575.1, 212.4, 646.8, 340.1], label: [615, 270.1] },
  IN: { box: [638, 223.9, 693.7, 320.2], label: [665.4, 269.1] },
  KS: { box: [389.7, 271.9, 522.8, 344], label: [456.2, 309.3] },
  KY: { box: [614, 283.2, 747.1, 351.5], label: [688.3, 321] },
  LA: { box: [535, 433.1, 639, 523.6], label: [576.3, 478.4] },
  MA: { box: [870.6, 154.8, 933, 189.2], label: [897.5, 172.6] },
  MD: { box: [782.3, 244.6, 863.7, 285.3], label: [831.6, 263.5] },
  ME: { box: [890.9, 45.8, 957.1, 150.1], label: [919, 93.6] },
  MI: { box: [585.3, 84.4, 721.5, 227.6], label: [669.5, 167.1] },
  MN: { box: [479.3, 62.2, 597.6, 195.3], label: [524.7, 132] },
  MO: { box: [502, 259.6, 621.8, 364], label: [560.4, 311.7] },
  MS: { box: [582.2, 384, 646.5, 495.5], label: [618.1, 437.5] },
  MT: { box: [193.3, 39, 376.9, 155.7], label: [286.9, 99.7] },
  NC: { box: [712.6, 315.9, 871.3, 386.1], label: [801, 350.5] },
  ND: { box: [371.1, 65.7, 489.3, 139.9], label: [429.1, 104.1] },
  NE: { box: [361.4, 201, 509.9, 275.2], label: [434, 238.8] },
  NH: { box: [880.6, 102.4, 910.2, 164.8], label: [892.6, 140.3] },
  NJ: { box: [849.2, 204, 873.2, 259], label: [861.5, 230.2] },
  NM: { box: [246.8, 328, 372.5, 458.4], label: [310.6, 393.3] },
  NV: { box: [83.3, 179.2, 197.7, 356.2], label: [142.1, 251.9] },
  NY: { box: [767.5, 117.8, 903.1, 221.4], label: [833.9, 171.8] },
  OH: { box: [685.8, 209, 761.1, 295], label: [723.8, 252.9] },
  OK: { box: [371.6, 339.4, 526.8, 421.2], label: [470.7, 376.1] },
  OR: { box: [31.1, 68.9, 175.7, 190.7], label: [102.6, 134.1] },
  PA: { box: [756.1, 192.1, 860.6, 259.9], label: [805.8, 225.6] },
  RI: { box: [898.8, 176, 912.8, 196], label: [904.7, 184.3] },
  SC: { box: [731.2, 364.7, 822.8, 434.6], label: [779.3, 392.4] },
  SD: { box: [365.3, 134.3, 490.8, 218.5], label: [429.7, 172.3] },
  TN: { box: [602.8, 333.4, 756, 386.7], label: [673.5, 361.2] },
  TX: { box: [294.3, 350.7, 546.1, 597.6], label: [434.1, 469.3] },
  UT: { box: [176, 201.1, 277.1, 328], label: [226.7, 268.8] },
  VA: { box: [719.8, 259.1, 862.5, 338.7], label: [802.5, 304.4] },
  VT: { box: [857.6, 110.5, 887.9, 167.6], label: [873.3, 136] },
  WA: { box: [63, 13, 183.6, 102.4], label: [124.2, 58.9] },
  WI: { box: [547.5, 111.5, 643.9, 215.4], label: [594.7, 166.6] },
  WV: { box: [733.2, 239.2, 813.9, 320.1], label: [766.7, 284.6] },
  WY: { box: [243.5, 142, 369.1, 246.5], label: [307.9, 195.3] },
};

const PROVINCES: Readonly<Record<string, Omit<PageState, 'name'>>> = {
  AB: { box: [195.8, -29.8, 297.6, 55.5], label: [256.9, 16.5] },
  BC: { box: [32.1, -73.5, 227.8, 45.2], label: [166.3, -2.3] },
  MB: { box: [416.9, 1.7, 510.7, 71], label: [449.7, 36.4] },
  NB: { box: [909.4, 16.5, 996.2, 98.9], label: [955.7, 57.6] },
  NS: { box: [972, 12.9, 1055.3, 116.7], label: [987.1, 97.7] },
  ON: { box: [704, 95, 840.8, 215.4], label: [780, 140] },
  PE: { box: [982.4, 31.4, 1019.6, 48.6], label: [1009.7, 41.4] },
  QC: { box: [737.7, -20.2, 1019.1, 123.1], label: [811, 56.7] },
  SK: { box: [287.8, -10.7, 417.2, 68.7], label: [355, 31.6] },
};

/** The same with their names. Server modules only: the page hands the browser what it needs as a prop. */
export const US_STATES: Readonly<Record<string, PageState>> = Object.fromEntries(
  Object.entries(SHAPES).map(([code, shape]) => [code, { name: US_STATE_NAMES[code]!, ...shape }]),
);

/** Every shape of the map, the provinces first: along the border the states are drawn over them. */
export const MAP_STATES: Readonly<Record<string, PageState>> = {
  ...Object.fromEntries(Object.entries(PROVINCES).map(([code, shape]) => [code, { name: PROVINCE_NAMES[code]!, country: CANADA, ...shape }])),
  ...US_STATES,
};
