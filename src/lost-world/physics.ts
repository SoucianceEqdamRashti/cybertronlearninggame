import { requiredRescues, type Box, type Entity, type Level, type Point, type Power, type Surface } from './levels';
import { attackStep, canStomp, charging, isEnemy, pose, ramArmored, stopsPulse, supportLinks, takesTurn,
  type Attack, type HostilePulse } from './encounters';

export const stepSeconds = 1 / 60;
export const powerSeconds = { flight: 9, blaster: 32, boost: 26, shield: 24 };
export const actions = ['left', 'right', 'down', 'up', 'jump', 'shoot'] as const;
export type Action = typeof actions[number];
export type Input = ReadonlySet<Action>;
export type Cue = 'jump' | 'gem' | 'pulse' | 'transform' | 'discovery' | 'rescue' | 'failure' | 'victory' | 'hit' |
  'warning' | 'hostile' | 'stun' | 'deflect';
type Form = 'small' | 'charged' | 'duck' | 'ship';
type Robot = Point & {
  vx: number; vy: number; form: Form; facing: number; floor?: Surface; coyote: number; buffer: number;
  hurt: number; hearts: number; climbing: boolean;
};
type Pulse = Point & { vx: number; ttl: number };
export type Session = ReturnType<typeof startLevel>;
const sizes: Record<Form, [number, number]> = { small: [18, 30], charged: [25, 38], duck: [22, 16], ship: [32, 19] };

export function startLevel(level: Level) {
  return {
    level, time: level.seconds, elapsed: 0, status: 'playing' as 'playing' | 'timeout' | 'complete',
    robot: createRobot(level.spawn), previous: new Set<Action>(), energy: 0,
    power: null as Power | null, charge: 0, cooldown: 0, checkpoint: level.spawn,
    carried: new Set<string>(), disabled: new Map<string, number>(), rescued: new Map<string, number>(),
    secrets: new Set<string>(), pulses: [] as Pulse[], cues: [] as Cue[],
    creatures: level.entities.filter(isEnemy), attacks: new Map<string, Attack>(),
    wounds: new Set<string>(), hostile: [] as HostilePulse[],
    stuns: 0, warnings: 0, shotsFired: 0, squadPeak: 0, squadShots: 0, rushes: 0, relayBlocks: 0,
    message: '' as '' | 'rescue' | 'switch' | 'guardian' | 'checkpoint' | 'secret' | 'recover',
    feedback: 0, visited: new Set<Action>(), recoveries: 0, downtime: 0, transformedAt: -1, distance: 0,
  };
}

function createRobot(point: Point): Robot {
  return { ...point, vx: 0, vy: 0, form: 'small', facing: 1, coyote: 0, buffer: 0, hurt: 0, hearts: 2, climbing: false };
}

const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n));
const approach = (value: number, target: number, max: number) => value + clamp(target - value, -max, max);
export const overlap = (a: Box, b: Box) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

export function body(robot: Robot, form = robot.form): Box {
  const [w, h] = sizes[form];
  return { x: robot.x - w / 2, y: robot.y - h, w, h };
}

export function travelingSurface(surface: Surface, t: number): Surface {
  if (!surface.travel) return surface;
  const phase = (1 - Math.cos(t * Math.PI * 2 / (surface.period ?? 4))) / 2;
  return { ...surface, x: surface.x + surface.travel.x * phase, y: surface.y + surface.travel.y * phase };
}

export function entityBox(item: Entity, t: number): Box {
  if (isEnemy(item)) return pose(item, t);
  if (!item.range) return item;
  const p = t * (item.kind === 'hazard' ? 2 : 1.65);
  return { ...item, x: item.x + Math.sin(p) * item.range, y: item.y + (item.kind === 'drone' ? Math.cos(p * 1.2) * 19 : 0) };
}

export function blocks(game: Session, item: Entity) {
  return (item.kind === 'lock' || item.kind === 'barrier' || item.kind === 'guardian') &&
    !game.carried.has(item.id) && (!item.link || !game.carried.has(item.link));
}

