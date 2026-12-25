import type { Speed } from '../movement';

export const ingredients = {
  bun: { storage: 'pantry' }, patty: { storage: 'fridge' }, lettuce: { storage: 'fridge' },
  tomato: { storage: 'fridge' }, dough: { storage: 'pantry' }, sauce: { storage: 'pantry' },
  cheese: { storage: 'fridge' }, bread: { storage: 'pantry' }, cucumber: { storage: 'fridge' },
  apple: { storage: 'pantry' }, banana: { storage: 'pantry' }, berries: { storage: 'fridge' },
  orange: { storage: 'pantry' }, water: { storage: 'fridge' },
  rice: { storage: 'pantry' }, nori: { storage: 'pantry' }, salmon: { storage: 'fridge' },
  avocado: { storage: 'fridge' }, shrimp: { storage: 'fridge' }, tofu: { storage: 'fridge' },
  carrot: { storage: 'fridge' }, peas: { storage: 'fridge' }, corn: { storage: 'fridge' },
  onion: { storage: 'pantry' }, pepper: { storage: 'fridge' }, mushroom: { storage: 'fridge' },
  spinach: { storage: 'fridge' }, potato: { storage: 'pantry' }, sweetPotato: { storage: 'pantry' },
  pumpkin: { storage: 'pantry' }, broccoli: { storage: 'fridge' }, beans: { storage: 'pantry' },
  chickpeas: { storage: 'pantry' }, lentils: { storage: 'pantry' }, pasta: { storage: 'pantry' },
  noodles: { storage: 'pantry' }, tortilla: { storage: 'pantry' }, oats: { storage: 'pantry' },
  yogurt: { storage: 'fridge' }, milk: { storage: 'fridge' }, egg: { storage: 'fridge' },
  lemon: { storage: 'pantry' }, lime: { storage: 'pantry' }, strawberry: { storage: 'fridge' },
  blueberry: { storage: 'fridge' }, kiwi: { storage: 'pantry' }, pineapple: { storage: 'pantry' },
  mango: { storage: 'pantry' }, grape: { storage: 'fridge' }, honey: { storage: 'pantry' },
} as const;

export type Ingredient = keyof typeof ingredients;
export type StorageArea = typeof ingredients[Ingredient]['storage'];
export type Station = 'chop' | 'grill' | 'assemble' | 'oven' | 'mix';
type Portion = readonly [Ingredient, number];
type Prep = readonly [Station, readonly Ingredient[]];
type Recipe = { base: readonly Portion[]; extra: readonly Portion[]; prep: readonly Prep[]; finish?: 'oven' | 'grill'; unlock: number };

export const shiftSize = 8;

