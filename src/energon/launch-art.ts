function pixelCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

export function createLaunchpadArt(width = 256) {
  const canvas = pixelCanvas(width, 96);
  const ctx = canvas.getContext('2d')!;
  const edge = (width - 256) / 2;
  const sky = ctx.createLinearGradient(0, 0, 0, 74);
  sky.addColorStop(0, '#1b1744');
  sky.addColorStop(1, '#552863');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, 96);
  ctx.translate(edge, 0);
  const rect = (color: string, x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };

  for (const [x, y] of [[11, 14], [36, 8], [63, 24], [76, 11], [113, 15], [143, 6], [158, 18], [205, 9], [237, 16]]) {
    rect('#b9bcf4', x, y, 2, 1);
  }
  rect('#c07dbe', 174, 13, 23, 16);
  rect('#c07dbe', 177, 10, 17, 22);
  rect('#93589f', 174, 24, 23, 2);
  rect('#93589f', 177, 29, 17, 2);

  const skyline = [[0, 36, 17], [16, 46, 17], [31, 26, 19], [49, 40, 20], [67, 45, 16], [82, 35, 18],
    [97, 52, 14], [111, 28, 19], [128, 40, 19], [148, 48, 16], [163, 40, 15], [177, 51, 15],
    [192, 34, 20], [210, 45, 13], [225, 28, 15], [239, 39, 17]];
  for (const offset of edge ? [-256, 0, 256] : [0]) {
    for (const [index, [x, y, buildingWidth]] of skyline.entries()) {
      rect(index % 2 ? '#251e47' : '#31214e', offset + x, y, buildingWidth, 78 - y);
      rect('#7e4588', offset + x + 3, y - 2, buildingWidth - 7, 2);
      if (index % 4 === 2) rect('#945b9f', offset + x + 8, y - 8, 1, 6);
      for (let row = y + 6; row < 65; row += 6) {
        rect(index % 3 ? '#754d91' : '#53a8b1', offset + x + 4, row, 2, 2);
        if (buildingWidth > 14) rect('#965880', offset + x + 9, row, 3, 1);
      }
    }
  }

  rect('#171832', -edge, 71, width, 25);
  rect('#515175', -edge, 71, width, 2);
  rect('#303252', -edge, 74, width, 3);
  rect('#222746', 15, 51, 29, 22);
  rect('#434969', 18, 53, 26, 4);
  rect('#4ac6ca', 20, 59, 11, 5);
  rect('#1a6078', 22, 61, 8, 2);
  rect('#ffb761', 34, 59, 3, 3);
  rect('#313b5c', 46, 61, 13, 10);
  rect('#68708d', 49, 57, 8, 4);
  rect('#171932', 219, 44, 37, 28);
  rect('#38456a', 221, 47, 35, 4);
  rect('#459ba9', 225, 53, 19, 3);
  rect('#505475', 228, 62, 28, 5);
  for (let x = 2 - edge; x < width - edge; x += 16) rect('#4b4164', x, 91, 8, 2);
  return canvas;
}

export function createShipArt() {
  const canvas = pixelCanvas(42, 42);
  const ctx = canvas.getContext('2d')!;
  const draw = (color: string, ...rectangles: number[][]) => {
    ctx.fillStyle = color;
    for (const [x, y, w, h] of rectangles) ctx.fillRect(x, y, w, h);
  };
  draw('#171b3c', [16, 0, 10, 4], [13, 3, 16, 4], [10, 7, 22, 27], [4, 25, 34, 13], [2, 34, 38, 6], [13, 39, 16, 3]);
  draw('#5683a4', [13, 8, 16, 28], [7, 27, 28, 10], [4, 34, 34, 4]);
  draw('#e1fdff', [18, 2, 6, 4], [15, 6, 12, 4], [12, 10, 18, 18]);
  draw('#88d8e6', [13, 27, 16, 7], [5, 35, 10, 3], [27, 35, 10, 3]);
  draw('#244c70', [16, 13, 10, 10], [18, 11, 6, 14], [16, 34, 10, 5]);
  draw('#6be6f8', [18, 14, 6, 7], [6, 33, 6, 2], [30, 33, 6, 2]);
  draw('#d4ffff', [18, 14, 3, 3]);
  draw('#ffb661', [17, 39, 8, 2]);
  return canvas;
}

export function createPatrolArt() {
  const canvas = pixelCanvas(24, 21);
  const ctx = canvas.getContext('2d')!;
  const draw = (color: string, ...rectangles: number[][]) => {
    ctx.fillStyle = color;
    for (const [x, y, w, h] of rectangles) ctx.fillRect(x, y, w, h);
  };
  draw('#1a1831', [3, 4, 18, 15], [6, 18, 4, 3], [14, 18, 4, 3]);
  draw('#a95640', [3, 9, 18, 7], [6, 16, 12, 3]);
  draw('#ffb861', [6, 5, 12, 3], [4, 8, 16, 5], [7, 13, 10, 3]);
  draw('#27243f', [7, 8, 10, 4]);
  draw('#fff1bd', [9, 9, 2, 2], [14, 9, 2, 2], [11, 0, 3, 2]);
  draw('#e58b60', [12, 2, 1, 3]);
  return canvas;
}
