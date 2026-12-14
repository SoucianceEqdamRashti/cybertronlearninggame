import { chooseHero, chooseLesson, openGame, openLearning, openSettings } from './start';
import { expect, test, type Page } from '@playwright/test';
import { createRound, directions, move, roundAnswer, type Direction, type Tile } from '../src/maze';
import type { Exercise } from '../src/alphabet-hunt';

const stepDelay = 520;

async function open(page: Page, language = 'en-GB') {
  await page.clock.install();
  await openGame(page, language);
  await expect(page.locator('#maze canvas')).toBeVisible();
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


async function finish(page: Page, round: ReturnType<typeof createRound>) {
  while (round.status !== 'exit') {
    const target = round.cubes.find(cube => cube.letter === roundAnswer(round))!;
    round = await walk(page, round, target.tile);
    await expect(page.locator('#indicator .lit')).toHaveCount(round.stage);
  }
  await expect(page.locator('#replay')).toContainText('🚪');
  await walk(page, round, round.gate);
  await expect(page.locator('#result')).toBeVisible();
}

const count = buildExercise(['1'], () => ['1', '2', '3']);

for (const [language, mode, word] of [
  ['en-GB', /Word Builder/, 'CAT'],
  ['sv-SE', /Ordbygge/, 'KATT'],
] as const) {
  test(`plays ${word} through the gate in ${language}`, async ({ page }) => {
    await open(page, language);
    await chooseLesson(page, mode);
    await expect(page.locator('#replay')).toHaveText('🐱');
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZÅÄÖ';
    const exercise = buildExercise([...word], letter => [...alphabet.slice(alphabet.indexOf(letter), alphabet.indexOf(letter) + 3)]);
    await finish(page, createRound(0, exercise, 'relaxed', 'neon', 'slow'));
    await page.locator('#back-to-menu').click();
    await expect(page.locator('#game-options option[value="transit"]')).toBeEnabled();
    await expect(page.locator('#game-options option[value="courier"]')).toBeEnabled();
  });
}

for (const [language, mode] of [['en-GB', /Number Mission/], ['sv-SE', /Taluppdrag/]] as const) {
  test(`counts and solves addition in ${language}`, async ({ page }) => {
    await open(page, language);
    await chooseLesson(page, mode);
    await expect(page.locator('#replay .energy span')).toHaveCount(1);
    await finish(page, createRound(0, count, 'relaxed', 'neon', 'slow'));
    await page.locator('#back-to-menu').click();
    await page.getByRole('combobox', { name: /Learning level|Lärandenivå/ }).selectOption('challenge');
    await page.locator('#start-level').click();
    await page.locator('#ready').click();
    await expect(page.locator('#replay')).toHaveText('2 + 2 = ?');
    await expect(page.locator('#prompt-audio')).toHaveAttribute('src', /sum-2-2/);
    await finish(page, createRound(0, buildExercise(['4'], () => ['4', '5', '6', '7']), 'relaxed', 'neon', 'slow'));
    await expect(page.locator('#round-score')).toContainText('35');
  });
}

test('offers lowercase, initial sounds, and whole word listening', async ({ page }) => {
  await open(page);
  await chooseLesson(page, /Alphabet Hunt/, 'practice');
  await expect(page.locator('#replay')).toHaveText('a');
  await finish(page, createRound(0, buildExercise(['a'], () => ['a', 'b', 'c', 'd']), 'relaxed', 'neon', 'slow'));
  await chooseLesson(page, /Alphabet Hunt/, 'challenge');
  await expect(page.locator('#prompt-audio')).toHaveAttribute('src', /sound-fish/);
  await expect(page.locator('#replay')).toHaveText('🎧');
  await chooseLesson(page, /Alphabet Hunt/, 'expert');
  await expect(page.locator('#prompt-audio')).toHaveAttribute('src', /word-cat/);
  await expect(page.locator('#indicator .lit')).toHaveCount(0);
  await openSettings(page);
  await page.locator('#audio-settings-label').click();
  await page.locator('#speech-volume').press('Home');
  await expect(page.locator('#replay')).toHaveText('CAT');
});

test('unlocks districts and robot forms for the current visit', async ({ page }) => {
  await open(page);
  await chooseLesson(page, /Number Mission/);
  for (const [world, next] of [['neon', 'transit'], ['transit', 'garden'], ['garden', '']] as const) {
    await finish(page, createRound(0, count, 'relaxed', world, 'slow'));
    await page.locator('#back-to-menu').click();
    if (next) {
      await page.getByRole('combobox', { name: 'District' }).selectOption(next);
      await page.locator('#start-level').click();
      await page.locator('#ready').click();
    }
  }
  for (const id of ['turbo', 'lumen', 'courier']) {
    await expect(page.locator(`#game-options option[value="${id}"]`)).toHaveJSProperty('disabled', false);
  }
  await page.reload();
  await chooseHero(page);
  await openLearning(page);
  for (const id of ['turbo', 'lumen', 'courier', 'transit']) {
    await expect(page.locator(`#game-options option[value="${id}"]`)).toHaveJSProperty('disabled', true);
  }
});

test('fits the board, clue, and controls on desktop and a landscape phone', async ({ page }) => {
  await open(page);
  for (const [width, height] of [[1100, 900], [1366, 768], [1920, 900], [1024, 600], [740, 360]]) {
    await page.setViewportSize({ width, height });
    const canvas = (await page.locator('#maze canvas').boundingBox())!;
    expect(canvas.y + canvas.height).toBeLessThanOrEqual(height);
    expect(canvas.width / canvas.height).toBeCloseTo(13 / 9, 2);
    const controls = (await page.locator('#directions').boundingBox())!;
    expect(controls.x).toBeGreaterThan(canvas.x + canvas.width);
    await expect(page.locator('#replay')).toBeInViewport();
  }
});

for (const touch of [false, true]) {
  test.describe(touch ? 'touch journey' : 'keyboard journey', () => {
    test.use({ hasTouch: touch, viewport: touch ? { width: 360, height: 740 } : { width: 1280, height: 800 } });
    test('solves the first letter and advances to an illustrated word', async ({ page }) => {
      const language = touch ? 'sv-SE' : 'en-GB';
      await open(page, language);
      const controls = await page.locator('#directions').boundingBox();
      let round = createRound(0, buildExercise(['B'], () => ['B', 'C', 'D', 'E']), 'relaxed', 'neon', 'slow');
      for (const tile of [round.cubes.find(cube => cube.letter === 'B')!.tile, round.gate]) {
        for (const direction of routeTo(round, tile)) {
          if (touch) await page.locator(`[data-direction="${direction}"]`).tap();
          else await page.keyboard.press(`Arrow${direction[0].toUpperCase()}${direction.slice(1)}`);
          await page.clock.runFor(stepDelay);
          round = move(round, direction);
        }
        if (tile !== round.gate) {
          await expect(page.locator('#indicator .lit')).toHaveText('B');
          expect(await page.locator('#directions').boundingBox()).toEqual(controls);
          await page.locator('#replay').click();
          await expect(page.locator('#prompt-audio')).toHaveAttribute('src', new RegExp(`${language.toLowerCase()}-gate`));
        }
      }
      await expect(page.locator('#victory canvas')).toBeVisible();
      await page.locator('#again').click();
      await expect(page.locator('#brief-replay')).toHaveText('🐱');
      await expect(page.locator('#example .slots b')).toHaveCount(touch ? 4 : 3);
    });
  });
}
