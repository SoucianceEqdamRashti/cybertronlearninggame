import type { Speed } from '../movement';

export const ingredients = {
  bun: { storage: 'pantry' }, patty: { storage: 'fridge' }, lettuce: { storage: 'fridge' },
  tomato: { storage: 'fridge' }, dough: { storage: 'pantry' }, sauce: { storage: 'pantry' },
  cheese: { storage: 'fridge' }, bread: { storage: 'pantry' }, cucumber: { storage: 'fridge' },
  apple: { storage: 'pantry' }, banana: { storage: 'pantry' }, berries: { storage: 'fridge' },
  orange: { storage: 'pantry' }, water: { storage: 'fridge' },
} as const;

export type Ingredient = keyof typeof ingredients;
export type Station = 'chop' | 'grill' | 'assemble' | 'oven' | 'mix';
export type RecipeId = 'burger' | 'pizza' | 'sandwich' | 'salad' | 'garden' | 'toast';
type Portion = readonly [Ingredient, number];
type Prep = readonly [Station, readonly Ingredient[]];
type Recipe = { base: readonly Portion[]; extra: readonly Portion[]; prep: readonly Prep[]; finish?: 'oven' | 'grill'; unlock: number };

export const recipes: Record<RecipeId, Recipe> = {
  burger: {
    base: [['bun', 1], ['patty', 1], ['lettuce', 1]], extra: [['tomato', 1], ['cheese', 1]],
    prep: [['chop', ['lettuce', 'tomato']], ['grill', ['patty']]], unlock: 0,
  },
  pizza: {
    base: [['dough', 1], ['sauce', 1], ['cheese', 1]], extra: [['tomato', 2]],
    prep: [['chop', ['tomato']]], finish: 'oven', unlock: 0,
  },
  sandwich: {
    base: [['bread', 2], ['cheese', 1], ['cucumber', 1]], extra: [['lettuce', 1], ['tomato', 1]],
    prep: [['chop', ['cucumber', 'lettuce', 'tomato']]], unlock: 0,
  },
  salad: {
    base: [['apple', 1], ['banana', 1], ['berries', 2]], extra: [['orange', 1]],
    prep: [['chop', ['apple', 'banana', 'orange']]], unlock: 0,
  },
  garden: {
    base: [['lettuce', 2], ['tomato', 1], ['cucumber', 1]], extra: [['cheese', 1]],
    prep: [['chop', ['lettuce', 'tomato', 'cucumber']]], unlock: 4,
  },
  toast: {
    base: [['bread', 2], ['cheese', 2]], extra: [['tomato', 1]],
    prep: [['chop', ['tomato']]], finish: 'grill', unlock: 8,
  },
};

export const difficulties = {
  slow: { customers: 1, stationSlots: 1, limit: 0, extras: 0, drinks: false, guidance: 'full' },
  normal: { customers: 2, stationSlots: 1, limit: 0, extras: 1, drinks: false, guidance: 'gentle' },
  fast: { customers: 3, stationSlots: 2, limit: 120_000, extras: 2, drinks: true, guidance: 'gentle' },
  veryFast: { customers: 4, stationSlots: 2, limit: 90_000, extras: 2, drinks: true, guidance: 'none' },
} as const;

export type Step = { id: string; station: Station; portions: readonly Portion[]; after: readonly string[]; duration: number };

export function menu(speed: Speed, orderIndex: number, lifetimeMeals: number) {
  const available = (Object.keys(recipes) as RecipeId[]).filter(id => recipes[id].unlock <= lifetimeMeals);
  const recipe = available[orderIndex % available.length];
  const { base, extra, prep, finish } = recipes[recipe];
  const level = difficulties[speed];
  const food = [...base, ...extra.slice(0, level.extras)];
  const drink = level.drinks && orderIndex % 2 === 1;
  const steps: Step[] = [];
  for (const [station, items] of prep) {
    const portions = food.filter(([item]) => items.includes(item));
    if (portions.length) steps.push({ id: station, station, portions, after: [], duration: station === 'chop' ? 1000 : 3600 });
  }
  steps.push({ id: 'plate', station: 'assemble', portions: food, after: steps.map(step => step.id), duration: 700 });
  if (finish) steps.push({ id: 'finish', station: finish, portions: [], after: ['plate'], duration: 4200 });
  const beverage: Portion[] = drink ? [['orange', 1], ['water', 1]] : [];
  if (drink) steps.push({ id: 'drink', station: 'mix', portions: beverage, after: [], duration: 1500 });
  return { recipe, food, beverage, drink, steps };
}
