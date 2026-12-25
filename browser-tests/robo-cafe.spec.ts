import { expect, test, type Page, type TestInfo } from '@playwright/test';

test.describe.configure({ mode: 'parallel' });

const titles = ['Cybertron Robo Café', 'Robotkaféet'];
const levels = [
  ['Easy', 'Normal', 'Difficult', 'Very Difficult'],
  ['Lätt', 'Normal', 'Svår', 'Mycket svår'],
];
const recipes = [
  ['Robo Burger', 'Galactic Pizza', 'Energon Sandwich', 'Cosmic Fruit Salad'],
  ['Roboburgare', 'Galaktisk pizza', 'Energonsmörgås', 'Kosmisk fruktsallad'],
];

const game = (page: Page) => page.locator('#robo-cafe');
const button = (page: Page, id: string) => game(page).locator(`button[data-control="${id}"]`);
const ticket = (page: Page, id: number) => game(page).locator(`[data-order="${id}"]`);
const ticketClock = (page: Page, id: number) => ticket(page, id).locator('.cafe-seconds');
const clockInstalled = new WeakSet<Page>();
const baseSeconds = [120, 90, 75, 60];

async function openCafe(page: Page, language: number, level: number, touch = false, guestChef = false) {
  if (!clockInstalled.has(page)) {
    await page.clock.install();
    clockInstalled.add(page);
  }
  await page.goto('/');
  const press = async (label: string) => {
    const target = page.getByRole('button', { name: label, exact: true });
    if (touch) await target.tap();
    else await target.click();
  };
  await press(language ? 'Svenska' : 'English');
  const gameCard = page.locator('#choices button[data-game="cafe"]');
  expect(await gameCard.innerText()).toBe(titles[language]);
  if (touch) await gameCard.tap();
  else await gameCard.click();
  await press(levels[language][level]);
  await press(guestChef ? language ? 'Kock Pixel' : 'Chef Pixel' : 'Robot');
  await expect(page.getByRole('heading', { name: titles[language], exact: true })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', language ? 'sv-SE' : 'en-GB');
  await expect(game(page).locator('.cafe-ticket')).toHaveCount(1);
}

async function press(page: Page, id: string, touch = false) {
  const target = button(page, id);
  if (touch) await target.tap();
  else await target.click();
}

async function openSeats(page: Page, count: number, touch = false) {
  await press(page, 'skip', touch);
  for (let seat = 1; seat < count; seat++) {
    await page.clock.fastForward(8150);
    await expect(game(page).locator('.cafe-ticket')).toHaveCount(seat + 1);
  }
}

// Read the visible recipe pictures and counts from the selected ticket, then press the matching controls.
async function collect(page: Page, id: number, touch = false) {
  const items = await ticket(page, id).locator('[data-item]').all();
  for (const item of items) {
    const ingredient = await item.getAttribute('data-item');
    const [picked, needed] = (await item.locator('b').innerText()).split('/').map(Number);
    for (let count = picked; count < needed; count++) await press(page, `pick-${ingredient}`, touch);
    await expect(item.locator('b')).toHaveText(`${needed}/${needed}`);
  }
}

async function cook(page: Page, id: number, touch = false) {
  const steps = await ticket(page, id).locator('[data-step]').all();
  for (const step of steps) {
    if (await step.getAttribute('data-status') === 'done') continue;
    const task = await step.getAttribute('data-step');
    const station = task === 'plate' ? 'assemble' : task === 'drink' ? 'mix' : task === 'finish' ?
      ((await step.textContent())?.match(/Bake|Grädda/) ? 'oven' : 'grill') : task!;
    await press(page, station, touch);
    await page.clock.fastForward(task === 'finish' ? 4350 : { chop: 1150, assemble: 850, grill: 3750, mix: 1650 }[station]!);
    await expect(step).toHaveAttribute('data-status', 'done', { timeout: 8000 });
  }
}

async function screenshot(page: Page, info: TestInfo, stage: string) {
  const filename = info.outputPath(`${stage}.png`);
  await page.screenshot({ path: filename });
  await info.attach(stage, { path: filename, contentType: 'image/png' });
}

async function serve(page: Page, id: number, touch = false) {
  await expect(ticket(page, id).locator('.cafe-ready')).toBeVisible();
  await press(page, 'pass', touch);
  await press(page, `serve-${id}`, touch);
  await expect(ticket(page, id)).toHaveAttribute('data-served', 'true');
}

async function observeEffects(page: Page) {
  await page.addInitScript(() => {
    const sounds: string[] = [];
    Object.assign(window, { cafeSounds: sounds });
    const startTone = OscillatorNode.prototype.start;
    const createTone = BaseAudioContext.prototype.createOscillator;
    BaseAudioContext.prototype.createOscillator = function () {
      const tone = createTone.call(this);
      let pitch = 0;
      const setPitch = tone.frequency.setValueAtTime.bind(tone.frequency);
      tone.frequency.setValueAtTime = (value, start) => {
        pitch = value;
        return setPitch(value, start);
      };
      tone.start = (...args) => {
        sounds.push(`${tone.type} ${pitch}`);
        startTone.apply(tone, args);
      };
      return tone;
    };
    const startNoise = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.buffer && this.buffer.duration < 1) sounds.push('sizzle');
      startNoise.apply(this, args);
    };
  });
  return () => page.evaluate(() => (window as Window & { cafeSounds: string[] }).cafeSounds);
}

