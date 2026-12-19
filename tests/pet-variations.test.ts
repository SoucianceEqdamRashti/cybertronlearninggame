import { describe, expect, it } from 'vitest';
import { Bridge, cellKey, puzzles } from '../src/pet-rescue/bridge';
import { puzzleLayouts, puzzlesFor } from '../src/pet-rescue/catalog';
import type { Speed } from '../src/movement';

const counts = { slow: 10, normal: 15, fast: 20, veryFast: 30 };

describe('rooftop variations', () => {
  for (const [difficulty, added] of Object.entries(counts) as [Speed, number][]) {
    it(`adds ${added} solvable puzzles to ${difficulty}`, () => {
      const levels = puzzlesFor(difficulty);
      expect(levels.slice(0, 3)).toEqual(puzzles);
      expect(levels).toHaveLength(3 + added);
      expect(puzzleLayouts[difficulty]).toHaveLength(added);
      for (const [index, layout] of puzzleLayouts[difficulty].entries()) {
        const bridge = new Bridge(levels[index + 3], difficulty);
        const rows = layout.split('/');
        expect(rows.map(row => row.length)).toEqual([6, 6, 6, 6]);
        for (const row of rows) expect(row).toMatch(/^[#.GSFa-f]+$/);
        expect(layout.match(/S/g)).toHaveLength(1);
        expect(layout.match(/F/g)).toHaveLength(1);
        expect(bridge.puzzle.start.x).toBe(0);
        expect(bridge.puzzle.finish.x).toBe(5);
        const solution = new Map<string, { x: number; y: number }[]>();
        rows.forEach((row, y) => [...row].forEach((marker, x) => {
          if (!/[a-f]/.test(marker)) return;
          const cells = solution.get(marker) ?? [];
          cells.push({ x, y });
          solution.set(marker, cells);
        }));
        const labels = [...solution.keys()].sort();
        expect(bridge.pieces).toHaveLength(labels.length);
        for (const [piece, label] of labels.entries()) {
          const cells = solution.get(label)!;
          const origin = { x: Math.min(...cells.map(cell => cell.x)), y: Math.min(...cells.map(cell => cell.y)) };
          const footprint = cells.map(cellKey).sort().join(';');
          const turn = [0, 1, 2, 3].find(turn => {
            const preview = bridge.preview(piece, turn, origin);
            return preview.valid && preview.cells.map(cellKey).sort().join(';') === footprint;
          });
          expect(turn, `${difficulty} variation ${index + 1}, piece ${label}`).toBeDefined();
          expect(bridge.place(piece, turn!, origin)).toBe(true);
        }
        expect(bridge.route().complete, `${difficulty} variation ${index + 1}`).toBe(true);
      }
    });
  }

  it('uses 75 different build areas and landing locations, even after reflection', () => {
    const signatures = Object.values(puzzleLayouts).flatMap(layouts => layouts.map(layout => {
      const rows = layout.replace(/[a-f]/g, '.').replaceAll('G', '#').split('/');
      const flipped = rows.map(row => [...row].reverse().join('').replace(/[SF]/g, cell => cell === 'S' ? 'F' : 'S'));
      return [rows, [...rows].reverse(), flipped, [...flipped].reverse()].map(board => board.join('/')).sort()[0];
    }));
    expect(new Set(signatures).size).toBe(75);
  });
});
