import type { Ingredient, RecipeId, Station } from './recipes';
import { drawExtraIngredient } from './ingredient-art';

type Art = Ingredient | RecipeId | Station | 'juice' | 'pass' | 'fridge' | 'pantry' | 'cube' | 'waiter';
type Paint = (color: string, x: number, y: number, width: number, height: number) => void;

function paint(ctx: CanvasRenderingContext2D): Paint {
  return (color, x, y, width, height) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, width, height);
  };
}

const ink = '#152039', green = '#67cd61', leaf = '#237f62', red = '#ee5258', gold = '#ffcd65';
const foam = '#f6f3dd', crust = '#a65335', orange = '#ff963f', metal = '#527392', light = '#9cf4ec';

function shape(p: Paint, color: string, x: number, y: number, w: number, h: number, cut = 2) {
  p(color, x + cut, y, w - cut * 2, h);
  p(color, x, y + cut, w, h - cut * 2);
}

function bun(p: Paint, x: number, y: number, w: number) {
  shape(p, gold, x, y, w, 9, 3);
  p(orange, x, y + 6, w, 3);
  p(foam, x + 5, y + 2, 2, 1);
  p(foam, x + 13, y + 4, 2, 1);
}

function slice(p: Paint, x: number, y: number) {
  shape(p, crust, x, y, 16, 20, 2);
  shape(p, foam, x + 2, y + 2, 12, 16);
  p('#e6bb80', x + 4, y + 8, 2, 2);
  p('#e6bb80', x + 9, y + 5, 2, 2);
}

function salad(p: Paint, fruit: boolean) {
  p(leaf, 6, 11, 20, 11);
  for (const [x, y, color] of [[6, 11, fruit ? red : green], [12, 7, green], [20, 10, fruit ? '#b798f5' : gold], [23, 14, red], [14, 14, fruit ? orange : green]] as const) {
    shape(p, color, x, y, 7, 7);
  }
  p(light, 3, 18, 26, 3);
  shape(p, metal, 5, 21, 22, 8, 3);
  p('#71a9be', 8, 22, 9, 4);
}

function glass(p: Paint, liquid: string) {
  p(foam, 7, 8, 18, 3);
  shape(p, '#79becd', 8, 11, 16, 17);
  p(liquid, 10, 15, 12, 10);
  p(foam, 11, 13, 2, 7);
}

function bowl(p: Paint, base: string, toppings: readonly string[]) {
  shape(p, base, 5, 10, 22, 14, 4);
  for (const [index, color] of toppings.entries()) {
    shape(p, color, 7 + index * 6, 9 + index % 2 * 4, 6, 6, 1);
  }
  p(light, 3, 18, 26, 3);
  shape(p, metal, 5, 21, 22, 8, 3);
}

function device(p: Paint, face: string, color: string) {
  shape(p, metal, 3, 5, 26, 23);
  p(ink, 6, 8, 20, 14);
  p(face, 8, 10, 16, 10);
  p(color, 7, 24, 4, 2);
  p(color, 14, 24, 4, 2);
  p('#354762', 4, 28, 24, 2);
}

