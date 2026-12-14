import { directions, exitIsOpen, offsets, patrolTile, protectedTile, sameTile, type Direction, type Round, type Tile } from './maze';

export const speedFactors = { slow: 0.3, normal: 0.5, fast: 0.75, veryFast: 1 };
export type Speed = keyof typeof speedFactors;
export function parseSpeed(value: unknown): Speed {
  return typeof value === 'string' && Object.hasOwn(speedFactors, value) ? value as Speed : 'normal';
}

// Milliseconds per tile, in sprite order. Larger values give children more time.
export const robotTiming = { patrol: 380, pursuit: 300, intercept: 340 };
function durations(timing: typeof robotTiming) {
  return [timing.patrol, timing.pursuit, timing.intercept];
}
const playerTiming = { relaxed: 150, arcade: 80 };
const opposite: Record<Direction, Direction> = { up: 'down', down: 'up', left: 'right', right: 'left' };
function patrolWaypoints(round: Round) {
  const x = round.grid[0].length - 2;
  const y = round.grid.length - 2;
  return [{ x, y: 1 }, { x, y: y - 1 }, { x: 3, y: y === 12 ? y - 1 : y }, { x: 5, y: 3 }];
}
// Substeps bound collision checks and let a frame span multiple tile centers.
const stepMs = 5;

function neighbor(tile: Tile, direction: Direction): Tile {
  const offset = offsets[direction];
  return { x: tile.x + offset.x, y: tile.y + offset.y };
}

function open(round: Round, tile: Tile) {
  return round.grid[tile.y]?.[tile.x] === '.'
    && (!round.exercise.lesson || exitIsOpen(round) || !sameTile(tile, round.gate));
}

export function chooseRoute(round: Round, from: Tile, target: Tile, occupied: Tile[], last?: Tile): Tile {
  const width = round.grid[0].length;
  const queue = [{ tile: from, first: from }];
  const seen = new Set([from.y * width + from.x]);
  let reverse: Tile | undefined;
  for (const { tile, first } of queue) {
    if (sameTile(tile, target) && tile !== from) return first;
    for (const direction of directions) {
      const next = neighbor(tile, direction);
      const key = next.y * width + next.x;
      if (!open(round, next) || protectedTile(next) || seen.has(key)) continue;
      if (tile === from) {
        if (occupied.some(other => sameTile(next, other))) continue;
        if (last && sameTile(next, last) && !sameTile(next, target)) {
          reverse = next;
          continue;
        }
      }
      seen.add(key);
      queue.push({ tile: next, first: tile === from ? next : first });
    }
  }
  if (reverse && !protectedTile(target) && !sameTile(target, from)) {
    return chooseRoute(round, from, target, occupied);
  }
  // The farthest reachable cell gives a way out of a disconnected or blocked pocket.
  return queue.length > 1 ? queue[queue.length - 1].first : reverse ?? from;
}

export function contact(a: Tile, b: Tile, c: Tile, d: Tile) {
  const x = a.x - c.x, y = a.y - c.y;
  const dx = b.x - d.x - x, dy = b.y - d.y - y;
  const length = dx * dx + dy * dy;
  const time = length ? Math.max(0, Math.min(1, -(x * dx + y * dy) / length)) : 0;
  return Math.hypot(x + time * dx, y + time * dy) < 0.57;
}

function interpolate(a: Tile, b: Tile, fraction: number): Tile {
  return { x: a.x + (b.x - a.x) * fraction, y: a.y + (b.y - a.y) * fraction };
}

type Robot = { from: Tile; to: Tile; last?: Tile; elapsed: number; waypoint: number };
export type MotionSave = {
  direction?: Direction; turn?: Direction; edge?: Direction; elapsed: number; reversing: boolean;
  enemies: Robot[]; grace: number;
};

