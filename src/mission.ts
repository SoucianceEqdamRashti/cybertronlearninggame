import { exitIsOpen, type Round } from './maze';
import { portrait } from './sprite-art';
import type { Language } from './locale';

export const briefing = document.querySelector<HTMLElement>('#briefing')!;
export const ready = document.querySelector<HTMLButtonElement>('#ready')!;
export const replay = document.querySelector<HTMLButtonElement>('#replay')!;
const briefReplay = document.querySelector<HTMLButtonElement>('#brief-replay')!;
briefReplay.onclick = () => replay.click();
const indicator = document.querySelector<HTMLElement>('#indicator')!;
const example = document.querySelector<HTMLElement>('#example')!;
const victory = document.querySelector<HTMLElement>('#victory')!;
document.querySelector('#projection')!.append(portrait('repair'));
victory.append(portrait('repair', 'turbo'));

export function showMission(round: Round, language: Language, muted: boolean, pickup: boolean) {
  const lesson = round.exercise.lesson!;
  const sv = language === 'sv-SE';
  ready.textContent = sv ? 'Spela!' : 'Ready ▶';
  for (const button of [replay, briefReplay]) {
    button.setAttribute('aria-label', muted ? (sv ? 'Slå på tal' : 'Turn on speech') : (sv ? 'Lyssna igen' : 'Replay clue'));
    button.textContent = muted ? '🔇' : '🔊';
  }
  replay.hidden = false;
  indicator.hidden = false;
  victory.hidden = round.status !== 'complete';
  indicator.replaceChildren();
  const cue = document.createElement('div');
  cue.className = 'cue';
  if (lesson.picture) {
    const picture = new Image();
    picture.src = lesson.picture;
    picture.alt = '';
    cue.append(picture);
  } else if (lesson.count !== undefined) {
    cue.classList.add('energy');
    for (let i = 0; i < lesson.count; i++) cue.append(document.createElement('i'));
    if (!lesson.count) cue.textContent = '∅';
  } else if (lesson.id.startsWith('sum-')) {
    cue.textContent = lesson.id.slice(4).replace('-', ' + ') + ' = ?';
  } else if (lesson.word || lesson.id.startsWith('sound-')) {
    cue.textContent = '🎧';
  } else {
    cue.classList.add('target');
    cue.textContent = round.exercise.letter;
  }
  const slots = document.createElement('div');
  slots.className = 'slots';
  lesson.steps.forEach((step, index) => {
    const slot = document.createElement('b');
    if (index < round.stage) {
      slot.textContent = step.letter;
      slot.className = 'lit';
    }
    slots.append(slot);
  });
  indicator.append(cue, slots);
  if (lesson.count !== undefined) {
    const hint = document.createElement('strong');
    hint.textContent = sv ? 'Räkna kuberna. Hitta talet!' : 'Count the cubes. Find the number!';
    const question = document.createElement('strong');
    question.textContent = '→ ?';
    example.replaceChildren(hint, cue.cloneNode(true), question);
  } else {
    example.replaceChildren(cue.cloneNode(true), slots.cloneNode(true));
  }
  if (exitIsOpen(round)) {
    // Keep the original cue's footprint so reaching the gate cannot reflow the controls.
    cue.classList.add('gate');
  }
  if (pickup) slots.children[round.stage - 1]?.classList.add('pulse');
}
