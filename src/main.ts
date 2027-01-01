import { onboarding, instruction, welcomeCopy, type Choice } from './onboarding';
import { briefing, ready, replay, showMission } from './mission';
import Phaser from 'phaser';
import { AlphabetHuntPractice } from './alphabet-hunt';
import { createAudioOutput } from './audio-output';
import { Campaign } from './campaign';
import { renderCampaignMenu, type LevelSelection } from './campaign-menu';
import { createRescueView } from './energon/view';
import { createRescueSound } from './energon/sound';
import { createPetRescueView } from './pet-rescue/view';
import { createCafeView } from './robo-cafe/view';
import { createLostWorldView } from './lost-world/view';
import { gamePickerCopy } from './game-cards';
import type { AudioLevels } from './local-save';
import { locales, type Language } from './locale';
import {
  createRound, directions, exitIsOpen, move, roundAnswer, wrongPickupThresholds,
  type Direction, type PlayStyle,
} from './maze';
import { worlds } from './worlds';
import { Motion, speedFactors, type Speed } from './movement';
import { connectOffline, type OfflineState } from './offline';
import { drawBackdrop, drawHero } from './sprite-art';
import { bindSwipeControls } from './swipe-controls';
import wrongPickupSound from './sounds/wrong-pickup.wav';
import musicLoop from './sounds/neon-loop.wav';
import pickupSound from './sounds/pickup.wav';
import bumpSound from './sounds/patrol-bump.wav';
import './style.css';

const tileSize = 32;
const mazeScreen = document.querySelector<HTMLElement>('main')!;
const status = document.querySelector('#status')!;
const settings = document.querySelector<HTMLDetailsElement>('#settings')!;
const settingsLabel = document.querySelector<HTMLElement>('#settings-label')!;
const gameMenu = document.querySelector<HTMLDetailsElement>('#game-menu')!;
const backToMenu = document.querySelector<HTMLButtonElement>('#back-to-menu')!;
const roundScore = document.querySelector<HTMLElement>('#round-score')!;
const offlineStatus = document.querySelector<HTMLElement>('#offline-status')!;
let offlineState: OfflineState = 'disabled';
let selectLevel: () => LevelSelection;
const mazeElement = document.querySelector<HTMLElement>('#maze')!;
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
const result = document.querySelector<HTMLElement>('#result')!;
const again = document.querySelector<HTMLButtonElement>('#again')!;
const restart = document.querySelector<HTMLButtonElement>('#restart')!;
const directionButtons = document.querySelectorAll<HTMLButtonElement>('[data-direction]');
const practice = new AlphabetHuntPractice();
const campaign = new Campaign();
campaign.state.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let speed: Speed = 'slow';
let playStyle: PlayStyle = 'relaxed';
let audioLevels: AudioLevels = { speech: 100, effects: 100 };
let roundNumber = 0;
let startingRound = createActiveRound();
let round = startingRound;
let paused = true;
let audioRequest = 0;
let movement = new Motion(round);
let lastFrame = performance.now();

function createActiveRound() {
  const exercise = campaign.exercise(practice.language, practice.exercise, locales[practice.language].objective(practice.exercise.letter));
  return createRound(roundNumber, exercise, playStyle, campaign.state.world, speed);
}

const changeDialog = document.querySelector<HTMLDialogElement>('#change-round')!;
const feedback = document.querySelector<HTMLElement>('#player-feedback')!;
let feedbackTimer: number;
const reactions = ['🤷‍♂️', '🙃', '🤖', '😵‍💫'];
let reaction = 0;
function showFeedback(collision: boolean) {
  feedback.textContent = collision ? '💥' : reactions[reaction++ % reactions.length];
  feedback.hidden = false;
  window.clearTimeout(feedbackTimer);
  feedbackTimer = window.setTimeout(() => { feedback.hidden = true; }, 1400);
}

