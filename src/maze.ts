import type { Exercise } from './alphabet-hunt';
import { worlds, type WorldId } from './worlds';

export const maze = worlds.neon.grid;

export type Tile = Readonly<{ x: number; y: number }>;
export const directions = ['up', 'left', 'down', 'right'] as const;
export type Direction = (typeof directions)[number];
export type PlayStyle = 'relaxed' | 'arcade';
type Cube = Readonly<{ tile: Tile; letter: string }>;

export const wrongPickupThresholds = { replay: 2, highlight: 4, restart: 5 } as const;
export const patrolStepMs = 650;

type Round = Readonly<{
  seed: number;
  world: WorldId;
  stage: number;
  player: Tile;
  exercise: Exercise;
  cubes: readonly Cube[];
  patrolStep: number | null;
  hunters: readonly Tile[];
  wrongPickups: number;
  status: 'playing' | 'retry' | 'bumped' | 'restarted' | 'stage' | 'exit' | 'complete';
}>;

export type RoundCheckpoint = Pick<Round, 'player' | 'patrolStep' | 'wrongPickups' | 'status' | 'stage'> & {
  hunters?: readonly Tile[];
};

const offsets: Record<Direction, Tile> = {
  up: { x: 0, y: -1 },
  left: { x: -1, y: 0 },
  down: { x: 0, y: 1 },
  right: { x: 1, y: 0 },
};

const spawn = { x: 1, y: 1 };
const oldExit = { x: 10, y: 6 };
export const exitTile = { x: 17, y: 12 };
const patrolRoute = [9, 8, 7, 6, 5, 6, 7, 8].map(x => ({ x, y: 3 }));
const hunterSpawns = [{ x: 17, y: 5 }, { x: 9, y: 12 }];
const answerTiles = [
  { x: 5, y: 1 }, { x: 11, y: 1 }, { x: 7, y: 3 }, { x: 3, y: 3 },
  { x: 1, y: 5 }, { x: 11, y: 5 }, { x: 3, y: 7 }, { x: 9, y: 7 },
];

function safeRoute(world: WorldId, from: Tile, target: Tile, distractors: readonly Tile[]): boolean {
  const pending = [from];
  const seen = new Set<number>();
  for (const tile of pending) {
    if (sameTile(tile, target)) return true;
    const key = tile.y * 13 + tile.x;
    if (seen.has(key)) continue;
    seen.add(key);
    for (const { x, y } of Object.values(offsets)) {
      const step = { x: tile.x + x, y: tile.y + y };
      if (worlds[world].core[step.y]?.[step.x] === '.' && !sameTile(step, oldExit)
        && !distractors.some(blocked => sameTile(blocked, step))) pending.push(step);
    }
  }
  return false;
}

function cubesFor(seed: number, exercise: Exercise, stage: number, world: WorldId): Cube[] {
  const task = exercise.lesson ? exercise.lesson.steps[stage] : exercise;
  if (!task) return [];
  let state = (seed + stage) >>> 0;
  const availableTiles = [...answerTiles];
  let origin = spawn;
  if (stage > 0) {
    const previous = exercise.lesson?.steps[stage - 1];
    const lastAnswer = cubesFor(seed, exercise, stage - 1, world).find(cube => cube.letter === previous?.letter);
    if (lastAnswer) {
      origin = lastAnswer.tile;
      availableTiles.splice(availableTiles.findIndex(tile => sameTile(tile, lastAnswer.tile)), 1);
    }
  }
  const assigned: Cube[] = [];
  const target = availableTiles[(((seed + stage) >>> 0) + 1) % availableTiles.length];
  const choices = exercise.lesson ? [task.letter, ...task.choices.filter(letter => letter !== task.letter)] : task.choices;
  return choices.map(letter => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    let index = letter === task.letter
      ? (((seed + stage) >>> 0) + 1) % availableTiles.length
      : Math.floor((state / 2 ** 32) * availableTiles.length);
    if (exercise.lesson && letter !== task.letter) {
      const blocked = assigned.filter(cube => cube.letter !== task.letter).map(cube => cube.tile);
      const safe = (tile: Tile) => {
        const obstacles = [...blocked, tile];
        return safeRoute(world, origin, target, obstacles) && safeRoute(world, spawn, target, obstacles);
      };
      let found = false;
      for (let offset = 0; offset < availableTiles.length; offset += 1) {
        const candidate = (index + offset) % availableTiles.length;
        if (safe(availableTiles[candidate])) {
          index = candidate;
          found = true;
          break;
        }
      }
      if (!found) {
        const extra = worlds[world].core.flatMap((row, y) => [...row].flatMap((cell, x) => cell === '.' ? [{ x, y }] : []))
          .find(tile => !sameTile(tile, origin) && !sameTile(tile, spawn) && !sameTile(tile, oldExit)
            && !assigned.some(cube => sameTile(cube.tile, tile)) && safe(tile));
        if (!extra) throw new Error(`No legal cube placement in ${world} for seed ${seed}, stage ${stage}`);
        const cube = { tile: extra, letter };
        assigned.push(cube);
        return cube;
      }
    }
    const [tile] = availableTiles.splice(index, 1);
    const cube = { tile, letter };
    assigned.push(cube);
    return cube;
  });
}

