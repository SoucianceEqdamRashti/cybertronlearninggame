import { onboarding, instruction, welcomeCopy } from './onboarding';
import { briefing, ready, replay, showMission } from './mission';
import Phaser from 'phaser';
import { AlphabetHuntPractice } from './alphabet-hunt';
import { createAudioOutput } from './audio-output';
import { Campaign } from './campaign';
import { renderCampaignMenu, type LevelSelection } from './campaign-menu';
import { defaultAudioLevels, openLocalSave, type AudioLevels } from './local-save';
import { locales, type Language } from './locale';
import {
  createRound, directions, exitIsOpen, exitTile, maze, move, roundAnswer, wrongPickupThresholds,
  type Direction, type PlayStyle,
} from './maze';
import { worlds } from './worlds';
import { Motion, parseSpeed, speedFactors } from './movement';
import { connectOffline, type OfflineState } from './offline';
import { drawBackdrop, drawHero } from './sprite-art';
import { bindSwipeControls } from './swipe-controls';
import wrongPickupSound from './sounds/wrong-pickup.wav';
import musicLoop from './sounds/neon-loop.wav';
import pickupSound from './sounds/pickup.wav';
import bumpSound from './sounds/patrol-bump.wav';
import './style.css';

const tileSize = 32;
const width = maze[0].length * tileSize;
const height = maze.length * tileSize;
const status = document.querySelector('#status')!;
const objective = document.querySelector('#objective')!;

const lessonVisual = document.querySelector<HTMLElement>('#lesson-visual')!;
const wordSlots = document.querySelector<HTMLElement>('#word-slots')!;
const revealClue = document.querySelector<HTMLButtonElement>('#reveal-clue')!;
const levelProgress = document.querySelector<HTMLElement>('#level-progress')!;
let revealWord = false;
const gameMenu = document.querySelector<HTMLDetailsElement>('#game-menu')!;
const backToMenu = document.querySelector<HTMLButtonElement>('#back-to-menu')!;
const roundScore = document.querySelector<HTMLElement>('#round-score')!;
const offlineStatus = document.querySelector<HTMLElement>('#offline-status')!;
const applyUpdate = document.querySelector<HTMLButtonElement>('#apply-update')!;
let offlineState: OfflineState = 'disabled';
let updateAvailable = false;
let selectLevel: () => LevelSelection;
const tutorial = document.querySelector<HTMLElement>('#tutorial')!;
const tutorialInstruction = document.querySelector('#tutorial-instruction')!;
const tutorialSkip = document.querySelector<HTMLButtonElement>('#tutorial-skip')!;
const mazeElement = document.querySelector<HTMLElement>('#maze')!;
const languageSelect = document.querySelector<HTMLSelectElement>('#language')!;
const speedSelect = document.querySelector<HTMLSelectElement>('#speed')!;
const playStyleSelect = document.querySelector<HTMLSelectElement>('#play-style')!;
const speak = document.querySelector<HTMLButtonElement>('#speak')!;
const pauseButton = document.querySelector<HTMLButtonElement>('#pause')!;
const promptAudio = document.querySelector<HTMLAudioElement>('#prompt-audio')!;
const wrongPickupAudio = document.querySelector<HTMLAudioElement>('#wrong-pickup-audio')!;
wrongPickupAudio.src = wrongPickupSound;
const musicAudio = document.querySelector<HTMLAudioElement>('#music-audio')!;
musicAudio.src = musicLoop;
const musicOutput = createAudioOutput(musicAudio);
const musicSlider = document.querySelector<HTMLInputElement>('#music-volume')!;
const audioChannels = {
  speech: { slider: document.querySelector<HTMLInputElement>('#speech-volume')!, output: createAudioOutput(promptAudio, updateMusicVolume) },
  effects: { slider: document.querySelector<HTMLInputElement>('#effects-volume')!, output: createAudioOutput(wrongPickupAudio) },
};
const channelNames = ['speech', 'effects'] as const;
const audioStatus = document.querySelector('#audio-status')!;
const saveStatus = document.querySelector('#save-status')!;
const result = document.querySelector<HTMLElement>('#result')!;
const again = document.querySelector<HTMLButtonElement>('#again')!;
const restart = document.querySelector<HTMLButtonElement>('#restart')!;
const directionButtons = document.querySelectorAll<HTMLButtonElement>('[data-direction]');
const localSave = openLocalSave();
const savedGame = localSave.game;
const practice = savedGame?.practice ?? new AlphabetHuntPractice();
const campaign = savedGame?.campaign ?? new Campaign();
if (!savedGame) campaign.state.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let tutorialComplete = savedGame?.tutorialComplete ?? false;
let tutorialStep: 'move' | 'replay' | 'collect' = 'move';
let speed = savedGame?.speed ?? 'normal';
let playStyle: PlayStyle = savedGame?.playStyle ?? 'relaxed';
let audioLevels: AudioLevels = savedGame?.audio ?? defaultAudioLevels;
let roundNumber = savedGame?.roundNumber ?? 0;
let startingRound = savedGame?.startingRound ?? createActiveRound();
let round = savedGame?.round ?? startingRound;
let paused = true;
let savedOnPause = false;
let audioRequest = 0;
let movement = new Motion(round, savedGame?.motion);
let lastFrame = performance.now();