export function countRescues(game: Session) {
  return requiredRescues(game.level).filter(item => game.rescued.has(item.id)).length;
}

function feedback(game: Session, message: Session['message']) {
  game.message = message;
  game.feedback = 2.8;
}

function recover(game: Session) {
  game.robot = createRobot(game.checkpoint);
  game.robot.hurt = 1.1;
  game.energy = Math.min(2, game.energy);
  game.power = null;
  game.charge = 0;
  game.pulses = [];
  game.hostile = [];
  game.attacks.clear();
  game.wounds.clear();
  for (const item of game.level.entities) {
    if (item.kind === 'capsule' || item.kind === 'repair' || isEnemy(item)) game.disabled.delete(item.id);
  }
  game.recoveries++;
  game.downtime = 0.65;
  feedback(game, 'recover');
  game.cues.push('failure');
}

function damage(game: Session) {
  const p = game.robot;
  if (p.hurt > 0) return false;
  if (game.power === 'shield') {
    p.hurt = 0.22;
    game.cues.push('deflect');
    return false;
  }
  p.hurt = 1.25;
  game.cues.push('hit');
  if (game.energy >= 4) game.energy = 2;
  else p.hearts--;
  if (p.hearts <= 0) {
    recover(game);
    return true;
  }
  p.vy = -175;
  p.vx = p.facing * -145;
  return false;
}

function stun(game: Session, id: string) {
  game.disabled.set(id, game.elapsed + 6.5);
  game.stuns++;
  game.attacks.delete(id);
  game.wounds.delete(id);
  game.cues.push('stun');
}

const pulseBox = (pulse: Point): Box => ({ x: pulse.x - 6, y: pulse.y - 3, w: 12, h: 6 });

function fight(game: Session, walls: Box[], previousFeet: number) {
  const player = game.robot;
  const bodyNow = body(player);
  const nearby = game.creatures.filter(enemy => Math.abs(enemy.x - player.x) < 400 + (enemy.range ?? 0));
  for (const id of game.attacks.keys()) {
    if (!nearby.some(enemy => enemy.id === id)) game.attacks.delete(id);
  }
  const visible = nearby.filter(enemy => (game.disabled.get(enemy.id) ?? 0) <= game.elapsed)
    .map(enemy => ({ enemy, at: pose(enemy, game.elapsed, game.attacks.get(enemy.id)) }));
  const squads = new Map<string, number>();
  const cover = supportLinks(visible, game.elapsed);
  for (const { enemy, at } of visible) {
    if (at.stance === 'hidden') continue;
    if (enemy.squad && Math.abs(player.x - at.x) <= 305) {
      const count = (squads.get(enemy.squad) ?? 0) + 1;
      squads.set(enemy.squad, count);
      game.squadPeak = Math.max(game.squadPeak, count);
    }
    const outcome = attackStep(enemy, at, game.elapsed, player, game.attacks.get(enemy.id),
      takesTurn(enemy, visible, game.attacks, game.elapsed));
    if (outcome.attack) game.attacks.set(enemy.id, outcome.attack);
    if (outcome.warning) {
      game.warnings++;
      game.cues.push('warning');
    }
    if (outcome.shots.length) {
      game.hostile.push(...outcome.shots);
      game.shotsFired += outcome.shots.length;
      if (enemy.squad) game.squadShots += outcome.shots.length;
      game.cues.push('hostile');
    }
    if (enemy.species === 'ram' && outcome.attack?.firedAt === game.elapsed) {
      game.rushes++;
      game.cues.push('hostile');
    }
    if (at.stance !== 'active' || !overlap(bodyNow, at)) continue;
    if (game.power !== 'flight' && canStomp(enemy) && player.vy > 65 && previousFeet <= at.y + 5) {
      player.y = at.y;
      player.vy = -218;
      player.floor = undefined;
      stun(game, enemy.id);
    } else if (damage(game)) return true;
  }

  for (const pulse of game.hostile) {
    pulse.x += pulse.vx * stepSeconds;
    pulse.y += (pulse.vy ?? 0) * stepSeconds;
    pulse.ttl -= stepSeconds;
    const shot = pulseBox(pulse);
    if (walls.some(wall => overlap(shot, wall))) pulse.ttl = 0;
    else if (overlap(shot, bodyNow)) {
      pulse.ttl = 0;
      if (damage(game)) return true;
    }
  }
  game.hostile = game.hostile.filter(pulse => pulse.ttl > 0);

  for (const pulse of game.pulses) {
    if (pulse.ttl <= 0) continue;
    const foe = visible.find(({ enemy, at }) => at.stance === 'active' &&
      (game.disabled.get(enemy.id) ?? 0) <= game.elapsed && overlap(pulseBox(pulse), at));
    if (!foe) continue;
    const { enemy, at } = foe;
    pulse.ttl = 0;
    const attack = game.attacks.get(enemy.id);
    const linked = cover.some(link => link.to.enemy.id === enemy.id &&
      (game.disabled.get(link.from.enemy.id) ?? 0) <= game.elapsed);
    const guarded = enemy.species === 'ram' ? ramArmored(attack, game.elapsed) : charging(attack);
    if (linked || stopsPulse(enemy, at, Math.sign(pulse.vx), guarded)) {
      if (linked) game.relayBlocks++;
      game.cues.push('deflect');
    } else if (enemy.species === 'mech' && !game.wounds.has(enemy.id)) {
      game.wounds.add(enemy.id);
      game.cues.push('hit');
    } else {
      stun(game, enemy.id);
    }
  }
  game.pulses = game.pulses.filter(pulse => pulse.ttl > 0);
  return false;
}