export function createRound(seed: number, exercise: Exercise, playStyle: PlayStyle = 'relaxed', world: WorldId = 'neon'): Round {
  return {
    seed, exercise, world, player: spawn, stage: 0, cubes: cubesFor(seed, exercise, 0, world),
    patrolStep: playStyle === 'arcade' ? 0 : null, hunters: playStyle === 'arcade' ? hunterSpawns : [],
    wrongPickups: 0, status: 'playing',
  };
}

export function exitIsOpen(round: Round): boolean {
  return Boolean(round.exercise.lesson && round.stage === round.exercise.lesson.steps.length);
}

function sameTile(first: Tile, second: Tile): boolean {
  return first.x === second.x && first.y === second.y;
}

export function roundAnswer(round: Round): string {
  return round.exercise.lesson?.steps[round.stage]?.letter ?? round.exercise.letter;
}

export function patrolTile(round: Round): Tile | undefined {
  return round.patrolStep === null ? undefined : patrolRoute[round.patrolStep];
}

export function restoreRound(initial: Round, checkpoint: RoundCheckpoint): Round | undefined {
  const { patrolStep, status, wrongPickups, stage, hunters = initial.hunters } = checkpoint;
  const player = checkpoint.hunters === undefined && status === 'complete' && initial.exercise.lesson && sameTile(checkpoint.player, oldExit)
    ? exitTile : checkpoint.player;
  if (worlds[initial.world].grid[player.y]?.[player.x] !== '.' || wrongPickups >= wrongPickupThresholds.restart) return;
  if (initial.patrolStep === null ? patrolStep !== null : patrolStep === null || !patrolRoute[patrolStep]) return;
  if (stage > (initial.exercise.lesson?.steps.length ?? 0)) return;
  if (hunters.length !== initial.hunters.length || hunters.some((tile, index) => !hunterCanEnter({ ...initial, stage }, tile)
    || hunters.slice(0, index).some(other => sameTile(tile, other)))) return;

  const saved = { ...initial, ...checkpoint, player, hunters, cubes: cubesFor(initial.seed, initial.exercise, stage, initial.world) };
  const cube = saved.cubes.find(({ tile }) => sameTile(tile, player));
  const atSpawn = sameTile(player, spawn);
  const open = exitIsOpen(saved);
  if (initial.exercise.lesson && (status === 'complete' || sameTile(player, exitTile))) {
    return open && status === 'complete' && sameTile(player, exitTile) ? saved : undefined;
  }
  if (status === 'complete') {
    return cube?.letter === initial.exercise.letter
      ? { ...saved, cubes: saved.cubes.filter(candidate => candidate !== cube) }
      : undefined;
  }
  if (status === 'exit' && !open) return;
  if (status === 'stage' && (stage === 0 || open)) return;
  if (hitsPatrol(saved, player)) return;
  if (status === 'bumped' && (!atSpawn || patrolStep === null)) return;
  if (status === 'restarted' && (!atSpawn || wrongPickups !== 0)) return;
  if (status === 'retry') {
    if (wrongPickups === 0 || (cube ? cube.letter === roundAnswer(saved) : !atSpawn || patrolStep === null)) return;
  } else if (cube && status !== 'stage') return;
  return saved;
}