function createActiveRound() {
  const exercise = campaign.exercise(practice.language, practice.exercise, locales[practice.language].objective(practice.exercise.letter));
  return createRound(roundNumber, exercise, playStyle, campaign.state.world, campaign.state.guided === undefined ? undefined : speed);
}

const changeDialog = document.querySelector<HTMLDialogElement>('#change-round')!;
const feedback = document.querySelector<HTMLElement>('#player-feedback')!;
let feedbackTimer: number;
function showFeedback(collision: boolean) {
  const sv = practice.language === 'sv-SE';
  feedback.textContent = collision ? (sv ? '💥 Oj!' : '💥 Bump!') : (sv ? '↻ Försök igen!' : '↻ Try again!');
  feedback.hidden = false;
  window.clearTimeout(feedbackTimer);
  feedbackTimer = window.setTimeout(() => { feedback.hidden = true; }, 1400);
}

function showStatus() {
  const mistake = ['retry', 'restarted', 'bumped'].includes(round.status);
  status.classList.toggle('spoken-only', mistake && !paused);
  if (paused || round.status === 'complete') feedback.hidden = true;
  const copy = locales[practice.language];
  const highlight = round.status !== 'complete' && round.wrongPickups >= wrongPickupThresholds.highlight;
  objective.classList.toggle('clue-highlight', highlight);
  document.querySelector('#indicator')!.classList.toggle('clue-highlight', highlight);

  if (!briefing.hidden) {
    status.textContent = '';
    return;
  }
  if (paused) {
    status.textContent = copy.paused;
    return;
  }

  switch (round.status) {
    case 'complete':
      status.textContent = copy.success;
      break;
    case 'restarted':
      status.textContent = copy.restarted;
      break;
    case 'bumped':
      status.textContent = copy.bumped;
      break;
    case 'retry':
      if (highlight && playStyle === 'relaxed') {
        status.textContent = copy.keepTrying;
        break;
      }
      status.textContent = round.exercise.lesson && !campaign.usesAlphabet
        ? highlight ? copy.campaign.clueHint : copy.campaign.retry
        : highlight ? copy.clueHint(roundAnswer(round)) : copy.retry(roundAnswer(round));
      break;
    case 'stage':
      status.textContent = copy.campaign.nextCube;
      break;
    case 'exit':
      status.textContent = copy.campaign.exit;
      break;
    case 'playing':
      status.textContent = playStyle === 'arcade' ? copy.arcadeHint : copy.hint;
      if (campaign.state.guided !== undefined && playStyle === 'relaxed') {
        status.textContent = tutorialComplete ? welcomeCopy[practice.language].move : '';
      }
      break;
  }
}

function showRoundControls() {
  const copy = locales[practice.language];
  pauseButton.textContent = paused ? copy.resume : copy.pause;
  pauseButton.disabled = !briefing.hidden || round.status === 'complete';
  if (!briefing.hidden) pauseButton.textContent = copy.pause;
  for (const button of directionButtons) button.disabled = paused;
  result.hidden = round.status !== 'complete';
  backToMenu.hidden = !campaign.state.districtPlay;
  roundScore.hidden = !campaign.state.districtPlay;
  roundScore.textContent = copy.campaign.points((round.exercise.lesson?.steps.length ?? 1) * 10 + 25);
  showStatus();
}

function showSaveStatus() {
  const copy = locales[practice.language];
  const messages = {
    ready: savedOnPause && paused ? copy.saved : '',
    invalid: copy.saveInvalid,
    unsupported: copy.saveUnsupported,
    unavailable: copy.saveUnavailable,
    stale: copy.saveStale,
  };
  saveStatus.textContent = messages[localSave.state];
}

function saveProgress(confirmPause = false) {
  const currentRound = round;
  const { player, patrolStep, hunters, wrongPickups, status, stage } = currentRound;
  return localSave.write({
    briefing: !briefing.hidden, playStyle, speed, audio: audioLevels, campaign: campaign.state, tutorialComplete, roundNumber, practice: practice.checkpoint(),
    round: { player, patrolStep, hunters, wrongPickups, status, stage },
    motion: movement.checkpoint(),
  }).then(() => {
    if (confirmPause && paused && round === currentRound) savedOnPause = localSave.state === 'ready';
    showSaveStatus();
  });
}

