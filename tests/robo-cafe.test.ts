import { describe, expect, it } from 'vitest';
import { cafeCopy } from '../src/robo-cafe/copy';
import { loadCafeProgress, saveCafeProgress } from '../src/robo-cafe/progress';
import { cafeTiming, difficulties, ingredients, menu, recipes, type Ingredient } from '../src/robo-cafe/recipes';
import { CafeShift, celebrationMs, patienceBand, shiftSize, type Order } from '../src/robo-cafe/shift';
import type { Speed } from '../src/movement';

const speeds = Object.keys(difficulties) as Speed[];
function openSeats(shift: CafeShift, count = shift.level.customers) {
  for (let seat = 1; seat < count; seat++) shift.tick(cafeTiming.arrivalMs);
}

function prepare(shift: CafeShift, order: Order) {
  shift.select(order.id);
  for (const [ingredient, quantity] of Object.entries(order.needs) as [Ingredient, number][]) {
    for (let count = 0; count < quantity; count++) expect(shift.pick(ingredient)).toBe('picked');
  }
  for (const step of order.steps) {
    expect(shift.start(step.station)).toBe('working');
    shift.tick(step.duration);
  }
  expect(shift.ready(order)).toBe(true);
}

describe('Robo Café shift', () => {
  it('starts Easy at 120 seconds and counts down before the first ingredient is picked', () => {
    const shift = new CafeShift('slow', 0);
    expect(shift.orders[0].remaining).toBe(120_000);
    shift.tick(1000);
    expect(shift.orders[0].remaining).toBe(119_000);
  });

  it.each([
    ['slow', 120, 120, 1],
    ['normal', 90, 100, 2],
    ['fast', 75, 95, 3],
    ['veryFast', 60, 80, 4],
  ] as const)('sets the base duration, additional steps, and seat limit for %s', (speed, base, pizza, capacity) => {
    const shift = new CafeShift(speed, 0);
    expect(shift.orders[0].patienceMs).toBe(base * 1000);
    expect(menu(speed, 1, 0).patienceMs).toBe(pizza * 1000);
    expect(shift.orders).toHaveLength(1);
    shift.tick(cafeTiming.arrivalMs * 5, true);
    expect(shift.orders).toHaveLength(1);
    expect(shift.orders[0].remaining).toBe(base * 1000);
    for (let seat = 1; seat < capacity; seat++) {
      shift.tick(cafeTiming.arrivalMs - 1);
      expect(shift.orders).toHaveLength(seat);
      shift.tick(1);
      expect(shift.orders).toHaveLength(seat + 1);
      const newOrder = shift.orders[seat];
      expect(newOrder.remaining).toBe(newOrder.patienceMs);
    }
    shift.tick(cafeTiming.arrivalMs);
    expect(shift.orders).toHaveLength(capacity);
  });

  it('uses the exact patience thresholds and lets Easy serve after time runs out', () => {
    const shift = new CafeShift('slow', 0);
    const order = shift.orders[0];
    shift.tick(59_999);
    expect(patienceBand(order)).toBe('high');
    shift.tick(1);
    expect(patienceBand(order)).toBe('middle');
    shift.tick(30_000);
    expect(patienceBand(order)).toBe('middle');
    shift.tick(1);
    expect(patienceBand(order)).toBe('low');
    shift.tick(30_000);
    expect(order.remaining).toBe(0);
    expect(order.state).toBe('active');
    prepare(shift, order);
    expect(shift.liftTray()).toBe('tray');
    expect(shift.serve(order.id)).toBe('served');
    expect(shift.cubes).toBe(3);
  });

  it.each(['normal', 'fast', 'veryFast'] as const)('replaces expired %s customers and keeps earned cubes', speed => {
    const shift = new CafeShift(speed, 0);
    const first = shift.orders[0];
    prepare(shift, first);
    expect(shift.liftTray()).toBe('tray');
    expect(shift.serve(first.id)).toBe('served');
    shift.tick(celebrationMs);
    const next = shift.selectedOrder!;
    prepare(shift, next);
    expect(shift.liftTray()).toBe('tray');
    shift.tick(next.remaining);
    expect(next.state).toBe('left');
    expect(shift.tray).toBeUndefined();
    expect(shift.serve(next.id)).toBe('notReady');
    expect(shift.cubes).toBe(4);
    expect(shift.meals).toBe(1);
    shift.tick(celebrationMs);
    expect(shift.orders.some(order => order.id === next.id)).toBe(false);
    const replacement = shift.orders.find(order => order.seat === next.seat)!;
    expect(replacement.remaining).toBe(replacement.patienceMs);
    expect(shift.complete).toBe(false);
    prepare(shift, replacement);
    expect(shift.liftTray()).toBe('tray');
    expect(shift.serve(replacement.id)).toBe('served');
    expect(shift.cubes).toBe(8);
  });

  it('frees a station immediately when its customer leaves', () => {
    const shift = new CafeShift('normal', 0);
    const order = shift.orders[0];
    shift.tick(order.remaining - 100);
    shift.pick('patty');
    expect(shift.start('grill')).toBe('working');
    shift.tick(100);
    expect(order.state).toBe('left');
    expect(shift.stationJobs('grill')).toHaveLength(0);
  });

  it('rotates a pool of fifty ingredients from fruit salad to sushi on every difficulty', () => {
    expect(Object.keys(ingredients)).toHaveLength(50);
    for (const speed of speeds) {
      const shift = new CafeShift(speed, 0);
      for (let id = 0; id <= 4; id++) {
        const order = shift.orders.find(candidate => candidate.id === id)!;
        shift.select(id);
        const stock = [...shift.stock('fridge'), ...shift.stock('pantry')];
        expect(new Set(stock).size).toBe(stock.length);
        expect(stock).toEqual(expect.arrayContaining(Object.keys(order.needs)));
        if (id === 3) {
          expect(order.recipe).toBe('salad');
          expect(stock).toContain('apple');
        }
        if (id === 4) {
          expect(order.recipe).toBe('sushi');
          expect(stock).toEqual(expect.arrayContaining(['salmon', 'rice', 'nori']));
          expect(stock).not.toContain('apple');
        }
        prepare(shift, order);
        shift.liftTray();
        shift.serve(id);
        shift.tick(celebrationMs);
      }
    }
  });

  it('rejects a wrong ingredient and excess quantities while preserving counted portions', () => {
    const shift = new CafeShift('fast', 0);
    openSeats(shift, 2);
    shift.select(1);
    const order = shift.selectedOrder!;
    expect(shift.pick('bread')).toBe('wrongIngredient');
    expect(shift.pick('tomato')).toBe('picked');
    expect(shift.start('chop')).toBe('wrongStation');
    expect(shift.pick('tomato')).toBe('picked');
    expect(shift.pick('tomato')).toBe('enough');
    expect(shift.start('chop')).toBe('working');
    expect(order.picked).toEqual({ tomato: 2 });
  });

  it('requires assembly before baking and a finished cook before taking the tray', () => {
    const shift = new CafeShift('normal', 0);
    openSeats(shift);
    shift.select(1);
    expect(shift.start('oven')).toBe('wrongStation');
    for (const ingredient of ['dough', 'sauce', 'cheese', 'tomato', 'tomato'] as const) shift.pick(ingredient);
    expect(shift.start('assemble')).toBe('wrongStation');
    expect(shift.start('chop')).toBe('working');
    shift.tick(1000);
    expect(shift.start('assemble')).toBe('working');
    shift.tick(700);
    expect(shift.start('oven')).toBe('working');
    shift.tick(4199);
    expect(shift.liftTray()).toBe('notReady');
    shift.tick(1);
    expect(shift.liftTray()).toBe('tray');
  });

  it('allows only the matching seat to take a prepared tray and then brings in a new order', () => {
    const shift = new CafeShift('normal', 0);
    openSeats(shift);
    prepare(shift, shift.orders[0]);
    expect(shift.liftTray()).toBe('tray');
    expect(shift.serve(1)).toBe('wrongCustomer');
    expect(shift.serve(0)).toBe('served');
    expect(shift.serve(0)).toBe('notReady');
    expect(shift.cubes).toBe(4);
    shift.tick(celebrationMs);
    expect(shift.orders.map(order => order.recipe)).toEqual(['pizza', 'sandwich']);
  });

  it('supports independent same-station tasks and freezes jobs and bonuses when paused or hidden', () => {
    const shift = new CafeShift('veryFast', 0);
    openSeats(shift, 3);
    const patienceBefore = shift.orders.map(order => order.remaining);
    for (const [id, items] of [[0, ['lettuce', 'tomato']], [1, ['tomato', 'tomato']]] as const) {
      shift.select(id);
      for (const item of items) shift.pick(item);
      expect(shift.start('chop')).toBe('working');
    }
    shift.select(2);
    for (const item of ['cucumber', 'lettuce', 'tomato'] as const) shift.pick(item);
    expect(shift.start('chop')).toBe('busy');
    shift.tick(200, true);
    expect(shift.orders.map(order => order.remaining)).toEqual(patienceBefore);
    expect(shift.stationJobs('chop')).toHaveLength(2);
    shift.paused = true;
    shift.tick(10000);
    shift.paused = false;
    shift.background = true;
    shift.tick(10000);
    expect(shift.orders.map(order => order.remaining)).toEqual(patienceBefore);
    expect(shift.orders.slice(0, 2).map(order => order.jobs.chop)).toEqual([800, 800]);
    shift.background = false;
    shift.tick(800);
    expect(shift.stationJobs('chop')).toHaveLength(0);
    expect(shift.orders.map(order => order.remaining)).toEqual(patienceBefore.map(remaining => remaining - 800));
    expect(shift.start('chop')).toBe('working');
    prepareRemaining();
    expect(shift.liftTray()).toBe('tray');
    expect(shift.serve(0)).toBe('served');
    expect(shift.cubes).toBe(4);

    function prepareRemaining() {
      shift.select(0);
      for (const item of ['bun', 'cheese', 'patty'] as const) shift.pick(item);
      expect(shift.start('grill')).toBe('working');
      shift.tick(3600);
      expect(shift.start('assemble')).toBe('working');
      shift.tick(700);
    }
  });

  it('requires a separate orange portion for a salad and its drink', () => {
    const shift = new CafeShift('fast', 0);
    openSeats(shift);
    prepare(shift, shift.orders[0]);
    shift.liftTray();
    shift.serve(0);
    shift.tick(celebrationMs);
    shift.select(3);
    const order = shift.selectedOrder!;
    expect(order.recipe).toBe('salad');
    expect(order.needs.orange).toBe(2);
    shift.pick('orange');
    shift.pick('water');
    expect(shift.start('mix')).toBe('wrongStation');
    shift.pick('orange');
    expect(shift.start('mix')).toBe('working');
  });

  it.each(speeds)('generates and completes achievable shifts at %s across unlock boundaries', speed => {
    expect(Object.values(difficulties).map(level => level.customers)).toEqual([1, 2, 3, 4]);
    for (const lifetime of [0, 3, 4, 7, 8, 24]) {
      const shift = new CafeShift(speed, lifetime);
      const plannedRecipes = new Set<string>();
      expect(shift.orders).toHaveLength(1);
      for (let id = 0; id < shiftSize; id++) {
        const order = shift.orders.find(candidate => candidate.id === id)!;
        expect(order).toBeDefined();
        plannedRecipes.add(order.recipe);
        expect(Object.keys(order.needs).every(item => item in ingredients)).toBe(true);
        const baseline = menu('slow', order.menuIndex, lifetime).steps.length;
        const config = difficulties[speed];
        expect(order.patienceMs).toBe((config.patienceSeconds + (order.steps.length - baseline) * cafeTiming.extraStepSeconds) * 1000);
        const longestStationQueue = Math.ceil(config.customers / config.stationSlots);
        const worstPrepMs = order.steps.reduce((total, step) => total + step.duration * longestStationQueue, 0);
        expect(order.patienceMs - worstPrepMs).toBeGreaterThanOrEqual(30_000);
        prepare(shift, order);
        expect(shift.liftTray()).toBe('tray');
        expect(shift.serve(id)).toBe('served');
        shift.tick(celebrationMs);
      }
      expect(shift.complete).toBe(true);
      expect(plannedRecipes.size).toBe(shiftSize);
      expect(shift.cubes).toBe(4 * shiftSize);
    }
    expect(menu(speed, 4, 4).recipe).toBe('sushi');
    expect(menu(speed, 5, 5).recipe).toBe('garden');
    expect(menu(speed, 6, 8).recipe).toBe('toast');
    expect(menu(speed, 1, 0).drink).toBe(difficulties[speed].drinks);
  });

  it.each(speeds)('uses all fifty ingredients in meals at %s across successive shifts', speed => {
    const servedIngredients = new Set<Ingredient>();
    for (let start = 0; start < shiftSize * 8; start += shiftSize) {
      const shift = new CafeShift(speed, start);
      for (let id = 0; id < shiftSize; id++) {
        const order = shift.orders.find(candidate => candidate.id === id)!;
        const needed = Object.keys(order.needs) as Ingredient[];
        shift.select(id);
        const stock = [...shift.stock('fridge'), ...shift.stock('pantry')];
        expect(stock).toEqual(expect.arrayContaining(needed));
        expect(stock.length).toBeLessThanOrEqual(needed.length + 2);
        for (const [ingredient] of order.food) servedIngredients.add(ingredient);
        prepare(shift, order);
        shift.liftTray();
        shift.serve(id);
        shift.tick(celebrationMs);
      }
    }
    expect([...servedIngredients].sort()).toEqual(Object.keys(ingredients).sort());
  });

  it('resets the shift while restoring lifetime cubes, meals and settings', () => {
    let saved: string | null = 'broken';
    const storage = { getItem: () => saved, setItem: (_: string, value: string) => { saved = value; } };
    expect(loadCafeProgress(storage)).toEqual({ meals: 0, cubes: 0, tutorialDone: false, muted: false });
    const checkpoint = { meals: 8, cubes: 24, tutorialDone: true, muted: true };
    saveCafeProgress(storage, checkpoint);
    const progress = loadCafeProgress(storage);
    expect(progress).toEqual(checkpoint);
    const shift = new CafeShift('slow', progress.meals);
    shift.pick('bun');
    const restarted = new CafeShift('slow', progress.meals);
    expect(restarted.orders[0].picked).toEqual({});
    expect(restarted.meals).toBe(0);
    expect(restarted.startingMeals).toBe(8);
    expect(loadCafeProgress(storage)).toEqual(checkpoint);
  });

  it('has labels for every recipe, ingredient, station and action in both languages', () => {
    const english = cafeCopy('en-GB');
    const swedish = cafeCopy('sv-SE');
    expect(Object.keys(swedish)).toEqual(Object.keys(english));
    for (const key of [...Object.keys(recipes), ...Object.keys(ingredients), 'chop', 'grill', 'assemble', 'oven', 'mix', 'juice'] as (keyof typeof english.words)[]) {
      expect(english.words[key].trim()).toBeTruthy();
      expect(swedish.words[key].trim()).toBeTruthy();
    }
    expect(swedish.words.mushroomPasta).not.toBe(english.words.mushroomPasta);
    expect(swedish.helpSteps).toHaveLength(english.helpSteps.length);
    expect(Object.keys(swedish.feedback)).toEqual(Object.keys(english.feedback));
    expect(Object.values(swedish.feedback).every(Boolean)).toBe(true);
  });
});
