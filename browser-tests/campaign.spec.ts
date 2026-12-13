import { openClassic, continueGame } from './start';
import { expect, test, type Page } from '@playwright/test';
import { createRound, directions, exitTile, move, roundAnswer, type Direction, type Tile } from '../src/maze';
import type { Exercise } from '../src/alphabet-hunt';

const stepDelay = 340;

async function open(page: Page) {
  await page.clock.install();
  await openClassic(page);
  await expect(page.locator('#maze canvas')).toBeVisible();
}

async function choose(page: Page, mode: RegExp, level?: string) {
  if (await page.locator('#game-menu').getAttribute('open') === null) await page.locator('#game-menu summary').click();
  await page.getByRole('radio', { name: mode }).check();
  if (level) await page.getByRole('combobox', { name: 'Learning level' }).selectOption(level);
  await page.locator('#start-level').click();
}

function buildExercise(answers: string[], choices: (answer: string) => string[]): Exercise {
  const steps = answers.map(letter => ({ letter, choices: choices(letter) }));
  return { ...steps[0], audio: '', lesson: { id: 'browser-fixture', prompt: '', steps } };
}

function routeTo(round: ReturnType<typeof createRound>, destination: Tile): Direction[] {
  const queue = [{ round, route: [] as Direction[] }];
  const seen = new Set<string>();
  for (const { round: current, route } of queue) {
    const { x, y } = current.player;
    if (x === destination.x && y === destination.y) return route;
    const key = `${x},${y}`;
    if (seen.has(key)) continue;
    seen.add(key);
    for (const direction of directions) {
      const next = move(current, direction);
      if (next !== current && next.status !== 'retry' && next.status !== 'restarted') {
        queue.push({ round: next, route: [...route, direction] });
      }
    }
  }
  throw new Error(`No path to (${destination.x}, ${destination.y}) in the seeded test maze`);
}

async function walk(page: Page, round: ReturnType<typeof createRound>, destination: Tile) {
  const route = routeTo(round, destination);
  for (const direction of route) {
    await page.keyboard.press(`Arrow${direction[0].toUpperCase()}${direction.slice(1)}`);
    await page.clock.runFor(stepDelay);
    round = move(round, direction);
  }
  return round;
}

for (const { mode, title, language, word, complete } of [
  { mode: /Word Builder/, title: 'Word Builder', language: 'en-GB', word: 'CAT', complete: 'Market powered!' },
  { mode: /Ordbygge/, title: 'Ordbygge', language: 'sv-SE', word: 'KATT', complete: 'Marknaden har fått ström!' },
]) {
  test(`finishes ${title} in ${language} through the exit`, async ({ page }) => {
    await open(page);
    await page.locator('#language').selectOption(language);
    await choose(page, mode);
    await expect(page.locator('#mission-title')).toHaveText(title);
    await expect(page.locator('#lesson-visual img')).toBeVisible();
    await expect(page.locator('#word-slots')).toHaveText([...word].join(' '));
    await expect.poll(() => page.locator('#prompt-audio').evaluate((audio: HTMLAudioElement) => audio.currentTime)).toBeGreaterThan(0);

    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const exercise = buildExercise([...word], letter => [...letters.slice(letters.indexOf(letter), letters.indexOf(letter) + 3)]);
    let round = createRound(0, exercise);
    for (let index = 0; index < word.length; index += 1) {
      const answer = round.cubes.find(cube => cube.letter === roundAnswer(round))!;
      round = await walk(page, round, answer.tile);
      await expect(page.locator('#level-progress')).toContainText(`${index + 1} / ${word.length}`);
      await expect(page.getByText(complete)).toBeHidden();
      if (language === 'sv-SE' && index === 1) {
        await page.getByRole('button', { name: 'Pausa' }).click();
        await expect(page.getByText('Dina framsteg har sparats på den här enheten.')).toBeVisible();
        await page.reload();
        await continueGame(page, 'sv-SE');
        await expect(page.locator('#level-progress')).toContainText('2 / 4');
        await expect(page.locator('#pause')).toHaveText('Pausa');
      }
    }
    await walk(page, round, exitTile);
    await expect(page.getByText(complete)).toBeVisible();
    await page.locator('#back-to-menu').click();
    await expect(page.locator('#game-menu')).toHaveAttribute('open', '');
    await expect(page.locator('#game-options option[value="transit"]')).toBeEnabled();
    await expect(page.locator('#game-options option[value="courier"]')).toBeEnabled();
  });
}