function showStatus() {
  if (paused || round.status === 'complete') feedback.hidden = true;
  const copy = locales[practice.language];
  const highlight = round.status !== 'complete' && round.wrongPickups >= wrongPickupThresholds.highlight;
  replay.classList.toggle('clue-highlight', highlight);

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
      break;
  }
}

function showRoundControls() {
  const copy = locales[practice.language];
  pauseButton.textContent = paused ? copy.resume : copy.pause;
  pauseButton.disabled = !briefing.hidden || round.status === 'complete';
  restart.disabled = round.status === 'complete';
  if (!briefing.hidden) pauseButton.textContent = copy.pause;
  for (const button of directionButtons) button.disabled = paused;
  result.hidden = round.status !== 'complete';
  backToMenu.textContent = copy.campaign.choose;
  roundScore.textContent = copy.campaign.points((round.exercise.lesson?.steps.length ?? 1) * 10 + 25);
  showStatus();
}

function showOffline() {
  const copy = locales[practice.language].campaign;
  offlineStatus.textContent = { disabled: '', preparing: copy.offlinePreparing, ready: copy.offlineReady, unavailable: copy.offlineUnavailable }[offlineState];
  offlineStatus.hidden = offlineState === 'disabled';
}

function showVolume(channel: keyof AudioLevels) {
  const level = audioLevels[channel];
  const { slider } = audioChannels[channel];
  const formatted = new Intl.NumberFormat(practice.language, { style: 'percent' }).format(level / 100);
  slider.setAttribute('aria-valuetext', level === 0 ? locales[practice.language].muted : formatted);
}

function showLesson(pickup = false) {
  showMission(round, practice.language, audioLevels.speech === 0, pickup);
}

