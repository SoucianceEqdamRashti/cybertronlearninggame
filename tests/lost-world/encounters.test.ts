import { describe, expect, it } from 'vitest';
import { attackStep, encounter, pose, species, stopsPulse, type Species } from '../../src/lost-world/encounters';
import { levels, type Entity, type Level } from '../../src/lost-world/levels';
import { startLevel, step, type Action, type Session } from '../../src/lost-world/physics';

const fixture = (...entities: Entity[]): Level => ({
  ...levels[0], width: 1300, areas: undefined,
  spawn: { x: 65, y: 400 }, surfaces: [{ x: 0, y: 400, w: 1300, h: 96 }], entities,
});
const tick = (game: Session, count: number, ...actions: Action[]) => {
  for (let i = 0; i < count; i++) step(game, new Set(actions));
};

const armed = ['guard', 'turret', 'mech'] as const;
const armedSet: ReadonlySet<Species> = new Set([...armed, 'kite', 'ram']);

describe('alien encounter behaviors', () => {
  it.each(species)('%s follows its authored envelope and warns before an attack', kind => {
    const foe = encounter('subject', kind, 403, 400, ['vine', 'burrow', 'turret'].includes(kind) ? 0 : 42);
    const frames = Array.from({ length: 420 }, (_, i) => pose(foe, i / 60));
    expect(frames.every(at => Math.abs(at.x - foe.x) <= (foe.range ?? 0))).toBe(true);
    expect(frames.some(at => at.stance === 'active')).toBe(true);
    if (['vine', 'burrow'].includes(kind)) {
      expect(frames.some(at => at.stance === 'hidden')).toBe(true);
      expect(frames.some(at => at.stance === 'warning')).toBe(true);
    }
    if (['blob', 'hover'].includes(kind)) expect(frames.some(at => at.y < foe.y - 13)).toBe(true);
    const at = frames[0];
    const player = { x: at.x - 156, y: 400 };
    const seen = attackStep(foe, at, 0, player);
    expect(seen.warning).toBe(armedSet.has(kind));
    expect(seen.shots).toEqual([]);
  });

  it.each(armed)('%s winds up, fires in its telegraphed direction, then cools down', kind => {
    const foe = encounter('shooter', kind, 390, 400, 20);
    const at = pose(foe, 0);
    const player = { x: 180, y: 400 };
    const begun = attackStep(foe, at, 0, player);
    expect(begun.warning).toBe(true);
    const charge = begun.attack!;
    expect(charge.fireAt).toBeGreaterThanOrEqual(0.9);
    expect(attackStep(foe, at, charge.fireAt - 0.1, player, charge).shots).toHaveLength(0);
    const fired = attackStep(foe, at, charge.fireAt, { ...player, x: 615 }, charge);
    expect(fired.shots).toHaveLength(kind === 'mech' ? 2 : 1);
    expect(fired.shots.every(pulse => pulse.vx < 0 && pulse.x < at.x)).toBe(true);
    expect(attackStep(foe, at, charge.fireAt + 0.8, player, fired.attack).warning).toBe(false);
    expect(attackStep(foe, at, fired.attack!.readyAt, player, fired.attack).warning).toBe(true);
  });

  it.each(species)('%s is harmless while disabled and can deal contact damage while active', kind => {
    const foe = encounter('contact', kind, 413, 400);
    const after = Array.from({ length: 420 }, (_, i) => i / 60)
      .find(t => [1, 2].every(frame => {
        const at = pose(foe, t + frame / 60);
        return at.stance === 'active' && at.y < 400 && at.y + at.h > 374;
      }))!;
    const game = startLevel(fixture(foe));
    game.elapsed = after;
    game.robot.x = 425;
    game.disabled.set(foe.id, after + 4);
    tick(game, 1);
    expect(game.robot.hearts).toBe(2);
    game.disabled.delete(foe.id);
    tick(game, 1);
    expect(game.robot.hearts).toBe(1);
    tick(game, 15);
    expect(game.robot.hearts).toBe(1);
  });

  it('lets a robot bounce on a suitable creature while a guard remains dangerous from above', () => {
    const beetle = encounter('beetle', 'beetle', 300, 400);
    const small = startLevel(fixture(beetle));
    small.robot.x = 312;
    small.robot.y = 382;
    small.robot.vy = 190;
    tick(small, 1);
    expect(small.robot.hearts).toBe(2);
    expect(small.robot.vy).toBeLessThan(0);
    expect(small.disabled.get(beetle.id)).toBeGreaterThan(6);
    const guard = encounter('guard', 'guard', 300, 400);
    const armored = startLevel(fixture(guard));
    armored.robot.x = 312;
    armored.robot.y = 364;
    armored.robot.vy = 190;
    tick(armored, 1);
    expect(armored.robot.hearts).toBe(1);
  });

  it('shows a retreat signal before a burrow can harm the player', () => {
    const foe = encounter('burrow', 'burrow', 408, 400);
    const game = startLevel(fixture(foe));
    game.robot.x = 421;
    tick(game, 100);
    expect(game.robot.hearts).toBe(2);
    expect(pose(foe, game.elapsed).stance).toBe('hidden');
    tick(game, 48);
    expect(game.robot.hearts).toBe(2);
    expect(pose(foe, game.elapsed).stance).toBe('warning');
    tick(game, 20);
    expect(game.robot.hearts).toBe(1);
  });
});

