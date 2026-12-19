import type { Speed } from '../movement';

export type Cell = Readonly<{ x: number; y: number }>;
type Shape = readonly Cell[];
type Tile = '#' | '.' | 'G' | 'S' | 'F';
type Placement = Readonly<{ piece: number; turns: number; origin: Cell; cells: Shape }>;

const single = [{ x: 0, y: 0 }];
const bar = [...single, { x: 1, y: 0 }];
const corner = [...single, { x: 0, y: 1 }, { x: 1, y: 1 }];
const square = [...corner, { x: 1, y: 0 }];

type Puzzle = Readonly<{
  id: 'gap' | 'corner' | 'garden' | 'rescue';
  rows: readonly string[];
  start: Cell;
  finish: Cell;
  pieces: readonly Shape[] | Readonly<Record<Speed, readonly Shape[]>>;
}>;

export function rooftop(id: Puzzle['id'], rows: readonly string[], pieces: Puzzle['pieces']): Puzzle {
  const marker = (tile: Tile) => {
    const y = rows.findIndex(row => row.includes(tile));
    return { x: rows[y].indexOf(tile), y };
  };
  return { id, rows, pieces, start: marker('S'), finish: marker('F') };
}

export const puzzles = [
  rooftop('gap', ['#....#', 'S....F', '#....#', '######'], {
    slow: [bar, bar], normal: [bar, bar, corner], fast: [bar, single, single], veryFast: [bar, single, single, square],
  }),
  rooftop('corner', ['S..###', '##.###', '##...F', '######'], {
    slow: [bar, bar, bar], normal: [bar, bar, bar, corner],
    fast: [bar, single, single, bar], veryFast: [bar, single, single, bar, square],
  }),
  rooftop('garden', ['#....#', 'S.GG.F', '#....#', '######'], {
    slow: [corner, corner], normal: [corner, corner, bar],
    fast: [bar, bar, single, single], veryFast: [bar, bar, single, single, square],
  }),
] as const;

export function rotate(shape: Shape, turns: number): Shape {
  let result = shape;
  for (let turn = 0; turn < turns % 4; turn++) {
    const height = Math.max(...result.map(cell => cell.y));
    result = result.map(({ x, y }) => ({ x: height - y, y: x }));
  }
  return result;
}

const neighbors = [{ x: 1, y: 0 }, { x: 0, y: -1 }, { x: 0, y: 1 }, { x: -1, y: 0 }];
export const cellKey = ({ x, y }: Cell) => `${x},${y}`;
const offset = (a: Cell, b: Cell): Cell => ({ x: a.x + b.x, y: a.y + b.y });

function explore(start: Cell, allowed: (cell: Cell) => boolean) {
  const visits = new Map<string, { cell: Cell; from?: Cell; steps: number }>([
    [cellKey(start), { cell: start, steps: 0 }],
  ]);
  // Map iteration includes visits appended during the search, in insertion order.
  for (const { cell, steps } of visits.values()) {
    for (const direction of neighbors) {
      const next = offset(cell, direction);
      if (allowed(next) && !visits.has(cellKey(next))) {
        visits.set(cellKey(next), { cell: next, from: cell, steps: steps + 1 });
      }
    }
  }
  return visits;
}

export class Bridge {
  private readonly placed: Placement[] = [];
  readonly pieces: readonly Shape[];

  constructor(readonly puzzle: Puzzle, difficulty: Speed) {
    this.pieces = 'slow' in puzzle.pieces ? puzzle.pieces[difficulty] : puzzle.pieces;
  }

  get placements(): readonly Placement[] { return this.placed; }
  tile({ x, y }: Cell): Tile | undefined { return this.puzzle.rows[y]?.[x] as Tile | undefined; }
  used(piece: number) { return this.placed.some(placement => placement.piece === piece); }

  preview(piece: number, turns: number, origin: Cell) {
    const shape = this.pieces[piece];
    if (!shape || this.used(piece)) return { cells: [], valid: false };
    const cells = rotate(shape, turns).map(cell => offset(cell, origin));
    const occupied = this.occupied();
    return { cells, valid: cells.every(cell => this.tile(cell) === '.' && !occupied.has(cellKey(cell))) };
  }

  place(piece: number, turns: number, origin: Cell): boolean {
    const { cells, valid } = this.preview(piece, turns, origin);
    if (valid) this.placed.push({ piece, turns, origin, cells });
    return valid;
  }

  undo() { return this.placed.pop(); }

  route(): { complete: boolean; cells: Cell[] } {
    const { start, finish } = this.puzzle;
    const occupied = this.occupied();
    const reachable = explore(start, cell => this.tile(cell) === 'F' || occupied.has(cellKey(cell)));
    const complete = reachable.has(cellKey(finish));
    let end = complete ? finish : start;
    if (!complete) {
      const potential = explore(finish, cell => this.tile(cell) === '.' || this.tile(cell) === 'S');
      let closest = Infinity;
      for (const [key, { cell }] of reachable) {
        const remaining = potential.get(key)?.steps ?? Infinity;
        if (remaining < closest) {
          closest = remaining;
          end = cell;
        }
      }
    }
    const route = [end];
    for (let from = reachable.get(cellKey(end))?.from; from; from = reachable.get(cellKey(from))?.from) {
      route.push(from);
    }
    return { complete, cells: route.reverse() };
  }

  private occupied() { return new Set(this.placed.flatMap(placement => placement.cells.map(cellKey))); }
}
