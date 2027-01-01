import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { levels } from '../../src/lost-world/levels';
import { go, navigate } from './route';

type State = {
  level: string; x: number; y: number; vx: number; vy: number; floor: boolean; elapsed: number; distance: number;
  timer: number; status: string; power: string | null; form: string; charge: number; rescues: string[]; carried: string[];
  secrets: string[]; disabled: string[]; checkpoint: { x: number }; recoveries: number;
  avatar: string; frameMs: number;
  stuns: number; warnings: number; shotsFired: number;
  squadPeak: number; squadShots: number; rushes: number; relayBlocks: number;
};
const canvas = '.lw-canvas';
const baseline = [1165, 1510, 1426, 1757, 1828, 1787, 2510, 2090, 2186, 2454, 2565];
async function state(page: Page): Promise<State> {
  const value = await page.locator(canvas).getAttribute('data-state');
  if (!value) throw new Error('The game has not rendered a development frame.');
  return JSON.parse(value);
}

async function open(page: Page, language = 'English', hero = 'Nova') {
  await page.goto('/');
  await page.getByRole('button', { name: language, exact: true }).click();
  await page.getByRole('button', { name: 'Cybertron: Lost World', exact: true }).click();
  await expect(page.getByRole('heading', { name: language === 'English' ? 'Choose your hero' : 'Välj din hjälte' })).toBeVisible();
  await page.getByRole('button', { name: hero, exact: true }).click();
}

class Pilot {
  constructor(readonly page: Page) {}
  async tick(ms: number) { await this.page.clock.runFor(ms); }
  async state() { return state(this.page); }
  async until(seconds: number) {
    const remaining = seconds - (await this.state()).elapsed;
    if (remaining > 0) await this.tick(remaining * 1000);
  }
  async hold(ms: number, ...keys: string[]) {
    for (const key of keys) await this.page.keyboard.down(key);
    await this.tick(ms);
    for (const key of keys.reverse()) await this.page.keyboard.up(key);
  }
  async tap(key: string) { await this.hold(48, key); await this.tick(32); }
  async walk(x: number) {
    const start = await this.state();
    const dir = x >= start.x ? 1 : -1;
    const key = dir > 0 ? 'ArrowRight' : 'ArrowLeft';
    await this.page.keyboard.down(key);
    let at = start;
    for (let i = 0; i < 65 && (x - at.x) * dir > 9; i++) {
      await this.tick(Math.min(180, Math.max(32, ((x - at.x) * dir - 8) * 1000 / 235)));
      at = await this.state();
    }
    await this.page.keyboard.up(key);
    await this.tick(92);
    at = await this.state();
    expect(Math.abs(at.x - x), JSON.stringify({ target: x, at })).toBeLessThan(42);
  }
  async jump(target: number, ms: number) {
    const start = await this.state();
    await this.hold(ms, target > start.x ? 'ArrowRight' : 'ArrowLeft', 'd');
    await this.tick(270);
  }
  async climb(x: number, targetY: number) {
    await this.walk(x);
    const start = await this.state();
    await this.hold(Math.abs(start.y - targetY) / 134 * 1000 + 80, start.y > targetY ? 'ArrowUp' : 'ArrowDown');
    expect((await this.state()).y).toBeCloseTo(targetY, -1);
  }
  async interact(x: number) { await this.walk(x); await this.tap('ArrowUp'); }
}

async function shot(page: Page, info: TestInfo, name: string) {
  const file = info.outputPath(name + '.png');
  await page.screenshot({ path: file, timeout: 6000 });
  await info.attach(name, { path: file, contentType: 'image/png' });
}

