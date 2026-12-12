import Phaser from 'phaser';
import { locales, type Language } from './locale';
import { createRound, directions, maze, move, type Direction } from './maze';
import './style.css';

const tileSize = 32;
const width = maze[0].length * tileSize;
const height = maze.length * tileSize;
const status = document.querySelector('#status')!;
const objective = document.querySelector('#objective')!;
const languageSelect = document.querySelector<HTMLSelectElement>('#language')!;
const speak = document.querySelector<HTMLButtonElement>('#speak')!;
const promptAudio = document.querySelector<HTMLAudioElement>('#prompt-audio')!;
const audioStatus = document.querySelector('#audio-status')!;
const result = document.querySelector<HTMLElement>('#result')!;
const again = document.querySelector<HTMLButtonElement>('#again')!;
const restart = document.querySelector<HTMLButtonElement>('#restart')!;
const directionButtons = document.querySelectorAll<HTMLButtonElement>('[data-direction]');
let seed = 8;
let startingRound = createRound(seed);
let round = startingRound;
let language: Language = 'en-GB';
let audioRequest = 0;

function showStatus() {
  const copy = locales[language];
  if (round.status === 'complete') {
    status.textContent = copy.success;
  } else {
    status.textContent = round.status === 'retry' ? copy.retry(round.target) : copy.hint;
  }
}

function showLanguage() {
  const copy = locales[language];
  document.documentElement.lang = language;
  document.querySelector('#district')!.textContent = copy.district;
  document.querySelector('#mission-title')!.textContent = copy.mission;
  document.querySelector('#language-label')!.textContent = copy.language;
  document.querySelector('#completion')!.textContent = copy.complete;
  document.querySelector('#maze')!.setAttribute('aria-label', copy.maze);
  document.querySelector('#directions')!.setAttribute('aria-label', copy.controls);
  speak.textContent = copy.hear;
  restart.textContent = copy.restart;
  again.textContent = copy.again;
  objective.textContent = copy.objective(round.target);
  const source = copy.prompts[round.target];
  if (promptAudio.getAttribute('src') !== source) promptAudio.src = source;
  for (const button of directionButtons) {
    const direction = directions.find(value => value === button.dataset.direction);
    if (direction) button.setAttribute('aria-label', copy.directions[direction]);
  }
  showStatus();
}

function stopPrompt() {
  audioRequest += 1;
  promptAudio.pause();
  promptAudio.currentTime = 0;
  audioStatus.textContent = '';
}

async function playPrompt() {
  stopPrompt();
  const request = audioRequest;
  const copy = locales[language];
  if (promptAudio.error) promptAudio.load();

  try {
    await promptAudio.play();
  } catch {
    if (request === audioRequest) {
      audioStatus.textContent = copy.audioError;
    }
  }
}

class MazeScene extends Phaser.Scene {
  private cubeArtwork!: Phaser.GameObjects.Graphics;
  private robot!: Phaser.GameObjects.Graphics;
  private cubes: Phaser.GameObjects.Text[] = [];

  create() {
    const walls = this.add.graphics();
    this.cubeArtwork = this.add.graphics();
    this.robot = this.add.graphics();
    this.robot.fillStyle(0x24496a).fillRect(-10, -5, 20, 14);
    this.robot.fillStyle(0x54e6ff).fillRect(-7, -8, 14, 14);
    this.robot.fillStyle(0x102033).fillRect(-5, -4, 10, 5);
    this.robot.fillStyle(0xffffff).fillRect(-3, -3, 2, 2).fillRect(2, -3, 2, 2);
    this.robot.fillStyle(0xa486ff).fillRect(-7, 7, 5, 3).fillRect(2, 7, 5, 3);
    this.robot.setDepth(2);
    maze.forEach((row, y) => Array.from(row).forEach((cell, x) => {
      const left = x * tileSize;
      const top = y * tileSize;
      if (cell === '#') {
        walls.fillStyle(0x292044).fillRect(left, top, tileSize, tileSize);
        walls.lineStyle(1, 0x7656d9, 0.75).strokeRect(left + 3, top + 3, 26, 26);
        walls.fillStyle(0x3e2d66).fillRect(left + 6, top + 6, 20, 3);
      } else {
        walls.fillStyle(0x19152d).fillRect(left + 1, top + 1, 30, 30);
        walls.fillStyle(0x33244b).fillRect(left + 15, top + 15, 2, 2);
      }
    }));
    this.drawCubes();
    this.positionRobot();
  }

  drawCubes() {
    this.cubeArtwork.clear();
    this.cubes.forEach(label => label.destroy());
    this.cubes = round.cubes.map(({ tile, letter }) => {
      const x = tile.x * tileSize + 16;
      const y = tile.y * tileSize + 16;
      this.cubeArtwork.fillStyle(0x54e6ff, 0.24).fillRoundedRect(x - 13, y - 13, 26, 26, 4);
      this.cubeArtwork.fillStyle(0x8deeff).fillRoundedRect(x - 10, y - 10, 20, 20, 3);
      return this.add.text(x, y, letter, {
        fontFamily: 'monospace',
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#101224',
      }).setOrigin(0.5);
    });
  }

  positionRobot() {
    this.robot.setPosition(round.player.x * tileSize + 16, round.player.y * tileSize + 16);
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
  audio: { noAudio: true },
  banner: false,
  scene,
});

function step(direction: Direction) {
  if (!scene.sys.isActive()) return;
  const next = move(round, direction);
  if (next === round) return;
  round = next;
  scene.positionRobot();
  showStatus();

  if (round.status === 'complete') {
    scene.drawCubes();
    stopPrompt();
    result.hidden = false;
    again.focus();
  }
}

window.addEventListener('keydown', (event) => {
  if (event.target === languageSelect) return;
  const direction = directions.find(value => event.key === `Arrow${value[0].toUpperCase()}${value.slice(1)}`);
  if (!direction || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  event.preventDefault();
  step(direction);
});

for (const button of directionButtons) {
  const direction = directions.find(value => value === button.dataset.direction);
  if (direction) button.addEventListener('click', () => step(direction));
}

function resetRound() {
  startingRound = createRound(seed);
  round = startingRound;
  result.hidden = true;
  showLanguage();
  if (scene.sys.isActive()) {
    scene.drawCubes();
    scene.positionRobot();
  }
}

function newRound() {
  seed += 1;
  resetRound();
  restart.focus();
  void playPrompt();
}

speak.addEventListener('click', () => void playPrompt());
languageSelect.addEventListener('change', () => {
  const selected: Language = languageSelect.value === 'sv-SE' ? 'sv-SE' : 'en-GB';
  if (selected === language) return;
  if (round !== startingRound && round.status !== 'complete' && !window.confirm(locales[language].confirm)) {
    languageSelect.value = language;
    return;
  }
  stopPrompt();
  language = selected;
  resetRound();
});

languageSelect.value = language;
showLanguage();
restart.addEventListener('click', newRound);
again.addEventListener('click', newRound);