function draw(p: Paint, art: Art) {
  switch (art) {
    case 'bun':
      bun(p, 4, 7, 24); shape(p, crust, 4, 18, 24, 8); p(gold, 6, 18, 20, 4); break;
    case 'patty':
      shape(p, crust, 3, 9, 26, 16, 4); p('#723b43', 4, 18, 24, 5);
      p('#de8261', 8, 12, 5, 2); p('#de8261', 19, 15, 5, 2); break;
    case 'lettuce':
      shape(p, leaf, 4, 11, 24, 15, 5); shape(p, green, 7, 7, 10, 15); shape(p, '#a3ea76', 16, 9, 11, 10);
      p('#decf8c', 14, 17, 3, 11); break;
    case 'tomato':
    case 'apple':
    case 'orange':
      shape(p, art === 'orange' ? orange : red, 6, 8, 20, 19, 4);
      p(art === 'orange' ? gold : '#ff9c6f', 9, 11, 4, 5);
      p(art === 'apple' ? crust : leaf, 15, 4, 3, 7); p(green, 18, 5, 6, 3);
      if (art === 'tomato') p(leaf, 11, 8, 11, 3);
      if (art === 'apple') {
        p('#ba3c59', 16, 11, 9, 13);
        p('#f07267', 7, 8, 7, 4);
        p('#f07267', 19, 8, 5, 4);
        p('#fff4d27a', 9, 14, 3, 5);
      }
      break;
    case 'dough':
      shape(p, '#eab883', 3, 10, 26, 14, 5); shape(p, foam, 4, 8, 23, 12, 5); p('#fff', 9, 11, 8, 2); break;
    case 'sauce':
      shape(p, red, 8, 8, 16, 20); p(metal, 8, 5, 16, 4); p(foam, 8, 13, 16, 9);
      shape(p, red, 13, 14, 6, 6, 1); p(leaf, 15, 14, 3, 1); break;
    case 'cheese':
      p(gold, 9, 9, 8, 4); p(gold, 7, 13, 15, 4); p(gold, 4, 17, 24, 8);
      p(orange, 4, 23, 24, 4); p(orange, 10, 18, 4, 3); p(orange, 20, 20, 4, 3); break;
    case 'bread': slice(p, 11, 5); slice(p, 5, 9); break;
    case 'cucumber':
      shape(p, leaf, 4, 12, 23, 10, 3); p(green, 7, 12, 14, 3);
      shape(p, green, 20, 13, 9, 10); shape(p, '#daf29c', 22, 15, 6, 6, 1); p(leaf, 24, 17, 2, 2); break;
    case 'banana':
      p(orange, 5, 21, 15, 5); p(gold, 3, 16, 6, 6); p(gold, 7, 19, 13, 5);
      p(gold, 17, 15, 7, 7); p(gold, 22, 6, 5, 13); p(crust, 23, 4, 4, 3); break;
    case 'berries':
      for (const [x, y] of [[4, 11], [17, 9], [11, 17]]) {
        shape(p, '#7652b8', x, y, 11, 10); p('#c99cec', x + 2, y + 2, 4, 2);
      } p(green, 12, 6, 8, 3); break;
    case 'water': glass(p, '#72deff'); break;
    case 'juice': glass(p, orange); p(red, 18, 3, 3, 11); p(red, 18, 3, 7, 2); break;
    case 'burger':
      bun(p, 3, 5, 26); p(green, 3, 14, 26, 3); p(red, 5, 17, 22, 2);
      shape(p, crust, 4, 19, 24, 9); p(gold, 5, 24, 22, 4); break;
    case 'pizza':
      shape(p, crust, 3, 4, 26, 25, 5); shape(p, gold, 5, 5, 22, 21, 3);
      for (const [x, y] of [[9, 8], [19, 10], [14, 18], [21, 20]]) shape(p, red, x, y, 5, 5, 1);
      p(leaf, 9, 17, 3, 2); break;
    case 'sandwich':
    case 'toast':
      shape(p, crust, 4, 8, 24, 17, 4); shape(p, art === 'toast' ? gold : foam, 5, 7, 22, 13, 4);
      p(art === 'toast' ? orange : green, 4, 19, 24, 3); p(crust, 7, 24, 18, 3);
      p(orange, 8, 13, 3, 2); p(orange, 20, 11, 3, 2); break;
    case 'salad': salad(p, true); break;
    case 'garden': salad(p, false); break;
    case 'sushi':
      for (const [x, y, filling] of [[4, 6, '#f69180'], [16, 11, green], [6, 17, '#f5ae91']] as const) {
        shape(p, '#397065', x, y, 13, 12, 3);
        shape(p, foam, x + 1, y + 1, 11, 8, 2);
        shape(p, filling, x + 4, y + 2, 5, 5, 1);
      }
      break;
    case 'shrimpWrap':
      shape(p, '#eab883', 4, 10, 24, 16, 4);
      shape(p, foam, 6, 7, 18, 13, 4);
      p(green, 13, 10, 11, 5); p('#ef837c', 19, 9, 8, 4); p(gold, 22, 14, 5, 3); break;
    case 'tofuNoodles': bowl(p, gold, [foam, orange, green]); break;
    case 'mushroomPasta': bowl(p, '#eaae51', [crust, red, '#ba83b4']); break;
    case 'potatoBoat':
      shape(p, crust, 3, 9, 26, 18, 5);
      shape(p, foam, 5, 9, 22, 11, 4);
      p('#a44966', 7, 12, 15, 3); p(gold, 12, 9, 8, 4); break;
    case 'pumpkinTray':
      shape(p, metal, 2, 16, 28, 12, 3);
      shape(p, orange, 6, 9, 8, 12, 2);
      shape(p, '#c57260', 15, 11, 9, 10, 2);
      p(gold, 25, 16, 3, 3); p(green, 6, 22, 5, 2); break;
    case 'lentilBowl': bowl(p, '#b88760', [orange, leaf, gold]); break;
    case 'overnightOats': bowl(p, '#e6bc85', [foam, gold, '#b27858']); break;
    case 'rainbowYogurt': bowl(p, '#fff2ef', [orange, green, '#9062bd']); break;
    case 'tropicalSkewer':
      p('#d4a574', 4, 17, 24, 3);
      shape(p, gold, 6, 12, 6, 12, 2);
      shape(p, orange, 13, 11, 6, 13, 2);
      shape(p, green, 20, 12, 6, 12, 2); break;
    case 'eggToast':
      slice(p, 8, 7);
      shape(p, green, 9, 12, 14, 10);
      shape(p, '#fff9dc', 7, 10, 17, 10, 3);
      shape(p, gold, 12, 12, 7, 6); break;
    case 'berryBowl': bowl(p, foam, [red, '#686cd4', '#b48fef']); break;
    case 'lemonRice': bowl(p, '#ffedca', [green, '#f6d85b', '#a7df75']); break;
    case 'chop':
      shape(p, '#9770bf', 3, 13, 25, 14); p('#ba95d5', 5, 14, 21, 9);
      p(green, 7, 18, 5, 4); p(green, 16, 18, 4, 4);
      p(foam, 7, 9, 14, 6); p('#9bbace', 7, 13, 14, 2); p(ink, 21, 8, 8, 4); break;
    case 'grill':
      device(p, '#43374a', orange);
      for (let x = 9; x < 23; x += 4) p('#b3908b', x, 11, 2, 7);
      shape(p, crust, 9, 12, 14, 6); p(orange, 12, 5, 2, 3); p(gold, 19, 4, 2, 4); break;
    case 'assemble':
      shape(p, metal, 3, 11, 26, 16, 4); shape(p, light, 5, 10, 22, 13, 3);
      shape(p, foam, 9, 12, 14, 9); p(green, 12, 15, 8, 3); break;
    case 'oven':
      device(p, '#ad4b55', orange); shape(p, gold, 9, 13, 14, 5, 1); p(red, 15, 13, 3, 2); break;
    case 'mix':
      shape(p, metal, 7, 22, 18, 8, 2); glass(p, orange); p(foam, 7, 6, 18, 4); p(ink, 14, 26, 4, 2); break;
    case 'pass':
      shape(p, metal, 2, 19, 28, 8, 2); p(light, 4, 19, 24, 2);
      shape(p, foam, 7, 8, 18, 11, 4); p(gold, 14, 5, 4, 3); break;
    case 'fridge':
      shape(p, metal, 7, 3, 18, 26); p(light, 8, 5, 14, 8); p('#80bdcb', 8, 15, 14, 11);
      p(ink, 17, 8, 4, 2); p(ink, 17, 18, 4, 2); break;
    case 'pantry':
      shape(p, crust, 4, 5, 24, 23); p(gold, 6, 7, 20, 3); p(gold, 6, 16, 20, 2);
      p(foam, 8, 10, 5, 6); p(red, 18, 11, 5, 5); p(orange, 9, 19, 14, 5); break;
    case 'cube':
      p('#a5fff4', 9, 6, 14, 5); p('#72ede9', 7, 10, 18, 13); p('#3cb0c8', 16, 13, 9, 12);
      p('#3cb0c8', 10, 23, 12, 3); p(foam, 10, 12, 3, 5); break;
    case 'waiter': staff(p, false); break;
    default: drawExtraIngredient(p, art);
  }
}