function showOffline() {
  const copy = locales[practice.language].campaign;
  offlineStatus.textContent = { disabled: '', preparing: copy.offlinePreparing, ready: copy.offlineReady, unavailable: copy.offlineUnavailable }[offlineState];
  offlineStatus.hidden = offlineState === 'disabled';
  applyUpdate.textContent = copy.update;
  applyUpdate.hidden = !updateAvailable;
}

function showTutorial() {
  const copy = locales[practice.language].tutorial;
  const hearMove = document.querySelector<HTMLButtonElement>('#hear-move')!;
  hearMove.hidden = campaign.state.guided === undefined || !audioLevels.speech;
  hearMove.setAttribute('aria-label', welcomeCopy[practice.language].move);
  hearMove.onclick = () => void playPrompt(instruction(practice.language, 'move'));
  tutorial.hidden = tutorialComplete || (campaign.state.guided === undefined && exitIsOpen(round));
  document.querySelector('#tutorial-title')!.textContent = copy.title;
  tutorialSkip.textContent = copy.skip;
  if (campaign.state.guided !== undefined) {
    const labels = welcomeCopy[practice.language];
    tutorialInstruction.textContent = labels.move;
    tutorialSkip.textContent = '✓';
    tutorialSkip.setAttribute('aria-label', copy.skip);
    return;
  }
  const step = tutorialStep === 'replay' && audioLevels.speech === 0 ? 'read' : tutorialStep;
  tutorialInstruction.textContent = copy[step];
}

function showVolume(channel: keyof AudioLevels) {
  const level = audioLevels[channel];
  const { slider } = audioChannels[channel];
  const formatted = new Intl.NumberFormat(practice.language, { style: 'percent' }).format(level / 100);
  slider.setAttribute('aria-valuetext', level === 0 ? locales[practice.language].muted : formatted);
}

function showLesson(pickup = false) {
  const copy = locales[practice.language];
  const lesson = round.exercise.lesson;
  const labels = welcomeCopy[practice.language];
  const gate = exitIsOpen(round) && round.status !== 'complete';
  objective.textContent = gate ? copy.campaign.exit : lesson?.prompt ?? copy.objective(round.exercise.letter);
  if (campaign.state.guided !== undefined) {
    showMission(round, practice.language, audioLevels.speech === 0, pickup);
    if (gate) objective.textContent = labels.gate;
    else if (campaign.usesAlphabet) objective.textContent = labels.find + ' ' + round.exercise.letter;
    speak.textContent = '🔊 ' + labels.listen;
    return;
  }
  lessonVisual.replaceChildren();
  lessonVisual.hidden = true;
  if (lesson?.picture) {
    const image = new Image();
    image.src = lesson.picture;
    image.alt = copy.campaign.image;
    lessonVisual.append(image);
    lessonVisual.hidden = false;
  }
  if (lesson?.count !== undefined) {
    lessonVisual.setAttribute('role', 'img');
    lessonVisual.setAttribute('aria-label', copy.campaign.cubes(lesson.count));
    for (let cube = 0; cube < lesson.count; cube += 1) lessonVisual.append(document.createElement('i'));
    lessonVisual.hidden = false;
  } else {
    lessonVisual.removeAttribute('role');
    lessonVisual.removeAttribute('aria-label');
  }
  const word = lesson?.word;
  const showWord = audioLevels.speech === 0 || campaign.state.mode === 'words' && campaign.state.learning === 'intro' || revealWord;
  revealClue.hidden = !word || showWord || exitIsOpen(round);
  revealClue.textContent = copy.campaign.written;
  wordSlots.hidden = !word;
  wordSlots.textContent = word
    ? [...word].map((letter, index) => index < round.stage || showWord ? letter : '·').join(' ')
    : '';
  levelProgress.hidden = !lesson;
  levelProgress.textContent = lesson ? `${round.stage} / ${lesson.steps.length} · ${copy.campaign.points(round.stage * 10)}` : '';
}

revealClue.addEventListener('click', () => { revealWord = true; showLesson(); });