describe('projectiles, armor and checkpoint recovery', () => {
  const pulseOn = (game: Session, enemy: Entity, face: -1 | 1) => {
    const x = face > 0 ? enemy.x - 8 : enemy.x + enemy.w + 8;
    game.pulses.push({ x, y: enemy.y + 11, vx: 500 * face, ttl: 0.2 });
    tick(game, 1);
  };

  it('stops frontal pulses on a shield robot and permits a rear hit', () => {
    const shield = encounter('shield', 'shield', 408, 400);
    const game = startLevel(fixture(shield));
    const at = pose(shield, 1 / 60);
    expect(at.facing).toBe(1);
    expect(stopsPulse(shield, at, -1, false)).toBe(true);
    pulseOn(game, shield, -1);
    expect(game.stuns).toBe(0);
    expect(game.cues).toContain('deflect');
    pulseOn(game, shield, 1);
    expect(game.stuns).toBe(1);
  });

  it.each(species.filter(kind => !['shield', 'mech', 'ram'].includes(kind)))(
    'a pulse deactivates an exposed %s before it recovers',
    kind => {
      const enemy = encounter('exposed', kind, 399, 400);
      const game = startLevel(fixture(enemy));
      game.robot.x = 270;
      const firstActive = Array.from({ length: 420 }, (_, i) => i / 60)
        .find(t => pose(enemy, t + 1 / 60).stance === 'active')!;
      game.elapsed = firstActive;
      const at = pose(enemy, firstActive + 1 / 60);
      pulseOn(game, { ...enemy, ...at }, 1);
      expect(game.stuns).toBe(1);
      const until = game.disabled.get(enemy.id)!;
      expect(until).toBeGreaterThan(game.elapsed + 5);
      tick(game, 430);
      expect(game.elapsed).toBeGreaterThan(until);
    },
  );

  it('requires two openings against the guardian mech and protects it during a charge', () => {
    const mech = encounter('mech', 'mech', 408, 400);
    const game = startLevel(fixture(mech));
    game.robot.x = 335;
    game.attacks.set(mech.id, { fireAt: 0.6, readyAt: 3, facing: -1 });
    pulseOn(game, mech, 1);
    expect(game.wounds.has(mech.id)).toBe(false);
    tick(game, 46);
    expect(game.shotsFired).toBe(2);
    pulseOn(game, mech, 1);
    expect(game.wounds.has(mech.id)).toBe(true);
    pulseOn(game, mech, 1);
    expect(game.stuns).toBe(1);
    expect(game.wounds.has(mech.id)).toBe(false);
  });

  it('stops projectiles at solid walls and deflects them with a shield', () => {
    const level = fixture();
    level.surfaces.push({ x: 97, y: 360, w: 15, h: 40 });
    const covered = startLevel(level);
    covered.hostile.push({ x: 125, y: 384, vx: -130, ttl: 1 });
    tick(covered, 60);
    expect(covered.robot.hearts).toBe(2);
    expect(covered.hostile).toEqual([]);

    const protectedGame = startLevel(fixture());
    protectedGame.power = 'shield';
    protectedGame.charge = 1;
    protectedGame.hostile.push({ x: 80, y: 384, vx: -125, ttl: 1 });
    tick(protectedGame, 8);
    expect(protectedGame.robot.hearts).toBe(2);
    expect(protectedGame.cues).toContain('deflect');
    tick(protectedGame, 60);
    protectedGame.hostile.push({ x: 80, y: 384, vx: -125, ttl: 1 }, { x: 79, y: 384, vx: -120, ttl: 1 });
    tick(protectedGame, 10);
    expect(protectedGame.robot.hearts).toBe(1);
    expect(protectedGame.robot.hurt).toBeGreaterThan(1);
  });

  it('cancels a windup when the player leaves and gives a new warning when they return', () => {
    const turret = encounter('turret', 'turret', 510, 400);
    const game = startLevel(fixture(turret));
    game.robot.x = 320;
    tick(game, 1);
    expect(game.warnings).toBe(1);
    game.robot.x = 70;
    tick(game, 180);
    game.robot.x = 320;
    tick(game, 1);
    expect(game.warnings).toBe(2);
    expect(game.hostile).toEqual([]);
    tick(game, 70);
    expect(game.shotsFired).toBe(1);
  });

  it('clears hostile pulses and resets encounters and recoverable capsules at a checkpoint', () => {
    const foe = encounter('guard', 'guard', 412, 400);
    const capsule: Entity = { kind: 'capsule', power: 'flight', id: 'wings', x: 105, y: 375, w: 24, h: 25 };
    const game = startLevel(fixture(foe, capsule));
    game.checkpoint = { x: 94, y: 400 };
    game.robot.y = 491;
    game.robot.vy = 600;
    game.attacks.set(foe.id, { fireAt: 1, readyAt: 3, facing: -1 });
    game.hostile.push({ x: 310, y: 376, vx: -131, ttl: 1 });
    game.disabled.set(capsule.id, 500);
    game.disabled.set(foe.id, 100);
    game.rescued.set('medic', 0);
    tick(game, 1);
    expect(game.robot.x).toBe(94);
    expect(game.robot.hurt).toBeGreaterThan(1);
    expect(game.attacks.size).toBe(0);
    expect(game.hostile).toEqual([]);
    expect(game.disabled.has(capsule.id)).toBe(false);
    expect(game.disabled.has(foe.id)).toBe(false);
    expect(game.rescued.has('medic')).toBe(true);
    tick(game, 52, 'right');
    expect(game.power).toBe('flight');
  });
});

