import englishPrompt from './audio/en-gb-b.wav';
import swedishPrompt from './audio/sv-se-b.wav';

export const locales = {
  'en-GB': {
    district: 'Neon Market',
    mission: 'Alphabet Hunt',
    objective: (letter: string) => `Find the energy cube marked ${letter}.`,
    retry: (letter: string) => `Try another cube. Look for ${letter}!`,
    hint: 'Use the arrow keys or direction buttons to move.',
    language: 'Language',
    hear: 'Hear the letter',
    restart: 'New round',
    again: 'Play again',
    complete: 'Market powered!',
    success: 'Great job! You found the matching letter.',
    maze: 'Neon maze with a repair robot and letter cubes',
    controls: 'Movement controls',
    directions: { up: 'Move up', left: 'Move left', down: 'Move down', right: 'Move right' },
    confirm: 'Changing the language restarts this round. Continue?',
    audioError: 'The letter couldn’t be played. Try again or read the clue above.',
    prompts: { B: englishPrompt },
  },
  'sv-SE': {
    district: 'Neonmarknaden',
    mission: 'Bokstavsjakt',
    objective: (letter: string) => `Hitta energikuben med bokstaven ${letter}.`,
    retry: (letter: string) => `Prova en annan kub. Leta efter ${letter}!`,
    hint: 'Använd piltangenterna eller pilknapparna för att flytta roboten.',
    language: 'Språk',
    hear: 'Hör bokstaven',
    restart: 'Ny omgång',
    again: 'Spela igen',
    complete: 'Marknaden har fått ström!',
    success: 'Bra jobbat! Du hittade rätt bokstav.',
    maze: 'Neonlabyrint med en reparationsrobot och bokstavskuber',
    controls: 'Riktningsknappar',
    directions: { up: 'Gå uppåt', left: 'Gå åt vänster', down: 'Gå nedåt', right: 'Gå åt höger' },
    confirm: 'Om du byter språk börjar omgången om. Vill du fortsätta?',
    audioError: 'Det gick inte att spela upp bokstaven. Försök igen eller läs ledtråden ovan.',
    prompts: { B: swedishPrompt },
  },
};

export type Language = keyof typeof locales;
