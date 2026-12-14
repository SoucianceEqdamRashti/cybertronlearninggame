import { expect, it } from 'vitest';
import { selectExercise } from '../src/alphabet-hunt';
import { createRound, directions, move, offsets, type Round } from '../src/maze';
import { Motion, contact, chooseRoute, validMotion } from '../src/movement';
import { worldIds } from '../src/worlds';

function game(arcade = false) {
  let round = createRound(0, selectExercise('en-GB', 0), arcade ? 'arcade' : 'relaxed');
  const motion = new Motion(round);
  const advance = (ms: number) => motion.advance(ms, () => round, direction => {
    round = move(round, direction);
  }, () => { throw Error('unexpected contact'); });
  return { motion, advance };
}

it('holds across frame boundaries, stops at walls and releases gently', () => {
  const { motion, advance } = game();
  motion.press('right');
  advance(120); advance(180);
  expect(motion.player).toEqual({ x: 3, y: 1 });
  advance(800);
  expect(motion.player).toEqual({ x: 5, y: 1 });
  motion.press('down');
  advance(40); motion.release('down'); advance(450);
  expect(motion.player).toEqual({ x: 5, y: 2 });
});

it('moves one tile on a quick Arcade press and stops after a hold is released', () => {
  const { motion, advance } = game(true);
  motion.press('right');
  motion.release('right');
  advance(240);
  expect(motion.player).toEqual({ x: 2, y: 1 });
  motion.press('right');
  advance(120);
  motion.release('right');
  advance(240);
  expect(motion.player).toEqual({ x: 4, y: 1 });
});

it.each(directions)('keeps quick consecutive %s taps distinct', direction => {
  let round: Round = {
    ...createRound(0, selectExercise('en-GB', 0)),
    grid: Array.from({ length: 7 }, () => '.......'),
    player: { x: 3, y: 3 },
    cubes: [],
  };
  const motion = new Motion(round);
  const { x, y } = offsets[direction];
  const advance = (ms: number) => motion.advance(ms, () => round, step => {
    round = move(round, step);
  }, () => { throw Error('unexpected contact'); });
  motion.press(direction);
  motion.release(direction);
  advance(40);
  motion.press(direction);
  motion.release(direction);
  advance(40);
  motion.press(direction);
  motion.release(direction);
  advance(450);
  expect(motion.player).toEqual({ x: 3 + x * 3, y: 3 + y * 3 });
});

it('skips a blocked queued tap and still takes the next valid step', () => {
  const { motion, advance } = game();
  motion.tap('right');
  motion.tap('down');
  motion.tap('right');
  advance(450);
  expect(motion.player).toEqual({ x: 3, y: 1 });
});

it('buffers an early Arcade turn while held and reverses mid-edge', () => {
  const { motion, advance } = game(true);
  motion.press('right'); advance(120);
  motion.tap('down'); advance(240);
  expect(motion.player).toEqual({ x: 5, y: 1.5 });
  motion.tap('up'); advance(20);
  expect(motion.player).toEqual({ x: 5, y: 1.25 });
  advance(20);
  expect(motion.player).toEqual({ x: 5, y: 1 });
});

it('detects overlap and crossing between samples', () => {
  const a = { x: 2, y: 3 }, b = { x: 3, y: 3 };
  expect(contact(a, a, a, a)).toBe(true);
  expect(contact(a, b, b, a)).toBe(true);
  expect(contact(a, a, b, b)).toBe(false);
});

it.each(worldIds)('routes through the old patrol lane and keeps moving around protected cells in %s', world => {
  const round = createRound(0, selectExercise('en-GB', 0), 'arcade', world);
  expect(chooseRoute(round, {x: 5, y: 3}, {x: 7, y: 3}, [])).toEqual({x: 6, y: 3});
  const motion = new Motion(round);
  const visited = motion.robots.map(() => new Set<string>());
  for (let i=0; i<100; i++) {
    motion.advance(300, () => round, () => {}, () => { throw Error('spawn'); });
    motion.robots.forEach((tile, index) => visited[index].add(JSON.stringify(tile)));
  }
  expect(visited.every(set => set.size > 20)).toBe(true);
});

