import { createLaunchpadArt, createShipArt } from './energon/launch-art';
import { petCardArt } from './pet-rescue/art';
import { cafeCardArt } from './robo-cafe/art';
import { lostWorldCard } from './lost-world/art';
import { portrait } from './sprite-art';
import { worlds, type Avatar, type Form } from './worlds';

export const gameChoices = ['maze', 'energon', 'pet', 'cafe', 'lost-world'] as const;
export type GameChoice = typeof gameChoices[number];

export const gamePickerCopy = {
  'en-GB': { title: 'Choose a game', back: 'Game selection', maze: 'Maze', energon: 'Energon Rescue', pet: 'Robot Pet Rescue', cafe: 'Cybertron Robo Café', 'lost-world': 'Cybertron: Lost World' },
  'sv-SE': { title: 'Välj ett spel', back: 'Spelval', maze: 'Labyrint', energon: 'Energonräddningen', pet: 'Robotdjursräddningen', cafe: 'Robotkaféet', 'lost-world': 'Cybertron: Lost World' },
};

export function gameCardArt(game: GameChoice, avatar: Avatar, form: Form) {
  if (game === 'lost-world') return lostWorldCard(avatar);
  const hero = portrait(avatar, form);
  if (game === 'pet') return petCardArt(hero);
  if (game === 'cafe') return cafeCardArt(hero);
  const canvas = createLaunchpadArt();
  const ctx = canvas.getContext('2d')!;
  if (game === 'energon') {
    ctx.drawImage(createShipArt(), 145, 8, 64, 64);
    ctx.drawImage(hero, 115, 40);
  } else {
    const world = worlds.neon;
    const fill = (color: number, x: number, y: number, width: number, height: number) => {
      ctx.fillStyle = '#' + color.toString(16).padStart(6, '0');
      ctx.fillRect(x, y, width, height);
    };
    fill(world.street, 0, 0, canvas.width, canvas.height);
    for (const [row, line] of world.core.entries()) {
      for (const [column, tile] of [...line].entries()) {
        const x = 24 + column * 16;
        const y = 3 + row * 10;
        if (tile === '#') {
          fill(world.wall, x, y, 16, 10);
          fill(world.edge, x + 1, y + 1, 14, 2);
        } else if (row === 3 && column % 2 === 0) {
          fill(world.glow, x + 6, y + 3, 4, 4);
        }
      }
    }
    ctx.drawImage(hero, 48, 23);
  }
  canvas.setAttribute('aria-hidden', 'true');
  return canvas;
}