test('plays all eleven levels from the picker and saves campaign completion', async ({ page }, info) => {
  test.setTimeout(1_200_000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(`${message.text()} ${message.location().url}`);
  });
  page.on('response', response => {
    if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
  });
  page.on('requestfailed', request => errors.push(request.url() + ' ' + request.failure()?.errorText));
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.clock.install();
  await open(page);
  await page.getByRole('button', { name: '1. Crash Landing' }).click();
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now()) + 150));
  const p = new Pilot(page);
  const next = () => page.getByRole('button', { name: 'Next level', exact: true });
  const results: { level: string; seconds: number; timeLeft: number; distance: number }[] = [];
  async function finish(openingEnd: number) {
    await p.walk(openingEnd);
    const level = levels[results.length];
    const gate = level.entities.find(item => item.kind === 'exit')!;
    const goal = gate.x + gate.w / 2;
    const fire = level.id !== 'crash' && level.id !== 'cavern';
    const last = level.areas!.at(-1)!;
    const withheld = level.id === 'crash' ? last.route.find(action =>
      level.entities.some(item => item.id === action.link && item.kind === 'rescue')) : undefined;
    for (const [index, area] of level.areas!.entries()) {
      await test.step(area.title[0], async () => {
        await navigate(p, area, fire, withheld, index === 1 ? () => shot(page, info, `${level.id}-expanded`) : undefined);
        if (level.id === 'scrap' && index === 0) {
          const guard = level.entities.find(item => item.id === 'area-1-guard-2050')!;
          await go(p, guard.x - 267, false);
          await p.tick(2250);
          const encounter = await p.state();
          expect(encounter.warnings).toBeGreaterThan(0);
          expect(encounter.shotsFired).toBeGreaterThan(0);
          await shot(page, info, 'hostile-pulse');
          await page.clock.resume();
          const intervals = await sampleFrames(page, 30);
          await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now()) + 100));
          expect(intervals[15]).toBeLessThan(42);
          expect(intervals[27]).toBeLessThan(85);
          await info.attach('scrapyard-real-frame-intervals', {
            body: JSON.stringify(intervals), contentType: 'application/json',
          });
        }
        if (level.id === 'storm' && area === last) {
          await shot(page, info, 'storm-citadel-squad');
        }
      });
    }
    if (withheld) {
      await go(p, goal, false);
      await p.tap('ArrowUp');
      await expect(page.getByRole('status')).toHaveText('Find the remaining robots to open the gate.');
      await navigate(p, { ...last, route: [withheld] }, false);
    }
    await go(p, goal, fire);
    await p.tick(420);
    await p.tap('ArrowUp');
    const end = await p.state();
    expect(end.status, JSON.stringify(end)).toBe('complete');
    expect(end.secrets.length).toBe(level.entities.filter(item => item.kind === 'secret').length);
    expect(end.distance).toBeGreaterThanOrEqual(baseline[results.length] * 5);
    if (fire) expect(end.stuns).toBeGreaterThan(0);
    if (results.length >= 3) {
      expect(end.squadPeak).toBeGreaterThanOrEqual(results.length >= 6 ? 3 : 2);
      expect(end.squadShots).toBeGreaterThan(0);
      await info.attach(`combat-${level.id}`, {
        body: JSON.stringify({ squadPeak: end.squadPeak, shots: end.squadShots, rushes: end.rushes, blocked: end.relayBlocks }),
        contentType: 'application/json',
      });
    } else {
      expect(end.squadPeak).toBe(0);
    }
    results.push({ level: end.level, seconds: +end.elapsed.toFixed(2), timeLeft: +end.timer.toFixed(2), distance: Math.round(end.distance) });
    await info.attach('time-' + end.level, { body: JSON.stringify(results.at(-1)), contentType: 'application/json' });
    if (end.level !== 'escape') {
      await p.tick(730);
      await expect(next()).toBeVisible();
      await next().click({ force: true });
      await p.tick(64);
    }
  }

  await p.walk(331);
  await p.jump(459, 610);
  await p.walk(589);
  expect((await p.state()).rescues).toContain('navigator');
  expect((await p.state()).form).toBe('charged');
  await shot(page, info, '01-crash-1366');
  await p.walk(690);
  await p.jump(820, 675);
  await finish(1077);

  await p.walk(173);
  await p.hold(1200, 'ArrowRight', 'ArrowDown');
  await p.climb(503, 308);
  await p.interact(587);
  await p.walk(558);
  expect((await p.state()).secrets).toContain('crystal-door');
  expect((await p.state()).rescues).toContain('crystal-door-robot');
  await p.interact(608);
  await p.walk(680);
  await p.walk(814);
  await p.jump(937, 685);
  await p.walk(1080);
  await finish(1208);

  await p.walk(258);
  expect((await p.state()).power).toBe('blaster');
  await p.hold(2900, 'ArrowRight', 's');
  expect((await p.state()).carried).toContain('bolts');
  expect((await p.state()).disabled).toContain('patrol');
  await p.interact(808);
  await p.walk(919);
  await p.jump(1050, 675);
  await p.walk(1141);
  await finish(1297);

  await p.walk(346);
  await p.until(4.05);
  await p.jump(428, 405);
  await p.until(5.85);
  await p.jump(647, 550);
  await p.walk(797);
  await p.walk(829);
  await p.jump(956, 685);
  await p.walk(1121);
  await p.hold(1260, 'ArrowRight');
  await finish(1467);

  await page.setViewportSize({ width: 1920, height: 1080 });
  await p.walk(243);
  expect((await p.state()).power).toBe('flight');
  await p.hold(650, 'ArrowRight', 'ArrowUp');
  await shot(page, info, '05-flight-1920');
  await p.walk(580);
  await p.hold(480, 'ArrowDown');
  await p.interact(695);
  await p.walk(648);
  expect((await p.state()).secrets).toContain('cloud-door');
  await p.interact(700);
  await p.walk(725);
  await p.walk(1089);
  await p.walk(1357);
  await p.hold(770, 'ArrowDown');
  await expect(page.getByRole('status')).toHaveText('Fuel low. Find a place to land!');
  await p.until(10.3);
  expect((await p.state()).power).toBeNull();
  await finish(1567);

  await p.climb(388, 302);
  await p.walk(486);
  await p.walk(693);
  expect((await p.state()).power).toBe('shield');
  await p.walk(953);
  await p.climb(1119, 302);
  await p.interact(1203);
  await p.walk(1454);
  await finish(1541);

  await page.setViewportSize({ width: 2560, height: 1440 });
  await p.walk(245);
  expect((await p.state()).power).toBe('boost');
  await p.jump(318, 470);
  await p.walk(386);
  await p.jump(521, 730);
  await p.walk(748);
  await p.walk(772);
  await p.hold(700, 'ArrowRight');
  await p.tick(650);
  expect((await p.state()).recoveries).toBeGreaterThan(0);
  expect((await p.state()).checkpoint.x).toBe(742);
  await p.walk(783);
  await p.jump(928, 690);
  await p.climb(1060, 301);
  await p.walk(1133);
  await shot(page, info, '07-foundry-2560');
  await p.walk(1177);
  await p.jump(1303, 695);
  await p.walk(1504);
  await finish(1590);

  await p.climb(151, 301);
  await p.interact(178);
  await p.walk(220);
  expect((await p.state()).secrets).toContain('prism-door');
  await p.interact(273);
  await p.walk(580);
  await p.walk(667);
  await p.interact(699);
  await p.walk(1017);
  await p.jump(1150, 690);
  await p.climb(1268, 321);
  await p.walk(1367);
  await p.interact(1417);
  await finish(1666);

  await p.walk(209);
  await p.hold(560, 'ArrowRight', 'ArrowUp');
  await p.walk(606);
  await p.hold(400, 'ArrowDown');
  await p.walk(755);
  await p.hold(1440, 'ArrowRight', 's');
  await p.walk(986);
  await p.walk(1033);
  await p.until(7.7);
  await p.jump(1110, 360);
  await p.until(9.45);
  await p.hold(650, 'ArrowRight', 'd', 's');
  await p.walk(1550);
  await p.walk(1584);
  await p.jump(1721, 675);
  await finish(1783);

  await p.walk(255);
  await p.climb(335, 307);
  await p.walk(485);
  await p.walk(549);
  await p.tick(360);
  await p.hold(780, 'ArrowRight', 's');
  await p.walk(811);
  await p.jump(951, 700);
  await p.climb(987, 320);
  await p.interact(1030);
  await p.walk(966);
  expect((await p.state()).secrets).toContain('archive-door');
  await p.interact(1019);
  await p.walk(1152);
  await p.climb(1386, 304);
  await p.walk(1480);
  await p.walk(1568);
  await p.tick(340);
  await p.tap('ArrowUp');
  await finish(1830);

  await p.walk(286);
  await p.hold(240, 's');
  await p.walk(406);
  await p.jump(538, 650);
  await p.climb(611, 309);
  await p.walk(691);
  await p.walk(775);
  await p.walk(861);
  await p.hold(570, 'ArrowRight', 'ArrowUp');
  await p.walk(1226);
  await p.hold(520, 'ArrowDown');
  await p.walk(1346);
  await p.jump(1489, 630);
  await p.hold(500, 'ArrowDown');
  await p.walk(1532);
  await p.walk(1792);
  await p.walk(1821);
  await p.climb(1869, 302);
  await p.interact(1965);
  await finish(2108);
  await p.tick(1150);
  await shot(page, info, '11-escape-animation');
  await p.tick(2600);
  await expect(page.getByRole('heading', { name: 'Everyone made it home!' })).toBeVisible();
  await shot(page, info, '11-victory');
  await info.attach('campaign-times', { body: JSON.stringify(results, null, 2), contentType: 'application/json' });

  await page.clock.resume();
  await open(page, 'English', 'Echo');
  await expect(page.getByRole('button', { name: /11\. Escape from Lost World/ })).toHaveText(/✓/);
  await page.getByRole('button', { name: /8\. Neon Labyrinth/ }).click();
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now()) + 150));
  await p.walk(342);
  await p.hold(1220, 'ArrowRight', 'ArrowDown');
  await p.climb(604, 301);
  await p.walk(580);
  await p.walk(659);
  await p.tick(380);
  await p.interact(699);
  await p.walk(1017);
  await p.jump(1150, 690);
  await p.walk(1666);
  expect((await p.state()).carried).toContain('gem-491-400');
  expect((await p.state()).secrets).toEqual([]);
  await p.climb(1268, 321);
  await p.walk(1367);
  await p.interact(1417);
  await p.walk(1666);
  expect((await p.state()).rescues).toContain('coder');
  expect(errors).toEqual([]);
});

