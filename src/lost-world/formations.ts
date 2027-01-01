import type { Species } from './encounters';

type Wingmate = readonly [offset: number, kind: Species, patrol?: number];
type Formation = readonly [area: number, lead: number, first: Wingmate, second?: Wingmate];

// Coordinates are relative to the district. Each formation joins an existing enemy at its authored X.
export const formations: Readonly<Record<string, readonly Formation[]>> = {
  scrap: [
    [1, 2050, [108, 'crawler', 26]],
    [2, 2085, [-83, 'shield', 18]],
    [4, 2140, [130, 'ram', 72]],
  ],
  sky: [
    [2, 2170, [124, 'kite', 39]],
    [4, 2180, [-117, 'kite', 43]],
    [5, 2050, [101, 'blob', 19]],
  ],
  frozen: [
    [2, 2205, [103, 'ram', 65]],
    [3, 930, [-97, 'shield', 16]],
    [5, 1470, [81, 'kite', 43]],
  ],
  foundry: [
    [1, 2540, [-141, 'ram', 78], [103, 'relay']],
    [2, 2130, [-103, 'shield', 28], [105, 'kite', 36]],
    [5, 1160, [110, 'ram', 55], [-117, 'relay']],
  ],
  neon: [
    [1, 2540, [77, 'relay'], [-103, 'kite', 40]],
    [3, 1860, [91, 'relay'], [-100, 'shield', 21]],
    [5, 2720, [112, 'kite', 38], [-86, 'turret']],
  ],
  storm: [
    [2, 1670, [82, 'relay'], [-105, 'kite', 39]],
    [4, 2500, [119, 'ram', 73], [54, 'relay']],
    [5, 2690, [92, 'kite', 42], [176, 'relay']],
  ],
  fortress: [
    [1, 1190, [-102, 'shield', 23], [104, 'kite', 49]],
    [3, 2820, [-124, 'ram', 79], [107, 'relay']],
    [5, 2820, [105, 'relay'], [-123, 'kite', 46]],
  ],
  escape: [
    [1, 3050, [-86, 'kite', 49], [103, 'relay']],
    [2, 3110, [-99, 'kite', 49], [118, 'ram', 61]],
    [4, 3000, [-99, 'shield', 21], [89, 'relay']],
    [5, 2920, [-106, 'kite', 52], [111, 'relay']],
  ],
};