function showLanguage() {
  const copy = locales[practice.language];
  document.documentElement.lang = practice.language;
  const labels = welcomeCopy[practice.language];
  const modern = campaign.state.guided !== undefined;
  document.querySelector('main')!.classList.toggle('guided', modern);
  document.querySelector('#home')!.textContent = '← ' + labels.back;
  languageSelect.value = practice.language;
  speedSelect.value = speed;
  playStyleSelect.value = playStyle;
  document.querySelector('#district')!.textContent = copy.campaign.worlds[campaign.state.world];
  document.querySelector('#mission-title')!.textContent = copy.campaign.modes[campaign.state.mode];
  selectLevel = renderCampaignMenu(practice.language, campaign.state);
  if (modern) document.querySelector('#game-menu-label')!.textContent = '⚙ ' + labels.settings;
  showOffline();
  document.querySelector('#language-label')!.textContent = copy.language;
  document.querySelector('#play-style-label')!.textContent = copy.playStyle;
  document.querySelector('#audio-settings-label')!.textContent = copy.audioSettings;
  document.querySelector('#speech-volume-label')!.textContent = copy.speechVolume;
  document.querySelector('#effects-volume-label')!.textContent = copy.effectsVolume;
  document.querySelector('#music-volume-label')!.textContent = copy.musicVolume;
  document.documentElement.dataset.reduceMotion = String(campaign.state.reducedMotion);
  for (const channel of channelNames) showVolume(channel);
  document.querySelector('#speed-label')!.textContent = copy.speed;
  for (const option of speedSelect.options) option.textContent = copy.speeds[parseSpeed(option.value)];
  for (const option of playStyleSelect.options) {
    option.textContent = option.value === 'arcade' ? copy.arcade : copy.relaxed;
  }
  document.querySelector('#completion')!.textContent = campaign.state.world === 'neon' ? copy.complete : copy.campaign.powered(copy.campaign.worlds[campaign.state.world]);
  mazeElement.setAttribute('aria-label', playStyle === 'arcade' ? copy.arcadeMaze : copy.maze);
  document.querySelector('#directions')!.setAttribute('aria-label', copy.controls);
  speak.textContent = campaign.usesAlphabet ? copy.hear : copy.campaign.prompt;
  restart.textContent = copy.restart;
  again.textContent = campaign.state.guided ? labels.next + ' →' : copy.again;
  showLesson();
  const source = round.exercise.audio;
  if (promptAudio.getAttribute('src') !== source) promptAudio.src = source;
  for (const button of directionButtons) {
    const direction = directions.find(value => value === button.dataset.direction);
    if (direction) button.setAttribute('aria-label', copy.directions[direction]);
  }
  showRoundControls();
  showSaveStatus();
  showTutorial();
}

function stopWrongPickupSound() {
  audioChannels.effects.output.stop();
}

function stopPrompt() {
  audioRequest += 1;
  audioChannels.speech.output.stop();
  audioStatus.textContent = '';
}

function stopAudio() {
  stopWrongPickupSound();
  stopPrompt();
}

function updateMusicVolume() {
  const ducking = audioChannels.speech.output.playing ? 0.28 : 1;
  musicOutput.setVolume(campaign.state.music * ducking / 100);
}

function startMusic() {
  if (!campaign.state.districtPlay || campaign.state.music === 0 || paused || round.status === 'complete') return;
  updateMusicVolume();
  void musicOutput.play().catch(() => undefined);
}

musicSlider.valueAsNumber = campaign.state.music;
musicSlider.addEventListener('input', () => {
  campaign.state.music = musicSlider.valueAsNumber;
  updateMusicVolume();
  if (campaign.state.music === 0) musicOutput.stop(false);
});
musicSlider.addEventListener('change', () => {
  if (!musicOutput.playing) startMusic();
  saveProgress();
});

async function playPrompt(source = exitIsOpen(round) ? instruction(practice.language, 'gate') : round.exercise.audio) {
  if (audioLevels.speech === 0) return;
  stopAudio();
  if (promptAudio.getAttribute('src') !== source) promptAudio.src = source;
  const request = audioRequest;
  const copy = locales[practice.language];
  if (promptAudio.error) promptAudio.load();

  try {
    await audioChannels.speech.output.play();
  } catch {
    if (request === audioRequest) {
      audioStatus.textContent = copy.audioError;
    }
  }
}

function playEffect(source: string) {
  if (audioLevels.effects === 0 || audioChannels.speech.output.playing) return;
  stopWrongPickupSound();
  if (wrongPickupAudio.getAttribute('src') !== source) wrongPickupAudio.src = source;
  else if (wrongPickupAudio.error) wrongPickupAudio.load();
  // The written retry cue stays available if the sound cannot play.
  void audioChannels.effects.output.play().catch(() => undefined);
}