function hitsPatrol(round: Round, player: Tile): boolean {
  const patrol = patrolTile(round);
  return Boolean(patrol && sameTile(patrol, player)) || round.hunters.some(tile => sameTile(tile, player));
}

function safeFromHunters(tile: Tile): boolean {
  return tile.x + tile.y <= 4;
}

function hunterCanEnter(round: Round, tile: Tile): boolean {
  return worlds[round.world].grid[tile.y]?.[tile.x] === '.' && !safeFromHunters(tile)
    && !patrolRoute.some(patrol => sameTile(patrol, tile))
    && (!round.exercise.lesson || exitIsOpen(round) || !sameTile(tile, exitTile));
}

function chase(round: Round, from: Tile, occupied: readonly Tile[]): Tile {
  if (safeFromHunters(round.player)) return from;
  const distance = (tile: Tile) => Math.abs(round.player.x - tile.x) + Math.abs(round.player.y - tile.y);
  const pending = [{ tile: from, first: from }];
  const seen = new Set([`${from.x},${from.y}`]);
  let best = pending[0];
  for (const candidate of pending) {
    if (sameTile(candidate.tile, round.player)) return candidate.first;
    if (distance(candidate.tile) < distance(best.tile)) best = candidate;
    for (const offset of Object.values(offsets)) {
      const tile = { x: candidate.tile.x + offset.x, y: candidate.tile.y + offset.y };
      const key = `${tile.x},${tile.y}`;
      if (seen.has(key) || !hunterCanEnter(round, tile) || occupied.some(other => sameTile(other, tile))) continue;
      seen.add(key);
      pending.push({ tile, first: sameTile(candidate.tile, from) ? tile : candidate.first });
    }
  }
  return best.first;
}

export function advancePatrol(round: Round): Round {
  if (round.patrolStep === null || round.status === 'complete') return round;
  const hunters = [...round.hunters];
  hunters.forEach((hunter, index) => {
    hunters[index] = chase(round, hunter, hunters.filter((_tile, other) => index !== other));
  });
  const next = { ...round, hunters, patrolStep: (round.patrolStep + 1) % patrolRoute.length };
  return hitsPatrol(next, next.player) ? { ...next, player: spawn, status: 'bumped' } : next;
}

export function move(round: Round, direction: Direction): Round {
  if (round.status === 'complete') return round;
  const offset = offsets[direction];
  const player = { x: round.player.x + offset.x, y: round.player.y + offset.y };
  if (worlds[round.world].grid[player.y]?.[player.x] !== '.') return round;
  if (round.exercise.lesson && sameTile(player, exitTile)) {
    return exitIsOpen(round) ? { ...round, player, status: 'complete' } : round;
  }

  const cube = round.cubes.find(({ tile }) => tile.x === player.x && tile.y === player.y);
  if (!cube) {
    return hitsPatrol(round, player)
      ? { ...round, player: spawn, status: 'bumped' }
      : { ...round, player, status: exitIsOpen(round) ? 'exit' : 'playing' };
  }
  if (cube.letter !== roundAnswer(round)) {
    const wrongPickups = round.wrongPickups + 1;
    if (wrongPickups === wrongPickupThresholds.restart) {
      return { ...createRound(round.seed, round.exercise, round.patrolStep === null ? 'relaxed' : 'arcade', round.world), status: 'restarted' };
    }
    return { ...round, player: hitsPatrol(round, player) ? spawn : player, wrongPickups, status: 'retry' };
  }
  if (round.exercise.lesson) {
    const stage = round.stage + 1;
    const open = stage === round.exercise.lesson.steps.length;
    return {
      ...round, player: hitsPatrol(round, player) ? spawn : player,
      stage, cubes: cubesFor(round.seed, round.exercise, stage, round.world), status: open ? 'exit' : 'stage',
    };
  }
  return { ...round, player, status: 'complete', cubes: round.cubes.filter(candidate => candidate !== cube) };
}