test('completes counting and addition in Number Mission', async ({ page }) => {
  await open(page);
  await choose(page, /Number Mission/);
  await expect(page.locator('#lesson-visual i')).toHaveCount(1);
  let round = createRound(0, buildExercise(['1'], () => ['1', '2', '3']));
  round = await walk(page, round, round.cubes.find(cube => cube.letter === '1')!.tile);
  await expect(page.locator('#status')).toContainText('gate is open');
  await walk(page, round, exitTile);
  await expect(page.getByText('Market powered!')).toBeVisible();
  await page.locator('#back-to-menu').click();
  await page.getByRole('combobox', { name: 'Learning level' }).selectOption('challenge');
  await page.locator('#start-level').click();
  await expect(page.locator('#objective')).toHaveText('What is 2 + 2?');
  round = createRound(0, buildExercise(['4'], () => ['4', '5', '6', '7']));
  round = await walk(page, round, round.cubes.find(cube => cube.letter === '4')!.tile);
  await walk(page, round, exitTile);
  await expect(page.getByText('Market powered!')).toBeVisible();
  await expect(page.locator('#round-score')).toHaveText('35 points');
  await page.getByRole('button', { name: 'Play again' }).click();
  await expect(page.locator('#objective')).toHaveText('What is 3 + 2?');
  round = createRound(1, buildExercise(['5'], () => ['5', '6', '7', '8']));
  round = await walk(page, round, round.cubes.find(cube => cube.letter === '5')!.tile);
  await walk(page, round, exitTile);
  await expect(page.getByText('Market powered!')).toBeVisible();
});

test('completes Swedish counting and addition in Taluppdrag', async ({ page }) => {
  await open(page);
  await page.locator('#language').selectOption('sv-SE');
  await choose(page, /Taluppdrag/);
  await expect(page.locator('#objective')).toHaveText('Räkna energikuberna.');
  const counted = createRound(0, buildExercise(['1'], () => ['1', '2', '3']));
  const countGate = await walk(page, counted, counted.cubes.find(cube => cube.letter === '1')!.tile);
  await walk(page, countGate, exitTile);
  await expect(page.getByText('Marknaden har fått ström!')).toBeVisible();
  await page.locator('#back-to-menu').click();
  await page.getByRole('combobox', { name: 'Lärandenivå' }).selectOption('challenge');
  await page.locator('#start-level').click();
  await expect(page.locator('#objective')).toHaveText('Vad är 2 + 2?');
  await expect(page.locator('#prompt-audio')).toHaveAttribute('src', /sv-se-sum-2-2/);
  const addition = createRound(0, buildExercise(['4'], () => ['4', '5', '6', '7']));
  const openGate = await walk(page, addition, addition.cubes.find(cube => cube.letter === '4')!.tile);
  await walk(page, openGate, exitTile);
  await expect(page.getByText('Marknaden har fått ström!')).toBeVisible();
});

test('a muted Swedish first-round tutorial uses the written clue', async ({ page }) => {
  await open(page);
  await page.locator('#language').selectOption('sv-SE');
  await page.locator('#audio-settings-label').click();
  await page.locator('#speech-volume').press('Home');
  await page.locator('#speech-volume').blur();
  const tutorial = page.getByRole('region', { name: 'Första omgången' });
  await expect(tutorial).toContainText('Flytta roboten');
  await page.keyboard.press('ArrowDown');
  await expect(tutorial).toContainText('Läs bokstaven');
  await expect(page.locator('#prompt-audio')).toHaveJSProperty('paused', true);
});