describe('expanded campaign geometry', () => {
  const baseline = [1165, 1510, 1426, 1757, 1828, 1787, 2510, 2090, 2186, 2454, 2565];
  it.each(levels.map((level, index) => [level.id, level, baseline[index]] as const))(
    '%s requires a route at least five times the old measured travel and places respawns outside patrol sweeps',
    (_, level, original) => {
      const gate = level.entities.find(item => item.kind === 'exit')!;
      expect(gate.x - level.spawn.x).toBeGreaterThanOrEqual(original * 5);
      const chambers = level.entities.filter(item => item.kind === 'secret');
      expect(chambers.length).toBeGreaterThan(0);
      expect(level.areas).toHaveLength(5);
      for (const flag of level.entities.filter(item => item.kind === 'checkpoint' && item.id.startsWith('area-'))) {
        const foes = level.entities.filter(item => item.kind === 'creature');
        const center = flag.x + flag.w / 2;
        for (const foe of foes) {
          expect(center < foe.x - (foe.range ?? 0) - 25 ||
            center > foe.x + foe.w + (foe.range ?? 0) + 25, `${flag.id} / ${foe.id}`).toBe(true);
        }
      }
    },
  );

  it.each([
    ['sky', 520, 286, 361, 39, 290],
    ['storm', 511, 308, 367, 43, 252],
    ['escape', 1141, 312, 366, 37, 906],
  ] as const)('%s flight crossing allows a normal return to missed rescues', (id, x, y, midpoint, hold, shore) => {
    const level = levels.find(item => item.id === id)!;
    const game = startLevel({ ...level, spawn: { x, y }, entities: [] });
    tick(game, 2);
    tick(game, 34, 'left', 'jump');
    tick(game, 43);
    expect(game.robot.y).toBe(midpoint);
    expect(game.robot.floor).toBeDefined();
    tick(game, hold, 'left', 'jump');
    tick(game, 43);
    expect(game.robot.x).toBeLessThan(shore);
    expect(game.robot.y).toBe(400);
    expect(game.recoveries).toBe(0);
  });
});
