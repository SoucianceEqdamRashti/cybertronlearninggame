import { charging, ramArmored, rushing, type Attack, type Enemy, type EnemyPose } from './encounters';
import type { Area, Theme } from './expansion';

type Brush = CanvasRenderingContext2D;
const ink = '#151735';
const pixel = (c: Brush, color: string, x: number, y: number, w: number, h: number) => {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), w, h);
};

export function paintCreature(c: Brush, enemy: Enemy, box: EnemyPose, elapsed: number, reduced: boolean,
                              inactive: boolean, attack?: Attack, damaged?: boolean) {
  const windingUp = charging(attack);
  const chargingRam = enemy.species === 'ram' && rushing(attack, elapsed);
  const t = reduced ? 0 : elapsed;
  const bob = Math.round(Math.sin(t * 11 + enemy.x) * 2);
  c.save();
  c.translate(Math.round(box.x + box.w / 2), Math.round(box.y + box.h));
  c.scale(box.facing, 1);
  const p = (color: string, x: number, y: number, w: number, h: number) => pixel(c, color, x, y, w, h);
  if (box.stance === 'hidden' || box.stance === 'warning' && (enemy.species === 'vine' || enemy.species === 'burrow')) {
    p(ink, -16, -4, 33, 5);
    p('#e9a978', -13, -5, 6, 3);
    p('#d7d2ef', 7, -5, 7, 3);
    if (box.stance === 'warning') {
      p('#ffe182', -2, -16 - bob, 4, 7);
      p('#fff4bb', -2, -7 - bob, 4, 3);
    }
    c.restore();
    return;
  }
  if (inactive) c.scale(1, 0.62);
  switch (enemy.species) {
    case 'beetle':
    case 'crawler': {
      const fast = enemy.species === 'crawler';
      const shell = fast ? '#f49a53' : '#79f9cb';
      const dark = fast ? '#af4869' : '#358098';
      for (let leg = 0; leg < 3; leg++) {
        const yy = (leg % 2 ? bob : -bob) - 3;
        p(ink, -12 + leg * 8, yy - 1, 6, 5);
        p(dark, -11 + leg * 8, yy, 4, 3);
      }
      p(ink, -15, -12, 27, 11);
      p(ink, -11, -16, 17, 7);
      p(dark, -12, -11, 23, 8);
      p(shell, -10, -14, 14, 7);
      p('#fff2ab', -8, -13, 8, 2);
      p(ink, 7, -14, 9, 10);
      p(shell, 8, -12, 8, 5);
      p('#fdf4d0', 11, -11, 3, 3);
      p(dark, 10, -16, 2, 4);
      p(shell, 14, -18, 2, 6);
      if (fast) p('#ffe19b', -16, -8, 7, 3);
      break;
    }
    case 'vine': {
      p(ink, -11, -5, 25, 5);
      p('#8052a2', -3, -26, 7, 23);
      p('#a8f67b', -2, -24, 3, 20);
      p('#55b296', -10, -15, 11, 5);
      p('#8fe8ad', 4, -12, 10, 4);
      p(ink, -9, -35 - bob, 22, 14);
      p('#ff8cbe', -6, -34 - bob, 17, 10);
      p('#ffdd8d', 2, -29 - bob, 9, 3);
      p(ink, 5, -31 - bob, 3, 3);
      break;
    }
    case 'blob': {
      const squash = box.stance === 'warning' ? 5 : 0;
      p(ink, -14, -15 + squash, 29, 15 - squash);
      p(ink, -10, -23 + squash, 21, 12);
      p('#bd73f8', -12, -14 + squash, 25, 12 - squash);
      p('#f698e8', -8, -21 + squash, 16, 11);
      p('#ffe9fc', -7, -19 + squash, 7, 3);
      p(ink, 2, -13 + squash, 8, 4);
      p('#f8eabd', 7, -12 + squash, 2, 2);
      break;
    }
    case 'hover':
      p('#f49c5c', -24 - bob, -8, 11, 5);
      p('#fff0a8', -21 - bob, -7, 10, 2);
      p(ink, -15, -13, 33, 11);
      p('#7e7adb', -13, -12, 29, 8);
      p('#b5c5ff', -11, -13, 27, 4);
      p(ink, -6, -20, 17, 8);
      p('#89ebf0', -4, -18, 15, 6);
      p('#ea8eb6', 13, -11, 10, 4);
      p('#f9efcc', -7, -5, 17, 3);
      break;
    case 'kite': {
      const wing = windingUp ? -4 : bob;
      p(ink, -20, -17 + wing, 36, 12);
      p('#8468dc', -19, -15 + wing, 33, 5);
      p('#ffd58d', -19, -12 + wing, 12, 4);
      p('#da82e9', -19, -19 + wing, 6, 8);
      p('#da82e9', -9, -23 + wing, 7, 12);
      p(ink, -10, -20, 26, 17);
      p('#986fda', -8, -18, 19, 14);
      p('#f1a4f6', -6, -17, 15, 4);
      p('#f8eb92', 5, -12, 5, 5);
      p(ink, 8, -11, 2, 3);
      p('#7cf2ee', 11, -9, 8, 3);
      p('#9e7ede', -13, -7, 6, 9);
      break;
    }
    case 'ram': {
      const shoulders = windingUp ? 3 : bob;
      p(ink, -17, -19 + shoulders, 31, 17 - shoulders);
      p('#a15076', -15, -16 + shoulders, 29, 12 - shoulders);
      p('#ef7b83', -12, -20 + shoulders, 22, 7);
      p('#ffd2a0', -11, -21 + shoulders, 13, 3);
      p(ink, -10, -7, 24, 8);
      p('#8997da', -8, -5, 6, 5);
      p('#8997da', 7, -5, 6, 5);
      p(ink, 7, -23 + shoulders, 12, 15);
      if (ramArmored(attack, elapsed)) p('#ffd08c', 13, -25 + shoulders, 5, 14);
      else p('#a15076', 11, -16 + shoulders, 5, 9);
      p('#fff4bb', 8, -18 + shoulders, 6, 3);
      if (chargingRam || windingUp) p('#ffe4a0', 17, -15 + shoulders, 5, 4);
      if (chargingRam && !reduced) {
        p('#feab82', -29, -7 + bob, 10, 3);
        p('#b7658c', -34, -12, 9, 3);
      }
      break;
    }
    case 'relay':
      p(ink, -14, -17, 27, 16);
      p('#6c60af', -11, -14, 21, 12);
      p('#95a4e5', -3, -11, 5, 5);
      p(ink, -7, -29 - bob, 18, 15);
      p('#4fb6c3', -5, -27 - bob, 14, 10);
      p('#aaedf8', -3, -25 - bob, 9, 5);
      p('#faf0cb', 3, -24 - bob, 3, 3);
      p('#779bd8', -13, -25 - bob, 5, 11);
      p('#b4c3ff', -14, -27 - bob, 5, 3);
      p('#dcaaf7', 8, -30 - bob, 4, 5);
      break;
    case 'burrow':
      p(ink, -15, -21, 32, 21);
      p('#88569f', -12, -20 + bob, 23, 18 - bob);
      p('#f1b08a', -10, -25 + bob, 16, 15);
      p('#fde2bb', 1, -22 + bob, 4, 3);
      p(ink, 6, -15, 16, 10);
      p('#f3d9b4', 9, -14, 11, 7);
      p('#fff9dc', 19, -12, 5, 3);
      break;
    case 'turret':
      p(ink, -15, -8, 30, 8);
      p('#8062a7', -13, -6, 26, 4);
      p('#d1a2e3', -9, -18, 18, 10);
      p(ink, -11, -23, 23, 9);
      p('#fc8c97', -9, -22, 17, 6);
      p(windingUp ? '#ffec68' : '#fbc4e9', 7, -21, 10, 5);
      p('#ddffc4', -5, -20, 4, 2);
      break;
    case 'guard':
    case 'shield':
    case 'mech': {
      const mech = enemy.species === 'mech';
      c.scale(mech ? 1.49 : 1, mech ? 1.43 : 1);
      const shell = mech ? '#fa7672' : enemy.species === 'shield' ? '#88df9f' : '#f6ba62';
      const shade = mech ? '#91456c' : '#555f9d';
      p(ink, -12, -10, 24, 10);
      p(shade, -11, -9, 8, 6);
      p(shade, 3, -8 + bob, 8, 7 - bob);
      p(ink, -14, -23, 28, 15);
      p(shade, -12, -22, 24, 12);
      p(shell, -10, -22, 21, 6);
      p('#ffebac', -5, -19, 9, 2);
      p(ink, -10, -34, 20, 14);
      p(shell, -8, -32, 16, 8);
      p(ink, -5, -28, 15, 5);
      p(windingUp ? '#ffe987' : '#ffb1b8', -2, -27, 10, 2);
      p(shade, -15, -25, 5, 10);
      p(ink, 9, -23, 12, 8);
      p(shade, 10, -22, 11, 5);
      if (enemy.species === 'shield' || mech) {
        p(ink, 12, -25, 9, 23);
        p('#bae5fc', 14, -24, 6, 19);
        p('#6b96cd', 15, -20, 5, 11);
        p('#efffff', 17, -19, 2, 5);
      }
      if (damaged) p('#f8fa87', -8, -14, 5, 2);
      break;
    }
  }
  if (windingUp) {
    p('#fff5b7', 14, -26 - bob, 5, 3);
    p('#ffb666', 16, -33 - bob, 2, 5);
    p('#ffbf8e', 21, -28 - bob, 4, 2);
  }
  if (inactive) {
    for (let i = 0; i < 3; i++) p(i % 2 ? '#f7afdd' : '#fff3aa', -12 + i * 10, -45 + (i % 2) * 6 + bob, 4, 4);
  }
  c.restore();
}