class MazeScene extends Phaser.Scene {
  private walls!: Phaser.GameObjects.Graphics;
  private backdrop!: Phaser.GameObjects.Graphics;
  private cubeArtwork!: Phaser.GameObjects.Graphics;
  private robot!: Phaser.GameObjects.Graphics;
  private patrolRobots: Phaser.GameObjects.Graphics[] = [];
  private cubes: Phaser.GameObjects.Text[] = [];
  private facing: Direction = 'right';
  private phase = -1;
  create() {
    this.walls = this.add.graphics();
    this.backdrop = this.add.graphics();
    this.cubeArtwork = this.add.graphics();
    this.robot = this.add.graphics();
    drawHero(this.robot, campaign.state.avatar, campaign.state.form, this.facing, 0);
    this.robot.setDepth(2);
    this.patrolRobots = [0xffd36e, 0xf685c0, 0x85e0a1].map(color => {
      const sprite = this.add.graphics().setDepth(2);
      sprite.fillStyle(0x563360).fillRoundedRect(-11, -9, 22, 18, 5);
      sprite.fillStyle(color).fillRoundedRect(-9, -10, 18, 16, 5);
      sprite.fillStyle(0x382542).fillRoundedRect(-6, -6, 12, 6, 2);
      sprite.fillStyle(0xffffff).fillRect(-4, -4, 2, 2).fillRect(2, -4, 2, 2);
      sprite.fillStyle(color).fillRect(-9, 6, 5, 3).fillRect(4, 6, 5, 3);
      return sprite;
    });
    this.drawWorld();
    this.drawCubes();
    this.positionRobots();
  }

  drawWorld() {
    this.phase = -1;
    const walls = this.walls;
    const world = worlds[round.world];
    walls.clear();
    drawBackdrop(this.backdrop, round.world, 0);
    round.grid.forEach((row, y) => Array.from(row).forEach((cell, x) => {
      const left = x * tileSize;
      const top = y * tileSize;
      if (cell === '#') {
        walls.fillStyle(world.wall).fillRect(left, top, tileSize, tileSize);
        walls.lineStyle(1, world.edge, 0.75).strokeRect(left + 3, top + 3, 26, 26);
        walls.fillStyle(world.detail).fillRect(left + 6, top + 6, 20, 3);
      } else {
        walls.fillStyle(world.street).fillRect(left + 1, top + 1, 30, 30);
        walls.fillStyle(world.detail).fillRect(left + 15, top + 15, 2, 2);
      }
    }));
  }

  drawCubes() {
    this.cubeArtwork.clear();
    if (round.exercise.lesson) {
      const x = exitTile.x * tileSize;
      const y = exitTile.y * tileSize;
      const open = exitIsOpen(round);
      this.cubeArtwork.fillStyle(open ? 0x83efac : 0xec8b7b, 0.32).fillRoundedRect(x + 2, y + 2, 28, 28, 4);
      this.cubeArtwork.lineStyle(2, open ? 0x83efac : 0xec8b7b).strokeRect(x + 6, y + 6, 20, 20);
      if (open) this.cubeArtwork.fillStyle(0x83efac).fillTriangle(x + 10, y + 15, x + 21, y + 15, x + 16, y + 22);
      else this.cubeArtwork.fillStyle(0xec8b7b).fillRect(x + 10, y + 14, 12, 4);
    }
    this.cubes.forEach(label => label.destroy());
    this.cubes = round.cubes.map(({ tile, letter }) => {
      const x = tile.x * tileSize + 16;
      const y = tile.y * tileSize + 16;
      this.cubeArtwork.fillStyle(worlds[round.world].glow, 0.24).fillRoundedRect(x - 13, y - 13, 26, 26, 4);
      const radius = campaign.state.guided === undefined ? 10 : 13;
      this.cubeArtwork.fillStyle(worlds[round.world].glow).fillRoundedRect(x - radius, y - radius, radius * 2, radius * 2, 3);
      return this.add.text(x, y, letter, {
        fontFamily: 'monospace',
        fontSize: campaign.state.guided === undefined ? '16px' : letter.length > 1 ? '19px' : '23px',
        fontStyle: 'bold',
        color: '#101224',
      }).setOrigin(0.5);
    });
  }

  update(time: number) {
    simulate();
    this.positionRobots();
    const phase = campaign.state.reducedMotion || paused ? 0 : Math.floor(time / 190) % 4;
    const facing = movement.facing ?? this.facing;
    if (phase === this.phase && facing === this.facing) return;
    this.facing = facing;
    this.phase = phase;
    drawHero(this.robot, campaign.state.avatar, campaign.state.form, this.facing, phase);
    drawBackdrop(this.backdrop, round.world, phase);
  }