export const recipes = {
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
  sushi: {
    base: [['rice', 2], ['nori', 1], ['salmon', 1], ['avocado', 1]], extra: [['cucumber', 1]],
    prep: [['chop', ['salmon', 'avocado', 'cucumber']]], unlock: 0,
  },
  garden: {
    base: [['lettuce', 2], ['tomato', 1], ['cucumber', 1]], extra: [['cheese', 1]],
    prep: [['chop', ['lettuce', 'tomato', 'cucumber']]], unlock: 4,
  },
  toast: {
    base: [['bread', 2], ['cheese', 2]], extra: [['tomato', 1]],
    prep: [['chop', ['tomato']]], finish: 'grill', unlock: 8,
  },
  shrimpWrap: {
    base: [['tortilla', 1], ['shrimp', 1], ['corn', 1], ['lime', 1]], extra: [['lettuce', 1], ['tomato', 1]],
    prep: [['chop', ['lime', 'lettuce', 'tomato']], ['grill', ['shrimp', 'corn']]], unlock: 0,
  },
  tofuNoodles: {
    base: [['noodles', 1], ['tofu', 1], ['carrot', 1], ['broccoli', 1]], extra: [['peas', 1]],
    prep: [['chop', ['carrot', 'broccoli']], ['grill', ['tofu']]], unlock: 0,
  },
  mushroomPasta: {
    base: [['pasta', 1], ['mushroom', 1], ['onion', 1], ['sauce', 1]], extra: [['cheese', 1]],
    prep: [['chop', ['mushroom', 'onion']]], finish: 'oven', unlock: 0,
  },
  potatoBoat: {
    base: [['potato', 1], ['beans', 1], ['cheese', 1]], extra: [['corn', 1], ['onion', 1]],
    prep: [['chop', ['potato', 'onion']]], finish: 'oven', unlock: 0,
  },
  pumpkinTray: {
    base: [['pumpkin', 1], ['sweetPotato', 1], ['chickpeas', 1], ['pepper', 1]], extra: [['onion', 1]],
    prep: [['chop', ['pumpkin', 'sweetPotato', 'pepper', 'onion']]], finish: 'oven', unlock: 0,
  },
  lentilBowl: {
    base: [['lentils', 1], ['water', 1], ['carrot', 1], ['lemon', 1]], extra: [['spinach', 1], ['onion', 1]],
    prep: [['chop', ['carrot', 'spinach', 'lemon', 'onion']]], finish: 'oven', unlock: 0,
  },
  overnightOats: {
    base: [['oats', 1], ['milk', 1], ['banana', 1], ['honey', 1]], extra: [['blueberry', 1]],
    prep: [['chop', ['banana']]], unlock: 0,
  },
  rainbowYogurt: {
    base: [['yogurt', 1], ['mango', 1], ['kiwi', 1], ['grape', 1]], extra: [['pineapple', 1], ['strawberry', 1]],
    prep: [['chop', ['mango', 'kiwi', 'grape', 'pineapple', 'strawberry']]], unlock: 0,
  },
  tropicalSkewer: {
    base: [['pineapple', 1], ['mango', 1], ['orange', 1]], extra: [['banana', 1], ['grape', 1]],
    prep: [['chop', ['pineapple', 'mango', 'orange', 'banana', 'grape']]], unlock: 0,
  },
  eggToast: {
    base: [['egg', 1], ['bread', 1], ['spinach', 1]], extra: [['tomato', 1]],
    prep: [['chop', ['spinach', 'tomato']], ['grill', ['egg', 'bread']]], unlock: 0,
  },
  berryBowl: {
    base: [['yogurt', 1], ['strawberry', 1], ['blueberry', 1]], extra: [['honey', 1], ['oats', 1]],
    prep: [['chop', ['strawberry']]], unlock: 0,
  },
  lemonRice: {
    base: [['rice', 1], ['peas', 1], ['lemon', 1]], extra: [['carrot', 1], ['pepper', 1]],
    prep: [['chop', ['lemon', 'carrot', 'pepper']]], unlock: 0,
  },
} satisfies Record<string, Recipe>;

export type RecipeId = keyof typeof recipes;
const opening: readonly RecipeId[] = ['burger', 'pizza', 'sandwich', 'salad', 'sushi'];

function chooseRecipe(orderIndex: number, startingMeals: number): RecipeId {
  const firstShift = startingMeals < shiftSize;
  const introduction = firstShift ? opening : opening.slice(0, 1);
  if (orderIndex < introduction.length) return introduction[orderIndex];
  // Keep the menu fixed during the shift so an unlock cannot shift the next order's position.
  const rotation = (Object.keys(recipes) as RecipeId[])
    .filter(id => !introduction.includes(id) && recipes[id].unlock <= startingMeals);
  const offset = firstShift ? 0 : (Math.floor(startingMeals / shiftSize) - 1) * (shiftSize - 1);
  return rotation[(offset + orderIndex - introduction.length) % rotation.length];
}

export const difficulties = {
  slow: { customers: 1, stationSlots: 1, patienceSeconds: 120, allowLate: true, extras: 0, drinks: false, guidance: 'full' },
  normal: { customers: 2, stationSlots: 1, patienceSeconds: 90, allowLate: false, extras: 1, drinks: false, guidance: 'gentle' },
  fast: { customers: 3, stationSlots: 2, patienceSeconds: 75, allowLate: false, extras: 2, drinks: true, guidance: 'gentle' },
  veryFast: { customers: 4, stationSlots: 2, patienceSeconds: 60, allowLate: false, extras: 2, drinks: true, guidance: 'none' },
} as const;

export const cafeTiming = { extraStepSeconds: 10, arrivalMs: 8000, lowFraction: 0.25, middleFraction: 0.5 } as const;

export type Step = { id: string; station: Station; portions: readonly Portion[]; after: readonly string[]; duration: number };

export function menu(speed: Speed, orderIndex: number, startingMeals: number) {
  const recipe = chooseRecipe(orderIndex, startingMeals);
  const { base, extra, prep, finish }: Recipe = recipes[recipe];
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
  const basicPreparations = prep.filter(([, items]) => base.some(([item]) => items.includes(item))).length;
  const basicSteps = basicPreparations + 1 + Number(Boolean(finish));
  const patienceMs = (level.patienceSeconds + (steps.length - basicSteps) * cafeTiming.extraStepSeconds) * 1000;
  return { recipe, food, beverage, drink, steps, patienceMs };
}
