import { exitIsOpen, type Round } from './maze';
import { portrait } from './sprite-art';
import { locales, type Language } from './locale';
import { words } from './lesson-inventory';

export const briefing = document.querySelector<HTMLElement>('#briefing')!;
export const ready = document.querySelector<HTMLButtonElement>('#ready')!;
export const replay = document.querySelector<HTMLButtonElement>('#replay')!;
const briefReplay = document.querySelector<HTMLButtonElement>('#brief-replay')!;
briefReplay.onclick = () => replay.click();
const progress = document.querySelector<HTMLElement>('#clue-progress')!;
const exampleDetails = document.querySelector<HTMLElement>('#example-details')!;
const victory = document.querySelector<HTMLElement>('#victory')!;
document.querySelector('#projection')!.append(portrait('repair'));
victory.append(portrait('repair', 'turbo'));

export function showMission(round: Round, language: Language, muted: boolean, pickup: boolean) {
  const lesson = round.exercise.lesson!;
  const sv = language === 'sv-SE';
  const copy = locales[language];
  ready.textContent = '🚀';
  ready.setAttribute('aria-label', sv ? 'Spela!' : 'Ready');
  victory.hidden = round.status !== 'complete';
  const cue = document.createElement('span');
  cue.className = 'cue';
  const word = lesson.picture && words.find(entry => entry.id === lesson.id.slice(5));
  let description = lesson.prompt;
  if (word) {
    cue.textContent = word.emoji;
    description = word[language];
  } else if (lesson.count !== undefined) {
    cue.classList.add('energy');
    for (let i = 0; i < lesson.count; i++) cue.append(document.createElement('span'));
    if (!lesson.count) cue.textContent = '∅';
    description = copy.campaign.cubes(lesson.count);
  } else if (lesson.id.startsWith('sum-')) {
    cue.textContent = lesson.id.slice(4).replace('-', ' + ') + ' = ?';
  } else if (!muted && (lesson.word || lesson.id.startsWith('sound-'))) {
    cue.textContent = '🎧';
  } else {
    cue.textContent = lesson.word ?? round.exercise.letter;
    if (lesson.word || lesson.id.startsWith('sound-')) description += ` ${cue.textContent}`;
  }
  if (exitIsOpen(round)) {
    cue.textContent = '🚪↘';
    cue.classList.remove('energy');
    description = copy.campaign.exit;
  }
  for (const button of [replay, briefReplay]) {
    const action = muted ? (sv ? 'Slå på tal' : 'Turn on speech') : copy.campaign.prompt;
    button.setAttribute('aria-label', `${action}. ${description}`);
    const visual = cue.cloneNode(true) as HTMLElement;
    visual.setAttribute('aria-hidden', 'true');
    button.replaceChildren(visual);
  }
  const slots = document.createElement('div');
  slots.className = 'slots';
  lesson.steps.forEach((step, index) => {
    const slot = document.createElement('b');
    if (index < round.stage) {
      slot.textContent = step.letter;
      slot.className = 'lit';
    } else {
      slot.setAttribute('aria-hidden', 'true');
    }
    slots.append(slot);
  });
  progress.replaceChildren(slots);
  if (lesson.count !== undefined) {
    exampleDetails.textContent = sv ? 'Räkna kuberna. Hitta talet!' : 'Count the cubes. Find the number!';
  } else {
    exampleDetails.replaceChildren(slots.cloneNode(true));
  }
  if (pickup) slots.children[round.stage - 1]?.classList.add('pulse');
}