test('switches Alphabet Hunt between lowercase, initial sounds, and whole words', async ({ page }) => {
  await open(page);
  await choose(page, /Alphabet Hunt/, 'practice');
  await expect(page.locator('#objective')).toHaveText('Find lowercase a.');
  let round = createRound(0, buildExercise(['a'], () => ['a', 'b', 'c', 'd']));
  round = await walk(page, round, round.cubes.find(cube => cube.letter === 'a')!.tile);
  await walk(page, round, exitTile);
  await expect(page.getByText('Market powered!')).toBeVisible();
  await page.locator('#back-to-menu').click();
  await page.getByRole('combobox', { name: 'Learning level' }).selectOption('challenge');
  await page.locator('#start-level').click();
  await expect(page.locator('#objective')).toHaveText('Which letter starts fish?');
  await expect(page.locator('#prompt-audio')).toHaveAttribute('src', /sound-fish/);
  await choose(page, /Alphabet Hunt/, 'expert');
  await expect(page.locator('#prompt-audio')).toHaveAttribute('src', /word-cat/);
  await expect(page.locator('#word-slots')).toHaveText('· · ·');
  await page.getByRole('button', { name: 'Show written clue' }).click();
  await expect(page.locator('#word-slots')).toHaveText('C A T');
});

test.describe('campaign persistence', () => {
  test.use({ serviceWorkers: 'allow' });

  test('unlocks all districts and robot forms and keeps them after a reload and language change', async ({ page, context, browserName }) => {
    await open(page);
    await choose(page, /Number Mission/);
    const exercise = buildExercise(['1'], () => ['1', '2', '3']);
    for (const [world, next, message] of [
      ['neon', 'transit', 'Market powered!'],
      ['transit', 'garden', 'Transit Works powered!'],
      ['garden', '', 'Sky Gardens powered!'],
    ] as const) {
      let round = createRound(0, exercise, 'relaxed', world);
      round = await walk(page, round, round.cubes.find(cube => cube.letter === '1')!.tile);
      await walk(page, round, exitTile);
      await expect(page.getByText(message)).toBeVisible();
      await page.locator('#back-to-menu').click();
      if (next) {
        await page.getByRole('combobox', { name: 'District' }).selectOption(next);
        await page.locator('#start-level').click();
      }
    }
    await expect(page.locator('#game-options option[value="turbo"]')).toBeEnabled();
    await expect(page.locator('#game-options option[value="lumen"]')).toBeEnabled();
    await page.getByRole('combobox', { name: 'Robot form' }).selectOption('lumen');
    await page.locator('#start-level').click();
    await page.getByRole('button', { name: 'Pause' }).click();
    await expect(page.getByText('Progress saved on this device.')).toBeVisible();
    if (browserName === 'chromium') {
      if (await page.locator('#game-menu').getAttribute('open') === null) await page.locator('#game-menu summary').click();
      await expect(page.getByText('Ready to play offline')).toBeVisible({ timeout: 15_000 });
      await context.setOffline(true);
    }
    await page.reload();
    await continueGame(page);
    await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
    await page.locator('#game-menu summary').click();
    await expect(page.getByRole('combobox', { name: 'Robot form' })).toHaveValue('lumen');
    await expect(page.locator('#game-options option[value="courier"]')).toBeEnabled();
    await page.locator('#language').selectOption('sv-SE');
    for (const unlock of ['transit', 'garden', 'courier', 'turbo', 'lumen']) {
      await expect(page.locator(`#game-options option[value="${unlock}"]`)).toBeEnabled();
    }
    await expect(page.locator('#game-options select').filter({ has: page.locator('option[value="lumen"]') })).toHaveValue('lumen');
    if (browserName === 'chromium') {
      await page.reload();
      await continueGame(page, 'sv-SE');
      await expect(page.locator('#language')).toHaveValue('sv-SE');
      for (const unlock of ['transit', 'garden', 'courier', 'turbo', 'lumen']) {
        await expect(page.locator(`#game-options option[value="${unlock}"]`)).toBeEnabled();
      }
    }
  });
});

