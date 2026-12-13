export const worldIds = ['neon', 'transit', 'garden'] as const;
export type WorldId = typeof worldIds[number];

function expandedMaze(core: readonly string[], right: readonly string[], south: readonly string[]) {
  return {
    core,
    grid: [
      '###################',
      ...core.slice(1, -1).map((row, i) => row.slice(0, -1) + right[i]),
      ...south,
      '###################',
    ],
  };
}

export const worlds = {
  neon: {
    ...expandedMaze([
      '#############', '#.....#.....#', '#.###.#.###.#', '#...........#', '###.#.#.#.###',
      '#...#.#.#...#', '#.###.#.##..#', '#...........#', '#############',
    ], ['....#.#', '###.#.#', '......#', '#.#.#.#', '......#', '#.###.#', '......#'], [
      '#.#.#.#.#.#.#.###.#', '#.................#', '#.###.#.###.#.#.#.#',
      '#.....#.....#.....#', '#.................#',
    ]),
    wall: 0x292044, edge: 0x7656d9, detail: 0x3e2d66, street: 0x19152d, glow: 0x54e6ff,
  },
  transit: {
    ...expandedMaze([
      '#############', '#...........#', '#.###.#.###.#', '#...........#', '#.#.#.#.#.#.#',
      '#...........#', '#.#.###.##..#', '#...........#', '#############',
    ], ['......#', '#.#.#.#', '..#...#', '###.#.#', '......#', '#.###.#', '......#'], [
      '#.#.#.#.#.#.#.#.#.#', '#.................#', '#.#.###.#.###.#.#.#',
      '#.#.....#.....#...#', '#.................#',
    ]),
    wall: 0x3b242d, edge: 0xfa9266, detail: 0x773e49, street: 0x271720, glow: 0xffd36e,
  },
  garden: {
    ...expandedMaze([
      '#############', '#.....#.....#', '#.#.#.#.#.#.#', '#...........#', '#.#.#.#.#.#.#',
      '#.......#...#', '#.#.#.#.#...#', '#...........#', '#############',
    ], ['......#', '##.##.#', '......#', '#.###.#', '......#', '#.#.#.#', '......#'], [
      '#.###.#.#.#.#.#.#.#', '#.................#', '#.###.#.#.#.###.#.#',
      '#.....#.#.#.......#', '#.................#',
    ]),
    wall: 0x1d3b39, edge: 0x66cc9a, detail: 0x305b4b, street: 0x14252c, glow: 0xf29af4,
  },
} as const;

export const performers = ['nova', 'lyra', 'echo'] as const;
export const avatars = ['repair', ...performers, 'courier'] as const;
export type Avatar = typeof avatars[number];
export const forms = ['standard', 'turbo', 'lumen'] as const;
export type Form = typeof forms[number];