const bodies = ['#52dccc', '#ad90f0', '#f0a85e', '#e883ab', '#71a5ee', '#8ad17f', '#eec674', '#be99cb'];
function robot(p: Paint, id: number, happy: boolean) {
  const color = bodies[id % bodies.length];
  p('#4b6688', 14, 3, 3, 5); p(color, 12, 1, 7, 3);
  shape(p, '#4b6688', 6, 7, 20, 16); p(color, 8, 8, 16, 12);
  p(color, 3, 13, 4, 6); p(color, 25, 13, 4, 6);
  p(ink, 9, 12, 14, 8);
  p(light, 11, happy ? 13 : 14, 3, happy ? 2 : 3);
  p(light, 19, happy ? 13 : 14, 3, happy ? 2 : 3);
  if (happy) p(gold, 14, 17, 5, 2);
  shape(p, color, 9, 24, 14, 6);
  p(foam, 14, 25, 4, 2); p('#4b6688', 8, 29, 6, 2); p('#4b6688', 18, 29, 6, 2);
}

function staff(p: Paint, chef: boolean) {
  robot(p, chef ? 5 : 4, true);
  if (chef) {
    shape(p, foam, 6, 2, 20, 7, 2);
    p(foam, 12, 0, 9, 3);
    p(orange, 8, 7, 16, 2);
  } else {
    p('#d7e9f4', 9, 5, 14, 3);
    p(red, 12, 24, 8, 3);
  }
}

