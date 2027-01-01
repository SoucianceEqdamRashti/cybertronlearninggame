import { describe, expect, it } from 'vitest';
import { levels, requiredRescues, type Entity, type Level } from '../../src/lost-world/levels';
import { body, countRescues, overlap, powerSeconds, startLevel, step, type Action, type Session } from '../../src/lost-world/physics';
import { loadProgress, saveKey, saveProgress } from '../../src/lost-world/progress';

const fixture = (entities: Entity[] = []): Level => ({
  ...levels[0], width: 900, surfaces: [{ x: 0, y: 400, w: 900, h: 96 }], entities,
});
const tick = (game: Session, count: number, ...actions: Action[]) => {
  for (let i = 0; i < count; i++) step(game, new Set(actions));
};
const item = (kind: Entity['kind'], x = 58, fields: Partial<Entity> = {}): Entity =>
  ({ id: kind, kind, x, y: 375, w: 24, h: 25, ...fields });

describe('movement and collision', () => {
  it('accelerates, brakes and stays inside the map', () => {
    const game = startLevel(fixture());
    tick(game, 2, 'right');
    expect(game.robot.vx).toBeGreaterThan(0);
    expect(game.robot.vx).toBeLessThan(215);
    tick(game, 30, 'right');
    expect(game.robot.vx).toBe(215);
    tick(game, 12);
    expect(game.robot.vx).toBe(0);
    tick(game, 400, 'left');
    expect(body(game.robot).x).toBe(0);
  });

  it('jumps higher while held and never sinks below the floor', () => {
    const short = startLevel(fixture());
    const held = startLevel(fixture());
    tick(short, 3, 'jump');
    tick(short, 15);
    tick(held, 18, 'jump');
    expect(held.robot.y).toBeLessThan(short.robot.y - 7);
    tick(short, 65);
    tick(held, 65);
    expect(short.robot.y).toBe(400);
    expect(held.robot.y).toBe(400);
  });

  it('accepts a jump shortly after leaving an edge', () => {
    const level = fixture();
    level.surfaces[0].w = 130;
    const game = startLevel(level);
    while (game.robot.x < 140) tick(game, 1, 'right');
    expect(game.robot.floor).toBeUndefined();
    tick(game, 1, 'jump', 'right');
    expect(game.robot.vy).toBeLessThan(-300);
  });

  it('buffers jump shortly before landing', () => {
    const game = startLevel(fixture());
    game.robot.y = 389;
    game.robot.vy = 190;
    tick(game, 1, 'jump');
    tick(game, 8);
    expect(game.robot.vy).toBeLessThan(0);
    expect(game.robot.y).toBeLessThan(400);
  });

  it('requires crouching for a low opening and delays growth until there is room', () => {
    const level = fixture();
    level.surfaces.push({ x: 112, y: 346, w: 125, h: 35 });
    const game = startLevel(level);
    tick(game, 35, 'right');
    expect(game.robot.x).toBeLessThan(106);
    tick(game, 26, 'right', 'down');
    game.energy = 4;
    tick(game, 1, 'right');
    expect(game.robot.form).toBe('duck');
    tick(game, 100, 'right');
    expect(game.robot.form).toBe('charged');
    expect(game.robot.x).toBeGreaterThan(250);
  });

  it('rides a moving platform without requiring directional input', () => {
    const level = fixture();
    level.spawn = { x: 60, y: 300 };
    level.surfaces.push({ x: 25, y: 300, w: 100, h: 10, kind: 'ledge', travel: { x: 110, y: 30 }, period: 4 });
    const game = startLevel(level);
    tick(game, 120);
    expect(game.robot.x).toBeGreaterThan(167);
    expect(game.robot.y).toBeCloseTo(330, 1);
  });
});