test('plays music in a district, ducks it under speech, and saves its own mute setting', async ({ page }) => {
  await open(page);
  await choose(page, /Number Mission/);
  const music = page.locator('#music-audio');
  await expect.poll(() => music.evaluate((audio: HTMLAudioElement) => !audio.paused && audio.volume < 0.35)).toBe(true);
  await page.locator('#audio-settings-label').click();
  await page.locator('#music-volume').press('Home');
  await expect(music).toHaveJSProperty('paused', true);
  await expect(page.locator('#prompt-audio')).toHaveJSProperty('volume', 1);
  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(page.getByText('Progress saved on this device.')).toBeVisible();
  await page.reload();
  await continueGame(page);
  await page.locator('#audio-settings-label').click();
  await expect(page.locator('#music-volume')).toHaveValue('0');
});

async function forceCanvas(page: Page) {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind: string, ...args: unknown[]) {
      if (kind.includes('webgl')) return null;
      return Reflect.apply(getContext, this, [kind, ...args]);
    } as typeof getContext;
  });
}

test('keeps the maze playable in the Canvas rendering fallback', async ({ page }) => {
  await forceCanvas(page);
  await open(page);
  await choose(page, /Number Mission/);
  expect(await page.locator('#maze canvas').evaluate((canvas: HTMLCanvasElement) => Boolean(canvas.getContext('2d')))).toBe(true);
  const start = createRound(0, buildExercise(['1'], () => ['1', '2', '3']));
  const target = start.cubes.find(cube => cube.letter === '1')!;
  const openGate = await walk(page, start, target.tile);
  await walk(page, openGate, exitTile);
  await expect(page.getByText('Market powered!')).toBeVisible();
});

test('renders the player between tile centers during a keyboard step', async ({ page }) => {
  await forceCanvas(page);
  await open(page);
  const canvas = page.locator('#maze canvas');
  const heroLeft = () => canvas.evaluate((surface: HTMLCanvasElement) => {
    const region = surface.getContext('2d')!.getImageData(32, 32, 64, 32);
    let left = region.width;
    for (let i = 0; i < region.data.length; i += 4) {
      if (region.data[i] === 0x54 && region.data[i + 1] === 0xe6 && region.data[i + 2] === 0xff) {
        left = Math.min(left, i / 4 % region.width);
      }
    }
    return left;
  });
  await page.clock.runFor(40);
  const start = await heroLeft();
  await page.keyboard.press('ArrowRight');
  await page.clock.runFor(80);
  const during = await heroLeft();
  await page.clock.runFor(280);
  const finish = await heroLeft();
  expect(finish - start).toBe(32);
  expect(during).toBeGreaterThan(start);
  expect(during).toBeLessThan(finish);
});

test('moves touch controls beside the maze in a landscape phone viewport', async ({ page }) => {
  await page.setViewportSize({ width: 740, height: 360 });
  await open(page);
  await choose(page, /Alphabet Hunt/);
  const board = (await page.locator('.board').boundingBox())!;
  const controls = (await page.locator('#directions').boundingBox())!;
  expect(controls.x).toBeGreaterThanOrEqual(board.x + board.width);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(740);
});

test('fits the board and objective on desktop throughout a district', async ({ page }) => {
  await open(page);
  await page.locator('#language').selectOption('sv-SE');
  await choose(page, /Taluppdrag/);
  for (const [width, height] of [[1100, 900], [1366, 768], [1920, 900], [1024, 600]]) {
    await page.setViewportSize({ width, height });
    const canvas = (await page.locator('#maze canvas').boundingBox())!;
    expect(canvas.y + canvas.height).toBeLessThanOrEqual(height);
    expect(canvas.width / canvas.height).toBeCloseTo(19 / 14, 2);
    expect(canvas.width).toBeGreaterThan(400);
    await expect(page.locator('#directions')).toBeInViewport();
    await expect(page.locator('#objective')).toBeInViewport();
  }
  await expect(page.locator('#objective')).toHaveCSS('font-weight', '800');
});

