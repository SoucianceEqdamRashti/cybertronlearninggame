import { avatarAvailable, formAvailable, worldAvailable, type CampaignCheckpoint } from './campaign';
import { gameModes, learningLevels, type GameMode, type LearningLevel } from './learning-content';
import { locales, type Language } from './locale';
import { avatars, forms, worldIds, type Avatar, type Form, type WorldId } from './worlds';
import alphabetIllustration from './pictures/alphabet-card.png';
import numberIllustration from './pictures/number-card.png';
import wordIllustration from './pictures/book.png';

export type LevelSelection = Pick<CampaignCheckpoint, 'mode' | 'learning' | 'world' | 'avatar' | 'form' | 'reducedMotion'>;

export function renderCampaignMenu(language: Language, state: CampaignCheckpoint): () => LevelSelection {
  const copy = locales[language].campaign;
  const cards = document.querySelector('#mode-cards')!;
  const options = document.querySelector('#game-options')!;
  const start = document.querySelector('#start-level')!;
  document.querySelector('#game-menu-label')!.textContent = copy.choose;
  document.querySelector('#back-to-menu')!.textContent = copy.choose;
  start.textContent = copy.start;

  cards.replaceChildren();
  let mode = state.mode;
  for (const id of gameModes) {
    const label = document.createElement('label');
    const radio = document.createElement('input');
    radio.type = 'radio';
    radio.name = 'game-mode';
    radio.checked = state.mode === id;
    radio.addEventListener('change', () => { if (radio.checked) mode = id; });
    const icon = new Image();
    icon.className = 'mode-icon';
    icon.alt = '';
    icon.src = { alphabet: alphabetIllustration, words: wordIllustration, numbers: numberIllustration }[id];
    const title = document.createElement('strong');
    title.textContent = copy.modes[id];
    const summary = document.createElement('small');
    summary.textContent = copy.summaries[id];
    label.append(radio, icon, title, summary);
    cards.append(label);
  }

  function select<T extends string>(label: string, values: readonly T[], labels: Record<T, string>, current: T,
    available: (value: T) => boolean = () => true): HTMLSelectElement {
    const wrapper = document.createElement('label');
    wrapper.append(label);
    const input = document.createElement('select');
    for (const value of values) {
      const option = new Option(labels[value], value, false, value === current);
      option.disabled = !available(value);
      if (option.disabled) option.textContent = `${labels[value]} (${copy.lock})`;
      input.append(option);
    }
    wrapper.append(input);
    options.append(wrapper);
    return input;
  }

  options.replaceChildren();
  const getLearning = select<LearningLevel>(copy.difficulty, learningLevels, copy.levels, state.learning);
  const getWorld = select<WorldId>(copy.world, worldIds, copy.worlds, state.world, id => worldAvailable(id, state.cleared));
  const getAvatar = select<Avatar>(copy.hero, avatars, copy.heroes, state.avatar, id => avatarAvailable(id, state.cleared));
  const getForm = select<Form>(copy.form, forms, copy.forms, state.form, id => formAvailable(id, state.cleared));
  const syncForm = () => {
    getForm.disabled = getAvatar.value !== 'repair';
    if (getForm.disabled) getForm.value = 'standard';
  };
  getAvatar.addEventListener('change', syncForm);
  syncForm();
  const motionLabel = document.createElement('label');
  const motion = document.createElement('input');
  motion.type = 'checkbox';
  motion.checked = state.reducedMotion;
  motionLabel.append(motion, copy.motion);
  options.append(motionLabel);
  const progress = document.querySelector('#campaign-progress')!;
  const achievements = [state.cleared.length > 0 ? copy.first : '', state.reviewed ? copy.review : ''].filter(Boolean);
  progress.textContent = [ `${copy.scores} ${state.score}`, ...achievements, copy.progress ].join(' · ');
  return () => ({ mode: mode as GameMode, learning: getLearning.value as LearningLevel, world: getWorld.value as WorldId,
    avatar: getAvatar.value as Avatar, form: getForm.value as Form, reducedMotion: motion.checked });
}
