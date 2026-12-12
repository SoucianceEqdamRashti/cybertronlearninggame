import { describe, expect, it } from 'vitest';
import { createRound, directions, move, type Tile } from '../src/maze';

describe('Alphabet Hunt', () => {
  it('keeps the player on the same tile when a turn is blocked', () => {
    const round = createRound(8);
    expect(move(round, 'up')).toBe(round);
    expect(move(round, 'right').player).toEqual({ x: 2, y: 1 });
  });

  it('places reachable cubes and produces the same round for the same seed', () => {
    const positions = new Set<string>();
    for (let seed = 0; seed < 100; seed += 1) {
      const round = createRound(seed);
      expect(createRound(seed)).toEqual(round);
      const reachable = new Set<string>();
      const pending: Tile[] = [round.player];

      for (const tile of pending) {
        const key = tileKey(tile);
        if (reachable.has(key)) continue;
        reachable.add(key);
        for (const direction of directions) {
          const next = move({ ...round, player: tile, cubes: [] }, direction);
          if (!reachable.has(tileKey(next.player))) pending.push(next.player);
        }
      }

      const cubePositions = round.cubes.map(cube => tileKey(cube.tile));
      expect(new Set(cubePositions).size).toBe(round.cubes.length);
      expect(cubePositions).not.toContain(tileKey(round.player));
      expect(cubePositions.every(key => reachable.has(key))).toBe(true);
      positions.add(cubePositions.join(','));
    }

    expect(positions.size).toBeGreaterThan(1);
  });

  it('clears the round exactly once after collecting the target', () => {
    const round = createRound(8);
    const tile = { x: 2, y: 1 };
    const nearAnswer = { ...round, cubes: [{ tile, letter: round.target }] };
    const complete = move(nearAnswer, 'right');

    expect(complete.status).toBe('complete');
    expect(complete.cubes).toEqual([]);
    expect(move(complete, 'left')).toBe(complete);
  });

  it('moves the target when the player starts the next seeded round', () => {
    const first = createRound(8);
    const next = createRound(9);

    expect(next.cubes.find(cube => cube.letter === next.target)?.tile)
      .not.toEqual(first.cubes.find(cube => cube.letter === first.target)?.tile);
  });

  it('keeps a wrong answer available and lets the player continue', () => {
    const round = createRound(8);
    const wrong = { ...round, cubes: [{ tile: { x: 2, y: 1 }, letter: 'Z' }] };
    const missed = move(wrong, 'right');

    expect(missed.status).toBe('retry');
    expect(missed.cubes).toEqual(wrong.cubes);
    expect(move(missed, 'left').status).toBe('playing');
  });
});

function tileKey(tile: Tile): string {
  return `${tile.x},${tile.y}`;
}
