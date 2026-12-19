import type { Language } from '../locale';
import type { Speed } from '../movement';
import { portrait } from '../sprite-art';
import type { Avatar, Form } from '../worlds';
import { alphabet, attemptLimits, difficultyBySpeed, RescueRound, type Difficulty, type Entry } from './game';
import { createLaunchpadArt, createPatrolArt, createShipArt } from './launch-art';
import type { createRescueSound } from './sound';
import { cluePictures, nextEntry } from './words';
import './rescue.css';

const messages = {
  'en-GB': {
    title: 'Energon Rescue', back: 'Games', instruction: 'Find the letters. Fuel the ship!',
    fuel: 'Energon', keyboard: 'Letters', patrol: 'Patrol steps',
    misses: (n: number) => n === 1 ? '1 miss left' : `${n} misses left`,
    showHint: 'Show hint', hint: 'Hint', retry: 'Try again', next: 'Next word',
    correct: (key: string) => `${key} found`, wrong: (key: string) => `${key} missing`,
    won: 'Liftoff! The ship is away!', lost: 'Boop! The patrol bot caught up.',
    answer: 'Answer', blank: 'blank', word: 'Word to guess', attempt: 'Your letters',
    sound: 'Sound', on: 'on', off: 'off',
  },
  'sv-SE': {
    title: 'Energonräddningen', back: 'Spel', instruction: 'Hitta bokstäverna. Tanka rymdskeppet!',
    fuel: 'Energon', keyboard: 'Bokstäver', patrol: 'Patrullens steg',
    misses: (n: number) => n === 1 ? '1 miss kvar' : `${n} missar kvar`,
    showHint: 'Visa ledtråd', hint: 'Ledtråd', retry: 'Försök igen', next: 'Nästa ord',
    correct: (key: string) => `${key} finns i svaret`, wrong: (key: string) => `${key} finns inte i svaret`,
    won: 'Klart för start! Skeppet lyfte!', lost: 'Boop! Patrullroboten hann ikapp.',
    answer: 'Svar', blank: 'tom ruta', word: 'Ord att gissa', attempt: 'Dina bokstäver',
    sound: 'Ljud', on: 'på', off: 'av',
  },
};

