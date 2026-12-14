import { describe, expect, it } from 'vitest';
import { selectExercise } from '../src/alphabet-hunt';
import { createRound, directions, exitTile, move, type Tile } from '../src/maze';
import { worldIds, worlds } from '../src/worlds';

const firstExercise = selectExercise('en-GB', 0);

describe('Alphabet Hunt', () => {
  it('keeps the player on the same tile when a turn is blocked', () => {
    const round = createRound(0, firstExercise);
    expect(move(round, 'up')).toBe(round);
    expect(move(round, 'right').player).toEqual({ x: 2, y: 1 });
  });

  it.each(['en-GB', 'sv-SE'] as const)('places reachable cubes for %s and reproduces seeded rounds', language => {
    const positions = new Set<string>();
    for (let seed = 0; seed < 100; seed += 1) {
      const exercise = selectExercise(language, seed);
      const round = createRound(seed, exercise);
      expect(createRound(seed, exercise)).toEqual(round);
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
      expect(round.cubes.filter(cube => cube.letter === exercise.letter)).toHaveLength(1);
      expect(new Set(cubePositions).size).toBe(round.cubes.length);
      expect(cubePositions).not.toContain(tileKey(round.player));
      expect(cubePositions.every(key => reachable.has(key))).toBe(true);
      positions.add(cubePositions.join(','));
    }

    expect(positions.size).toBeGreaterThan(1);
  });

  it('clears the round exactly once after collecting the target', () => {
    const round = createRound(0, firstExercise);
    const tile = { x: 2, y: 1 };
    const nearAnswer = { ...round, cubes: [{ tile, letter: round.exercise.letter }] };
    const complete = move(nearAnswer, 'right');

    expect(complete.status).toBe('complete');
    expect(complete.cubes).toEqual([]);
    expect(move(complete, 'left')).toBe(complete);
  });

  it('moves the target when the player starts the next seeded round', () => {
    const first = createRound(0, firstExercise);
    const next = createRound(1, selectExercise('en-GB', 1));

    expect(next.cubes.find(cube => cube.letter === next.exercise.letter)?.tile)
      .not.toEqual(first.cubes.find(cube => cube.letter === first.exercise.letter)?.tile);
  });

  it('keeps a wrong answer available and lets the player continue', () => {
    const round = createRound(0, firstExercise);
    const wrong = { ...round, cubes: [{ tile: { x: 2, y: 1 }, letter: 'Z' }] };
    const missed = move(wrong, 'right');

    expect(missed.status).toBe('retry');
    expect(missed.cubes).toEqual(wrong.cubes);
    expect(move(missed, 'left').status).toBe('playing');
  });

  it('keeps practice going beyond four misses in Relaxed', () => {
    const start = createRound(0, firstExercise);
    let round = move(move(start, 'down'), 'down');
    for (let step = 0; step < 5; step += 1) round = move(round, 'right');

    for (let count = 1; count <= 4; count += 1) {
      const missed = move(round, 'right');
      expect(missed).toMatchObject({ status: 'retry', wrongPickups: count, player: { x: 7, y: 3 } });
      expect(missed.exercise).toBe(start.exercise);
      expect(missed.cubes).toEqual(start.cubes);
      round = move(missed, 'left');
      expect(round.wrongPickups).toBe(count);
    }

    expect(move(round, 'right')).toMatchObject({ wrongPickups: 5, status: 'retry' });
  });

  it.each(worldIds)('has a connected 19 by 14 district with routes east and south in %s', world => {
    const grid = worlds[world].grid;
    expect(grid).toHaveLength(14);
    expect(grid.every(row => row.length === 19)).toBe(true);
    const round = createRound(0, firstExercise, 'relaxed', world);
    const pending = [round.player];
    const reached = new Set([tileKey(round.player)]);
    for (const tile of pending) {
      for (const direction of directions) {
        const next = move({ ...round, player: tile, cubes: [] }, direction).player;
        if (reached.has(tileKey(next))) continue;
        reached.add(tileKey(next));
        pending.push(next);
      }
    }
    expect(reached.size).toBe(grid.join('').replaceAll('#', '').length);
    expect(reached.has(tileKey(exitTile))).toBe(true);
    expect(reached.has('17,1')).toBe(true);
    expect(reached.has('1,12')).toBe(true);
  });

  it('keeps the Arcade reset after five misses', () => {
    const start = createRound(0, firstExercise, 'arcade');
    const before = { ...start, player: { x: 6, y: 3 }, wrongPickups: 4 };
    expect(move(before, 'right')).toEqual({ ...start, status: 'restarted' });
  });
});

function tileKey(tile: Tile): string {
  return `${tile.x},${tile.y}`;
}

it.each(worldIds)('keeps the compact and expanded boards playable in %s', world => {
  const stages = [firstExercise];
  const exercise = { ...firstExercise, lesson: { id: 'test', prompt: '', steps: stages } };
  for (const [speed, width, height] of [['slow', 13, 9], ['normal', 15, 11], ['fast', 17, 13], ['veryFast', 19, 14]] as const) {
    const round = createRound(0, exercise, speed === 'slow' ? 'relaxed' : 'arcade', world, speed);
    expect(round.grid).toHaveLength(height);
    expect(round.grid.every(row => row.length === width)).toBe(true);
    expect(round.grid[round.gate.y][round.gate.x]).toBe('.');
    const open = { ...round, stage: 1, cubes: [] };
    const pending = [open.player];
    const reached = new Set([tileKey(open.player)]);
    for (const tile of pending) {
      for (const direction of directions) {
        const next = move({ ...open, player: tile }, direction).player;
        if (reached.has(tileKey(next))) continue;
        reached.add(tileKey(next));
        pending.push(next);
      }
    }
    expect(reached.has(tileKey(round.gate))).toBe(true);
    expect([...round.cubes.map(cube => cube.tile), ...round.hunters].every(tile => reached.has(tileKey(tile)))).toBe(true);
  }
});