export function step(game: Session, input: Input) {
  if (game.status !== 'playing') return;
  const dt = stepSeconds;
  const previous = game.previous;
  const pressed = (action: Action) => input.has(action) && !previous.has(action);
  const oldTime = game.elapsed;
  if (game.downtime > 0) {
    game.downtime -= dt;
    return;
  }
  game.previous = new Set(input);
  game.elapsed += dt;
  game.time = Math.max(0, game.level.seconds - game.elapsed);
  if (game.time < 1e-8) {
    game.time = 0;
    game.status = 'timeout';
    game.cues.push('failure');
    return;
  }
  for (const action of input) game.visited.add(action);
  const p = game.robot;
  const startX = p.x;
  const startY = p.y;
  game.feedback -= dt;
  game.cooldown -= dt;
  p.hurt -= dt;
  game.charge = Math.max(0, game.charge - dt);
  if (game.power && game.charge <= 0) {
    game.cues.push('transform');
    game.transformedAt = game.elapsed;
    game.power = null;
    game.charge = 0;
    p.vx = clamp(p.vx, -200, 200);
    p.vy = Math.min(p.vy, 100);
  }

  const platforms = game.level.surfaces.map(surface => travelingSurface(surface, game.elapsed));
  const walls: Box[] = [...platforms.filter(surface => surface.kind !== 'ledge'),
    ...game.level.entities.filter(item => blocks(game, item))];
  const wanted = game.power === 'flight' ? 'ship' : input.has('down') ? 'duck' : game.energy >= 4 ? 'charged' : 'small';
  if (!walls.some(wall => overlap(body(p, wanted), wall))) p.form = wanted;
  // A low ceiling can delay standing up. A landed craft can always fold to crouch.
  else if (p.form === 'ship' && game.power !== 'flight' && !walls.some(wall => overlap(body(p, 'duck'), wall))) p.form = 'duck';

  const flying = game.power === 'flight';
  const dx = +input.has('right') - +input.has('left');
  const dy = +input.has('down') - +input.has('up');
  if (dx) p.facing = dx;
  const ladder = game.level.entities.find(item => item.kind === 'ladder' &&
    Math.abs(p.x - item.x - item.w / 2) <= 23 && p.y >= item.y - 1 && p.y <= item.y + item.h + 1);
  p.climbing = !flying && !!ladder && !dx && !pressed('jump') &&
    (p.climbing || dy < 0 || (dy > 0 && p.y <= ladder.y + 4));
  const priorFloor = p.floor;
  const ice = priorFloor?.kind === 'ice';
  const speed = flying ? 235 : p.form === 'duck' ? 113 : 215;
  p.vx = approach(p.vx, dx * speed, (ice ? dx ? 590 : 270 : dx ? 1850 : 2400) * dt);
  if (p.climbing && ladder) p.vx = approach(p.vx, 0, 3300 * dt);
  if (priorFloor?.travel) {
    const old = travelingSurface(priorFloor, oldTime);
    const current = travelingSurface(priorFloor, game.elapsed);
    p.x += current.x - old.x;
    p.y += current.y - old.y;
  }
  const moving = p.vx + (priorFloor?.kind === 'belt' && !flying ? 70 : 0);
  p.x += moving * dt;
  const [width] = sizes[p.form];
  for (const wall of walls) {
    if (!overlap(body(p), wall)) continue;
    if (moving > 0) p.x = wall.x - width / 2;
    if (moving < 0) p.x = wall.x + wall.w + width / 2;
    p.vx = 0;
  }
  p.x = clamp(p.x, width / 2, game.level.width - width / 2);
  p.coyote = priorFloor || p.climbing ? 0.12 : p.coyote - dt;
  p.buffer = pressed('jump') ? 0.15 : p.buffer - dt;
  if (flying) p.vy = approach(p.vy, dy * 205, 1780 * dt);
  else if (p.buffer > 0 && (p.coyote > 0 || (ladder && pressed('jump')))) {
    p.vy = game.power === 'boost' ? -535 : -360;
    p.buffer = p.coyote = 0;
    p.climbing = false;
    game.cues.push('jump');
  } else if (p.climbing) p.vy = dy * 134;
  else p.vy = Math.min(660, p.vy + (p.vy < 0 && !input.has('jump') ? 1530 : 1000) * dt);

  const oldY = p.y;
  const [, height] = sizes[p.form];
  p.y += p.vy * dt;
  p.floor = undefined;
  if (p.vy >= 0 && !p.climbing) {
    let landing = Infinity;
    const contacts = [...platforms, ...walls.slice(platforms.filter(surface => surface.kind !== 'ledge').length)];
    for (const [i, surface] of contacts.entries()) {
      if (p.x + width / 2 <= surface.x || p.x - width / 2 >= surface.x + surface.w ||
          oldY > surface.y + 0.2 || p.y < surface.y || surface.y >= landing) continue;
      landing = surface.y;
      p.floor = game.level.surfaces[i];
    }
    if (Number.isFinite(landing)) {
      p.y = landing;
      p.vy = p.floor?.kind === 'spring' && !flying ? -530 : 0;
      if (p.vy < 0) {
        p.floor = undefined;
        game.cues.push('jump');
      }
    }
  } else if (p.vy < 0) {
    for (const wall of walls) {
      if (overlap(body(p), wall) && oldY - height >= wall.y + wall.h - 0.2) {
        p.y = wall.y + wall.h + height;
        p.vy = 0;
      }
    }
  }
  if (p.climbing && ladder) {
    p.y = clamp(p.y, ladder.y, ladder.y + ladder.h);
    if ((p.y === ladder.y && dy < 0) || (p.y === ladder.y + ladder.h && dy > 0)) p.climbing = false;
  }
  if (p.y < 46) {
    p.y = 46;
    p.vy = Math.max(0, p.vy);
  }
  game.distance += Math.hypot(p.x - startX, p.y - startY);
  if (p.y > 493) {
    recover(game);
    return;
  }

  if (input.has('shoot') && game.cooldown <= 0 && (game.power === 'blaster' || game.energy >= 4)) {
    game.cooldown = game.energy >= 4 ? 0.24 : 0.38;
    game.pulses.push({ x: p.x + p.facing * width / 2, y: p.y - height * 0.56, vx: p.facing * 500, ttl: 0.53 });
    game.cues.push('pulse');
  }
  for (const pulse of game.pulses) {
    pulse.x += pulse.vx * dt;
    pulse.ttl -= dt;
    const shot = pulseBox(pulse);
    const hit = game.level.entities.find(item =>
      (item.kind === 'barrier' && blocks(game, item) || item.kind === 'enemy' || item.kind === 'drone') &&
      overlap(shot, entityBox(item, game.elapsed)));
    if (hit?.kind === 'barrier') game.carried.add(hit.id);
    else if (hit) game.disabled.set(hit.id, game.elapsed + 4.5);
    if (hit || walls.some(wall => overlap(shot, wall))) pulse.ttl = 0;
  }
  if (fight(game, walls, startY)) return;
  for (const item of game.level.entities) {
    if (isEnemy(item) || Math.abs(p.x - item.x) > item.w + 130 + (item.range ?? 0)) continue;
    const near = Math.abs(p.x - item.x - item.w / 2) < 33 && Math.abs(p.y - item.y - item.h) < 37;
    if (near && (item.kind === 'exit' || item.kind === 'guardian')) {
      const ready = item.kind === 'guardian' && p.x >= item.x + item.w || requiredRescues(game.level).every(robot =>
        item.kind === 'guardian' && robot.x > item.x ||
        game.rescued.has(robot.id));
      const powered = !item.link || game.carried.has(item.link);
      if (pressed('up')) {
        if (!ready) feedback(game, item.kind === 'guardian' ? 'guardian' : 'rescue');
        else if (!powered) feedback(game, 'switch');
        else if (item.kind === 'guardian') {
          game.carried.add(item.id);
          game.cues.push('rescue');
        } else {
          game.status = 'complete';
          game.cues.push('victory');
          return;
        }
      }
    }
    if (near && pressed('up')) {
      if (item.kind === 'switch') {
        game.carried.add(item.id);
        game.cues.push('discovery');
      } else if (item.target) {
        if (item.kind === 'secret' && !game.secrets.has(item.id)) {
          game.secrets.add(item.id);
          feedback(game, 'secret');
          game.cues.push('discovery');
        }
        Object.assign(p, item.target, { vx: 0, vy: 0, floor: undefined, climbing: false });
        if (game.level.areas) p.hurt = Math.max(p.hurt, 0.8);
        return;
      }
    }
    if (!overlap(body(p), entityBox(item, game.elapsed))) continue;
    if (item.kind === 'gem' && !game.carried.has(item.id)) {
      game.carried.add(item.id);
      game.energy = Math.min(7, game.energy + 1);
      if (game.energy === 4) game.transformedAt = game.elapsed;
      game.cues.push(game.energy === 4 ? 'transform' : 'gem');
    } else if ((item.kind === 'rescue' || item.kind === 'bonus') && !game.rescued.has(item.id)) {
      game.rescued.set(item.id, game.elapsed);
      game.cues.push('rescue');
    } else if (item.kind === 'key' && !game.carried.has(item.id)) {
      game.carried.add(item.id);
      game.cues.push('discovery');
    } else if (item.kind === 'capsule' && item.power && game.power !== item.power &&
               (game.disabled.get(item.id) ?? 0) <= game.elapsed) {
      game.power = item.power;
      game.charge = powerSeconds[item.power];
      game.disabled.set(item.id, game.elapsed + game.charge + 2);
      game.transformedAt = game.elapsed;
      game.cues.push('transform');
    } else if (item.kind === 'checkpoint' && !game.carried.has(item.id)) {
      game.carried.add(item.id);
      game.checkpoint = { x: item.x + item.w / 2, y: item.y + item.h };
      if (game.level.areas && item.id.startsWith('area-')) {
        p.hearts = 2;
        p.hurt = Math.max(p.hurt, 0.8);
      }
      feedback(game, 'checkpoint');
      game.cues.push('discovery');
    } else if (item.kind === 'repair' && p.hearts < 2 && (game.disabled.get(item.id) ?? 0) <= game.elapsed) {
      p.hearts = 2;
      game.disabled.set(item.id, game.elapsed + 5);
      game.cues.push('discovery');
    } else if ((item.kind === 'hazard' || item.kind === 'enemy' || item.kind === 'drone') &&
               p.hurt <= 0 && (game.disabled.get(item.id) ?? 0) <= game.elapsed) {
      if (damage(game)) return;
    }
  }
}