export function createRescueView(panel: HTMLElement, onBack: () => void, sound: ReturnType<typeof createRescueSound>) {
  panel.classList.add('energon');
  panel.setAttribute('aria-labelledby', 'energon-title');
  panel.innerHTML = `
    <header class="energon-header">
      <button id="energon-back" type="button"></button>
      <h1 id="energon-title" tabindex="-1"></h1>
      <button id="energon-sound" type="button"><span></span> <span aria-hidden="true"></span></button>
    </header>
    <div class="energon-stage" aria-hidden="true">
      <div class="energon-sparks"></div>
      <div class="energon-tag-sparks"></div>
      <div class="energon-ship"></div>
      <div class="energon-hero"></div>
      <div id="energon-path" class="energon-path">
        <div class="energon-track"></div>
        <div class="energon-patrol"></div>
      </div>
    </div>
    <div class="energon-instruments">
      <div class="energon-fuel">
        <div><span id="energon-fuel-label"></span><span id="energon-fuel-count" aria-hidden="true"></span></div>
        <div id="energon-fuel" class="energon-meter" role="meter" aria-labelledby="energon-fuel-label"
          aria-valuemin="0" aria-valuemax="100"><div class="energon-charge"></div></div>
      </div>
      <span class="energon-misses"></span>
    </div>
    <div class="energon-board">
      <p class="energon-instruction"></p>
      <div id="energon-word" class="energon-word" role="group"></div>
      <div class="energon-round-message">
        <div class="energon-clue" hidden>
          <button type="button" id="energon-hint"></button>
          <img alt="" hidden>
          <p></p>
        </div>
        <p class="spoken-only" id="energon-feedback" role="status" aria-atomic="true"></p>
      </div>
      <div id="energon-keyboard" class="energon-keyboard" role="group"></div>
    </div>
    <dialog id="energon-result" aria-labelledby="energon-outcome" aria-describedby="energon-answer">
      <h2 id="energon-outcome" tabindex="-1" autofocus></h2>
      <p class="energon-answer" id="energon-answer"><span></span><strong></strong></p>
      <p class="energon-attempt-label"></p>
      <div id="energon-attempt" class="energon-word" role="group"></div>
      <div class="energon-actions">
        <button type="button" id="energon-retry"></button>
        <button type="button" id="energon-next"></button>
      </div>
      <button class="energon-result-back" type="button"></button>
    </dialog>`;

  const stage = panel.querySelector<HTMLElement>('.energon-stage')!;
  const hero = panel.querySelector<HTMLElement>('.energon-hero')!;
  const patrol = panel.querySelector<HTMLElement>('.energon-patrol')!;
  const sparks = panel.querySelector<HTMLElement>('.energon-sparks')!;
  const tagSparks = panel.querySelector<HTMLElement>('.energon-tag-sparks')!;
  const path = panel.querySelector<HTMLElement>('#energon-path')!;
  const track = panel.querySelector<HTMLElement>('.energon-track')!;
  stage.prepend(createLaunchpadArt());
  const panoramicArt = createLaunchpadArt(448);
  panoramicArt.className = 'energon-panorama';
  stage.prepend(panoramicArt);
  stage.querySelector('.energon-ship')!.append(createShipArt());
  patrol.append(createPatrolArt());

  const back = panel.querySelector<HTMLButtonElement>('#energon-back')!;
  const soundButton = panel.querySelector<HTMLButtonElement>('#energon-sound')!;
  const [soundLabel, soundState] = soundButton.querySelectorAll('span');
  const title = panel.querySelector<HTMLElement>('#energon-title')!;
  const instruction = panel.querySelector<HTMLElement>('.energon-instruction')!;
  const fuelLabel = panel.querySelector<HTMLElement>('#energon-fuel-label')!;
  const fuelCount = panel.querySelector<HTMLElement>('#energon-fuel-count')!;
  const fuel = panel.querySelector<HTMLElement>('#energon-fuel')!;
  const misses = panel.querySelector<HTMLElement>('.energon-misses')!;
  const word = panel.querySelector<HTMLElement>('#energon-word')!;
  const clue = panel.querySelector<HTMLElement>('.energon-clue')!;
  const hint = panel.querySelector<HTMLButtonElement>('#energon-hint')!;
  const cluePicture = clue.querySelector('img')!;
  const clueText = clue.querySelector('p')!;
  const status = panel.querySelector<HTMLElement>('#energon-feedback')!;
  const keyboard = panel.querySelector<HTMLElement>('#energon-keyboard')!;
  const dialog = panel.querySelector<HTMLDialogElement>('#energon-result')!;
  const outcome = panel.querySelector<HTMLElement>('#energon-outcome')!;
  const answerLabel = panel.querySelector<HTMLElement>('#energon-answer span')!;
  const answer = panel.querySelector<HTMLElement>('#energon-answer strong')!;
  const attemptLabel = panel.querySelector<HTMLElement>('.energon-attempt-label')!;
  const attempt = panel.querySelector<HTMLElement>('#energon-attempt')!;
  const retry = panel.querySelector<HTMLButtonElement>('#energon-retry')!;
  const next = panel.querySelector<HTMLButtonElement>('#energon-next')!;
  const resultBack = panel.querySelector<HTMLButtonElement>('.energon-result-back')!;
  const keys = new Map<string, HTMLButtonElement>();
  let language: Language = 'en-GB';
  let difficulty: Difficulty = 'easy';
  let round: RescueRound | undefined;
  let showHint = false;

  function showSound() {
    const copy = messages[language];
    soundLabel.textContent = copy.sound;
    soundState.textContent = sound.muted ? copy.off : copy.on;
    soundButton.setAttribute('aria-pressed', String(!sound.muted));
  }

  function drawWord(board: HTMLElement, current: RescueRound, label: string) {
    const supported = new Set(alphabet(language));
    const spokenWords: string[] = [];
    board.replaceChildren();
    for (const token of current.entry.answer.split(' ')) {
      const group = document.createElement('span');
      group.className = 'energon-word-group';
      group.setAttribute('aria-hidden', 'true');
      const spoken: string[] = [];
      for (const letter of token) {
        const slot = document.createElement('span');
        const isLetter = supported.has(letter);
        const visible = !isLetter || current.guesses.has(letter);
        if (isLetter) slot.dataset.revealed = String(visible);
        slot.textContent = visible ? letter : '\u00a0';
        spoken.push(visible ? letter : messages[language].blank);
        group.append(slot);
      }
      spokenWords.push(spoken.join(' '));
      board.append(group);
    }
    board.setAttribute('aria-label', `${label}: ${spokenWords.join(' / ')}`);
  }

  function render(current: RescueRound, guess?: string) {
    const copy = messages[language];
    const playing = current.outcome === 'playing';
    stage.dataset.outcome = current.outcome;
    path.dataset.misses = String(current.misses);
    path.style.setProperty('--patrol-position', `${100 * current.misses / current.maxMisses}%`);
    for (const [index, marker] of Array.from(track.children).entries()) {
      marker.classList.toggle('crossed', index <= current.misses);
    }
    const fill = current.revealed / current.total * 100;
    fuel.setAttribute('aria-valuenow', String(Math.round(fill)));
    fuel.setAttribute('aria-valuetext', `${current.revealed} / ${current.total}`);
    fuel.style.setProperty('--fuel', `${fill}%`);
    fuelCount.textContent = `${current.revealed}/${current.total}`;
    const missesLeft = copy.misses(current.maxMisses - current.misses);
    misses.textContent = missesLeft;
    drawWord(word, current, copy.word);

    for (const [key, button] of keys) {
      const result = current.guesses.get(key);
      button.dataset.guess = result ?? '';
      button.setAttribute('aria-disabled', String(!playing || Boolean(result)));
      button.tabIndex = playing && !result ? 0 : -1;
      button.setAttribute('aria-label', result ? copy[result](key) : key);
      button.querySelector('b')!.textContent = result === 'correct' ? '✓' : result === 'wrong' ? '×' : '';
    }

    clue.hidden = !current.entry.clue || (difficulty !== 'easy' && difficulty !== 'normal');
    const visibleClue = difficulty === 'easy' || showHint;
    hint.hidden = visibleClue;
    clueText.textContent = visibleClue && current.entry.clue ? `${copy.hint}: ${current.entry.clue}` : '';
    const picture = cluePictures[`../pictures/${current.entry.picture}.png`];
    cluePicture.hidden = !visibleClue || !picture;
    if (picture) cluePicture.src = picture;
    else cluePicture.removeAttribute('src');

    status.textContent = guess
      ? current.guesses.get(guess) === 'correct'
        ? `${copy.correct(guess)}. ${copy.fuel} ${fuelCount.textContent}.`
        : `${copy.wrong(guess)}. ${copy.patrol} ${current.misses}/${current.maxMisses}. ${missesLeft}.`
      : '';
  }

  function showResult(current: RescueRound) {
    if (round !== current || current.outcome === 'playing') return;
    delete stage.dataset.ending;
    if (panel.hidden || dialog.open) return;
    const copy = messages[language];
    dialog.dataset.outcome = current.outcome;
    outcome.textContent = copy[current.outcome];
    answerLabel.textContent = copy.answer;
    answer.textContent = current.entry.answer;
    attemptLabel.textContent = copy.attempt;
    drawWord(attempt, current, copy.attempt);
    retry.hidden = current.outcome === 'won';
    dialog.showModal();
    outcome.focus({ preventScroll: true });
  }

  function reset(entry: Entry, focus = false) {
    dialog.close();
    delete stage.dataset.ending;
    const current = new RescueRound(entry, language, attemptLimits[difficulty]);
    round = current;
    showHint = false;
    track.replaceChildren(...Array.from({ length: current.maxMisses + 1 }, () => document.createElement('i')));
    panel.dataset.resetting = '';
    render(current);
    // Commit the starting positions before allowing subsequent guesses to animate.
    void stage.offsetHeight;
    delete panel.dataset.resetting;
    if (focus) keys.values().next().value?.focus({ preventScroll: true });
  }

  function makeGuess(key: string) {
    const current = round;
    if (dialog.open || !current?.guess(key)) return;
    const letter = key.toUpperCase();
    void sound.play(current.guesses.get(letter)!);
    if (current.outcome !== 'playing') stage.dataset.ending = '';
    render(current, letter);
    if (current.outcome === 'playing') return;
    const animations = [...stage.getAnimations({ subtree: true }), ...fuel.getAnimations({ subtree: true })];
    if (animations.length === 0) showResult(current);
    else void Promise.allSettled(animations.map(animation => animation.finished)).then(() => showResult(current));
  }

  function drawKeys() {
    keys.clear();
    keyboard.replaceChildren();
    for (const letter of alphabet(language)) {
      const button = document.createElement('button');
      const mark = document.createElement('b');
      mark.setAttribute('aria-hidden', 'true');
      button.type = 'button';
      button.dataset.letter = letter;
      button.append(letter, mark);
      button.onclick = () => makeGuess(letter);
      keys.set(letter, button);
      keyboard.append(button);
    }
  }

  window.addEventListener('keydown', event => {
    if (panel.hidden || dialog.open || round?.outcome !== 'playing' || event.defaultPrevented
      || event.ctrlKey || event.metaKey || event.altKey || event.isComposing || event.repeat) return;
    const key = event.key.toLocaleUpperCase(language);
    if ([...event.key].length === 1 && keys.has(key)) {
      event.preventDefault();
      makeGuess(event.key);
    }
  });
  back.onclick = onBack;
  soundButton.onclick = () => {
    sound.setMuted(!sound.muted);
    showSound();
  };
  resultBack.onclick = onBack;
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    onBack();
  });
  hint.onclick = () => {
    if (!round) return;
    showHint = true;
    render(round);
    clueText.tabIndex = -1;
    clueText.focus();
  };
  retry.onclick = () => { if (round) reset(round.entry, true); };
  next.onclick = () => reset(nextEntry(language, difficulty), true);

  function placeSparks(group: HTMLElement, offsets: number[][]) {
    for (const [x, y] of offsets) {
      const spark = document.createElement('i');
      spark.style.setProperty('--spark-x', `${x}px`);
      spark.style.setProperty('--spark-y', `${y}px`);
      group.append(spark);
    }
  }

  placeSparks(sparks, [[-26, 20], [-19, -10], [-12, 31], [-8, -18], [14, 26], [18, 12], [28, 27], [32, 4]]);
  placeSparks(tagSparks, [[-13, -17], [9, -23], [17, -8]]);

  return {
    show(selectedLanguage: Language, speed: Speed, avatar: Avatar, form: Form) {
      const selectedDifficulty = difficultyBySpeed[speed];
      const samePool = round && language === selectedLanguage && difficulty === selectedDifficulty;
      language = selectedLanguage;
      difficulty = selectedDifficulty;
      const copy = messages[language];
      back.textContent = `← ${copy.back}`;
      title.textContent = copy.title;
      instruction.textContent = copy.instruction;
      fuelLabel.textContent = copy.fuel;
      hint.textContent = copy.showHint;
      retry.textContent = copy.retry;
      next.textContent = copy.next;
      resultBack.textContent = `← ${copy.back}`;
      showSound();
      keyboard.setAttribute('aria-label', copy.keyboard);
      const avatarArt = portrait(avatar, form);
      avatarArt.dataset.avatar = avatar;
      hero.replaceChildren(avatarArt);
      if (!samePool) {
        drawKeys();
        reset(nextEntry(language, difficulty));
      }
      panel.hidden = false;
      title.focus({ preventScroll: true });
      window.scrollTo(0, 0);
      if (round && round.outcome !== 'playing') showResult(round);
    },
    hide() {
      panel.hidden = true;
      dialog.close();
    },
  };
}
