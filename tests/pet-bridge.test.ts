import { describe, expect, it } from 'vitest';
import { Bridge, rotate, puzzles, type Cell } from '../src/pet-rescue/bridge';
import type { Speed } from '../src/movement';

type Move = readonly [piece: number, x: number, y: number, turns?: number];
const solutions: Record<Speed, readonly Move[][]> = {
  slow: [
    [[0, 1, 1], [1, 3, 1]],
    [[0, 1, 0], [1, 2, 1, 1], [2, 3, 2]],
    [[0, 1, 0, 1], [1, 3, 0, 2]],
  ],
  normal: [
    [[0, 1, 1], [1, 3, 1]],
    [[0, 1, 0], [1, 2, 1, 1], [2, 3, 2]],
    [[0, 1, 0, 1], [1, 3, 0, 2]],
  ],
  fast: [
    [[0, 1, 1], [1, 3, 1], [2, 4, 1]],
    [[0, 1, 0], [1, 2, 1], [2, 2, 2], [3, 3, 2]],
    [[0, 1, 0], [1, 3, 0], [2, 1, 1], [3, 4, 1]],
  ],
  veryFast: [
    [[0, 1, 1], [1, 3, 1], [2, 4, 1]],
    [[0, 1, 0], [1, 2, 1], [2, 2, 2], [3, 3, 2]],
    [[0, 1, 0], [1, 3, 0], [2, 1, 1], [3, 4, 1]],
  ],
};

function place(bridge: Bridge, moves: readonly Move[]) {
  for (const [piece, x, y, turns = 0] of moves) expect(bridge.place(piece, turns, { x, y })).toBe(true);
}

describe('rooftop bridges', () => {
  it('rotates a piece clockwise and keeps the preview aligned to its top-left bounds', () => {
    const horizontal = [{ x: 0, y: 0 }, { x: 1, y: 0 }];
    expect(rotate(horizontal, 1)).toEqual([{ x: 0, y: 0 }, { x: 0, y: 1 }]);
    expect(rotate(horizontal, 4)).toEqual(horizontal);
  });

  it('rejects overlaps, rooftop cells, and out-of-bounds placements without consuming a piece', () => {
    const bridge = new Bridge(puzzles[0], 'slow');
    expect(bridge.place(0, 0, { x: 5, y: 1 })).toBe(false);
    expect(bridge.place(0, 0, { x: -1, y: 1 })).toBe(false);
    place(bridge, [[0, 1, 1]]);
    expect(bridge.place(1, 0, { x: 2, y: 1 })).toBe(false);
    expect(bridge.place(0, 0, { x: 3, y: 1 })).toBe(false);
    expect(bridge.placements).toHaveLength(1);
    place(bridge, [[1, 3, 1]]);
    expect(bridge.route().complete).toBe(true);
    expect(bridge.undo()?.piece).toBe(1);
    expect(bridge.route()).toEqual({ complete: false, cells: [{ x: 0, y: 1 }, { x: 1, y: 1 }, { x: 2, y: 1 }] });
    place(bridge, [[1, 3, 1]]);
  });

  it('keeps a disconnected island out of the route and marks where the kitten can reach', () => {
    const bridge = new Bridge(puzzles[0], 'slow');
    place(bridge, [[1, 3, 1]]);
    expect(bridge.route()).toEqual({ complete: false, cells: [puzzles[0].start] });
  });

  it('blocks the garden and accepts different legal routes around it', () => {
    const top = new Bridge(puzzles[2], 'fast');
    expect(top.place(0, 0, { x: 2, y: 1 })).toBe(false);
    place(top, solutions.fast[2]);
    const bottom = new Bridge(puzzles[2], 'fast');
    place(bottom, [[0, 1, 2], [1, 3, 2], [2, 1, 1], [3, 4, 1]]);
    expect(top.route().complete).toBe(true);
    expect(bottom.route().complete).toBe(true);
    expect(top.route().cells).not.toEqual(bottom.route().cells);
  });

  for (const [difficulty, routes] of Object.entries(solutions)) {
    it(`has legal solutions for all three puzzles at ${difficulty}`, () => {
      for (const [index, moves] of routes.entries()) {
        const bridge = new Bridge(puzzles[index], difficulty as Speed);
        place(bridge, moves);
        const { cells, complete } = bridge.route();
        expect(complete).toBe(true);
        expect(cells[0]).toEqual(bridge.puzzle.start);
        expect(cells.at(-1)).toEqual(bridge.puzzle.finish);
        for (const [i, cell] of cells.slice(1).entries()) expect(distance(cells[i], cell)).toBe(1);
      }
    });
  }
});

function distance(a: Cell, b: Cell) { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y); }