test('keeps the southern exit visible during play', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 800 });
  await open(page);
  await choose(page, /Number Mission/);
  const start = createRound(0, buildExercise(['1'], () => ['1', '2', '3']));
  const openGate = await walk(page, start, start.cubes.find(cube => cube.letter === '1')!.tile);
  await walk(page, openGate, exitTile);
  await expect(page.locator('#again')).toBeInViewport();
});

test('starts with three new performers available and restores the chosen performer', async ({ page }) => {
  await open(page);
  await page.locator('#game-menu summary').click();
  const character = page.getByRole('combobox', { name: 'Character', exact: true });
  const form = page.getByRole('combobox', { name: 'Robot form' });
  for (const id of ['nova', 'lyra', 'echo']) {
    await expect(character.locator(`option[value="${id}"]`)).toHaveJSProperty('disabled', false);
    await character.selectOption(id);
    await expect(form).toBeDisabled();
    await expect(form).toHaveValue('standard');
  }
  await expect(character.locator('option[value="courier"]')).toHaveJSProperty('disabled', true);
  await page.locator('#start-level').click();
  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(page.getByText('Progress saved on this device.')).toBeVisible();
  await page.reload();
  await continueGame(page);
  await page.locator('#game-menu summary').click();
  await expect(character).toHaveValue('echo');
});

for (const touch of [false, true]) {
  test.describe(touch ? 'touch journey' : 'keyboard journey', () => {
    test.use({ hasTouch: touch, viewport: touch ? { width: 360, height: 740 } : { width: 1280, height: 800 } });
    test('solving the first letter opens the gate and unlocks words', async ({ page }) => {
      await page.clock.install();
      await page.goto('/');
      const select = async (selector: string) => {
        const button = page.locator(selector).first();
        if (touch) await button.tap();
        else await button.click();
      };
      await select(touch ? '#welcome [lang="sv-SE"]' : '#welcome [lang="en-GB"]');
      await select('#choices button');
      await select('#choices button');
      await select('#ready');
      const controls = await page.locator('#directions').boundingBox();
      let round = createRound(0, buildExercise(['B'], () => ['B', 'C', 'D', 'E']), 'relaxed', 'neon', 'slow');
      for (const tile of [round.cubes.find(cube => cube.letter === 'B')!.tile, exitTile]) {
        for (const direction of routeTo(round, tile)) {
          if (touch) await select(`[data-direction="${direction}"]`);
          else await page.keyboard.press(`Arrow${direction[0].toUpperCase()}${direction.slice(1)}`);
          await page.clock.runFor(540);
          round = move(round, direction);
        }
        if (tile !== exitTile) {
          await expect(page.locator('#objective')).toContainText(touch ? 'porten' : 'gate');
          await expect(page.locator('#briefing')).toBeHidden();
          await expect(page.locator('#indicator .lit')).toHaveText('B');
          expect(await page.locator('#directions').boundingBox()).toEqual(controls);
          await select('#replay');
          await expect(page.locator('#prompt-audio')).toHaveAttribute('src', touch ? /sv-se-gate/ : /en-gb-gate/);
        }
      }
      await expect(page.locator('#victory canvas')).toBeVisible();
      await select('#again');
      await expect(page.locator('#victory')).toBeHidden();
      await expect(page.locator('#example img')).toBeVisible();
      await expect(page.locator('#example b')).toHaveCount(touch ? 4 : 3);
      await expect(page.locator('#example .slots')).toHaveText('');
      await expect(page.locator('#game-options option[value="transit"]')).toHaveJSProperty('disabled', false);
      await expect(page.locator('#game-options option[value="garden"]')).toHaveJSProperty('disabled', true);
    });
  });
}
