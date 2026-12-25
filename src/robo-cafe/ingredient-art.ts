import type { Ingredient } from './recipes';

type Paint = (color: string, x: number, y: number, width: number, height: number) => void;

const patterns = {
  rice: ['   111', ' 112211', '11221211', '12122211', ' 333333', '  3333'],
  sheet: [' 1111111', '11211111', '11121111', '11111211', ' 3333333', '  33333'],
  fillet: ['  1111', ' 1111111', '112112111', ' 1121121', '  33333'],
  avocado: ['   111', '  12211', ' 122221', '12233221', '12233221', ' 122221', '  1111'],
  shrimp: [' 111111', '11122111', '122   111', ' 122  111', '  122111', '    33333', '      33'],
  tofu: ['    2222', '  2222211', '222222111', '111111113', '111111133', ' 3333333'],
  carrot: ['    3333', '      33', '   11111', '  112111', '  11211', ' 11121', '  111', '  11'],
  pod: ['    33333', ' 1111111', '112121211', ' 1111111', '   333'],
  corn: ['  111', ' 12211', ' 12121', ' 12211', ' 12121', '3312133', ' 33333', '  333'],
  bulb: ['    33', '   333', '  11111', ' 1122111', '112211111', '111111111', ' 3333333'],
  pepper: ['    33', '   333', ' 1111111', '112211111', '112111111', ' 1111111', '  11111', '   333'],
  mushroom: ['   1111', '  112111', ' 11211111', '1111111111', '  222222', '    22', '   2222'],
  leaf: ['      11', '    1111', '  111221', ' 111221', '111221', '11221', '1221', '33'],
  potato: ['  11111', ' 1121311', '111211111', '111111311', ' 1112111', '  33333'],
  pumpkin: ['   3333', '  11111', ' 1121211', '112121211', '112121211', ' 1111111', '  33333'],
  broccoli: [' 111 111', '112111211', '111111111', '  33333', '   333', '   333', '  3333'],
  pulses: [' 11  11', '122 121', ' 11  11', '   11  11', '  121 122', '   11  11', ' 11', '121'],
  pasta: ['11   11', ' 12121', '  111', '  111', ' 12321', '11   11', '   33'],
  noodles: ['111111111', ' 2222222', '11111111', ' 2222222', '111111111', '  33333'],
  round: ['  11111', ' 1121111', '112111211', '111121111', ' 1111111', '  33333'],
  bag: ['  11111', '   111', ' 1111111', '111222111', '111222111', '111222111', ' 3333333'],
  carton: ['  22222', ' 221122', '11111111', '11222231', '11222231', '11111131', ' 333333'],
  cup: ['111111111', ' 2222222', ' 2233222', '  23322', '  22222', '   333'],
  egg: ['   111', '  11211', ' 1121111', '111111111', '111111111', ' 3333333'],
  citrus: ['  111111', ' 12232221', '1222322221', '1333333331', '1222322221', ' 12232221', '  111111'],
  strawberry: ['  33333', ' 1121111', '111112111', '11211111', ' 111211', '  1111', '   11'],
  berries: ['  111 111', ' 122112211', ' 111111111', '   1111', '  121111', '   111'],
  kiwi: ['  11111', ' 1223221', '122232221', '123232321', '122232221', ' 1223221', '  11111'],
  pineapple: ['   33 33', '    333', '   333', '  11111', ' 1212121', ' 1121211', ' 1212121', '  11111'],
  mango: ['     111', '  111221', ' 11122221', '111222221', ' 1122221', '  11221', '   333'],
  grapes: ['   333', '  11 11', ' 1221121', '111111111', ' 1121111', '  11111', '   111', '    1'],
  jar: ['   33333', '   11111', ' 111111111', '11122221111', '11122221111', '11111111111', ' 333333333'],
};

type Sprite = readonly [keyof typeof patterns, string, string, string];
const sprites = {
  rice: ['rice', '#ffedca', '#fffbea', '#6587a7'],
  nori: ['sheet', '#427b68', '#75a87a', '#1d524b'],
  salmon: ['fillet', '#f69180', '#ffe4be', '#ae5568'],
  avocado: ['avocado', '#57864b', '#a8d95f', '#aa6543'],
  shrimp: ['shrimp', '#ef837c', '#ffc8a5', '#b94f59'],
  tofu: ['tofu', '#dfcba2', '#fff2d6', '#a99076'],
  carrot: ['carrot', '#f28c36', '#ffbf52', '#63b75c'],
  peas: ['pod', '#68ba56', '#a7df75', '#367652'],
  corn: ['corn', '#e9b64d', '#ffdf76', '#5a9c5e'],
  onion: ['bulb', '#c07dad', '#eed3db', '#8d538e'],
  pepper: ['pepper', '#ed574d', '#ff9b61', '#52945b'],
  mushroom: ['mushroom', '#a26c5e', '#e5ccad', '#6b514a'],
  spinach: ['leaf', '#429053', '#7acc78', '#abe77d'],
  potato: ['potato', '#c1925b', '#e1be82', '#895c50'],
  sweetPotato: ['potato', '#b65b66', '#e48b71', '#7c415b'],
  pumpkin: ['pumpkin', '#ed8e38', '#ffc152', '#557f51'],
  broccoli: ['broccoli', '#4b9d65', '#87c866', '#6eb772'],
  beans: ['pulses', '#a44966', '#dc8190', '#6f364d'],
  chickpeas: ['pulses', '#dabb78', '#fae5a5', '#ab8259'],
  lentils: ['pulses', '#b88760', '#e6ae76', '#98735a'],
  pasta: ['pasta', '#eaae51', '#ffe085', '#b47c47'],
  noodles: ['noodles', '#f3c96b', '#fff0a6', '#ab714a'],
  tortilla: ['round', '#e6bc7e', '#f4d89e', '#a8734d'],
  oats: ['bag', '#e6bc85', '#fff3ce', '#a77955'],
  yogurt: ['cup', '#cc91cb', '#fff2ef', '#926cbb'],
  milk: ['carton', '#84b5ea', '#f7f5e5', '#526eaa'],
  egg: ['egg', '#f2d6b5', '#fff4db', '#bb957d'],
  lemon: ['citrus', '#efce52', '#fff2a3', '#fdf9db'],
  lime: ['citrus', '#71b857', '#c1e185', '#f5f4c5'],
  strawberry: ['strawberry', '#eb5665', '#ffe481', '#72aa54'],
  blueberry: ['berries', '#686cd4', '#b7acf9', '#504b9b'],
  kiwi: ['kiwi', '#986450', '#a6d25f', '#485041'],
  pineapple: ['pineapple', '#dfa04d', '#ffd265', '#63965f'],
  mango: ['mango', '#ef8960', '#f7c253', '#ce5c68'],
  grape: ['grapes', '#9062bd', '#c28cd9', '#80a961'],
  honey: ['jar', '#f1a643', '#ffe8aa', '#b27858'],
} satisfies Partial<Record<Ingredient, Sprite>>;

export function drawExtraIngredient(paint: Paint, id: string) {
  const sprite = Object.hasOwn(sprites, id) ? sprites[id as keyof typeof sprites] : undefined;
  if (!sprite) return;
  const [pattern, ...palette] = sprite;
  const rows = patterns[pattern];
  const width = Math.max(...rows.map(row => row.length));
  const left = 16 - width;
  const top = 16 - rows.length;
  rows.forEach((row, y) => [...row].forEach((pixel, x) => {
    if (pixel !== ' ') paint(palette[Number(pixel) - 1], left + x * 2, top + y * 2, 2, 2);
  }));
}