  positionRobots() {
    const player = movement.player;
    if (!feedback.hidden) {
      const x = (player.x + 0.5) * tileSize / width * 100;
      const y = (player.y + 0.5) * tileSize / height * 100;
      feedback.style.left = `clamp(62px, ${x}%, 100% - 62px)`;
      feedback.style.top = `${y}%`;
      feedback.classList.toggle('below', y < 25);
    }
    this.robot.setPosition(player.x * tileSize + 16, player.y * tileSize + 16);
    this.patrolRobots.forEach((sprite, index) => {
      const tile = movement.robots[index];
      sprite.setVisible(Boolean(tile));
      if (tile) sprite.setPosition(tile.x * tileSize + 16, tile.y * tileSize + 16);
    });
  }

  sparkle() {
    if (campaign.state.reducedMotion) return;
    const x = round.player.x * tileSize + 16;
    const y = round.player.y * tileSize + 16;
    const sparks = this.add.graphics().setPosition(x, y).setDepth(3);
    sparks.fillStyle(worlds[round.world].glow).fillRect(-12, -9, 3, 3).fillRect(10, -10, 3, 3)
      .fillRect(-11, 9, 3, 3).fillRect(9, 8, 3, 3);
    this.tweens.add({ targets: sparks, alpha: 0, scale: 1.8, duration: 230, onComplete: () => sparks.destroy() });
  }
}

const scene = new MazeScene();
new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'maze',
  width,
  height,
  pixelArt: true,
  backgroundColor: '#101224',
  input: { touch: false },
  audio: { noAudio: true },
  banner: false,
  scene,
});

function simulate() {
  const now = performance.now();
  const elapsed = Math.max(0, now - lastFrame);
  lastFrame = now;
  if (paused || changeDialog.open || document.hidden || !scene.sys.isActive() || round.status === 'complete') return;
  movement.advance(Math.min(100, elapsed) * speedFactors[speed], () => round, step, () => {
    round = { ...round, player: startingRound.player, status: 'bumped' };
    clearMovementInput();
    showFeedback(true);
    showStatus();
    saveProgress();
    playEffect(bumpSound);
  });
}

function step(direction: Direction): boolean {
  if (paused || changeDialog.open || document.hidden || !scene.sys.isActive()) return false;
  const next = move(round, direction);
  if (next === round) return false;
  const stageChanged = next.stage !== round.stage;
  round = next;
  if (stageChanged || next.status === 'complete') {
    scene.drawCubes();
    showLesson(stageChanged && next.status !== 'restarted');
  }
  if (!tutorialComplete && tutorialStep === 'move') {
    tutorialStep = 'replay';
    showTutorial();
  }
  if (round.status === 'bumped' || round.status === 'restarted' || round.status === 'complete'
    || ((round.status === 'retry' || stageChanged) && playerAtStart())) {
    clearMovementInput();
  }

  if (stageChanged || next.status === 'complete') {
    feedback.hidden = true;
    scene.sparkle();
  }
  showStatus();

  if (round.status === 'retry' || round.status === 'restarted') {
    showFeedback(false);
    if (campaign.usesAlphabet) practice.recordMiss();
    else campaign.recordMiss(practice.language, round.exercise);
    if (round.status === 'restarted') {
      stopAudio();
      movement = new Motion(round);
    }
    if (round.wrongPickups === wrongPickupThresholds.replay && audioLevels.speech > 0) {
      void playPrompt();
    } else {
      playEffect(wrongPickupSound);
    }
    saveProgress();
  }
  else if (stageChanged) {
    if (campaign.state.guided !== undefined) stopPrompt();
    playEffect(pickupSound);
    saveProgress();
  } else if (round.status === 'bumped' && campaign.state.districtPlay) playEffect(bumpSound);

  if (round.status === 'complete') {
    if (!tutorialComplete) {
      tutorialComplete = true;
      showTutorial();
    }

    musicOutput.stop(false);
    campaign.complete(practice.language, round.exercise, campaign.usesAlphabet && practice.isCleanReview);
    if (campaign.usesAlphabet) practice.completeExercise();
    showLanguage();
    stopAudio();
    if (campaign.state.districtPlay) playEffect(pickupSound);
    showRoundControls();
    saveProgress();
    again.focus();
  }
  return true;
}

function input(direction: Direction, hold: boolean) {
  simulate();
  if (paused || changeDialog.open || document.hidden || round.status === 'complete') return;
  if (hold) movement.press(direction);
  else movement.tap(direction);
}

const cancelSwipe = bindSwipeControls(mazeElement, direction => input(direction, false));

function clearMovementInput() {
  movement.clear();
  cancelSwipe();
}

window.addEventListener('blur', clearMovementInput);
document.addEventListener('visibilitychange', () => {
  lastFrame = performance.now();
  if (document.hidden) clearMovementInput();
});

