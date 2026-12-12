export const maze = [
  '#############',
  '#.....#.....#',
  '#.###.#.###.#',
  '#...........#',
  '###.#.#.#.###',
  '#...#.#.#...#',
  '#.###.#.###.#',
  '#...........#',
  '#############',
] as const;

export type Tile = Readonly<{ x: number; y: number }>;
export const directions = ['up', 'left', 'down', 'right'] as const;
export type Direction = (typeof directions)[number];
type Cube = Readonly<{ tile: Tile; letter: string }>;

const alphabetHuntTarget = 'B';

type Round = Readonly<{
  player: Tile;
  target: typeof alphabetHuntTarget;
  cubes: readonly Cube[];
  status: 'playing' | 'retry' | 'complete';
}>;

const offsets: Record<Direction, Tile> = {
  up: { x: 0, y: -1 },
  left: { x: -1, y: 0 },
  down: { x: 0, y: 1 },
  right: { x: 1, y: 0 },
};

const spawn = { x: 1, y: 1 };
const letters = [alphabetHuntTarget, 'D', 'P', 'R'];
const answerTiles = [
  { x: 5, y: 1 }, { x: 11, y: 1 }, { x: 7, y: 3 }, { x: 3, y: 3 },
  { x: 1, y: 5 }, { x: 11, y: 5 }, { x: 3, y: 7 }, { x: 9, y: 7 },
];

export function createRound(seed: number): Round {
  let state = seed >>> 0;
  const availableTiles = [...answerTiles];
  const cubes = letters.map((letter, position) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const index = position === 0
      ? ((seed >>> 0) + 1) % availableTiles.length
      : Math.floor((state / 2 ** 32) * availableTiles.length);
    const [tile] = availableTiles.splice(index, 1);
    return { tile, letter };
  });
  return { player: spawn, target: alphabetHuntTarget, cubes, status: 'playing' };
}

export function move(round: Round, direction: Direction): Round {
  if (round.status === 'complete') return round;
  const offset = offsets[direction];
  const player = { x: round.player.x + offset.x, y: round.player.y + offset.y };
  if (maze[player.y]?.[player.x] !== '.') return round;

  const cube = round.cubes.find(({ tile }) => tile.x === player.x && tile.y === player.y);
  if (!cube) return { ...round, player, status: 'playing' };
  if (cube.letter !== round.target) return { ...round, player, status: 'retry' };
  return { ...round, player, status: 'complete', cubes: round.cubes.filter(candidate => candidate !== cube) };
}