export function validMotion(round: Round, state: MotionSave): boolean {
  const valid = (tile: Tile) => tile && Number.isInteger(tile.x) && Number.isInteger(tile.y) && open(round, tile);
  const duration = round.patrolStep === null ? playerTiming.relaxed : playerTiming.arcade;
  return !!state && [state.direction, state.turn, state.edge].every(value => value === undefined || directions.includes(value))
    && typeof state.reversing === 'boolean' && Number.isInteger(state.elapsed) && state.elapsed >= 0
    && state.elapsed < duration && state.elapsed % stepMs === 0
    && (state.edge ? open(round, neighbor(round.player, state.edge)) : !state.elapsed && !state.reversing)
    && Number.isInteger(state.grace) && state.grace >= 0 && state.grace <= 1800
    && Array.isArray(state.enemies) && state.enemies.length === (round.patrolStep === null ? 0 : 3)
    && state.enemies.every((robot, i) => robot && valid(robot.from) && valid(robot.to)
      && !protectedTile(robot.from) && !protectedTile(robot.to) && (!robot.last || valid(robot.last))
      && Math.abs(robot.from.x - robot.to.x) + Math.abs(robot.from.y - robot.to.y) <= 1
      && Number.isFinite(robot.elapsed) && robot.elapsed >= 0 && robot.elapsed < durations(robotTiming)[i]
      && Number.isInteger(robot.waypoint) && !!patrolWaypoints(round)[robot.waypoint]);
}

export class Motion {
  private held?: Direction;
  private readonly pendingTurns: Direction[] = [];
  private remainder = 0;
  private readonly duration: number;
  private readonly robotDurations: number[];
  private readonly waypoints: Tile[];
  private readonly state: MotionSave;
  player: Tile;
  robots: Tile[];
  paused = false;

  constructor(private round: Round, saved?: MotionSave, timing = robotTiming) {
    this.robotDurations = durations(timing);
    this.waypoints = patrolWaypoints(round);
    this.duration = round.patrolStep === null ? playerTiming.relaxed : playerTiming.arcade;
    const patrol = patrolTile(round);
    const starts = patrol ? [patrol, ...round.hunters] : [];
    this.state = saved ? structuredClone(saved) : {
      elapsed: 0, reversing: false, grace: 1500,
      enemies: starts.map((from, waypoint) => ({ from, to: from, elapsed: 0, waypoint })),
    };
    this.player = this.playerPosition(round);
    this.robots = this.state.enemies.map((robot, i) => interpolate(robot.from, robot.to, robot.elapsed / this.robotDurations[i]));
  }

  get moving() { return !!this.state.edge; }
  get facing() { return this.state.direction; }
  checkpoint() { return structuredClone(this.state); }
  private clearTurns() {
    this.state.turn = undefined;
    this.pendingTurns.length = 0;
  }
  clear() { this.releaseHold(); this.state.direction = undefined; }
  releaseHold() { this.held = undefined; this.clearTurns(); }
  press(direction: Direction) {
    this.held = direction;
    this.tap(direction);
  }
  release(direction: Direction) { if (this.held === direction) this.held = undefined; }

  tap(direction: Direction) {
    const s = this.state;
    if (s.edge && !s.elapsed && direction === opposite[s.edge]) {
      s.edge = undefined;
      s.direction = undefined;
    }
    if (!s.edge && open(this.round, neighbor(this.round.player, direction))) {
      s.edge = s.direction = direction;
      this.clearTurns();
    } else if (s.edge && (direction === opposite[s.edge] || (s.reversing && direction === s.edge))) {
      s.reversing = direction !== s.edge;
      s.direction = direction;
      this.clearTurns();
    } else if (s.edge) {
      if (!s.turn) s.turn = direction;
      // Keep several fast taps without leaving a long movement queue after a burst of input.
      else if (this.pendingTurns.length < 3) this.pendingTurns.push(direction);
    }
  }

  private playerPosition(round: Round) {
    const { edge, elapsed } = this.state;
    return edge ? interpolate(round.player, neighbor(round.player, edge), elapsed / this.duration) : round.player;
  }