function arrow(event: KeyboardEvent) {
  return directions.find(value => event.key === `Arrow${value[0].toUpperCase()}${value.slice(1)}`);
}
window.addEventListener('keydown', event => {
  if (event.target instanceof HTMLSelectElement || event.target instanceof HTMLInputElement) return;
  const direction = arrow(event);
  if (!direction || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  event.preventDefault();
  if (!event.repeat) input(direction, true);
});
window.addEventListener('keyup', event => {
  const direction = arrow(event);
  if (direction) {
    simulate();
    movement.release(direction);
  }
});

for (const button of directionButtons) {
  const direction = directions.find(value => value === button.dataset.direction);
  if (!direction) continue;
  button.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    button.setPointerCapture(event.pointerId);
    input(direction, true);
  });
  const release = () => {
    simulate();
    movement.release(direction);
  };
  button.addEventListener('lostpointercapture', release);
  button.addEventListener('pointerup', release);
  button.addEventListener('pointercancel', release);
  button.addEventListener('click', event => {
    if (!event.detail) input(direction, false);
  });
}

function resetRound() {
  feedback.hidden = true;
  clearMovementInput();
  stopAudio();
  musicOutput.stop(false);
  revealWord = false;
  startingRound = createActiveRound();
  round = startingRound;
  movement = new Motion(round);
  lastFrame = performance.now();
  briefing.hidden = campaign.state.guided === undefined;
  paused = movement.paused = !briefing.hidden;
  savedOnPause = false;
  showLanguage();
  if (scene.sys.isActive()) {
    scene.drawWorld();
    scene.drawCubes();
    scene.positionRobots();
  }

  if (!briefing.hidden) ready.focus();
  saveProgress();
}

ready.addEventListener('click', () => {
  briefing.hidden = true;
  paused = movement.paused = false;
  lastFrame = performance.now();
  showRoundControls();
  startMusic();
  saveProgress();
});
replay.addEventListener('click', () => {
  if (audioLevels.speech === 0) {
    const slider = audioChannels.speech.slider;
    slider.valueAsNumber = 50;
    slider.dispatchEvent(new Event('input'));
    slider.dispatchEvent(new Event('change'));
  }
  speak.click();
});

function newRound() {
  const finished = round.status === 'complete';
  roundNumber += 1;
  if (campaign.usesAlphabet) practice.advance();
  else campaign.advance(practice.language, round.exercise);
  if (finished) campaign.nextDistrict();
  resetRound();
  if (briefing.hidden) restart.focus();
  startMusic();
  void playPrompt();
}

document.querySelector('#start-level')!.addEventListener('click', () => {
  if (needsConfirmation()) confirmChange(practice.language, startLevel);
  else startLevel();
});

function startLevel() {
  if (campaign.state.guided !== undefined) campaign.state.guided = false;
  const previousForm = campaign.state.form;
  Object.assign(campaign.state, selectLevel(), { districtPlay: true, review: null });
  gameMenu.open = false;
  resetRound();
  if (campaign.state.form !== previousForm && scene.sys.isActive()) scene.sparkle();
  if (briefing.hidden) speak.focus();
  startMusic();
  void playPrompt();
}

backToMenu.addEventListener('click', () => {
  gameMenu.open = true;
  gameMenu.querySelector('summary')?.focus();
});

const activateUpdate = connectOffline((state, update) => {
  offlineState = state;
  updateAvailable = update;
  showOffline();
});
applyUpdate.addEventListener('click', () => {
  if (!paused && round.status !== 'complete') pauseButton.click();
  void saveProgress().then(activateUpdate);
});

function playerAtStart(): boolean {
  return round.player.x === startingRound.player.x && round.player.y === startingRound.player.y;
}

function needsConfirmation() {
  const hasActiveProgress = movement.moving || !playerAtStart() || round.wrongPickups > 0 || round.stage > 0;
  return round.status !== 'complete' && hasActiveProgress;
}

function confirmRoundReset(message: string): boolean {
  return !needsConfirmation() || window.confirm(message);
}

function confirmChange(language: Language, accept: () => void) {
  const sv = language === 'sv-SE';
  changeDialog.querySelector('h2')!.textContent = sv ? 'Börja om med en ny nivå?' : 'Start over on a new level?';
  const [cancel, change] = changeDialog.querySelectorAll('button');
  cancel.textContent = sv ? '← Tillbaka' : '← Back';
  change.textContent = sv ? 'Byt nivå ▶' : 'Change level ▶';
  changeDialog.returnValue = '';
  changeDialog.onclose = () => {
    if (changeDialog.returnValue === 'change') accept();
  };
  movement.releaseHold();
  changeDialog.showModal();
}