describe('abilities, enemies and recovery', () => {
  it.each(['blaster', 'shield', 'boost', 'flight'] as const)('picks up and expires %s', power => {
    const game = startLevel(fixture([item('capsule', 58, { power })]));
    tick(game, 1);
    expect(game.power).toBe(power);
    tick(game, 91, 'right');
    if (power === 'flight') expect(game.robot.form).toBe('ship');
    tick(game, powerSeconds[power] * 60);
    expect(game.power).toBeNull();
    expect(game.robot.form).toBe('small');
  });

  it('flies in two axes and reverts without overlapping terrain', () => {
    const game = startLevel(fixture([item('capsule', 58, { power: 'flight' })]));
    tick(game, 1);
    tick(game, 25, 'right', 'up');
    expect(game.robot.x).toBeGreaterThan(100);
    expect(game.robot.y).toBeLessThan(355);
    game.charge = 0;
    tick(game, 100);
    expect(game.robot.form).toBe('small');
    expect(game.robot.y).toBe(400);
    expect(overlap(body(game.robot), game.level.surfaces[0])).toBe(false);
  });

  it('shields against contact and charged armour absorbs one hit', () => {
    const enemy = item('enemy');
    const protectedGame = startLevel(fixture([item('capsule', 58, { power: 'shield' }), enemy]));
    tick(protectedGame, 1);
    expect(protectedGame.robot.hearts).toBe(2);
    const charged = startLevel(fixture([enemy]));
    charged.energy = 4;
    tick(charged, 1);
    expect(charged.energy).toBe(2);
    expect(charged.robot.hearts).toBe(2);
    tick(charged, 20);
    expect(charged.robot.hearts).toBe(2);
  });

  it('disables a patrol with a pulse and breaks a destructible barrier', () => {
    const enemy = item('enemy', 162, { range: 8 });
    const barrier = item('barrier', 235, { y: 290, h: 110 });
    const game = startLevel(fixture([item('capsule', 58, { power: 'blaster' }), enemy, barrier]));
    tick(game, 27, 'shoot');
    expect(game.disabled.get('enemy')).toBeGreaterThan(game.elapsed);
    tick(game, 43, 'right');
    tick(game, 33, 'shoot');
    expect(game.carried.has('barrier')).toBe(true);
    tick(game, 280);
    expect(game.disabled.get('enemy')).toBeLessThan(game.elapsed);
  });

  it('respawns at an activated checkpoint and keeps rescued robots', () => {
    const level = fixture([item('checkpoint', 135), item('rescue', 166)]);
    level.surfaces[0].w = 225;
    const game = startLevel(level);
    tick(game, 80, 'right');
    expect(game.checkpoint.x).toBe(147);
    expect(game.recoveries).toBe(1);
    expect(game.robot.x).toBe(147);
    expect(countRescues(game)).toBe(1);
    const time = game.time;
    tick(game, 10);
    expect(game.time).toBe(time);
  });
});

describe('campaign contracts', () => {
  it('counts required rescues separately and requires both the robot and switch at the exit', () => {
    const game = startLevel(fixture([item('bonus'), item('rescue', 270), item('switch', 190), item('exit', 65, { link: 'switch' })]));
    tick(game, 1, 'up');
    expect(game.message).toBe('rescue');
    expect(game.status).toBe('playing');
    expect(game.rescued.size).toBe(1);
    expect(countRescues(game)).toBe(0);
    tick(game, 62, 'right');
    expect(countRescues(game)).toBe(1);
    game.robot.x = 76;
    tick(game, 1, 'up');
    expect(game.message).toBe('switch');
    tick(game, 1);
    game.robot.x = 201;
    tick(game, 1, 'up');
    game.robot.x = 76;
    tick(game, 1);
    tick(game, 1, 'up');
    expect(game.status).toBe('complete');
    const time = game.time;
    tick(game, 250);
    expect(game.time).toBe(time);
  });

  it('ends the attempt on timeout and a fresh attempt restores time', () => {
    const level = { ...fixture(), seconds: 1 };
    const game = startLevel(level);
    tick(game, 60);
    expect(game.status).toBe('timeout');
    expect(game.time).toBe(0);
    expect(startLevel(level).time).toBe(1);
  });

  it('reads and writes progress, tolerates invalid saves and clamps completed levels', () => {
    const memory = new Map<string, string>();
    const storage = {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => memory.set(key, value),
    };
    saveProgress(storage, { completed: 8, reduced: true, muted: false });
    expect(loadProgress(storage)).toEqual({ completed: 8, reduced: true, muted: false });
    storage.setItem(saveKey, '{"completed":500,"reduced":"false"}');
    expect(loadProgress(storage)).toEqual({ completed: 11, reduced: false, muted: false });
    storage.setItem(saveKey, '{oops');
    expect(loadProgress(storage).completed).toBe(0);
  });
});

describe('authored level geometry', () => {
  it('has eleven uniquely identified stages', () => expect(new Set(levels.map(level => level.id)).size).toBe(11));

  it.each(levels.map(level => [level.id, level] as const))('%s has valid entities, links, entrances and landings', (_, level) => {
    expect(new Set(level.entities.map(item => item.id)).size).toBe(level.entities.length);
    expect(requiredRescues(level).length).toBeGreaterThan(0);
    expect(level.entities.filter(item => item.kind === 'exit')).toHaveLength(1);
    const restsOn = (x: number, y: number) => level.surfaces.some(s => s.y === y && s.x <= x && s.x + s.w >= x);
    expect(restsOn(level.spawn.x, level.spawn.y)).toBe(true);
    for (const s of level.surfaces) {
      expect(s.w).toBeGreaterThan(0);
      expect(s.h).toBeGreaterThan(0);
      expect(s.x + s.w + Math.max(0, s.travel?.x ?? 0)).toBeLessThanOrEqual(level.width);
    }
    for (const object of level.entities) {
      expect(object.x, object.id).toBeGreaterThanOrEqual(0);
      expect(object.x + object.w, object.id).toBeLessThanOrEqual(level.width);
      if (['checkpoint', 'rescue', 'bonus', 'exit', 'secret', 'return'].includes(object.kind)) {
        expect(restsOn(object.x + object.w / 2, object.y + object.h), object.id).toBe(true);
      }
      if (object.link) expect(level.entities.some(candidate => candidate.id === object.link), object.id).toBe(true);
      if (object.target) expect(restsOn(object.target.x, object.target.y), object.id).toBe(true);
    }
  });
});