const motifs: Record<Theme, [string, string]> = {
  wild: ['#835d8c', '#9cddae'], cave: ['#585995', '#bd99de'], workshop: ['#725b88', '#ffc97c'],
  ice: ['#6695b6', '#b9f1fb'], sky: ['#abb9e2', '#fce3bd'], heat: ['#a65575', '#ffc176'],
  relay: ['#635c93', '#87fedc'], ruin: ['#806489', '#ffd5ab'], launch: ['#8066a0', '#f4ffa5'],
};

export function paintDistrict(c: Brush, area: Area, camera: { x: number; y: number }, t: number) {
  const [stone, glow] = motifs[area.theme];
  const width = c.canvas.width;
  const base = c.canvas.height * 0.83 - camera.y * 0.2;
  const offset = (camera.x - area.x) * 0.47;
  c.save();
  c.globalAlpha = 0.58;
  if (area.theme === 'cave') {
    pixel(c, '#211c44', 0, 0, width, Math.min(53, c.canvas.height * 0.22));
  }
  for (let n = Math.floor(offset / 155) - 1; n <= Math.ceil((offset + width) / 155); n++) {
    const x = n * 155 - offset;
    const y = base - 7 * ((n + 30) % 4);
    if (area.theme === 'wild' || area.theme === 'cave' || area.theme === 'heat' || area.theme === 'ice') {
      const crown = area.theme === 'cave' ? -79 : -48;
      const feet = area.theme === 'cave' ? -12 : 13;
      for (let i = 0; i < 4; i++) {
        const height = crown + i * 9;
        pixel(c, stone, x - i * 7, y + height, 20 + i * 5, feet - height);
        pixel(c, glow, x + 3 - i * 6, y + height, 4, 9 + i * 5);
        pixel(c, stone, x + 47 + i * 7, y + height + 6, 12, 37 - i * 5);
      }
      if (area.theme === 'cave') {
        pixel(c, '#302952', x - 23, 36, 104, 13);
        pixel(c, '#302952', x + 19, 47, 49, 13);
        pixel(c, stone, x + 29, 59, 24, 11);
        pixel(c, stone, x + 33, 69, 10, 9);
      }
      if (area.theme === 'heat') {
        pixel(c, '#e47861', x + 25, y - 25, 9, 91);
        pixel(c, '#ffe395', x + 28, y - 20 + (t * 29 % 43), 3, 11);
      }
    } else if (area.theme === 'sky') {
      pixel(c, stone, x, y - 69, 108, 6);
      pixel(c, glow, x + 14, y - 75, 58, 8);
      pixel(c, glow, x + 23, y - 82, 24, 9);
      pixel(c, stone, x + 81, y - 23, 5, 27);
      pixel(c, glow, x + 77, y - 30, 13, 7);
    } else if (area.theme === 'ruin') {
      pixel(c, ink, x + 10, y - 59, 65, 81);
      pixel(c, stone, x + 16, y - 58, 53, 12);
      pixel(c, stone, x + 27, y - 72, 31, 14);
      pixel(c, stone, x + 17, y - 46, 9, 69);
      pixel(c, stone, x + 58, y - 46, 10, 69);
      pixel(c, glow, x + 32, y - 54, 19, 4);
    } else {
      pixel(c, ink, x + 2, y - 80, 14, 131);
      pixel(c, stone, x + 5, y - 88, 8, 133);
      pixel(c, stone, x + 9, y - 86, 93, 7);
      pixel(c, stone, x + 84, y - 78, 4, 32);
      for (let i = 0; i < 6; i++) pixel(c, i % 2 ? stone : glow, x + 21 + i * 12, y - 85, 6, 3);
      pixel(c, glow, x + 76, y - 51, 22, 7);
      pixel(c, ink, x + 73, y - 45, 28, 12);
      if (area.theme === 'launch') {
        pixel(c, stone, x + 26, y - 35, 40, 10);
        pixel(c, glow, x + 30, y - 39, 23, 4);
      } else if (area.theme === 'relay') {
        pixel(c, stone, x + 49, y - 112, 3, 29);
        pixel(c, glow, x + 41, y - 114, 18, 3);
        pixel(c, glow, x + 34, y - 119, 32, 2);
      }
    }
  }
  c.restore();
}