test('pauses time, expires and retries from the real screen', async ({ page }) => {
  test.setTimeout(420_000);
  await page.setViewportSize({ width: 800, height: 480 });
  await page.clock.install();
  await open(page);
  await page.getByRole('button', { name: '1. Crash Landing' }).click();
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now()) + 150));
  const p = new Pilot(page);
  await p.tap('Escape');
  const frozen = (await state(page)).timer;
  await p.tick(3000);
  expect((await state(page)).timer).toBe(frozen);
  await page.getByRole('button', { name: 'Resume', exact: true }).last().click({ force: true });
  await p.tick((levels[0].seconds + 1) * 1000);
  await expect(page.getByRole('heading', { name: 'Time’s up! Ready for another try?' })).toBeVisible();
  await page.getByRole('button', { name: 'Retry' }).click({ force: true });
  await p.tick(64);
  expect((await state(page)).timer).toBeGreaterThan(levels[0].seconds - 1);
  expect((await state(page)).rescues).toEqual([]);
});

test('holds and releases keyboard input at real frame cadence', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await open(page, 'English', 'Robot');
  await page.getByRole('button', { name: '1. Crash Landing' }).click();
  await expect(page.locator(canvas)).toBeFocused();
  await expect(page.locator(canvas)).toHaveAttribute('data-state', /crash/);
  const before = await state(page);
  await page.keyboard.down('ArrowRight');
  await expect.poll(async () => (await state(page)).x).toBeGreaterThan(220);
  await page.keyboard.up('ArrowRight');
  await expect.poll(async () => Math.abs((await state(page)).vx)).toBeLessThan(1);
  const after = await state(page);
  expect(after.elapsed - before.elapsed).toBeGreaterThan(0.65);
  const pacing = await sampleFrames(page, 45);
  expect(pacing[22]).toBeLessThan(34);
  expect(pacing[40]).toBeLessThan(65);
  expect((await state(page)).x).toBeCloseTo(after.x, 3);
});

