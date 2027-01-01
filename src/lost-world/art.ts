import { levels, requiredRescues } from './levels';
import { paintCreature, paintDistrict } from './alien-art';
import { charging, isEnemy, pose as enemyPose, profiles, supportLinks } from './encounters';
import { blocks, body, countRescues, entityBox, travelingSurface, type Session } from './physics';
import type { Avatar } from '../worlds';

type Brush = CanvasRenderingContext2D;
type Color = string;
const rect = (c: Brush, color: Color, x: number, y: number, w: number, h: number) => {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), w, h);
};
const ink = '#141935';
const paint = {
  repair: ['#ffb34e', '#e36455', '#fff0b3'], nova: ['#ff7e9f', '#9d4db1', '#ffceed'],
  echo: ['#90e5f9', '#547ed2', '#e2fffd'], lyra: ['#9bf6b9', '#39969d', '#ddffe6'],
  courier: ['#c5a6ff', '#685ccc', '#f4e3ff'],
};
const fold = (v: number, w: number) => (v % w + w) % w;

function diamond(c: Brush, x: number, y: number, color: Color, shine: Color, scale = 1) {
  c.save();
  c.translate(Math.round(x), Math.round(y));
  c.scale(scale, scale);
  rect(c, ink, -6, -7, 12, 14);
  rect(c, ink, -4, -10, 8, 20);
  rect(c, color, -4, -6, 8, 12);
  rect(c, color, -2, -8, 4, 16);
  rect(c, shine, -3, -5, 3, 5);
  rect(c, shine, 1, -7, 2, 2);
  c.restore();
}

function robot(c: Brush, x: number, y: number, avatar: Avatar, face: number, t: number,
               posture: 'stand' | 'run' | 'jump' | 'duck' | 'ship' | 'cheer', charged = false, shooting = false) {
  const [main, shade, light] = paint[avatar];
  c.save();
  c.translate(Math.round(x), Math.round(y));
  c.scale(face * (charged ? 1.24 : 1), charged ? 1.24 : 1);
  if (posture === 'ship') {
    rect(c, '#f76c8a', -24 - Math.floor(t * 27) % 8, -8, 17, 5);
    rect(c, '#fff0a1', -23, -7, 14, 3);
    rect(c, ink, -16, -11, 33, 12);
    rect(c, shade, -15, -5, 30, 5);
    rect(c, main, -13, -10, 29, 6);
    rect(c, light, 12, -9, 8, 4);
    rect(c, ink, -7, -16, 16, 7);
    rect(c, '#8defff', -4, -14, 10, 5);
    rect(c, shade, -10, -2, 16, 5);
    rect(c, light, -6, 0, 9, 2);
  } else {
    if (posture === 'duck') c.scale(1.05, 0.53);
    const stride = posture === 'run' ? Math.round(Math.sin(t * 25) * 4) : 0;
    const bob = posture === 'stand' ? Math.round(Math.sin(t * 5)) : 0;
    for (const [leg, offset] of [[-5, stride], [4, -stride]]) {
      const foot = posture === 'jump' ? 3 : Math.max(0, offset / 2);
      rect(c, ink, leg + offset - 3, -10 - foot, 8, 11);
      rect(c, shade, leg + offset - 2, -8 - foot, 6, 7);
      rect(c, light, leg + offset - 2, -4 - foot, 5, 2);
      rect(c, ink, leg + offset - 2, -3 - foot, 9, 4);
      rect(c, main, leg + offset - 1, -3 - foot, 7, 2);
    }
    c.translate(0, bob);
    rect(c, ink, -9, -23, 18, 15);
    rect(c, shade, -7, -22, 14, 12);
    rect(c, main, -7, -22, 14, 7);
    rect(c, light, -3, -20, 7, 2);
    rect(c, '#f6ffff', 0, -17, 4, 3);
    const arm = posture === 'cheer' ? -29 : -21;
    rect(c, ink, -13, arm, 6, 10);
    rect(c, shade, -12, arm + 1, 4, 6);
    rect(c, ink, 7, arm, shooting ? 13 : 7, shooting ? 6 : 10);
    rect(c, main, 8, arm + 1, shooting ? 11 : 5, 4);
    if (shooting) rect(c, '#d8fffb', 17, arm + 2, 5, 2);
    rect(c, ink, -8, -33, 17, 12);
    rect(c, main, -6, -32, 13, 9);
    rect(c, light, -5, -32, 10, 2);
    rect(c, ink, -5, -28, 12, 5);
    rect(c, '#a4ffef', -3, -27, 8, Math.floor(t * 2) % 13 === 12 ? 1 : 2);
    rect(c, ink, -7, -37, 3, 5);
    rect(c, '#f9f384', -7, -38, 3, 2);
    if (charged) {
      rect(c, light, -12, -23, 5, 3);
      rect(c, light, 8, -23, 6, 3);
    }
  }
  c.restore();
}