speak.addEventListener('click', () => {
  if (!tutorialComplete && tutorialStep === 'replay') {
    tutorialStep = 'collect';
    showTutorial();
  }
  if (audioLevels.speech === 0) audioStatus.textContent = locales[practice.language].speechMuted;
  else void playPrompt();
});
tutorialSkip.addEventListener('click', () => {
  tutorialComplete = true;
  showTutorial();
  saveProgress();
  speak.focus();
});

for (const channel of channelNames) {
  const { slider, output } = audioChannels[channel];
  slider.valueAsNumber = audioLevels[channel];
  output.setVolume(audioLevels[channel] / 100);
  slider.addEventListener('input', () => {
    const level = slider.valueAsNumber;
    const previousLevel = audioLevels[channel];
    audioLevels = { ...audioLevels, [channel]: level };
    output.setVolume(level / 100);
    showVolume(channel);

    if (channel === 'speech') {
      if (level === 0) stopPrompt();
      else if (previousLevel === 0) audioStatus.textContent = '';
      showTutorial();
      showLesson();
    } else if (level === 0) stopWrongPickupSound();
  });
  slider.addEventListener('change', () => saveProgress());
}

pauseButton.addEventListener('click', () => {
  simulate();
  if (round.status === 'complete') return;
  paused = !paused;
  movement.paused = paused;
  savedOnPause = false;
  if (paused) {
    movement.releaseHold();
    cancelSwipe();
    if (scene.sys.isActive()) scene.positionRobots();
    stopAudio();
    musicOutput.stop(false);

    saveProgress(true);
  } else {
    startMusic();
  }
  showRoundControls();
  showSaveStatus();
});
languageSelect.addEventListener('change', () => {
  const selected: Language = languageSelect.value === 'sv-SE' ? 'sv-SE' : 'en-GB';
  if (selected === practice.language) return;
  if (!confirmRoundReset(locales[practice.language].confirm)) {
    languageSelect.value = practice.language;
    return;
  }
  practice.changeLanguage(selected);
  campaign.state.review = null;
  resetRound();
  if (campaign.state.districtPlay) {
    pauseButton.click();
    gameMenu.open = true;
  }
});

speedSelect.value = speed;
speedSelect.addEventListener('change', () => {
  simulate();
  speed = parseSpeed(speedSelect.value);
  saveProgress(paused);
});

playStyleSelect.addEventListener('change', () => {
  const selected: PlayStyle = playStyleSelect.value === 'arcade' ? 'arcade' : 'relaxed';
  if (selected === playStyle) return;
  if (!confirmRoundReset(locales[practice.language].confirmPlayStyle)) {
    playStyleSelect.value = playStyle;
    return;
  }
  playStyle = selected;
  resetRound();
});

briefing.hidden = !savedGame?.briefing || campaign.state.guided === undefined || round.status === 'complete';
const showChoices = onboarding(campaign.state, !!savedGame, (language, choice) => {
  const changed = language !== practice.language;
  if (!choice && changed && !confirmRoundReset(locales[language].confirm)) {
    showChoices(language);
    return;
  }
  if (changed) {
    practice.changeLanguage(language);
    campaign.state.review = null;
  }
  gameMenu.open = false;
  if (choice) {
    speed = choice.speed;
    playStyle = speed === 'slow' ? 'relaxed' : 'arcade';
    Object.assign(campaign.state, {
      guided: true, districtPlay: true, avatar: choice.avatar, world: 'neon',
      mode: 'alphabet', learning: 'intro', review: null,
      form: choice.avatar === 'repair' ? campaign.state.form : 'standard',
    });
  }
  if (choice || changed) resetRound();
  else {
    paused = movement.paused = !briefing.hidden;
    lastFrame = performance.now();
    showLanguage();
  }
  if (round.status === 'complete') again.focus({ preventScroll: true });
  else {
    (briefing.hidden ? (replay.hidden ? speak : replay) : ready).focus({ preventScroll: true });
    startMusic();
    if (campaign.state.districtPlay) void playPrompt();
  }
  window.scrollTo(0, 0);
}, source => {
  if (source) void playPrompt(source);
  else stopAudio();
}, () => audioLevels.speech > 0, (language, play) => {
  if (needsConfirmation()) confirmChange(language, play);
  else play();
});

document.querySelector('#home')!.addEventListener('click', () => {
  if (!paused && round.status !== 'complete') pauseButton.click();
  paused = true;
  musicOutput.stop(false);
  showChoices(practice.language);
});
restart.addEventListener('click', newRound);
again.addEventListener('click', newRound);
