import type { Box, Entity, Point } from './levels';

export const species = ['beetle', 'crawler', 'vine', 'blob', 'hover', 'burrow', 'guard', 'shield', 'turret', 'mech',
  'kite', 'ram', 'relay'] as const;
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
  kite: { period: 4.2, size: [33, 22], attack: { windup: 0.94, rest: 2.5, speed: 163 } },
  ram: { period: 3.5, size: [33, 25], attack: { windup: 0.82, rest: 2.15, speed: 235 } },
  relay: { period: 3.6, size: [26, 29] },
} satisfies Record<Species, {
  period: number; size: [number, number]; stomp?: boolean;
  attack?: { windup: number; rest: number; speed: number };
}>;

export type Enemy = Entity & { species: Species };
export type EnemyPose = Box & { facing: -1 | 1; stance: Stance };
type Rush = { from: number; to: number; at: number; duration: number };
export type Attack = { fireAt: number; readyAt: number; facing: -1 | 1; firedAt?: number; aim?: number; rush?: Rush };
export type HostilePulse = Point & { vx: number; vy?: number; ttl: number };
export type Combatant = { enemy: Enemy; at: EnemyPose };

export const charging = (attack?: Attack) => !!attack && Number.isFinite(attack.fireAt);
export const rushing = (attack: Attack | undefined, t: number) =>
  !!attack?.rush && t >= attack.rush.at && t < attack.rush.at + attack.rush.duration;
export const ramArmored = (attack: Attack | undefined, t: number) =>
  charging(attack) || rushing(attack, t) || t - (attack?.firedAt ?? -Infinity) >= 1.55;

export function isEnemy(item: Entity): item is Enemy {
  return item.kind === 'creature' && !!item.species;
}

export function encounter(id: string, species: Species, x: number, floor: number, range = 0): Enemy {
  const [w, h] = profiles[species].size;
  return { kind: 'creature', id, species, x, y: floor - h, w, h, range };
}

export function pose(enemy: Enemy, time: number, attack?: Attack): EnemyPose {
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
    case 'kite':
      y += Math.cos(angle * 2) * 19;
      break;
    case 'ram':
      x = enemy.x + Math.sin(angle) * sweep * 0.27;
      if (attack?.rush) {
        const { from, to, at, duration } = attack.rush;
        const travel = Math.max(0, time - at);
        const advance = Math.min(1, travel / duration);
        const settle = Math.max(0, Math.min(1, (travel - duration) / 0.68));
        x = (1 - settle) * (from + (to - from) * advance) + settle * x;
      }
      break;
  }
  return { ...enemy, x, y, facing: charging(attack) || rushing(attack, time) ? attack!.facing : facing, stance };
}

export function attackStep(enemy: Enemy, at: EnemyPose, time: number, player: Point, before?: Attack, allowed = true) {
  const profile = profiles[enemy.species];
  if (!('attack' in profile)) return { attack: undefined, warning: false, shots: [] as HostilePulse[] };
  const { windup, rest, speed } = profile.attack;
  const range = Math.abs(player.x - at.x - at.w / 2);
  if (before && charging(before) && time >= before.fireAt) {
    const attack: Attack = { ...before, fireAt: Infinity, readyAt: time + rest, firedAt: time };
    if (enemy.species === 'ram') {
      attack.rush = { ...before.rush!, at: time };
      return { attack, warning: false, shots: [] };
    }
    const x = before.facing > 0 ? at.x + at.w + 1 : at.x - 1;
    const y = at.y + at.h * 0.53;
    const shots: HostilePulse[] = [{ x, y, vx: before.facing * speed, vy: before.aim, ttl: 3 }];
    if (enemy.species === 'mech') shots.push({ x, y: y - 25, vx: before.facing * (speed - 27), ttl: 3 });
    return { attack, warning: false, shots };
  }
  const isRam = enemy.species === 'ram';
  const isKite = enemy.species === 'kite';
  if (allowed && range >= (isRam ? 55 : 90) && range < (isRam ? 188 : 315) &&
      Math.abs(player.y - at.y - at.h) <= (isKite ? 125 : 68) && time >= (before?.readyAt ?? 0)) {
    const facing = player.x < at.x + at.w / 2 ? -1 : 1;
    const fireAt = time + windup;
    const attack: Attack = { facing, fireAt, readyAt: fireAt + rest };
    if (isRam) {
      const leash = enemy.range ?? 0;
      const to = Math.max(enemy.x - leash, Math.min(enemy.x + leash, at.x + facing * 128));
      attack.rush = { from: at.x, to, at: fireAt, duration: Math.max(0.1, Math.abs(to - at.x) / speed) };
    }
    if (isKite) {
      const rise = player.y - 17 - (at.y + at.h * 0.53);
      attack.aim = Math.max(-118, Math.min(118, rise * speed / range));
    }
    return { attack, warning: true, shots: [] as HostilePulse[] };
  }
  return { attack: before, warning: false, shots: [] as HostilePulse[] };
}

export function takesTurn(enemy: Enemy, allies: readonly Combatant[], attacks: ReadonlyMap<string, Attack>, t: number) {
  return !enemy.squad || !allies.some(({ enemy: ally }) => {
    if (enemy.id === ally.id || enemy.squad !== ally.squad) return false;
    const attack = attacks.get(ally.id);
    return charging(attack) || t - (attack?.firedAt ?? -Infinity) < 0.62;
  });
}

export function supportLinks(actors: readonly Combatant[], time: number) {
  const links: { from: Combatant; to: Combatant }[] = [];
  for (const from of actors) {
    const { enemy, at } = from;
    if (enemy.species !== 'relay' || !enemy.squad || ((time + enemy.x % 17 / 7) % profiles.relay.period) >= 1.65) continue;
    const to = actors.filter(ally => ally.enemy.id !== enemy.id && ally.enemy.squad === enemy.squad &&
      ally.at.stance === 'active' && Math.abs(ally.at.x - at.x) <= 123 && Math.abs(ally.at.y - at.y) <= 65)
      .sort((a, b) => Math.abs(a.at.x - at.x) - Math.abs(b.at.x - at.x))[0];
    if (to) links.push({ from, to });
  }
  return links;
}

export function stopsPulse(enemy: Enemy, at: EnemyPose, direction: number, guarded: boolean) {
  const frontal = direction * at.facing < 0;
  return enemy.species === 'shield' && frontal || enemy.species === 'mech' && guarded ||
    enemy.species === 'ram' && frontal && guarded;
}

export function canStomp(enemy: Enemy) {
  const profile = profiles[enemy.species];
  return 'stomp' in profile && profile.stomp;
}
