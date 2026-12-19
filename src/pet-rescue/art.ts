function canvasAt(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.setAttribute('aria-hidden', 'true');
  return canvas;
}

export function kittenArt() {
  const canvas = canvasAt(32, 32);
  const ctx = canvas.getContext('2d')!;
  const paint = (color: string, ...rectangles: number[][]) => {
    ctx.fillStyle = color;
    for (const [x, y, w, h] of rectangles) ctx.fillRect(x, y, w, h);
  };
  paint('#151834', [3, 5, 6, 18], [21, 5, 6, 18], [5, 10, 20, 17], [9, 21, 15, 8], [23, 18, 8, 8]);
  paint('#b25859', [24, 21, 6, 4], [27, 18, 3, 4], [10, 21, 13, 6], [10, 26, 4, 3], [20, 26, 4, 3]);
  paint('#f4a76b', [5, 7, 4, 14], [21, 7, 4, 14], [6, 11, 18, 8], [6, 18, 18, 6]);
  paint('#ffe3a3', [8, 14, 14, 8], [7, 12, 16, 2], [12, 24, 8, 2], [6, 7, 2, 4], [22, 7, 2, 4]);
  paint('#24254a', [8, 15, 14, 4], [11, 20, 2, 1], [16, 20, 2, 1]);
  paint('#8dfff0', [10, 15, 2, 3], [18, 15, 2, 3], [14, 24, 3, 2]);
  paint('#f27d8b', [14, 19, 2, 2]);
  return canvas;
}

export function rooftopArt() {
  const canvas = canvasAt(240, 160);
  const ctx = canvas.getContext('2d')!;
  const sky = ctx.createLinearGradient(0, 0, 0, 160);
  sky.addColorStop(0, '#241a51');
  sky.addColorStop(0.65, '#543465');
  sky.addColorStop(1, '#211e42');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 240, 160);
  const draw = (color: string, x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  draw('#cc83a9', 177, 14, 22, 18);
  draw('#cc83a9', 180, 11, 16, 23);
  draw('#a26194', 177, 26, 22, 2);
  for (const [x, y] of [[11, 17], [41, 12], [72, 26], [116, 10], [154, 23], [220, 14]]) draw('#c1a6dd', x, y, 2, 1);
  for (let x = 0; x < 240; x += 13) {
    const height = 37 + (x * 11 % 38);
    draw('#282345', x, height, 12, 160 - height);
    draw('#7b4c85', x + 1, height, 10, 2);
    for (let y = height + 6; y < 158; y += 8) {
      draw(x % 3 ? '#5d476f' : '#47727b', x + 3, y, 2, 2);
      if (y % 3) draw('#775475', x + 8, y, 2, 2);
    }
  }
  return canvas;
}

export function gardenArt() {
  const canvas = canvasAt(32, 32);
  const ctx = canvas.getContext('2d')!;
  const draw = (color: string, x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  draw('#314d56', 0, 0, 32, 32);
  draw('#749280', 3, 5, 26, 22);
  draw('#334c4e', 5, 7, 22, 18);
  for (const [x, y, bloom] of [[11, 12, '#ffc58c'], [21, 17, '#eab5d7']] as const) {
    draw('#659c76', x - 1, y + 3, 2, 6);
    draw('#659c76', x + 1, y + 5, 4, 2);
    draw('#84cc94', x - 4, y - 2, 8, 5);
    draw('#84cc94', x - 2, y - 4, 4, 9);
    draw(bloom, x - 2, y - 1, 4, 4);
  }
  return canvas;
}

export function petCardArt(hero: HTMLCanvasElement) {
  const canvas = canvasAt(256, 96);
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(rooftopArt(), 0, 13, 240, 100, 0, 0, 256, 96);
  ctx.fillStyle = '#9571bd';
  ctx.fillRect(12, 59, 63, 5);
  ctx.fillRect(181, 59, 63, 5);
  ctx.fillStyle = '#2c2754';
  ctx.fillRect(12, 64, 63, 26);
  ctx.fillRect(181, 64, 63, 26);
  ctx.fillStyle = '#58c0bf';
  for (const x of [76, 102, 128, 154]) ctx.fillRect(x, 58, 24, 9);
  ctx.drawImage(kittenArt(), 33, 20, 46, 46);
  ctx.drawImage(hero, 185, 16, 51, 51);
  return canvas;
}
