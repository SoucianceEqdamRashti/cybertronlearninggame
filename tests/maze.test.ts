import { describe, expect, it } from 'vitest';
import { selectExercise } from '../src/alphabet-hunt';
import { advancePatrol, createRound, directions, maze, move, patrolTile, type Tile } from '../src/maze';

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

  it('counts pickups through four misses, then restarts the same round on the fifth', () => {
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

    expect(move(round, 'right')).toEqual({ ...start, status: 'restarted' });
  });

  it('moves an Arcade player to spawn on contact without losing four wrong pickups', () => {
    const round = createRound(0, firstExercise, 'arcade');
    const besidePatrol = { ...round, player: { x: 8, y: 3 }, wrongPickups: 4 };

    expect(move(besidePatrol, 'right')).toMatchObject({
      status: 'bumped', player: round.player, wrongPickups: 4, exercise: firstExercise, cubes: round.cubes,
    });
  });

  it('only advances the patrol in Arcade and keeps its repeating route on open tiles', () => {
    const relaxed = createRound(0, firstExercise);
    expect(patrolTile(relaxed)).toBeUndefined();
    expect(advancePatrol(relaxed)).toBe(relaxed);

    const arcade = createRound(0, firstExercise, 'arcade');
    let round = arcade;
    for (const x of [9, 8, 7, 6, 5, 6, 7, 8]) {
      const tile = patrolTile(round);
      expect(tile).toEqual({ x, y: 3 });
      expect(maze[3][x]).toBe('.');
      round = advancePatrol(round);
    }
    expect(round).toEqual(arcade);
  });

  it('applies the next wrong pickup after a patrol bump as the fifth miss', () => {
    const start = createRound(0, firstExercise, 'arcade');
    const fourMisses = { ...start, player: { x: 7, y: 3 }, wrongPickups: 4 };
    const bumped = advancePatrol(advancePatrol(fourMisses));
    expect(bumped).toMatchObject({ status: 'bumped', player: start.player, wrongPickups: 4 });
    const besideWrongCube = { ...bumped, player: { x: 6, y: 3 } };
    expect(move(besideWrongCube, 'right')).toEqual({ ...start, status: 'restarted' });
  });

  it('counts a coincident wrong pickup once and lets a coincident correct pickup complete the round', () => {
    const wrong = createRound(0, firstExercise, 'arcade');
    const correct = createRound(1, selectExercise('en-GB', 1), 'arcade');
    const player = { x: 6, y: 3 };
    const onCube = (round: typeof wrong) => advancePatrol(advancePatrol({ ...round, player }));

    expect(move(onCube(wrong), 'right')).toMatchObject({ status: 'retry', player: wrong.player, wrongPickups: 1 });
    const complete = move(onCube(correct), 'right');
    expect(complete).toMatchObject({ status: 'complete', player: { x: 7, y: 3 }, wrongPickups: 0 });
    expect(advancePatrol(complete)).toBe(complete);
  });
});

function tileKey(tile: Tile): string {
  return `${tile.x},${tile.y}`;
}
