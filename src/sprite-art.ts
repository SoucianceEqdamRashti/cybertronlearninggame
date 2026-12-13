import type Phaser from 'phaser';
import type { Direction } from './maze';
import { worlds, type Avatar, type Form, type WorldId } from './worlds';

const ink = 0x14162f;
const cream = 0xfff0cc;
const white = 0xf6f4ff;

const performerArt = {
  nova: { hair: 0x9f286c, shine: 0xff7bb3, skin: 0xedb383, top: 0x75edfc, sleeves: 0x227eae, boots: 0xffd36e },
  lyra: { hair: 0x157b83, shine: 0x54f0ca, skin: 0x9a5c46, top: 0xffbd63, sleeves: 0x9a4ac3, boots: 0x66f2c8 },
  echo: { hair: 0x3e438d, shine: 0x9eabff, skin: 0xf7cbac, top: 0xc3a0ff, sleeves: 0x684cb1, boots: 0xfd92b8 },
  courier: { hair: 0x75439e, shine: 0xd071cf, skin: cream, top: 0xff9fb8, sleeves: 0xc15de2, boots: 0x54e6ff },
} as const;

export function drawHero(graphics: Phaser.GameObjects.Graphics, avatar: Avatar, form: Form, direction: Direction, phase: number) {
  graphics.clear();
  paintHero((color, x, y, width, height) => {
    graphics.fillStyle(color).fillRect(x, y, width, height);
  }, avatar, form, direction, phase);
}

export function portrait(avatar: Avatar, form: Form = 'standard') {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const ctx = canvas.getContext('2d')!;
  paintHero((color, x, y, width, height) => {
    ctx.fillStyle = '#' + color.toString(16).padStart(6, '0');
    ctx.fillRect(x + 16, y + 16, width, height);
  }, avatar, form, 'down', 0);
  return canvas;
}

function paintHero(paint: (color: number, x: number, y: number, width: number, height: number) => void, avatar: Avatar, form: Form, direction: Direction, phase: number) {
  const glance = direction === 'left' ? -2 : direction === 'right' ? 2 : 0;
  const step = phase % 2;
  paint(ink, -10, -5, 20, 15);
  paint(ink, -9, 6, 18, 8);
  if (avatar !== 'repair') {
    const { hair, shine, skin, top, sleeves, boots } = performerArt[avatar];
    paint(hair, -11, -11, 22, 16);
    paint(shine, -9, -11, 15, 4);
    paint(skin, -6, -6, 13, 9);
    paint(hair, 6, -8, 3, 12);
    paint(ink, -4 + glance, -3, 2, phase === 3 ? 1 : 3);
    paint(ink, 3 + glance, -3, 2, phase === 3 ? 1 : 3);
    paint(top, -8, 4, 16, 5);
    paint(sleeves, -10, 4, 5, 5);
    paint(sleeves, 5, 4, 6, 5);
    paint(boots, -8, 9 + step, 6, 3);
    paint(white, 2, 10 - step, 6, 3);
    if (avatar === 'nova') {
      paint(hair, 8, -13, 5, 16);
      paint(shine, 9, -14, 4, 4);
      paint(boots, 7, -9, 3, 2);
    }
    if (avatar === 'lyra') {
      paint(hair, -13, -13, 6, 7);
      paint(hair, 7, -13, 6, 7);
      paint(shine, -12, -14, 4, 3);
      paint(shine, 8, -14, 4, 3);
    }
    if (avatar === 'echo') {
      paint(hair, -11, -6, 5, 10);
      paint(hair, 8, -7, 4, 13);
      paint(white, -9, -8, 5, 2);
    }
    return;
  }

  const shell = form === 'turbo' ? 0xffa66f : form === 'lumen' ? 0xcda1ff : 0x54e6ff;
  const armor = form === 'standard' ? 0x397f9f : 0x784c95;
  paint(shell, -9, -8, 18, 14);
  paint(armor, -11, -4, 3, 9);
  paint(armor, 8, -4, 3, 9);
  paint(0x1d254e, -6, -5, 12, 6);
  paint(white, -4 + glance, -3, 2, phase === 3 ? 1 : 3);
  paint(white, 2 + glance, -3, 2, phase === 3 ? 1 : 3);
  paint(armor, -6, 3, 12, 4);
  paint(shell, -7, 8 + step, 5, 3);
  paint(shell, 2, 9 - step, 5, 3);
  paint(armor, -6, -12, 2, 4);
  paint(armor, 4, -12, 2, 4);
  paint(white, -6, -13, 2, 2);
  paint(white, 4, -13, 2, 2);
  if (form === 'turbo') { paint(0xffd36e, -13, 3, 4, 4); paint(0xffd36e, 9, 3, 4, 4); }
  if (form === 'lumen') { paint(0xd7b1ff, -13, -2, 3, 7); paint(0xd7b1ff, 10, -2, 3, 7); }
}

export function drawBackdrop(graphics: Phaser.GameObjects.Graphics, world: WorldId, phase: number) {
  graphics.clear();
  const palette = { neon: 0x65e5ff, transit: 0xffb875, garden: 0xd4a0f4 };
  const grid = worlds[world].grid;
  for (let tile = 1; tile < grid[0].length - 1; tile += 1) {
    const alpha = tile % 3 === phase % 3 ? 0.75 : 0.3;
    graphics.fillStyle(palette[world], alpha)
      .fillRect(tile * 32 + 8, 11 + (tile % 3) * 3, world === 'transit' ? 14 : 8, 2)
      .fillRect(tile * 32 + 18, (grid.length - 1) * 32 + 14 - (tile % 3) * 3, world === 'garden' ? 3 : 7, 2);
  }
}