for (const language of [0, 1]) {
  for (const level of [0, 1, 2, 3]) {
    const viewport = [{ width: 1366, height: 768 }, { width: 1920, height: 1080 }, { width: 2560, height: 1440 }, { width: 1920, height: 1080 }][level];
    test(`${language ? 'Swedish' : 'English'} level ${level + 1} serves a real order at ${viewport.width}×${viewport.height}`, async ({ page }, info) => {
      await page.setViewportSize(viewport);
      await openCafe(page, language, level);
      const visibleText = await game(page).innerText();
      expect(visibleText).toBe(visibleText.toLocaleUpperCase(language ? 'sv-SE' : 'en-GB'));
      expect(await button(page, 'oven').innerText()).toBe(language ? 'GRÄDDA' : 'BAKE');
      await expect(ticketClock(page, 0)).toHaveText(`${baseSeconds[level]}s`);
      await expect(game(page).locator('.cafe-chef')).toHaveText('Robot');
      await expect(game(page).locator('.cafe-top .cafe-collection')).toBeVisible();
      await expect(game(page).locator('#cafe-orders-title')).toHaveText(language ? 'Beställningar' : 'Orders');
      if (level) await openSeats(page, level + 1);
      const layout = await game(page).evaluate(root => {
        const bounds = (selector: string) => root.querySelector(selector)!.getBoundingClientRect().toJSON();
        const splitWords = [...root.querySelectorAll('.cafe-ticket-items li > span')].filter(label => {
          if (/\s/.test(label.textContent ?? '')) return false;
          const word = document.createRange();
          word.selectNodeContents(label);
          return word.getClientRects().length > 1;
        }).map(label => label.textContent);
        return {
          width: document.documentElement.scrollWidth,
          kitchen: bounds('.cafe-kitchen'), workbench: bounds('.cafe-workbench'), orders: bounds('.cafe-orders'),
          shelves: bounds('.cafe-shelves'), top: bounds('.cafe-top'), splitWords,
        };
      });
      expect(layout.width).toBe(viewport.width);
      expect(layout.splitWords).toEqual([]);
      expect(layout.kitchen.width).toBeGreaterThan(viewport.width * 0.94);
      expect(layout.workbench.height).toBeGreaterThan(viewport.height * 0.19);
      expect(layout.top.bottom).toBeLessThanOrEqual(layout.orders.top);
      expect(layout.orders.bottom).toBeLessThanOrEqual(layout.kitchen.top);
      expect(layout.workbench.bottom).toBeLessThanOrEqual(layout.shelves.top);
      expect(layout.shelves.bottom).toBeLessThanOrEqual(viewport.height);
      if (language === 0) await screenshot(page, info, 'orders-and-kitchen');
      const id = level;
      await expect(ticket(page, id).locator('.cafe-dish-name')).toHaveText(recipes[language][id]);
      if (id) await press(page, `order-${id}`);
      if (level === 3) await expect(ticket(page, id).locator('.cafe-drink')).toHaveAccessibleName(language ? 'Apelsindryck' : 'Orange drink');
      await collect(page, id);
      await cook(page, id);
      await serve(page, id);
      await expect(game(page).locator('.cafe-tally')).toContainText('1/8');
      await expect(game(page).locator('.cafe-wallet')).toHaveText('4');
      if (language === 0 && level === 1) await screenshot(page, info, 'customer-recharging');
      await page.clock.fastForward(1500);
      await expect(ticket(page, level + 1)).toBeVisible();
      await press(page, 'back');
      await expect(page.getByRole('heading', { name: language ? 'Välj ett spel' : 'Choose a game' })).toBeVisible();
    });
  }
}

