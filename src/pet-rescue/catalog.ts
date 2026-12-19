import type { Speed } from '../movement';
import { puzzles, rooftop, rotate, type Cell } from './bridge';

// Each row is six tiles. A letter groups the cells of one available piece
// and records one route through the roof. Dots are extra buildable space.
export const puzzleLayouts = {
  slow: [
    '#.####/SaabbF/######/######',
    'SaaabF/#.####/####G#/###G##',
    '####G#/#..#.#/##bbcF/Saa.##',
    '#.#G##/#abbbF/Sa#.##/###.##',
    '##.###/#abbcF/Sa#G.#/##G..#',
    '##.###/Saabb#/#...c#/#G##cF',
    'Sa...#/#aabb#/####cF/######',
    '##G#G#/###bcF/#.bb##/Saa###',
    'Saa#cF/##bbc#/###..#/##...#',
    '###bbF/##abG#/Saa..#/######',
  ],
  normal: [
    '#G#G##/##.G##/Saa###/#.abbF',
    'Sa...#/#aGbcF/#abb.#/#GG.G#',
    '#G#GdF/Sa..c#/#abbc#/#.G..#',
    '#Gbbc#/#Gb#cF/#.a..#/Saa###',
    '#Gbbb#/SaaGcF/#.#..#/#G#.G#',
    '#aabb#/Sa#.cF/#..#G#/#G####',
    '#..G.#/##bbc#/##b#cF/SaaGG#',
    'Saa###/#Gbb##/#GGcc#/####cF',
    '#.#.G#/#aabb#/Sa#Gb#/#..GcF',
    'Saabb#/##..c#/##GGc#/##GGdF',
    '#..bcF/#G.b.#/#GGbG#/Saaa.#',
    '##.#.#/#.bbb#/SaaGc#/#.#.cF',
    '###.cF/Saa#c#/#.abb#/##G#G#',
    '#bcccF/#bG#.#/#a..G#/SaG.G#',
    '#bbcc#/#aGGdF/#aG.##/Sa..G#',
  ],
  fast: [
    '#....#/SaG.G#/#aGccF/#bbb.#',
    '#Gbbc#/#Gb.c#/SaaGc#/#.#GcF',
    '##.bcF/##Gb##/##.b.#/Saaa.#',
    '##GGcF/Saa#c#/#.bbb#/#G#.##',
    'SaaG##/#.bb.#/#.#b##/##.bcF',
    '#.G#G#/#abbb#/Sa##b#/##..cF',
    '###.G#/##bcc#/##b#cF/Saa.##',
    '##G..#/#GGGcF/Saa#b#/#.bbb#',
    'Saa..#/##abb#/##G.b#/###GcF',
    '#.G#G#/SaaGcF/#.b#c#/#.bbb#',
    '#aaab#/Sa.Gb#/#G.Gc#/###.cF',
    '#aaab#/Sa#.b#/##GGb#/#G..cF',
    'SaaGcF/#.aGc#/#.abb#/#..G.#',
    '##G.cF/##G.c#/SaGbc#/#abb.#',
    '###ccF/###c##/SaGb.#/#abb.#',
    '#..GdF/#..Gc#/SaG.c#/#abbb#',
    '#bbcc#/#aG.c#/Sa.#dF/#..###',
    '####cF/###Gc#/Sa#.b#/#aabb#',
    '##G.cF/##G.c#/Sa.Gb#/#abbb#',
    '#...G#/Sa#GcF/#aa#c#/#Gbbc#',
  ],
  veryFast: [
    '#.####/Sa#.cF/#abGb#/##bbb#',
    '#..GG#/SaG#cF/#aa#b#/#Gaab#',
    '#GG.cF/##G#b#/SaaGb#/#.aaa#',
    '#abb.#/SaGb.#/#G.bG#/#G.bcF',
    'SaaGcF/##b#c#/#.bcc#/##G.##',
    '#G...#/#bbbb#/#aG.b#/SaG.cF',
    '#.bcc#/#.b.c#/#aaGc#/Sa##cF',
    'Saa#G#/##a.G#/#Ga#cF/#.abb#',
    'Sa#GG#/#abG.#/#Gb#cF/#.bbb#',
    '#..GG#/##aab#/#.aGb#/SaaGcF',
    '#..G##/SaG.cF/#aaGb#/#.aab#',
    '#...G#/SaaGcF/#.aGb#/#Gaab#',
    '##aab#/##a#b#/Saa#cF/#.G#.#',
    '#aaab#/#aG.b#/Sa.GcF/#G##.#',
    '#G.GcF/SaaGb#/#.a#b#/#Gbbb#',
    '##.GcF/Saa#c#/#Gb#c#/#.bbc#',
    '#abb.#/#a#bb#/SaGGb#/##..cF',
    '#.bbb#/#.aGb#/Saa#b#/##G.cF',
    '#.bcc#/#GbGc#/#aaGcF/Sa.#G#',
    '#aaab#/#aG.b#/Sa##b#/#.#.cF',
    'Saa.##/#.bGcF/#.bGc#/#.bcc#',
    '#..#cF/Sa##b#/#aaGb#/##bbb#',
    '#.GGcF/SaaGb#/#.aGb#/#.bbb#',
    '#.bcc#/#.b#c#/#Gb#cF/Saa.##',
    '##bcc#/#.bGc#/Saa#c#/#.#.cF',
    '#..GcF/SaaGc#/#GbGc#/#.bbc#',
    'SaaG.#/#.aGcF/#GaGc#/#.abb#',
    '##abb#/#.a#c#/#aaGc#/Sa#.dF',
    '#.abb#/#.a#c#/#.aGc#/SaaGdF',
    '#.bbb#/#.bGb#/#aaGc#/SaGGcF',
  ],
} satisfies Record<Speed, readonly string[]>;

function variation(layout: string, difficulty: Speed, index: number) {
  const rows = layout.split('/');
  const groups = new Map<string, Cell[]>();
  for (const [y, row] of rows.entries()) {
    for (const [x, tile] of [...row].entries()) {
      if (!/[a-f]/.test(tile)) continue;
      const cells = groups.get(tile);
      if (cells) cells.push({ x, y });
      else groups.set(tile, [{ x, y }]);
    }
  }

  const pieces = [...groups.keys()].sort().map((label, piece) => {
    const cells = groups.get(label)!;
    const left = Math.min(...cells.map(cell => cell.x));
    const top = Math.min(...cells.map(cell => cell.y));
    const shape = cells.map(({ x, y }) => ({ x: x - left, y: y - top }));
    const turns = difficulty === 'slow' ? Number((index + piece) % 4 === 3) : (index + piece * 3 + 1) % 4;
    return rotate(shape, turns);
  });
  return rooftop('rescue', rows.map(row => row.replace(/[a-f]/g, '.')), pieces);
}

type Course = readonly ReturnType<typeof rooftop>[];
const courses = new Map<Speed, Course>();

export function puzzlesFor(difficulty: Speed): Course {
  const existing = courses.get(difficulty);
  if (existing) return existing;
  const levels = [...puzzles, ...puzzleLayouts[difficulty].map((layout, index) => variation(layout, difficulty, index))];
  courses.set(difficulty, levels);
  return levels;
}