function backdrop(c: Brush, width: number, height: number, palette: readonly string[], x: number, y: number, t: number, theme: number) {
  const [night, sky, dusk, dark, rock, light, glow] = palette;
  const vertical = c.createLinearGradient(0, 0, 0, height);
  vertical.addColorStop(0, night);
  vertical.addColorStop(0.61, sky);
  vertical.addColorStop(1, dusk);
  rect(c, ink, 0, 0, width, height);
  c.fillStyle = vertical;
  c.fillRect(0, 0, width, height);
  for (let i = 0; i < 80; i++) {
    const sx = fold(i * 83.83 - x * 0.08, width + 98) - 30;
    const sy = fold(i * 31.7 - y * 0.11, height * 0.62);
    c.globalAlpha = 0.36 + 0.26 * Math.sin(i + t * 1.6);
    rect(c, i % 4 ? '#f2effe' : light, sx, sy, i % 7 ? 1 : 3, i % 7 ? 1 : 3);
  }
  c.globalAlpha = 1;
  const sunX = width * 0.76 - x * 0.035;
  const sunY = height * 0.26 - y * 0.11;
  for (let py = -37; py <= 37; py += 3) {
    const span = Math.sqrt(38 ** 2 - py ** 2);
    rect(c, py > 12 && py % 2 ? dusk : light, sunX - span, sunY + py, span * 2, 3);
  }
  if ([0, 4, 8, 10].includes(theme)) {
    c.globalAlpha = 0.52;
    rect(c, light, sunX - 69, sunY + 8, 139, 2);
    rect(c, glow, sunX - 56, sunY + 13, 107, 1);
    c.globalAlpha = 1;
  }
  for (let layer = 0; layer < 2; layer++) {
    const pace = layer ? 0.36 : 0.19;
    const floor = height * (layer ? 0.88 : 0.66) - y * (layer ? 0.23 : 0.14);
    for (let i = -2; i < Math.ceil(width / 72) + 3; i++) {
      const shift = x * pace;
      const band = i + Math.floor(shift / 85);
      const px = i * 85 - fold(shift, 85);
      const peak = 15 + Math.abs(Math.sin(band * 14 + layer * 8 + theme)) * (layer ? 81 : 59);
      if ([2, 3, 5, 7, 9].includes(theme)) {
        rect(c, layer ? dark : rock, px, floor - peak, 67, height + 80);
        rect(c, layer ? dark : rock, px + 9, floor - peak - 7, 46, 9);
        rect(c, layer ? rock : dark, px + 8, floor - peak + 6, 48, 3);
        rect(c, light, px + 21, floor - peak - 14, 2, 9);
        for (let lamp = 0; lamp < 5; lamp++) rect(c, lamp % 2 ? rock : glow, px + 11 + lamp * 8, floor - peak + 15, 3, 2);
      } else {
        for (let step = 0; step < 6; step++) {
          const spread = step * 12;
          rect(c, layer ? dark : rock, px + 38 - spread, floor - peak + step * 12, 16 + spread * 2, 13);
        }
        rect(c, layer ? dark : rock, px - 41, floor - peak + 72, 160, height);
        if (layer && [1, 4, 6, 8].includes(theme) && band % 3 === 0) {
          const stream = theme === 6 ? '#ec805e' : '#77caf6';
          rect(c, stream, px + 33, floor - peak + 14, 9, height);
          for (let k = 0; k < 9; k++) rect(c, light, px + 35 + k % 3 * 2, floor - peak + 15 + fold(k * 23 + t * 39, 170), 1, 9);
        }
      }
    }
  }
  const horizon = height * 0.79 - y * 0.2;
  for (let slot = -1; slot < Math.ceil(width / 176) + 1; slot++) {
    const sx = slot * 176 + 56 - fold(x * 0.43, 176);
    if (theme === 1 || theme === 5 || theme === 6) {
      const tone = theme === 6 ? '#b54e4d' : rock;
      const tip = theme === 6 ? '#ffb47c' : light;
      for (let shard = 0; shard < 4; shard++) {
        const px = sx + shard * 13;
        const tall = 10 + (shard * 27 % 41);
        rect(c, tone, px, horizon - tall, 9, tall + 15);
        rect(c, tone, px + 2, horizon - tall - 5, 6, 8);
        rect(c, tip, px + 2, horizon - tall + 1, 2, tall * 0.65);
      }
    } else if (theme === 4 || theme === 8) {
      const drift = fold(sx + t * 9, width + 160) - 80;
      const yy = horizon - 48 - (slot % 3) * 35;
      c.globalAlpha = 0.51;
      rect(c, rock, drift - 16, yy, 112, 11);
      rect(c, light, drift, yy - 8, 63, 13);
      rect(c, light, drift + 10, yy - 14, 33, 10);
      c.globalAlpha = 1;
    } else if (theme === 3 || theme === 7 || theme === 9) {
      rect(c, dark, sx, horizon - 83, 9, 111);
      rect(c, dark, sx - 12, horizon - 84, 105, 7);
      for (let rib = 0; rib < 6; rib++) {
        rect(c, rock, sx + rib * 13, horizon - 82, 9, 2);
      }
      const cable = 16 + Math.sin(t * 0.7 + slot) * 10;
      rect(c, rock, sx + 75, horizon - 77, 2, cable);
      rect(c, theme === 7 ? glow : light, sx + 71, horizon - 77 + cable, 10, 4);
    } else if (theme === 0 || theme === 10) {
      const yy = horizon - 18;
      rect(c, dark, sx, yy, 68, 23);
      rect(c, rock, sx + 14, yy - 13, 30, 13);
      rect(c, light, sx + 21, yy - 10, 16, 5);
      rect(c, dark, sx + 46, yy - 24, 4, 25);
      rect(c, glow, sx + 44, yy - 25, 8, 3);
    }
  }
}