function showLanguage() {
  const copy = locales[practice.language];
  document.documentElement.lang = practice.language;
  const labels = welcomeCopy[practice.language];
  document.querySelector('#home')!.setAttribute('aria-label', gamePickerCopy[practice.language].back);
  settingsLabel.setAttribute('aria-label', labels.settings);
  document.querySelector('#district')!.textContent = copy.campaign.worlds[campaign.state.world];
  document.querySelector('#mission-title')!.textContent = copy.campaign.modes[campaign.state.mode];
  selectLevel = renderCampaignMenu(practice.language, campaign.state);
  document.querySelector('#game-menu-label')!.textContent = labels.learning;
  showOffline();
  document.querySelector('#audio-settings-label')!.textContent = copy.audioSettings;
  document.querySelector('#speech-volume-label')!.textContent = copy.speechVolume;
  document.querySelector('#effects-volume-label')!.textContent = copy.effectsVolume;
  document.querySelector('#music-volume-label')!.textContent = copy.musicVolume;
  document.documentElement.dataset.reduceMotion = String(campaign.state.reducedMotion);
  for (const channel of channelNames) showVolume(channel);
  document.querySelector('#completion')!.textContent = campaign.state.world === 'neon' ? copy.complete : copy.campaign.powered(copy.campaign.worlds[campaign.state.world]);
  mazeElement.setAttribute('aria-label', playStyle === 'arcade' ? copy.arcadeMaze : copy.maze);
  document.querySelector('#directions')!.setAttribute('aria-label', copy.controls);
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
  if (campaign.state.music === 0 || paused || round.status === 'complete' || musicOutput.playing) return;
  // Browsers that expose audio sessions can prioritize music while the tab is in the background.
  const { audioSession } = navigator as Navigator & { audioSession?: { type: string } };
  if (audioSession) audioSession.type = 'playback';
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
  startMusic();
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
    this.scale.resize(round.grid[0].length * tileSize, round.grid.length * tileSize);
    mazeElement.closest<HTMLElement>('.board')!.style.setProperty('--board-ratio', `${round.grid[0].length} / ${round.grid.length}`);
    drawBackdrop(this.backdrop, round.world, round.grid, 0);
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
      const x = round.gate.x * tileSize;
      const y = round.gate.y * tileSize;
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
    drawBackdrop(this.backdrop, round.world, round.grid, phase);
  }

  positionRobots() {
    const player = movement.player;
    if (!feedback.hidden) {
      const x = (player.x + 0.5) / round.grid[0].length * 100;
      const y = (player.y + 0.5) / round.grid.length * 100;
      feedback.style.left = `clamp(24px, ${x}%, 100% - 24px)`;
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
  width: round.grid[0].length * tileSize,
  height: round.grid.length * tileSize,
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
  if (mazeScreen.hidden || paused || changeDialog.open || document.hidden || !scene.sys.isActive() || round.status === 'complete') return;
  movement.advance(Math.min(100, elapsed) * speedFactors[speed], () => round, step, () => {
    round = { ...round, player: startingRound.player, status: 'bumped' };
    clearMovementInput();
    showFeedback(true);
    showStatus();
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
  }
  else if (stageChanged) {
    stopPrompt();
    playEffect(pickupSound);
  }

  if (round.status === 'complete') {
    musicOutput.stop(false);
    campaign.complete(practice.language, round.exercise, campaign.usesAlphabet && practice.isCleanReview);
    if (campaign.usesAlphabet) practice.completeExercise();
    showLanguage();
    stopAudio();
    playEffect(pickupSound);
    showRoundControls();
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
window.addEventListener('pageshow', event => {
  if (event.persisted) window.location.reload();
});
document.addEventListener('visibilitychange', () => {
  lastFrame = performance.now();
  if (document.hidden) clearMovementInput();
});

function arrow(event: KeyboardEvent) {
  return directions.find(value => event.key === `Arrow${value[0].toUpperCase()}${value.slice(1)}`);
}
window.addEventListener('keydown', event => {
  if (mazeScreen.hidden) return;
  if (event.target instanceof Node && settings.contains(event.target) && settings.open) return;
  const direction = arrow(event);
  if (!direction || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  event.preventDefault();
  if (!event.repeat) input(direction, true);
});
window.addEventListener('keyup', event => {
  if (mazeScreen.hidden) return;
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
  settings.open = false;
  startingRound = createActiveRound();
  round = startingRound;
  movement = new Motion(round);
  lastFrame = performance.now();
  briefing.hidden = false;
  paused = movement.paused = true;
  showLanguage();
  if (scene.sys.isActive()) {
    scene.drawWorld();
    scene.drawCubes();
    scene.positionRobots();
  }

  ready.focus({ preventScroll: true });
}

ready.addEventListener('click', () => {
  briefing.hidden = true;
  paused = movement.paused = false;
  lastFrame = performance.now();
  showRoundControls();
  startMusic();
  replay.focus({ preventScroll: true });
});
replay.addEventListener('click', () => {
  if (audioLevels.speech === 0) {
    const slider = audioChannels.speech.slider;
    slider.valueAsNumber = 50;
    slider.dispatchEvent(new Event('input'));
  }
  void playPrompt();
});

function newRound() {
  roundNumber += 1;
  if (campaign.usesAlphabet) practice.advance();
  else campaign.advance(practice.language, round.exercise);
  campaign.nextDistrict();
  resetRound();
  void playPrompt();
}

document.querySelector('#start-level')!.addEventListener('click', () => {
  if (needsConfirmation()) confirmChange(practice.language, startLevel);
  else startLevel();
});

function startLevel() {
  campaign.state.guided = false;
  const previousForm = campaign.state.form;
  Object.assign(campaign.state, selectLevel(), { districtPlay: true, review: null });
  gameMenu.open = false;
  resetRound();
  if (campaign.state.form !== previousForm && scene.sys.isActive()) scene.sparkle();
  void playPrompt();
}

backToMenu.addEventListener('click', () => {
  settings.open = true;
  gameMenu.open = true;
  gameMenu.querySelector('summary')?.focus();
});

connectOffline(state => {
  offlineState = state;
  showOffline();
});

function playerAtStart(): boolean {
  return round.player.x === startingRound.player.x && round.player.y === startingRound.player.y;
}

function needsConfirmation() {
  const hasActiveProgress = movement.moving || !playerAtStart() || round.wrongPickups > 0 || round.stage > 0;
  return round.status !== 'complete' && hasActiveProgress;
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
      showLesson();
    } else if (level === 0) stopWrongPickupSound();
  });
}

pauseButton.addEventListener('click', () => {
  simulate();
  if (round.status === 'complete') return;
  paused = !paused;
  movement.paused = paused;
  if (paused) {
    movement.releaseHold();
    cancelSwipe();
    if (scene.sys.isActive()) scene.positionRobots();
    stopAudio();
    musicOutput.stop(false);
  } else {
    startMusic();
  }
  showRoundControls();
  settings.open = false;
  settingsLabel.focus();
});
briefing.hidden = true;
const rescueSound = createRescueSound();
const rescue = createRescueView(document.querySelector<HTMLElement>('#energon')!, returnToGames, rescueSound);
const petRescue = createPetRescueView(document.querySelector<HTMLElement>('#pet-rescue')!, returnToGames, rescueSound);
const cafe = createCafeView(document.querySelector<HTMLElement>('#robo-cafe')!, returnToGames, () => audioLevels.effects);
const lostWorld = createLostWorldView(document.querySelector<HTMLElement>('#lost-world')!, returnToGames, () => audioLevels.effects);
const alternateGames = { energon: rescue, pet: petRescue };
let mazeChoice: (Choice & { language: Language }) | undefined;

function openMaze(language: Language, choice: Choice) {
  const resume = mazeChoice?.language === language && mazeChoice.speed === choice.speed && mazeChoice.avatar === choice.avatar;
  const open = () => {
    picker.hide();
    mazeScreen.hidden = false;
    if (resume) {
      lastFrame = performance.now();
      startMusic();
      if (!briefing.hidden) ready.focus({ preventScroll: true });
      else if (round.status === 'complete') again.focus({ preventScroll: true });
      else replay.focus({ preventScroll: true });
    } else {
      mazeChoice = { language, ...choice };
      startMaze(language, choice);
    }
    window.scrollTo(0, 0);
  };
  if (mazeChoice && !resume && needsConfirmation()) confirmChange(language, open);
  else open();
}

function startMaze(language: Language, choice: Choice) {
  if (language !== practice.language) practice.changeLanguage(language);
  speed = choice.speed;
  playStyle = speed === 'slow' ? 'relaxed' : 'arcade';
  Object.assign(campaign.state, {
    guided: true, districtPlay: true, avatar: choice.avatar, world: 'neon',
    mode: 'alphabet', learning: 'intro', review: null,
    form: choice.avatar === 'repair' ? campaign.state.form : 'standard',
  });
  resetRound();
  void playPrompt();
}

const picker = onboarding(campaign.state, (game, language, choice) => {
  if (game === 'maze') {
    openMaze(language, choice);
  } else {
    picker.hide();
    const form = choice.avatar === 'repair' ? campaign.state.form : 'standard';
    if (game === 'cafe') cafe.show(language, choice.speed, choice.avatar, form, choice.cafeChef);
    else if (game === 'lost-world') lostWorld.show(language, choice.avatar);
    else alternateGames[game].show(language, choice.speed, choice.avatar, form);
  }
}, source => {
  if (source) void playPrompt(source);
  else stopAudio();
}, () => audioLevels.speech > 0);

function returnToGames() {
  mazeScreen.hidden = true;
  rescue.hide();
  petRescue.hide();
  cafe.hide();
  lostWorld.hide();
  settings.open = false;
  clearMovementInput();
  musicOutput.stop(false);
  picker.showGames();
}

document.querySelector('#home')!.addEventListener('click', returnToGames);
document.addEventListener('pointerdown', event => {
  if (settings.open && event.target instanceof Node && !settings.contains(event.target)) settings.open = false;
});
settings.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  settings.open = false;
  settingsLabel.focus();
});
restart.addEventListener('click', () => {
  resetRound();
  void playPrompt();
});
again.addEventListener('click', newRound);
