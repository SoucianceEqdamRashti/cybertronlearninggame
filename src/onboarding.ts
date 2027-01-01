import { avatarAvailable, type CampaignCheckpoint } from './campaign';
import { gameCardArt, gameChoices, gamePickerCopy, type GameChoice } from './game-cards';
import { locales, type Language } from './locale';
import type { Speed } from './movement';
import { portrait } from './sprite-art';
import { guestChefArt } from './robo-cafe/art';
import { avatars, type Avatar } from './worlds';

export const welcomeCopy = {
  'en-GB': {
    difficulty: 'How hard?', character: 'Choose your hero', back: 'Back',
    levels: ['Easy', 'Normal', 'Difficult', 'Very Difficult'], listen: 'Listen', next: 'Next',
    settings: 'Settings', learning: 'Learning', changeChoice: 'Change difficulty or hero', cafeChef: 'Chef Pixel',
  },
  'sv-SE': {
    difficulty: 'Hur svårt?', character: 'Välj din hjälte', back: 'Tillbaka',
    levels: ['Lätt', 'Normal', 'Svår', 'Mycket svår'], listen: 'Lyssna', next: 'Nästa',
    settings: 'Inställningar', learning: 'Övningar', changeChoice: 'Ändra svårighet eller hjälte', cafeChef: 'Kock Pixel',
  },
};

const flags = {
  'sv-SE': '<rect width="60" height="36" fill="#006aa7"/><path stroke="#fecc02" stroke-width="7" d="M22 0v36M0 18h60"/>',
  'en-GB': `<rect width="60" height="36" fill="#012169"/>
    <path stroke="white" stroke-width="7" d="M0 0l60 36M0 36L60 0"/>
    <path stroke="#c8102e" stroke-width="2.4" d="M-1 1l30 18M31 17L61 35M1 37l30-18M29 17L59-1"/>
    <path stroke="white" stroke-width="12" d="M30 0v36M0 18h60"/>
    <path stroke="#c8102e" stroke-width="7" d="M30 0v36M0 18h60"/>`,
};

const instructions = import.meta.glob<string>('./lesson-audio/*-{difficulty,character,gate}.wav',
  { eager: true, import: 'default', query: '?url' });
export function instruction(language: Language, cue: 'difficulty' | 'character' | 'gate') {
  return instructions[`./lesson-audio/${language.toLowerCase()}-${cue}.wav`];
}

export type Choice = { speed: Speed; avatar: Avatar; cafeChef?: true };
const previousStep = { game: 'language', difficulty: 'game', character: 'difficulty' } as const;
type Step = 'language' | keyof typeof previousStep;

export function onboarding(state: CampaignCheckpoint,
  start: (game: GameChoice, language: Language, choice: Choice) => void,
  narrate: (source?: string) => void, speechEnabled: () => boolean) {
  const panel = document.querySelector<HTMLElement>('#welcome')!;
  const title = document.querySelector<HTMLElement>('#question')!;
  const choices = document.querySelector<HTMLElement>('#choices')!;
  const back = document.querySelector<HTMLButtonElement>('#previous')!;
  const listen = document.querySelector<HTMLButtonElement>('#listen')!;
  const changeChoice = document.querySelector<HTMLButtonElement>('#change-choice')!;
  let language: Language = 'en-GB';
  let game: GameChoice = 'maze';
  let difficultyGame: Exclude<GameChoice, 'lost-world'> = 'maze';
  let speed: Speed = 'slow';
  let choice: Choice | undefined;

  function card(label: string, action: () => void) {
    const button = document.createElement('button');
    button.onclick = action;
    button.textContent = label;
    choices.append(button);
    return button;
  }

  function show(step: Step) {
    narrate();
    panel.hidden = false;
    panel.dataset.step = step;
    const copy = welcomeCopy[language];
    document.documentElement.lang = language;
    choices.replaceChildren();
    back.hidden = step === 'language';
    listen.hidden = back.hidden || step === 'game' || !speechEnabled();
    back.textContent = '← ' + copy.back;
    back.onclick = step === 'language' ? null : () => show(
      step === 'character' && game === 'lost-world' ? 'game' : previousStep[step],
    );
    listen.setAttribute('aria-label', copy.listen);
    listen.onclick = () => narrate(instruction(language, step === 'character' ? step : 'difficulty'));
    changeChoice.hidden = step !== 'game' || !choice;
    changeChoice.textContent = copy.changeChoice;
    changeChoice.onclick = () => {
      game = difficultyGame;
      show('difficulty');
    };
    if (step === 'language') {
      title.textContent = 'Språk / Language';
      for (const id of ['sv-SE', 'en-GB'] as const) {
        const button = card(id === 'sv-SE' ? 'Svenska' : 'English', () => {
          language = id;
          choice = undefined;
          show('game');
        });
        button.lang = id;
        button.insertAdjacentHTML('afterbegin', `<svg aria-hidden="true" viewBox="0 0 60 36">${flags[id]}</svg>`);
      }
    } else if (step === 'difficulty') {
      title.textContent = copy.difficulty;
      (['slow', 'normal', 'fast', 'veryFast'] as const).forEach((value, index) => {
        const button = card(copy.levels[index], () => {
          speed = value;
          show('character');
        });
        const stars = document.createElement('span');
        stars.setAttribute('aria-hidden', 'true');
        stars.dataset.stars = '★'.repeat(index + 1);
        button.prepend(stars);
      });
    } else if (step === 'character') {
      title.textContent = copy.character;
      for (const hero of avatars) {
        if (!avatarAvailable(hero, state.cleared)) continue;
        const label = hero === 'repair' ? 'Robot' : locales[language].campaign.heroes[hero];
        card(label, () => {
          const selected = { speed, avatar: hero };
          if (game !== 'lost-world') choice = selected;
          start(game, language, selected);
        }).prepend(portrait(hero, hero === 'repair' ? state.form : 'standard'));
      }
      if (game === 'cafe') {
        card(copy.cafeChef, () => {
          choice = { speed, avatar: 'repair', cafeChef: true };
          start(game, language, choice);
        }).prepend(guestChefArt());
      }
    } else {
      const games = gamePickerCopy[language];
      title.textContent = games.title;
      const avatar = choice?.avatar ?? 'repair';
      for (const selectedGame of gameChoices) {
        const button = card(games[selectedGame], () => {
          game = selectedGame;
          if (selectedGame === 'lost-world') {
            show('character');
            return;
          }
          difficultyGame = selectedGame;
          if (choice) start(selectedGame, language, choice);
          else show('difficulty');
        });
        button.dataset.game = selectedGame;
        button.prepend(gameCardArt(selectedGame, avatar, avatar === 'repair' ? state.form : 'standard'));
      }
    }
    title.focus();
    window.scrollTo(0, 0);
  }
  show('language');
  return { hide: () => { panel.hidden = true; }, showGames: () => show('game') };
}
