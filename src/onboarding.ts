import { avatarAvailable, type CampaignCheckpoint } from './campaign';
import { locales, type Language } from './locale';
import type { Speed } from './movement';
import { portrait } from './sprite-art';
import { avatars, type Avatar } from './worlds';

export const welcomeCopy = {
  'en-GB': {
    difficulty: 'How hard?', character: 'Choose your hero', back: 'Back', resume: 'Continue',
    levels: ['Easy', 'Normal', 'Difficult', 'Very Difficult'], listen: 'Listen', next: 'Next',
    find: 'Find', move: 'Tap the arrows or swipe.', settings: 'Learning', gate: 'Go to the green gate ↘',
  },
  'sv-SE': {
    difficulty: 'Hur svårt?', character: 'Välj din hjälte', back: 'Tillbaka', resume: 'Fortsätt',
    levels: ['Lätt', 'Normal', 'Svår', 'Mycket svår'], listen: 'Lyssna', next: 'Nästa',
    find: 'Hitta', move: 'Tryck på pilarna eller svep.', settings: 'Övningar', gate: 'Gå till den gröna porten ↘',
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

const instructions = import.meta.glob<string>('./lesson-audio/*-{difficulty,character,resume,move,gate}.wav',
  { eager: true, import: 'default', query: '?url' });
export function instruction(language: Language, cue: 'difficulty' | 'character' | 'resume' | 'move' | 'gate') {
  return instructions[`./lesson-audio/${language.toLowerCase()}-${cue}.wav`];
}

export type Choice = { speed: Speed; avatar: Avatar };
export function onboarding(state: CampaignCheckpoint, returning: boolean,
  start: (language: Language, choice?: Choice) => void, narrate: (source?: string) => void, speechEnabled: () => boolean,
  confirmChoice: (language: Language, play: () => void) => void) {
  const panel = document.querySelector<HTMLElement>('#welcome')!;
  const game = document.querySelector('main')!;
  const title = document.querySelector<HTMLElement>('#question')!;
  const choices = document.querySelector<HTMLElement>('#choices')!;
  const back = document.querySelector<HTMLButtonElement>('#previous')!;
  const listen = document.querySelector<HTMLButtonElement>('#listen')!;
  const resume = document.querySelector<HTMLButtonElement>('#continue')!;
  let language: Language = 'en-GB';
  let speed: Speed = 'slow';

  function play(choice?: Choice) {
    narrate();
    panel.hidden = true;
    game.hidden = false;
    returning = true;
    start(language, choice);
  }

  function card(label: string, action: () => void) {
    const button = document.createElement('button');
    button.onclick = action;
    button.textContent = label;
    choices.append(button);
    return button;
  }

  function show(step: 'language' | 'difficulty' | 'character') {
    narrate();
    panel.hidden = false;
    game.hidden = true;
    panel.dataset.step = step;
    const copy = welcomeCopy[language];
    document.documentElement.lang = language;
    choices.replaceChildren();
    back.hidden = step === 'language';
    listen.hidden = back.hidden || !speechEnabled();
    back.textContent = '← ' + copy.back;
    back.onclick = () => show(step === 'character' ? 'difficulty' : 'language');
    resume.hidden = !returning || step !== 'difficulty';
    resume.textContent = '▶ ' + copy.resume;
    resume.onclick = () => play();
    listen.setAttribute('aria-label', copy.listen);
    listen.onclick = () => narrate(instruction(language, step === 'character' ? step : returning ? 'resume' : 'difficulty'));
    if (step === 'language') {
      title.textContent = 'Språk / Language';
      for (const id of ['sv-SE', 'en-GB'] as const) {
        const button = card(id === 'sv-SE' ? 'Svenska' : 'English', () => {
          language = id;
          show('difficulty');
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
    } else {
      title.textContent = copy.character;
      for (const avatar of avatars) {
        if (!avatarAvailable(avatar, state.cleared)) continue;
        const label = avatar === 'repair' ? 'Robot' : locales[language].campaign.heroes[avatar];
        card(label, () => confirmChoice(language, () => play({ speed, avatar }))).prepend(portrait(avatar, avatar === 'repair' ? state.form : 'standard'));
      }
    }
    title.focus();
    window.scrollTo(0, 0);
  }
  show('language');
  return (selected: Language) => {
    language = selected;
    show('difficulty');
  };
}