function sampleFrames(page: Page, count: number) {
  return page.evaluate(async count => {
    const samples: number[] = [];
    let previous = await new Promise<number>(requestAnimationFrame);
    for (let i = 0; i < count; i++) {
      const now = await new Promise<number>(requestAnimationFrame);
      samples.push(now - previous);
      previous = now;
    }
    return samples.sort((a, b) => a - b);
  }, count);
}

test.describe('mobile', () => {
  test.use({ viewport: { width: 375, height: 740 }, hasTouch: true });
  test('uses Swedish touch controls, another hero and saved accessibility settings', async ({ page, browserName }, info) => {
  test.skip(browserName !== 'chromium', 'Native touch injection uses Chromium CDP');
  await open(page, 'Svenska', 'Echo');
  await page.getByRole('button', { name: '1. Kraschlandningen' }).tap();
  const board = page.locator(canvas);
  await expect(board).toBeFocused();
  expect((await state(page)).avatar).toBe('echo');
  await page.getByLabel('Stäng av ljudeffekter').check();
  await page.getByLabel('Minskad rörelse').check();
  const right = page.getByRole('button', { name: 'Gå åt höger' });
  const box = (await right.boundingBox())!;
  const client = await page.context().newCDPSession(page);
  const contact = { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) };
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [contact] });
  await expect.poll(async () => (await state(page)).x).toBeGreaterThan(150);
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect.poll(async () => Math.abs((await state(page)).vx)).toBeLessThan(1);
  await expect(page.getByRole('button', { name: 'Hoppa' })).toBeInViewport();
  await expect(page.locator('.lw-hud')).toBeInViewport();
  expect((await board.boundingBox())!.height).toBeGreaterThan(420);
  await shot(page, info, '01-touch-swedish-375');
  await open(page, 'Svenska', 'Echo');
  await expect(page.getByLabel('Stäng av ljudeffekter')).toBeChecked();
  await expect(page.getByLabel('Minskad rörelse')).toBeChecked();
  });
});