test('complete an Easy shift, recover from wrong picks and unlock the recipes and decorations', async ({ page }, info) => {
  test.setTimeout(90_000);
  const effects = info.project.use.browserName === 'chromium' ? await observeEffects(page) : undefined;
  await page.setViewportSize({ width: 1366, height: 768 });
  await openCafe(page, 0, 0);
  await expect(button(page, 'pick-bun')).toHaveAttribute('data-guide', 'true');
  await press(page, 'pick-tomato');
  await expect(game(page).locator('.cafe-message')).toHaveText('Try a picture from this ticket.');
  await expect(ticket(page, 0).locator('[data-item="bun"] b')).toHaveText('0/1');
  await press(page, 'pick-bun');
  await press(page, 'pick-bun');
  await expect(game(page).locator('.cafe-message')).toHaveText('You already have enough of that ingredient.');
  await expect(ticket(page, 0).locator('[data-item="bun"] b')).toHaveText('1/1');

  for (let id = 0; id < 8; id++) {
    await expect(ticket(page, id)).toBeVisible();
    if (id < 4) await expect(ticket(page, id).locator('.cafe-dish-name')).toHaveText(recipes[0][id]);
    if (id === 3) {
      await expect(button(page, 'pick-apple')).toBeVisible();
      await expect(button(page, 'pick-rice')).toHaveCount(0);
    }
    if (id === 4) {
      await expect(ticket(page, id).locator('.cafe-dish-name')).toHaveText('Sushi');
      await expect(button(page, 'pick-apple')).toHaveCount(0);
      expect(await button(page, 'pick-rice').innerText()).toBe('RICE');
      expect(await button(page, 'pick-salmon').innerText()).toBe('SALMON');
      expect(await button(page, 'pick-salmon').locator('img').getAttribute('src'))
        .not.toBe(await button(page, 'pick-rice').locator('img').getAttribute('src'));
      await screenshot(page, info, 'sushi-stock');
    }
    if (id === 5) await expect(ticket(page, id).locator('.cafe-dish-name')).toHaveText('Shrimp Wrap');
    await collect(page, id);
    await cook(page, id);
    await serve(page, id);
    if (id === 3) await expect(game(page).locator('.cafe-collection')).toContainText('Next unlock at 6 · Neon star');
    if (id === 0 && effects) {
      await expect.poll(effects).toEqual(expect.arrayContaining(['sine 290', 'sine 490', 'triangle 180', 'sizzle', 'sine 420', 'sine 580']));
    }
    if (id === 1) await expect(game(page)).toHaveAttribute('data-moon', 'true');
    if (id === 5) await expect(game(page)).toHaveAttribute('data-star', 'true');
    await page.clock.fastForward(1500);
  }
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('dialog')).toContainText('Meals served · 8');
  await expect(page.getByRole('dialog')).toContainText('32 cubes earned this shift');
  await screenshot(page, info, 'shift-summary');
  await press(page, 'again');
  await expect(game(page).locator('.cafe-tally')).toContainText('0/8');
  await expect(game(page).locator('.cafe-wallet')).toHaveText('32');
  await press(page, 'pick-bun');
  await press(page, 'restart');
  await expect(ticket(page, 0).locator('[data-item="bun"] b')).toHaveText('0/1');
  await press(page, 'mute');
  await expect(button(page, 'mute')).toHaveAttribute('aria-pressed', 'false');
  await openCafe(page, 0, 0);
  await expect(game(page).locator('.cafe-wallet')).toHaveText('32');
  await expect(button(page, 'mute')).toHaveAttribute('aria-pressed', 'false');
  await expect(button(page, 'skip')).toBeHidden();
});