it('preserves fractional motion through pause and different frame schedules', () => {
  const continuous = game(true);
  const split = game(true);
  continuous.motion.tap('down');
  split.motion.tap('down');
  continuous.advance(135);
  split.advance(37);
  const frozen = split.motion.checkpoint();
  split.motion.paused = true;
  split.advance(3000);
  expect(split.motion.checkpoint()).toEqual(frozen);
  split.motion.paused = false;
  for (const ms of [19, 51, 28]) split.advance(ms);
  expect(split.motion.player).toEqual(continuous.motion.player);
  expect(split.motion.robots).toEqual(continuous.motion.robots);
  expect(split.motion.checkpoint()).toEqual(continuous.motion.checkpoint());
});

it.each(worldIds)('escapes the upper-left passage in %s even with an unreachable goal', world => {
  const round = createRound(0, selectExercise('en-GB', 0), 'arcade', world);
  let tile = { x: 4, y: 1 };
  const out = { x: 5, y: 1 };
  expect(chooseRoute(round, tile, round.player, [out])).toEqual(tile);
  expect(chooseRoute(round, tile, round.player, [])).toEqual(out);
  const target = { x: 7, y: 3 };
  for (let i = 0; i < 5; i++) tile = chooseRoute(round, tile, target, []);
  expect(tile).toEqual(target);
});

it('pursues the current tile or intercepts ahead on the same corridor', () => {
  const round = { ...createRound(0, selectExercise('en-GB', 0), 'arcade'), player: { x: 5, y: 3 } };
  for (const index of [1, 2]) {
    const state = new Motion(round).checkpoint();
    state.grace = 0;
    state.enemies[index].from = state.enemies[index].to = { x: 6, y: 3 };
    const motion = new Motion(round, state);
    motion.tap('right');
    motion.advance(5, () => round, () => {}, () => {});
    expect(motion.checkpoint().enemies[index].to.x).toBe(index === 1 ? 5 : 7);
  }
});

it('protects initial overlap and grants fresh grace on contact', () => {
  const round = { ...createRound(0, selectExercise('en-GB', 0), 'arcade'), player: { x: 9, y: 3 } };
  const state = new Motion(round).checkpoint();
  expect(state.grace).toBe(1500);
  state.grace = 10;
  const motion = new Motion(round, state);
  let hits = 0;
  const tick = (ms: number) => motion.advance(ms, () => round, () => {}, () => hits++);
  tick(5);
  expect(hits).toBe(0);
  tick(5);
  expect(hits).toBe(1);
  expect(motion.checkpoint().grace).toBe(1800);
  tick(100);
  expect(hits).toBe(1);
});

it.each([['normal', 120, 0.6], ['fast', 40, 0.5], ['veryFast', 80, 0.5]] as const)(
  'paces pursuit at %s relative to player tile time', (speed, ms, fraction) => {
    const round = createRound(0, selectExercise('en-GB', 0), 'arcade', 'neon', speed);
    const motion = new Motion(round);
    const start = motion.robots[1];
    motion.advance(ms, () => round, () => {}, () => {});
    const end = motion.robots[1];
    motion.advance(5, () => round, () => {}, () => {});
    const saved = motion.checkpoint();
    expect(validMotion(round, saved)).toBe(true);
    expect(new Motion(round, saved).robots).toEqual(motion.robots);
    expect(Math.hypot(end.x - start.x, end.y - start.y)).toBeCloseTo(fraction, 5);
  });

it('keeps the last slow-speed step when 100 ms spans uneven frames', () => {
  const { motion, advance } = game(true);
  motion.tap('down');
  for (const ms of [2, 16, 16, 16, 16, 16, 16, 2]) advance(ms * 0.3);
  expect(motion.checkpoint().elapsed).toBe(30);
});
