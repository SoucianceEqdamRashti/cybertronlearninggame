import { describe, expect, it } from 'vitest';
import { attackStep, charging, encounter, isEnemy, pose, ramArmored, rushing, stopsPulse,
  supportLinks, takesTurn, type Attack, type Enemy } from '../../src/lost-world/encounters';
import { levels } from '../../src/lost-world/levels';
import { startLevel, step } from '../../src/lost-world/physics';

const scout = (kind: Enemy['species'], x: number, squad = 'flare', range = 0) =>
  ({ ...encounter(kind, kind, x, kind === 'kite' ? 350 : 400, range), squad });
const actors = (enemies: Enemy[], t = 0) => enemies.map(enemy => ({ enemy, at: pose(enemy, t) }));
const player = { x: 200, y: 400 };
const tick = <T extends ReturnType<typeof startLevel>>(game: T, ticks: number) => {
  for (let i = 0; i < ticks; i++) step(game, new Set());
};

describe('coordinated attack timing', () => {
  it('lets the second squad member take over after a recovery beat while a different squad acts independently', () => {
    const guard = scout('guard', 400);
    const kite = scout('kite', 460);
    const outsider = scout('turret', 455, 'orbit');
    const scene = actors([guard, kite, outsider]);
    const opening = attackStep(guard, scene[0].at, 0, player);
    const attacks = new Map<string, Attack>([[guard.id, opening.attack!]]);
    expect(takesTurn(kite, scene, attacks, 0.1)).toBe(false);
    expect(takesTurn(outsider, scene, attacks, 0.1)).toBe(true);
    const launched = attackStep(guard, scene[0].at, 1, player, opening.attack);
    attacks.set(guard.id, launched.attack!);
    expect(launched.shots).toHaveLength(1);
    expect(takesTurn(kite, scene, attacks, 1.4)).toBe(false);
    expect(takesTurn(kite, scene, attacks, 1.65)).toBe(true);
    expect(takesTurn(kite, scene.slice(1), attacks, 0.1)).toBe(true);
  });

  it('locks the Kite’s downward shot during its visible windup and never retargets the shot', () => {
    const kite = scout('kite', 400);
    const at = pose(kite, 0);
    const opening = attackStep(kite, at, 0, player);
    const aim = opening.attack!;
    expect(charging(aim)).toBe(true);
    expect(opening.shots).toEqual([]);
    expect(aim.aim).toBeGreaterThan(0);
    expect(attackStep(kite, at, aim.fireAt - 0.1, player, aim).shots).toEqual([]);
    const firing = attackStep(kite, at, aim.fireAt, { x: 700, y: 200 }, aim);
    expect(firing.shots).toMatchObject([{ vx: -163, vy: aim.aim }]);
  });

  it('keeps the Ram’s dash within its patrol, blocks frontal shots and exposes the armor after firing', () => {
    const ram = scout('ram', 410, 'flare', 77);
    const approach = { x: 295, y: 400 };
    const planned = attackStep(ram, pose(ram, 0), 0, approach).attack!;
    expect(planned.rush?.to).toBe(ram.x - 77);
    const held = pose(ram, 0.55, planned);
    expect(held.x).toBe(planned.rush?.from);
    expect(stopsPulse(ram, held, 1, ramArmored(planned, 0.55))).toBe(true);
    expect(stopsPulse(ram, held, -1, ramArmored(planned, 0.55))).toBe(false);
    const fired = attackStep(ram, held, planned.fireAt, approach, planned).attack!;
    const dash = fired.rush!;
    const midway = pose(ram, dash.at + dash.duration / 2, fired);
    expect(rushing(fired, dash.at + dash.duration / 2)).toBe(true);
    expect(midway.x).toBeCloseTo((dash.from + dash.to) / 2);
    expect(ramArmored(fired, dash.at + dash.duration + 0.2)).toBe(false);
    expect(ramArmored(fired, dash.at + 1.6)).toBe(true);
    expect(pose(ram, dash.at + 3, fired)).toEqual(pose(ram, dash.at + 3));
  });
});

describe('Relay cover', () => {
  const relay = scout('relay', 408);
  const ally = scout('guard', 473);
  const otherSquad = scout('shield', 446, 'separate');
  const reserve = scout('turret', 502);

  it('gives cover to one nearby squadmate and cycles to an exposed interval', () => {
    const scene = actors([relay, ally, otherSquad, reserve]);
    expect(supportLinks(scene, 0).map(link => link.to.enemy)).toEqual([ally]);
    expect(supportLinks(scene, 2)).toEqual([]);
    expect(supportLinks(scene.slice(1), 0)).toEqual([]);
  });

  it('deflects incoming player pulses until the exposed support robot is disabled', () => {
    const level = { ...levels[0], spawn: { x: 325, y: 400 }, entities: [relay, ally] };
    const game = startLevel(level);
    game.pulses.push({ x: ally.x - 10, y: 382, vx: 500, ttl: 0.2 });
    tick(game, 1);
    expect(game.relayBlocks).toBe(1);
    expect(game.disabled.has(ally.id)).toBe(false);
    game.pulses.push({ x: relay.x - 10, y: 382, vx: 500, ttl: 0.2 });
    tick(game, 1);
    expect(game.disabled.has(relay.id)).toBe(true);
    game.pulses.push({ x: ally.x - 10, y: 382, vx: 500, ttl: 0.2 });
    tick(game, 1);
    expect(game.disabled.has(ally.id)).toBe(true);
  });
});

describe('authored campaign squads', () => {
  it.each(levels.map((level, index) => [level.id, level, index] as const))(
    '%s places age-appropriate groups on their authored platforms',
    (_, level, index) => {
      const enemies = level.entities.filter(isEnemy).filter(foe => foe.squad);
      const groups = Object.values(enemies.reduce<Record<string, Enemy[]>>((all, enemy) => {
        (all[enemy.squad!] ??= []).push(enemy);
        return all;
      }, {}));
      if (index < 3) expect(groups).toHaveLength(0);
      else {
        expect(groups.length).toBeGreaterThanOrEqual(3);
        expect(groups.every(formation => formation.length === (index < 6 ? 2 : 3))).toBe(true);
      }
      for (const foe of enemies) {
        if (foe.species === 'kite' || foe.species === 'hover') continue;
        const range = foe.range ?? 0;
        expect(level.surfaces.some(s => s.kind !== 'ledge' && s.y === foe.y + foe.h &&
          s.x <= foe.x - range && s.x + s.w >= foe.x + range + foe.w), foe.id).toBe(true);
      }
    },
  );
});
