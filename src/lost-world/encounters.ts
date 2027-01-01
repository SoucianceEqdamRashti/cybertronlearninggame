import type { Box, Entity, Point } from './levels';

export const species = ['beetle', 'crawler', 'vine', 'blob', 'hover', 'burrow', 'guard', 'shield', 'turret', 'mech'] as const;
export type Species = typeof species[number];
type Stance = 'hidden' | 'warning' | 'active';

export const profiles = {
  beetle: { period: 5.8, size: [24, 16], stomp: true },
  crawler: { period: 2.8, size: [29, 19], stomp: true },
  vine: { period: 4.3, size: [27, 35] },
  blob: { period: 2.6, size: [25, 23], stomp: true },
  hover: { period: 3.8, size: [32, 19] },
  burrow: { period: 4.8, size: [28, 27] },
  guard: { period: 4.4, size: [26, 34], attack: { windup: 0.92, rest: 2.6, speed: 116 } },
  shield: { period: 4.6, size: [29, 33] },
  turret: { period: 1, size: [28, 23], attack: { windup: 1.05, rest: 2.35, speed: 134 } },
  mech: { period: 5.6, size: [46, 49], attack: { windup: 1.2, rest: 3.0, speed: 156 } },
} satisfies Record<Species, {
  period: number; size: [number, number]; stomp?: boolean;
  attack?: { windup: number; rest: number; speed: number };
}>;

export type Enemy = Entity & { species: Species };
export type EnemyPose = Box & { facing: -1 | 1; stance: Stance };
export type Attack = { fireAt: number; readyAt: number; facing: -1 | 1 };
export type HostilePulse = Point & { vx: number; ttl: number };

export function isEnemy(item: Entity): item is Enemy {
  return item.kind === 'creature' && !!item.species;
}

export function encounter(id: string, species: Species, x: number, floor: number, range = 0): Enemy {
  const [w, h] = profiles[species].size;
  return { kind: 'creature', id, species, x, y: floor - h, w, h, range };
}

export function pose(enemy: Enemy, time: number): EnemyPose {
  const phase = ((time / profiles[enemy.species].period) + (enemy.x % 17) / 27) % 1;
  const angle = phase * Math.PI * 2;
  const sweep = enemy.range ?? 0;
  let facing: -1 | 1 = Math.cos(angle) >= 0 ? 1 : -1;
  let x = enemy.x + Math.sin(angle) * sweep;
  let y = enemy.y;
  let stance: Stance = 'active';
  switch (enemy.species) {
    case 'crawler':
      x = enemy.x + (1 - 4 * Math.abs(phase - 0.5)) * sweep;
      facing = phase < 0.5 ? 1 : -1;
      break;
    case 'vine':
    case 'burrow':
      stance = phase < 0.39 ? 'hidden' : phase < 0.56 ? 'warning' : 'active';
      break;
    case 'blob': {
      const leap = Math.max(0, (phase - 0.3) / 0.7);
      y -= 53 * Math.sin(leap * Math.PI);
      stance = phase < 0.3 ? 'warning' : 'active';
      break;
    }
    case 'hover':
      y += Math.cos(angle * 2) * 19;
      break;
  }
  return { ...enemy, x, y, facing, stance };
}

export function attackStep(enemy: Enemy, at: EnemyPose, time: number, player: Point, before?: Attack) {
  const profile = profiles[enemy.species];
  if (!('attack' in profile)) return { attack: undefined, warning: false, shots: [] as HostilePulse[] };
  const { windup, rest, speed } = profile.attack;
  const range = Math.abs(player.x - at.x - at.w / 2);
  if (before && Number.isFinite(before.fireAt) && time >= before.fireAt) {
    const x = before.facing > 0 ? at.x + at.w + 1 : at.x - 1;
    const y = at.y + at.h * 0.53;
    const shots = [{ x, y, vx: before.facing * speed, ttl: 3 }];
    if (enemy.species === 'mech') shots.push({ x, y: y - 25, vx: before.facing * (speed - 27), ttl: 3 });
    return { attack: { ...before, fireAt: Infinity, readyAt: time + rest }, warning: false, shots };
  }
  if (range >= 92 && range < 315 && Math.abs(player.y - at.y - at.h) <= 68 && time >= (before?.readyAt ?? 0)) {
    const facing = player.x < at.x + at.w / 2 ? -1 : 1;
    return {
      attack: { facing, fireAt: time + windup, readyAt: time + windup + rest } satisfies Attack,
      warning: true, shots: [] as HostilePulse[],
    };
  }
  return { attack: before, warning: false, shots: [] as HostilePulse[] };
}

export function stopsPulse(enemy: Enemy, at: EnemyPose, direction: number, charging: boolean) {
  return enemy.species === 'shield' && direction * at.facing < 0 || enemy.species === 'mech' && charging;
}

export function canStomp(enemy: Enemy) {
  const profile = profiles[enemy.species];
  return 'stomp' in profile && profile.stomp;
}
