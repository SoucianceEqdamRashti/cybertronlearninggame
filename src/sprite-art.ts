import type Phaser from 'phaser';
import type { Direction } from './maze';
import type { Avatar, Form, WorldId } from './worlds';

const ink = 0x14162f;
const cream = 0xfff0cc;
const white = 0xf6f4ff;

export function drawHero(graphics: Phaser.GameObjects.Graphics, avatar: Avatar, form: Form, direction: Direction, phase: number) {
  graphics.clear();
  const paint = (color: number, x: number, y: number, width: number, height: number) => {
    graphics.fillStyle(color).fillRect(x, y, width, height);
  };
  const glance = direction === 'left' ? -2 : direction === 'right' ? 2 : 0;
  const step = phase % 2;
  paint(ink, -10, -5, 20, 15);
  paint(ink, -9, 6, 18, 8);
  if (avatar === 'courier') {
    paint(0x75439e, -11, -11, 22, 16);
    paint(0xd071cf, -9, -11, 15, 4);
    paint(cream, -6, -6, 13, 9);
    paint(0x753880, 6, -8, 3, 12);
    paint(ink, -4 + glance, -3, 2, 3);
    paint(ink, 3 + glance, -3, 2, 3);
    paint(0xff9fb8, -8, 4, 16, 5);
    paint(0xc15de2, -10, 4, 5, 5);
    paint(0x513a90, 5, 4, 6, 5);
    paint(0x54e6ff, -8, 9 + step, 6, 3);
    paint(white, 2, 10 - step, 6, 3);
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
  for (let tile = 1; tile < 12; tile += 1) {
    const alpha = tile % 3 === phase % 3 ? 0.75 : 0.3;
    graphics.fillStyle(palette[world], alpha)
      .fillRect(tile * 32 + 8, 11 + (tile % 3) * 3, world === 'transit' ? 14 : 8, 2)
      .fillRect(tile * 32 + 18, 270 - (tile % 3) * 3, world === 'garden' ? 3 : 7, 2);
  }
}