const cache = new Map<string, string>();
function sprite(id: string, drawSprite: (p: Paint) => void, className: string) {
  let src = cache.get(id);
  if (!src) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 32;
    drawSprite(paint(canvas.getContext('2d')!));
    src = canvas.toDataURL();
    cache.set(id, src);
  }
  const img = document.createElement('img');
  img.alt = '';
  img.src = src;
  img.className = className;
  img.draggable = false;
  return img;
}

export const cafeArt = (art: Art) => sprite(art, p => draw(p, art), 'cafe-art');
export function customerArt(id: number, happy: boolean) {
  const design = id % bodies.length;
  return sprite(`customer-${design}-${happy}`, p => robot(p, design, happy), 'cafe-robot');
}
export const guestChefArt = () => sprite('chef', p => staff(p, true), 'cafe-guest-chef');

export function cafeCardArt(hero: HTMLCanvasElement) {
  const canvas = document.createElement('canvas');
  canvas.width = 224;
  canvas.height = 90;
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d')!;
  const p = paint(ctx);
  p('#151d3a', 0, 0, 224, 90);
  p('#243457', 0, 54, 224, 34);
  p('#72eadd', 0, 8, 224, 2);
  p('#e7a65d', 0, 61, 224, 2);
  for (let x = 0; x < 224; x += 27) {
    p('#35496b', x, 64, 18, 18);
    p('#121c32', x + 4, 67, 10, 9);
  }
  robot((color, x, y, w, h) => p(color, 163 + x, 22 + y, w, h), 1, true);
  draw((color, x, y, w, h) => p(color, 96 + 2 * x, 5 + 2 * y, 2 * w, 2 * h), 'burger');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(hero, 30, 25, 40, 35);
  return canvas;
}