test('plan concurrent cooking, freeze timers, and recover from serving the wrong seat', async ({ page }, info) => {
  await page.setViewportSize({ width: 2560, height: 1440 });
  await openCafe(page, 0, 3);
  await openSeats(page, 4);
  await collect(page, 0);
  await press(page, 'order-1');
  await collect(page, 1);
  await press(page, 'order-0');
  await press(page, 'chop');
  await press(page, 'grill');
  await press(page, 'order-1');
  await press(page, 'mix');
  await press(page, 'chop');
  await expect(game(page).locator('[data-job="0-grill"]')).toBeVisible();
  await expect(game(page).locator('[data-job="1-drink"]')).toBeVisible();
  await screenshot(page, info, 'concurrent-kitchen');

  const bars = game(page).locator('.cafe-cooking, .cafe-countdown');
  const readBars = () => bars.evaluateAll(nodes => nodes.map(node => (node as HTMLProgressElement).value));
  await press(page, 'help');
  await expect(page.getByRole('dialog')).toContainText('Match its pictures');
  const reading = await readBars();
  await page.clock.fastForward(12_000);
  expect(await readBars()).toEqual(reading);
  await press(page, 'resume');
  await press(page, 'pause');
  await expect(page.getByRole('dialog')).toContainText('The kitchen is paused');
  const paused = await readBars();
  await page.clock.fastForward(12_000);
  expect(await readBars()).toEqual(paused);
  await press(page, 'resume');

  // Change the browser visibility presented to the page and dispatch its normal lifecycle event.
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  const hidden = await readBars();
  await page.clock.fastForward(12_000);
  expect(await readBars()).toEqual(hidden);
  await page.evaluate(() => {
    Reflect.deleteProperty(document, 'hidden');
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.clock.fastForward(1500);
  await expect(ticket(page, 1).locator('[data-step="chop"]')).toHaveAttribute('data-status', 'done');
  await cook(page, 1);
  await press(page, 'pass');
  await press(page, 'serve-0');
  await expect(game(page).locator('.cafe-message')).toHaveText('Look for the seat marked on your tray.');
  await expect(game(page).locator('.cafe-wallet')).toHaveText('0');
  await press(page, 'serve-1');
  await expect(game(page).locator('.cafe-wallet')).toHaveText('4');
  await page.clock.fastForward(1500);
  await expect(ticket(page, 4)).toBeVisible();
  await press(page, 'order-0');
  await cook(page, 0);
  await serve(page, 0);
});

test('Easy pauses for the tutorial, signals low patience and can serve an overdue order', async ({ page }, info) => {
  await openCafe(page, 0, 0);
  const timer = ticket(page, 0).locator('.cafe-patience');
  await page.clock.fastForward(125_000);
  await expect(ticketClock(page, 0)).toHaveText('120s');
  await expect(timer).toHaveAttribute('data-band', 'high');

  await press(page, 'skip');
  await page.clock.fastForward(61_000);
  await expect(timer).toHaveAttribute('data-band', 'middle');
  await expect(ticketClock(page, 0)).toHaveText(/5[89]s/);
  await page.clock.fastForward(31_000);
  await expect(timer).toHaveAttribute('data-band', 'low');
  await expect(ticketClock(page, 0)).toHaveText(/2[78]s/);
  await screenshot(page, info, 'patience-low');

  await page.clock.fastForward(29_000);
  await expect(ticketClock(page, 0)).toHaveText('0s');
  await expect(ticket(page, 0)).toHaveAttribute('data-state', 'active');
  await expect(ticket(page, 0)).toContainText('Bonus ended');
  await collect(page, 0);
  await cook(page, 0);
  await serve(page, 0);
  await expect(game(page).locator('.cafe-wallet')).toHaveText('3');
});

test('Normal customers politely leave at zero and the café keeps earned cubes', async ({ page }, info) => {
  await openCafe(page, 0, 1);
  await press(page, 'skip');
  await collect(page, 0);
  await cook(page, 0);
  await serve(page, 0);
  await expect(game(page).locator('.cafe-wallet')).toHaveText('4');
  await page.clock.fastForward(1500);

  await expect(ticket(page, 1)).toBeVisible();
  await expect(ticketClock(page, 1)).toHaveText(/100s|99s/);
  await collect(page, 1);
  await cook(page, 1);
  await press(page, 'pass');
  const remaining = parseInt(await ticketClock(page, 1).innerText(), 10);
  await page.clock.fastForward((remaining + 1) * 1000);
  await expect(ticket(page, 1)).toHaveAttribute('data-state', 'left');
  await expect(ticket(page, 1)).toContainText('See you soon!');
  await expect(button(page, 'serve-1')).toHaveCount(0);
  await expect(button(page, 'pass')).toContainText('Take tray');
  await expect(game(page).locator('.cafe-wallet')).toHaveText('4');
  await screenshot(page, info, 'customer-goodbye');
  await page.clock.fastForward(1500);
  await expect(ticket(page, 1)).toHaveCount(0);
  await expect(game(page).locator('.cafe-ticket[data-state="active"]').first()).toBeVisible();
  await expect(game(page).locator('.cafe-summary-actions')).toHaveCount(0);
});

test('an ingredient tap at expiry cannot apply to the next customer', async ({ page }) => {
  await openCafe(page, 0, 1);
  await openSeats(page, 2);
  await button(page, 'pick-tomato').evaluate(target => {
    const meter = document.querySelector<HTMLProgressElement>('[data-order="0"] .cafe-countdown')!;
    const expiredAt = performance.now() + meter.value / meter.max * 90_000 + 100;
    const originalNow = Object.getOwnPropertyDescriptor(performance, 'now');
    Object.defineProperty(performance, 'now', { configurable: true, value: () => expiredAt });
    try {
      (target as HTMLButtonElement).click();
    } finally {
      if (originalNow) Object.defineProperty(performance, 'now', originalNow);
      else Reflect.deleteProperty(performance, 'now');
    }
  });
  await expect(ticket(page, 0)).toHaveAttribute('data-state', 'left');
  await expect(ticket(page, 1)).toHaveAttribute('data-selected', 'true');
  await expect(ticket(page, 1).locator('[data-item="tomato"] b')).toHaveText('0/2');
});

test.describe('narrow touch screen', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('taps through a Swedish meal with the ticket visible while working', async ({ page }, info) => {
    await openCafe(page, 1, 0, true, true);
    await expect(game(page).locator('.cafe-chef')).toHaveText('Kock Pixel');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    const smallTargets = await game(page).locator('.cafe-controls button, .cafe-ingredients button, .cafe-station button')
      .evaluateAll(buttons => buttons.filter(node => {
        const box = node.getBoundingClientRect();
        return box.width < 44 || box.height < 44;
      }).length);
    expect(smallTargets).toBe(0);
    await screenshot(page, info, 'mobile-orders-and-kitchen');
    await collect(page, 0, true);
    const ticketBounds = (await ticket(page, 0).boundingBox())!;
    expect(ticketBounds.y).toBeGreaterThanOrEqual(0);
    expect(ticketBounds.y + ticketBounds.height).toBeLessThan(420);
    await cook(page, 0, true);
    await screenshot(page, info, 'mobile-ready-to-serve');
    await serve(page, 0, true);
    await expect(game(page).locator('.cafe-wallet')).toHaveText('4');
  });

  test('switches between customers and serves the second seat by touch', async ({ page }, info) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await openCafe(page, 0, 1, true);
    await openSeats(page, 2, true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
    await expect(button(page, 'pick-bun')).toBeVisible();
    await expect(button(page, 'pick-sauce')).toHaveCount(0);
    await press(page, 'seat-1', true);
    await expect(button(page, 'seat-1')).toHaveAttribute('aria-pressed', 'true');
    await expect(button(page, 'pick-bun')).toHaveCount(0);
    await expect(button(page, 'pick-sauce')).toBeVisible();
    await expect(ticket(page, 1)).toBeInViewport({ ratio: 0.95 });
    await collect(page, 1, true);
    await cook(page, 1, true);
    await press(page, 'pass', true);
    await screenshot(page, info, 'mobile-second-seat-tray');
    await press(page, 'serve-1', true);
    await expect(ticket(page, 1)).toHaveAttribute('data-served', 'true');
    await expect(game(page).locator('.cafe-wallet')).toHaveText('4');
  });
});

test('a stale tab can change its settings and serve without overwriting existing rewards', async ({ page, context }) => {
  test.setTimeout(45_000);
  const second = await context.newPage();
  await openCafe(second, 0, 0);
  await page.bringToFront();
  await openCafe(page, 0, 0);
  await collect(page, 0);
  await cook(page, 0);
  await serve(page, 0);
  await expect(game(page).locator('.cafe-wallet')).toHaveText('4');
  await second.bringToFront();
  await expect.poll(() => second.evaluate(() => document.hidden)).toBe(false);
  await press(second, 'mute');
  await expect(game(second).locator('.cafe-wallet')).toHaveText('4');
  await collect(second, 0);
  await cook(second, 0);
  await serve(second, 0);
  await expect(game(second).locator('.cafe-wallet')).toHaveText('8');
  await page.bringToFront();
  await openCafe(page, 0, 0);
  await expect(game(page).locator('.cafe-wallet')).toHaveText('8');
  await expect(button(page, 'mute')).toHaveAttribute('aria-pressed', 'false');
});
