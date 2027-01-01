import type { Area, RouteAction } from '../../src/lost-world/expansion';

export type Position = {
  x: number; y: number; vx: number; vy: number; floor: boolean; elapsed: number; charge: number;
  power: string | null; recoveries: number; carried: string[]; rescues: string[]; secrets: string[];
};
export type Controls = {
  state(): Promise<Position>;
  hold(ms: number, ...keys: string[]): Promise<void>;
  tap(key: string): Promise<void>;
  tick(ms: number): Promise<void>;
};

export async function go(pilot: Controls, x: number, fire = true, tolerance = 7) {
  let at = await pilot.state();
  const recovered = at.recoveries;
  for (let correction = 0; correction < 10; correction++) {
    if (Math.abs(at.x - x) <= tolerance) return;
    if (at.recoveries > recovered) throw new Error(`Recovered before reaching ${x}: ${JSON.stringify(at)}`);
    const direction = at.x < x ? 1 : -1;
    const key = direction > 0 ? 'ArrowRight' : 'ArrowLeft';
    const keys = fire ? [key, 's'] : [key];
    for (let stride = 0; stride < 30 && (x - at.x) * direction > tolerance; stride++) {
      const remaining = (x - at.x) * direction;
      const duration = Math.max(16, Math.min(750, Math.round((remaining - tolerance / 2) * 1000 / 250)));
      await pilot.hold(duration, ...keys);
      const next = await pilot.state();
      if (next.recoveries > recovered) throw new Error(`Recovered going to ${x}: ${JSON.stringify(next)}`);
      if (stride > 0 && Math.abs(next.x - at.x) < 0.3 && next.floor) break;
      at = next;
    }
    await pilot.tick(110);
    at = await pilot.state();
  }
  throw new Error(`Could not reach ${x}: ${JSON.stringify(at)}`);
}

async function landing(pilot: Controls) {
  for (let i = 0; i < 10; i++) {
    const at = await pilot.state();
    if (at.floor) return at;
    await pilot.tick(100);
  }
  return pilot.state();
}

async function traverse(pilot: Controls, action: RouteAction, fire: boolean) {
  const tolerance = action.kind === 'tower' ? 15 : action.kind === 'jump' || action.kind === 'lift' ? 5 : 8;
  await go(pilot, action.x, fire, tolerance);
  const at = await pilot.state();
  switch (action.kind) {
    case 'jump':
      await pilot.hold(Math.min(715, Math.max(390, (action.end - at.x) * 1000 / 202)), 'ArrowRight', 'd', ...(fire ? ['s'] : []));
      await landing(pilot);
      break;
    case 'duck':
      await pilot.hold((action.end - at.x) * 1000 / 108 + 48, 'ArrowRight', 'ArrowDown');
      await pilot.tick(110);
      break;
    case 'tower': {
      await pilot.hold((at.y - action.y!) * 1000 / 134 + 145, 'ArrowUp');
      await go(pilot, action.end, fire);
      await pilot.tap('ArrowUp');
      const after = await pilot.state();
      if (!after.carried.includes(action.link!) && !after.rescues.includes(action.link!)) {
        throw new Error(`Failed to reach ${action.link} at ${action.end}: ${JSON.stringify(after)}`);
      }
      break;
    }
    case 'door': {
      await pilot.tap('ArrowUp');
      const inside = await pilot.state();
      if (!inside.secrets.includes(action.link!)) throw new Error(`Door did not open: ${action.link}`);
      await go(pilot, action.end, false);
      await pilot.tap('ArrowUp');
      break;
    }
    case 'flight':
      if (at.power !== 'flight') throw new Error(`Flight capsule missed at ${action.x}: ${JSON.stringify(at)}`);
      await pilot.hold(Math.max(220, (at.y - action.y! + 22) * 1000 / 205 + 65), 'ArrowRight', 'ArrowUp');
      await go(pilot, action.end, false);
      await pilot.hold(570, 'ArrowDown');
      const landed = await pilot.state();
      if (landed.power === 'flight') await pilot.tick(landed.charge * 1000 + 100);
      break;
    case 'lift': {
      const cycle = Math.ceil((at.elapsed + 0.26) / 4.2) * 4.2;
      await pilot.tick((cycle - 0.33 - at.elapsed) * 1000);
      await pilot.hold(350, 'ArrowRight', 'd');
      await pilot.tick(460);
      const ride = await pilot.state();
      if (!ride.floor) throw new Error(`Missed the lift at ${action.x}: ${JSON.stringify(ride)}`);
      await pilot.tick(Math.max(16, (cycle + 1.48 - ride.elapsed) * 1000));
      await pilot.hold(685, 'ArrowRight', 'd', ...(fire ? ['s'] : []));
      await landing(pilot);
      break;
    }
  }
  const after = await pilot.state();
  if (after.recoveries > at.recoveries) throw new Error(`Recovered on ${action.kind} at ${action.x}: ${JSON.stringify(after)}`);
}

export async function navigate(pilot: Controls, area: Area, fire: boolean, skip?: RouteAction,
                               picture?: () => Promise<void>) {
  for (const [index, action] of area.route.entries()) {
    if (action !== skip) await traverse(pilot, action, fire);
    if (index === 0) await picture?.();
  }
}