  private walk(round: Round, arrive: (direction: Direction) => void) {
    const s = this.state;
    if (!s.edge) {
      const canContinue = this.held && open(round, neighbor(round.player, this.held));
      while (s.turn && !canContinue && !open(round, neighbor(round.player, s.turn))) {
        s.turn = this.pendingTurns.shift();
      }
      const wanted = s.turn ?? this.held;
      if (wanted && open(round, neighbor(round.player, wanted))) {
        s.edge = wanted;
        s.turn = this.pendingTurns.shift();
      } else if (canContinue) {
        s.edge = this.held;
      } else {
        this.clearTurns();
        return;
      }
      s.direction = s.edge;
    }
    s.elapsed += s.reversing ? -stepMs : stepMs;
    if (s.elapsed <= 0 || s.elapsed >= this.duration) {
      const arrival = s.reversing ? undefined : s.edge;
      s.elapsed = 0;
      s.edge = undefined;
      s.reversing = false;
      if (arrival) arrive(arrival);
    }
  }

  private route(round: Round, robot: Robot, index: number) {
    const s = this.state;
    const occupied = s.enemies.filter(other => other !== robot).flatMap(other => [other.from, other.to]);
    if (sameTile(robot.from, this.waypoints[robot.waypoint])) robot.waypoint = (robot.waypoint + 1) % this.waypoints.length;
    let target = this.waypoints[robot.waypoint];
    if (index && !protectedTile(this.player) && !s.grace) {
      target = round.player;
      if (index === 2 && s.direction) {
        let heading = s.direction;
        for (let look = 0; look < 4; look++) {
          if (s.turn && open(round, neighbor(target, s.turn))) heading = s.turn;
          const next = neighbor(target, heading);
          if (!open(round, next)) break;
          target = next;
        }
      }
    }
    return chooseRoute(round, robot.from, target, occupied, robot.last);
  }

  advance(ms: number, current: () => Round, arrive: (direction: Direction) => void, bump: () => void) {
    if (this.paused) return;
    this.remainder += ms;
    // Scaled frame times can sum to just below a whole step (4.999999999999998 ms).
    const roundingToleranceMs = 1e-9;
    while (this.remainder + roundingToleranceMs >= stepMs) {
      this.remainder -= stepMs;
      const before = current();
      if (before.status === 'complete') break;
      const oldPlayer = this.player;
      this.walk(before, arrive);
      const round = this.round = current();
      this.player = this.playerPosition(round);
      if (round.status === 'complete' || (round !== before && round.status === 'restarted')) break;
      const state = this.state;
      state.grace = Math.max(0, state.grace - stepMs);
      let hit = false;
      state.enemies.forEach((robot, i) => {
        if (sameTile(robot.from, robot.to)) robot.to = this.route(round, robot, i);
        if (sameTile(robot.from, robot.to)) {
          if (!state.grace && !protectedTile(this.player) && contact(oldPlayer, this.player, robot.from, robot.from)) hit = true;
          return;
        }
        const duration = this.robotDurations[i];
        // Keep elapsed in the original robot's clock so existing mid-tile saves still interpolate.
        const level = round.difficulty;
        const rate = level === 'fast' ? duration / this.duration
          : level === 'veryFast' ? duration / (2 * this.duration) : level ? 1.5 : 1;
        robot.elapsed += stepMs * rate;
        const old = this.robots[i];
        const position = interpolate(robot.from, robot.to, Math.min(1, robot.elapsed / duration));
        this.robots[i] = position;
        if (!state.grace && !protectedTile(this.player) && contact(oldPlayer, this.player, old, position)) hit = true;
        if (robot.elapsed >= duration) {
          robot.last = robot.from;
          robot.from = robot.to;
          robot.elapsed -= duration;
        }
      });
      if (hit) {
        this.clear();
        state.edge = undefined;
        state.elapsed = 0;
        state.reversing = false;
        state.grace = 1800;
        bump();
        this.round = current();
        this.player = this.round.player;
      }
    }
  }
}