function ship(c: Brush, x: number, y: number, t: number) {
  c.save();
  c.translate(Math.round(x), Math.round(y));
  rect(c, ink, -54, -13, 111, 38);
  rect(c, '#97519c', -53, 6, 107, 17);
  rect(c, '#ff926b', -72 - fold(t * 81, 19), 10, 33, 9);
  rect(c, '#fff0a2', -69, 13, 27, 4);
  rect(c, '#eab9ed', -52, -11, 105, 18);
  rect(c, '#fff0cd', -27, -25, 55, 17);
  rect(c, '#445e97', -22, -21, 43, 12);
  for (let i = 0; i < 5; i++) rect(c, '#8efcee', -41 + i * 15, 10, 10, 5);
  rect(c, '#eab9ed', 52, -2, 16, 16);
  c.restore();
}

export function paintWorld(c: Brush, game: Session, avatar: Avatar, camera: { x: number; y: number }, reduced: boolean, ending: number) {
  const { width, height } = c.canvas;
  const t = reduced ? 0 : game.elapsed;
  const { x, y } = camera;
  const palette = game.level.palette;
  const [, , , dark, rock, light, glow] = palette;
  backdrop(c, width, height, palette, x, y, t, levels.indexOf(game.level));
  const district = game.level.areas?.find(area => game.robot.x >= area.x && game.robot.x < area.end);
  if (district) paintDistrict(c, district, camera, t);
  c.save();
  c.translate(-Math.round(x), -Math.round(y));
  for (const original of game.level.surfaces) {
    const p = travelingSurface(original, game.elapsed);
    if (p.x + p.w < x || p.x > x + width || p.y + p.h < y || p.y > y + height) continue;
    const rim = p.kind === 'ice' ? '#bdeeff' : p.kind === 'spring' ? '#fb81ce' : p.travel || p.kind === 'belt' ? '#ffca72' : glow;
    rect(c, ink, p.x, p.y, p.w, p.h);
    rect(c, rock, p.x + 2, p.y + 3, p.w - 4, Math.min(20, p.h - 4));
    rect(c, rim, p.x, p.y, p.w, 3);
    const first = p.x + 6 + Math.max(0, Math.floor((x - p.x - 20) / 16)) * 16;
    for (let bx = first; bx < Math.min(p.x + p.w - 8, x + width + 20); bx += 16) {
      const arrow = p.kind === 'belt' ? fold(bx - p.x + t * 44, Math.max(12, p.w - 14)) + p.x + 3 : bx;
      rect(c, dark, arrow, p.y + 5, 7, 3);
      if (p.h > 25) {
        rect(c, rock, bx, p.y + 29 + Math.abs(bx % 18), 9, 4);
        rect(c, dark, bx + 3, p.y + 37 + Math.abs(bx % 18), 12, 3);
      }
    }
  }
  const ready = countRescues(game) === requiredRescues(game.level).length;
  const combatants = game.creatures.filter(item => item.x + (item.range ?? 0) + 145 >= x &&
    item.x - (item.range ?? 0) - 145 <= x + width && (game.disabled.get(item.id) ?? 0) <= game.elapsed)
    .map(enemy => ({ enemy, at: enemyPose(enemy, game.elapsed, game.attacks.get(enemy.id)) }));
  for (const { from, to } of supportLinks(combatants, game.elapsed)) {
    for (let i = 1; i < 10; i++) {
      const ratio = i / 10;
      rect(c, i % 2 ? '#f3a5fb' : '#a9acff',
        from.at.x + from.at.w / 2 + (to.at.x + to.at.w / 2 - from.at.x - from.at.w / 2) * ratio,
        from.at.y + 8 + (to.at.y - from.at.y) * ratio, 4, 3);
    }
    rect(c, '#e3b4ff', to.at.x - 4, to.at.y - 4, 3, to.at.h + 7);
    rect(c, '#e3b4ff', to.at.x + to.at.w + 1, to.at.y - 4, 3, to.at.h + 7);
  }
  for (const item of game.level.entities) {
    if (isEnemy(item)) {
      const attack = game.attacks.get(item.id);
      const windup = charging(attack);
      const box = enemyPose(item, game.elapsed, attack);
      const bottom = box.y + box.h;
      if (attack && windup && item.species === 'kite') {
        const slope = (attack.aim ?? 0) / profiles.kite.attack.speed;
        const mouth = attack.facing > 0 ? box.x + box.w : box.x;
        for (let dot = 14; dot <= 238; dot += 14) {
          const dashX = mouth + attack.facing * dot;
          if (dashX >= x && dashX <= x + width) {
            rect(c, dot % 28 ? '#ffe7b0' : '#f3a3b8', dashX, box.y + box.h * 0.53 + dot * slope, 4, 2);
          }
        }
      } else if (attack?.rush && windup) {
        for (let mark = 0.2; mark <= 1; mark += 0.2) {
          rect(c, '#ffc58f', attack.rush.from + (attack.rush.to - attack.rush.from) * mark, bottom - 2, 5, 2);
        }
      }
      if (box.x + box.w + 25 >= x && box.x - 25 <= x + width && bottom >= y - 25 && box.y <= y + height) {
        paintCreature(c, item, box, game.elapsed, reduced, (game.disabled.get(item.id) ?? 0) > game.elapsed,
          attack, game.wounds.has(item.id));
      }
      continue;
    }
    if (item.x + item.w + (item.range ?? 0) + 32 < x || item.x - (item.range ?? 0) - 32 > x + width) continue;
    const b = entityBox(item, game.elapsed);
    if (b.x + b.w + 25 < x || b.x - 25 > x + width || b.y + b.h < y - 25 || b.y > y + height) continue;
    const center = b.x + b.w / 2;
    const bottom = b.y + b.h;
    const collected = game.carried.has(item.id);
    const rescued = game.rescued.get(item.id);
    if (item.kind === 'repair' && (game.disabled.get(item.id) ?? 0) <= game.elapsed) {
      rect(c, ink, center - 11, bottom - 24, 22, 21);
      rect(c, '#458a87', center - 9, bottom - 22, 18, 17);
      rect(c, '#c6ffee', center - 6, bottom - 15, 12, 4);
      rect(c, '#c6ffee', center - 2, bottom - 19, 4, 12);
    }
    if (item.kind === 'gem' && !collected) diamond(c, center, b.y + 11 + Math.sin(t * 5 + b.x) * 2, glow, '#efffff', 0.85);
    if (item.kind === 'key' && !collected) {
      rect(c, ink, center - 11, b.y + 4, 22, 15);
      rect(c, '#ffe28a', center - 9, b.y + 6, 18, 11);
      rect(c, '#702c6a', center - 6, b.y + 9, 7, 5);
      rect(c, '#fff0d6', center + 3, b.y + 8, 4, 5);
    }
    if (item.kind === 'capsule' && (game.disabled.get(item.id) ?? 0) <= game.elapsed) {
      const color = { blaster: '#ffac81', shield: '#81ffd0', boost: '#fcb7fd', flight: '#8fdcff' }[item.power!];
      rect(c, ink, center - 13, b.y + 3, 26, 19);
      rect(c, rock, center - 11, b.y + 2, 22, 21);
      rect(c, color, center - 10, b.y + 5, 20, 15);
      rect(c, '#fbffff', center - 8, b.y + 6, 13, 2);
      c.fillStyle = ink;
      c.font = 'bold 12px monospace';
      c.textAlign = 'center';
      c.fillText({ blaster: 'S', shield: '◇', boost: 'D', flight: '✦' }[item.power!], center, bottom - 7);
    }
    if (item.kind === 'rescue' || item.kind === 'bonus') {
      const age = rescued === undefined ? -1 : game.elapsed - rescued;
      if (age < 0 || age < 1.1) {
        const rise = age < 0 || reduced ? 0 : Math.max(0, age - 0.25) * 47;
        robot(c, center, bottom - rise, item.kind === 'bonus' ? 'lyra' : 'echo', -1, t, age < 0 ? 'stand' : 'cheer');
        if (age < 0) {
          rect(c, '#fff2b0', center - 1, b.y - 20, 3, 7);
          rect(c, '#fff2b0', center - 1, b.y - 11, 3, 3);
        } else {
          c.globalAlpha = Math.max(0, 1 - age);
          rect(c, '#b6ffff', center - 8, bottom - 78, 16, 77);
          c.globalAlpha = 1;
        }
      }
    }
    if (item.kind === 'enemy' || item.kind === 'drone') {
      const off = (game.disabled.get(item.id) ?? 0) > game.elapsed;
      robot(c, center, bottom, 'nova', Math.cos(t * 1.65) > 0 ? 1 : -1, t, off ? 'duck' : item.kind === 'drone' ? 'ship' : 'run');
      if (off) {
        for (let i = 0; i < 3; i++) diamond(c, center - 9 + i * 9, b.y - 11 + Math.sin(t * 6 + i) * 4, '#ffd364', '#fffdfa', 0.48);
      }
    }
    if (item.kind === 'guardian') {
      robot(c, center, bottom, 'courier', -1, t, collected ? 'cheer' : 'stand', true);
      if (!collected) rect(c, '#b9afea', center - 3, b.y + 15, 6, 61);
    }
    if (item.kind === 'hazard') {
      rect(c, ink, b.x, bottom - 5, b.w, 5);
      for (let k = 0; k < b.w - 5; k += 7) {
        const flame = 5 + Math.round(7 * Math.abs(Math.sin(t * 10 + k)));
        rect(c, '#ff7281', b.x + k, bottom - flame - 4, 5, flame);
        rect(c, '#fff18b', b.x + k + 1, bottom - flame, 2, flame - 2);
      }
    }
    if (item.kind === 'ladder') {
      for (let yy = b.y + 4; yy < bottom; yy += 9) rect(c, light, b.x + 3, yy, b.w - 6, 2);
      rect(c, rock, b.x, b.y, 3, b.h);
      rect(c, rock, b.x + b.w - 3, b.y, 3, b.h);
    }
    if (item.kind === 'checkpoint' || item.kind === 'switch') {
      rect(c, ink, center - 8, bottom - 7, 16, 7);
      rect(c, '#e9ddeb', center - 2, bottom - 27, 4, 24);
      rect(c, collected ? glow : light, center, bottom - 26, 14, 9);
      rect(c, '#fff4db', center + 2, bottom - 25, 9, 2);
    }
    if (item.kind === 'exit' || item.kind === 'secret' || item.kind === 'return') {
      const active = item.kind !== 'exit' || ready && (!item.link || game.carried.has(item.link));
      const color = active ? glow : '#ffae8b';
      rect(c, ink, b.x - 4, bottom - 51, b.w + 8, 51);
      rect(c, rock, b.x, bottom - 51, b.w, 49);
      rect(c, dark, b.x + 5, bottom - 43, b.w - 10, 43);
      rect(c, color, b.x - 4, bottom - 45, 4, 41);
      rect(c, color, b.x + b.w, bottom - 45, 4, 41);
      rect(c, light, b.x + 5, bottom - 53, b.w - 10, 3);
      diamond(c, center, bottom - 31 + Math.sin(t * 7) * 2, color, '#fff', 0.75);
    }
    if ((item.kind === 'barrier' || item.kind === 'lock') && blocks(game, item)) {
      rect(c, ink, b.x, b.y, b.w, b.h);
      for (let row = b.y + 2; row < bottom; row += 10) {
        rect(c, rock, b.x + 2, row, b.w - 4, 8);
        rect(c, light, center - 2, row + 2, 4, 2);
      }
      rect(c, item.kind === 'lock' ? '#ff987b' : '#fff1aa', b.x + 4, bottom - 23, b.w - 8, 5);
    }
  }
  for (const pulse of game.pulses) {
    rect(c, '#5ef2f1', pulse.x - 9, pulse.y - 3, 14, 6);
    rect(c, '#edffff', pulse.x - 5, pulse.y - 1, 12, 2);
  }
  for (const pulse of game.hostile) {
    rect(c, '#a84777', pulse.x - 9, pulse.y - 5, 18, 10);
    rect(c, '#ff997a', pulse.x - 7, pulse.y - 3, 14, 6);
    rect(c, '#fff0a1', pulse.x - 4, pulse.y - 1, 8, 2);
  }
  const p = game.robot;
  const pose = p.form === 'ship' ? 'ship' : p.form === 'duck' ? 'duck' :
    !p.floor && !p.climbing ? 'jump' : Math.abs(p.vx) > 6 || p.climbing ? 'run' : 'stand';
  if (p.hurt > 0 && !reduced) c.globalAlpha = 0.47 + 0.53 * Math.abs(Math.sin(t * 22));
  robot(c, p.x, p.y, avatar, p.facing, t, pose, p.form === 'charged', game.cooldown > 0.1);
  c.globalAlpha = 1;
  if (game.power === 'shield') {
    const b = body(p);
    c.strokeStyle = '#9dffdc';
    c.setLineDash([3, 4]);
    c.strokeRect(Math.round(b.x - 4), Math.round(b.y - 6), b.w + 8, b.h + 9);
    c.setLineDash([]);
  }
  const transform = game.elapsed - game.transformedAt;
  if (!reduced && transform < 0.45) {
    c.globalAlpha = 1 - transform / 0.45;
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4 + transform * 3;
      const radius = 13 + transform * 57;
      diamond(c, p.x + Math.cos(angle) * radius, p.y - 17 + Math.sin(angle) * radius, glow, '#ffffff', 0.42);
    }
    c.globalAlpha = 1;
  }
  if (!reduced && ending > 0 && game.level !== levels.at(-1)) {
    c.globalAlpha = Math.max(0, 0.55 - ending * 0.7);
    rect(c, glow, p.x - 19, p.y - 29 - ending * 80, 38, 29 + ending * 80);
    c.globalAlpha = 1;
  }
  c.restore();
  if (ending > 0 && game.level === levels.at(-1)) {
    c.globalAlpha = Math.min(0.75, ending / 2);
    rect(c, '#131535', 0, 0, width, height);
    c.globalAlpha = 1;
    const launch = reduced ? 0.6 : Math.min(1.2, ending / 3.2);
    ship(c, width * (0.13 + launch * 0.87), height * (0.68 - launch * 0.52), t + ending);
    for (let i = 0; i < 6; i++) diamond(c, width * (0.12 + i * 0.15), height * 0.22 + i % 2 * 21, glow, '#fff', 0.5);
  }
}

export function lostWorldCard(avatar: Avatar) {
  const canvas = document.createElement('canvas');
  canvas.width = 224;
  canvas.height = 72;
  canvas.setAttribute('aria-hidden', 'true');
  const c = canvas.getContext('2d')!;
  backdrop(c, 224, 72, levels[0].palette, 0, 0, 0, 0);
  rect(c, '#29234d', 0, 59, 224, 13);
  rect(c, '#54f1d9', 0, 58, 224, 3);
  robot(c, 65, 58, avatar, 1, 0, 'stand', true);
  robot(c, 153, 57, 'echo', -1, 0, 'cheer');
  diamond(c, 107, 47, '#54f1d9', '#f2ffff');
  return canvas;
}
