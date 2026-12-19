import type { Language } from '../locale';
import type { Speed } from '../movement';
import type { Avatar, Form } from '../worlds';
import type { createRescueSound } from '../energon/sound';
import { portrait } from '../sprite-art';
import { gardenArt, kittenArt, rooftopArt } from './art';
import { Bridge, cellKey, type Cell } from './bridge';
import { puzzlesFor } from './catalog';
import './pet-rescue.css';

const words = {
  'en-GB': {
    title: 'Robot Pet Rescue', back: 'Games', sound: 'Sound', on: 'on', off: 'off',
    rooftops: ['The gap', 'The corner', 'Rooftop garden'],
    rescue: (number: number, total: number) => `Rescue ${number} of ${total}`,
    board: 'Rooftops', tray: 'Bridge pieces', piece: 'Piece', rotate: 'Rotate', undo: 'Undo',
    go: 'Go!', next: 'Next rescue', start: 'Kitten', finish: 'Landing', roof: 'Rooftop', garden: 'Garden', gap: 'Gap',
    tutorial: 'Try the highlighted piece here.', build: 'Build a bridge to your hero.',
    choose: 'Pick a bridge piece first.', place: 'Tap a spot to place the piece.',
    blocked: 'That piece needs a clear spot.', placed: 'Piece placed.', undone: 'Piece returned.',
    stop: 'The path stops here. Keep building!', saved: 'Safe and sound!',
    valid: 'Fits', invalid: 'Blocked', connected: 'Bridge', highlighted: 'Try here', returned: 'Placed',
  },
  'sv-SE': {
    title: 'Robotdjursräddningen', back: 'Spel', sound: 'Ljud', on: 'på', off: 'av',
    rooftops: ['Glappet', 'Hörnet', 'Takträdgården'],
    rescue: (number: number, total: number) => `Räddning ${number} av ${total}`,
    board: 'Taktoppar', tray: 'Brobitar', piece: 'Bit', rotate: 'Vrid', undo: 'Ångra',
    go: 'Kör!', next: 'Nästa räddning', start: 'Kattunge', finish: 'Mål', roof: 'Tak', garden: 'Trädgård', gap: 'Glapp',
    tutorial: 'Prova den markerade biten här.', build: 'Bygg en bro till din hjälte.',
    choose: 'Välj en brobit först.', place: 'Tryck där du vill lägga biten.',
    blocked: 'Biten behöver en ledig plats.', placed: 'Biten är på plats.', undone: 'Biten är tillbaka.',
    stop: 'Här tar bron slut. Bygg vidare!', saved: 'Tryggt framme!',
    valid: 'Passar', invalid: 'Blockerat', connected: 'Bro', highlighted: 'Prova här', returned: 'Lagd',
  },
};

const tileNames = { '.': 'gap', '#': 'roof', G: 'garden', S: 'start', F: 'finish' } as const;
const symbols = { valid: '✓', invalid: '×', highlighted: '↓', stop: '!', connected: '•' } as const;
type Phase = 'building' | 'crossing' | 'rescued';
type Tile = { cell: Cell; button: HTMLButtonElement; marker: HTMLElement };

export function createPetRescueView(
  panel: HTMLElement, onBack: () => void, sound: ReturnType<typeof createRescueSound>,
) {
  panel.innerHTML = `
    <header class="pet-header">
      <button id="pet-back" type="button"></button>
      <h1 id="pet-title" tabindex="-1"></h1>
      <button id="pet-sound" type="button"><span></span> <span aria-hidden="true"></span></button>
    </header>
    <div class="pet-layout">
      <div class="pet-board">
        <div id="pet-grid" class="pet-grid" role="group"></div>
        <div class="pet-hero" aria-hidden="true"></div>
        <div class="pet-kitten" aria-hidden="true"></div>
      </div>
      <aside class="pet-controls" aria-labelledby="pet-puzzle">
        <h2 id="pet-puzzle"></h2>
        <p id="pet-status" role="status" aria-atomic="true"></p>
        <div id="pet-pieces" class="pet-pieces" role="group"></div>
        <div class="pet-actions">
          <button id="pet-rotate" type="button">
            <svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">
              <path d="M25 14a10 10 0 1 0-5 11M20 14h6V8"/>
              <path d="M13 13h6v6h-6z" transform="rotate(45 16 16)"/>
            </svg>
          </button>
          <button id="pet-undo" type="button">
            <svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">
              <path d="M12 6 6 12l6 6M6 12h13a7 7 0 0 1 0 14h-6"/>
            </svg>
          </button>
        </div>
        <button id="pet-go" type="button"></button>
      </aside>
    </div>`;

  const query = <T extends HTMLElement>(selector: string) => panel.querySelector<T>(selector)!;
  const board = query('.pet-board');
  const grid = query('#pet-grid');
  const tray = query('#pet-pieces');
  const hero = query('.pet-hero');
  const kitten = query('.pet-kitten');
  const title = query('#pet-title');
  const puzzleTitle = query('#pet-puzzle');
  const status = query('#pet-status');
  const back = query<HTMLButtonElement>('#pet-back');
  const mute = query<HTMLButtonElement>('#pet-sound');
  const [soundLabel, soundState] = mute.querySelectorAll('span');
  const rotateButton = query<HTMLButtonElement>('#pet-rotate');
  const undo = query<HTMLButtonElement>('#pet-undo');
  const go = query<HTMLButtonElement>('#pet-go');
  const tiles = new Map<string, Tile>();
  const pieceButtons: HTMLButtonElement[] = [];
  board.prepend(rooftopArt());
  kitten.append(kittenArt());

  let language: Language = 'en-GB';
  let difficulty: Speed = 'slow';
  let puzzleIndex = 0;
  let levels = puzzlesFor(difficulty);
  let bridge = new Bridge(levels[0], difficulty);
  let initialized = false;
  let phase: Phase = 'building';
  let selected: number | undefined;
  let turns = 0;
  let origin: Cell | undefined;
  let lastAnchor: Cell | undefined;
  let rejected: Cell | undefined;
  let walkable: readonly Cell[] = [];
  let crossing: Animation | undefined;
  let notice: keyof typeof words['en-GB'] = 'tutorial';
  const copy = () => words[language];
  const tutorial = () => puzzleIndex === 0 && bridge.placements.length === 0;

  function position(cell: Cell, xOffset = 0, yOffset = 0) {
    return {
      left: `${100 * (cell.x + 0.5 + xOffset) / bridge.puzzle.rows[0].length}%`,
      top: `${100 * (cell.y + 0.5 + yOffset) / bridge.puzzle.rows.length}%`,
    };
  }

  function renderSound() {
    soundLabel.textContent = copy().sound;
    soundState.textContent = sound.muted ? copy().off : copy().on;
    mute.setAttribute('aria-pressed', String(!sound.muted));
  }

  function render() {
    const active = phase === 'building';
    const preview = active && selected !== undefined && origin ? bridge.preview(selected, turns, origin) : undefined;
    const ghost = new Set(preview?.cells.map(cellKey));
    const occupied = new Set(bridge.placements.flatMap(placement => placement.cells.map(cellKey)));
    const guided = tutorial() && selected === 0 && turns === 0;
    const stop = walkable.at(-1);
    for (const [key, { cell, button, marker }] of tiles) {
      const state = rejected && cellKey(rejected) === key ? 'invalid'
        : ghost.has(key) ? preview?.valid ? 'valid' : 'invalid'
        : stop && cellKey(stop) === key && active ? 'stop'
        : guided && cell.x === 1 && cell.y === 1 ? 'highlighted'
        : occupied.has(key) ? 'connected' : undefined;
      button.dataset.mark = state ?? '';
      button.toggleAttribute('data-placed', occupied.has(key));
      button.toggleAttribute('data-tutorial', guided && cell.x === 1 && cell.y === 1);
      marker.textContent = state ? symbols[state] : '';
      const name = copy()[tileNames[bridge.tile(cell)!]];
      const detail = state === 'stop' ? copy().stop : state ? copy()[state] : '';
      button.setAttribute('aria-label', `${name} ${cell.x + 1}, ${cell.y + 1}${detail ? `, ${detail}` : ''}`);
      button.setAttribute('aria-disabled', String(!active));
    }

    pieceButtons.forEach((button, index) => {
      const used = bridge.used(index);
      const chosen = selected === index && active;
      button.disabled = used || !active;
      button.setAttribute('aria-pressed', String(chosen));
      button.toggleAttribute('data-tutorial', tutorial() && index === 0 && active);
      const piece = button.querySelector<HTMLElement>('.pet-piece-shape')!;
      piece.style.setProperty('--turn', `${chosen ? turns * 90 : 0}deg`);
      button.querySelector('span:last-child')!.textContent = used ? copy().returned : String(index + 1);
    });
    const message = String(copy()[notice]);
    if (status.textContent !== message) status.textContent = message;
    panel.dataset.phase = phase;
    rotateButton.disabled = selected === undefined || !active;
    undo.disabled = !bridge.placements.length || !active;
    go.disabled = phase === 'crossing';
    go.textContent = phase === 'rescued' ? copy().next : copy().go;
  }

  function select(piece: number, orientation = 0) {
    selected = piece;
    turns = orientation;
    origin = undefined;
    rejected = undefined;
    walkable = [];
    if (tutorial() && piece === 0 && turns === 0) origin = { x: 1, y: 1 };
    else if (difficulty === 'slow') {
      const end = bridge.route().cells.at(-1)!;
      origin = [...tiles.values()].map(tile => tile.cell).find(cell => {
        const preview = bridge.preview(piece, turns, cell);
        return preview.valid && preview.cells.some(({ x, y }) => Math.abs(x - end.x) + Math.abs(y - end.y) === 1);
      });
    }
    // Keep a preview on touch even before a child points at a new cell.
    origin ??= lastAnchor ?? [...tiles.values()].find(tile => bridge.tile(tile.cell) === '.')?.cell;
    notice = tutorial() && piece === 0 ? 'tutorial' : 'place';
    render();
  }

  function showPreview(cell: Cell) {
    if (phase !== 'building') return;
    lastAnchor = cell;
    if (selected === undefined || (origin && cellKey(origin) === cellKey(cell))) return;
    origin = cell;
    rejected = undefined;
    render();
  }

  function touchPlacement(cell: Cell): Cell {
    if (selected === undefined || !origin) return cell;
    const preview = bridge.preview(selected, turns, origin);
    // A tap on any part of the valid preview places the piece as shown.
    return preview.valid && preview.cells.some(part => cellKey(part) === cellKey(cell)) ? origin : cell;
  }

  function place(cell: Cell) {
    if (phase !== 'building') return;
    walkable = [];
    if (selected === undefined) {
      notice = 'choose';
    } else if (!bridge.place(selected, turns, cell)) {
      origin = undefined;
      rejected = cell;
      notice = 'blocked';
      if (!reducedMotion()) pieceButtons[selected].animate([
        { transform: 'translateX(0)' }, { transform: 'translateX(-5px)' },
        { transform: 'translateX(4px)' }, { transform: 'translateX(0)' },
      ], { duration: 200 });
    } else {
      selected = origin = rejected = undefined;
      notice = 'placed';
    }
    render();
  }

  function drawPuzzle() {
    tiles.clear();
    grid.replaceChildren();
    bridge.puzzle.rows.forEach((row, y) => [...row].forEach((tile, x) => {
      const cell = { x, y };
      const button = document.createElement('button');
      const marker = document.createElement('span');
      button.type = 'button';
      button.className = 'pet-cell';
      button.dataset.tile = tileNames[tile as keyof typeof tileNames];
      button.dataset.cell = cellKey(cell);
      marker.setAttribute('aria-hidden', 'true');
      if (tile === 'G') button.append(gardenArt());
      button.append(marker);
      let touchAnchor: Cell | undefined;
      button.addEventListener('pointermove', event => { if (event.pointerType !== 'touch') showPreview(cell); });
      button.addEventListener('pointerdown', event => {
        touchAnchor = event.pointerType === 'touch' ? touchPlacement(cell) : undefined;
        if (touchAnchor) showPreview(touchAnchor);
      });
      button.addEventListener('pointercancel', () => { touchAnchor = undefined; });
      button.addEventListener('focus', () => {
        if (!touchAnchor || button.matches(':focus-visible')) showPreview(cell);
      });
      button.onclick = event => {
        const anchor = event.detail > 0 ? touchAnchor ?? cell : cell;
        touchAnchor = undefined;
        place(anchor);
      };
      tiles.set(cellKey(cell), { cell, button, marker });
      grid.append(button);
    }));
    tray.replaceChildren();
    pieceButtons.length = 0;
    bridge.pieces.forEach((shape, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'pet-piece';
      button.setAttribute('aria-label', `${copy().piece} ${index + 1}`);
      button.innerHTML = '<span class="pet-piece-shape" aria-hidden="true"></span><span aria-hidden="true"></span>';
      const icon = button.firstElementChild!;
      const width = Math.max(...shape.map(cell => cell.x)) + 1;
      const height = Math.max(...shape.map(cell => cell.y)) + 1;
      const extent = Math.max(2, width, height);
      for (const { x, y } of shape) {
        const tile = document.createElement('i');
        tile.style.width = tile.style.height = `${100 / extent}%`;
        tile.style.left = `${(x + (extent - width) / 2) * 100 / extent}%`;
        tile.style.top = `${(y + (extent - height) / 2) * 100 / extent}%`;
        icon.append(tile);
      }
      button.onclick = () => select(index);
      pieceButtons.push(button);
      tray.append(button);
    });
    puzzleTitle.textContent = copy().rooftops[puzzleIndex] ?? copy().rescue(puzzleIndex + 1, levels.length);
    Object.assign(kitten.style, position(bridge.puzzle.start));
    Object.assign(hero.style, position(bridge.puzzle.finish, 0.15, -0.07));
    if (tutorial()) select(0);
    else render();
  }

  function newPuzzle(index: number) {
    puzzleIndex = index;
    bridge = new Bridge(levels[index], difficulty);
    phase = 'building';
    selected = origin = rejected = undefined;
    lastAnchor = undefined;
    walkable = [];
    notice = 'build';
    drawPuzzle();
  }

  function reducedMotion() {
    return matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.reduceMotion === 'true';
  }

  function finish() {
    if (phase !== 'crossing') return;
    Object.assign(kitten.style, position(bridge.puzzle.finish, -0.22, 0.12));
    phase = 'rescued';
    notice = 'saved';
    render();
    if (!panel.hidden) go.focus({ preventScroll: true });
  }

  back.onclick = onBack;
  mute.onclick = () => { sound.setMuted(!sound.muted); renderSound(); };
  rotateButton.onclick = () => {
    if (selected === undefined) return;
    turns = (turns + 1) % 4;
    origin ??= lastAnchor;
    rejected = undefined;
    render();
  };
  undo.onclick = () => {
    const last = bridge.undo();
    if (!last) return;
    select(last.piece, last.turns);
    origin = last.origin;
    notice = 'undone';
    render();
  };
  go.onclick = () => {
    if (phase === 'rescued') {
      newPuzzle((puzzleIndex + 1) % levels.length);
      pieceButtons[0].focus({ preventScroll: true });
      return;
    }
    if (phase !== 'building') return;
    const route = bridge.route();
    walkable = route.cells;
    if (!route.complete) {
      origin = rejected = undefined;
      notice = 'stop';
      render();
      return;
    }
    phase = 'crossing';
    render();
    void sound.play('purr');
    if (reducedMotion()) {
      finish();
      return;
    }
    const steps = route.cells.slice(0, -1).map(cell => position(cell));
    steps.push(position(bridge.puzzle.finish, -0.22, 0.12));
    crossing = kitten.animate(steps, {
      duration: Math.min(1500, 110 * (route.cells.length - 1)), easing: 'linear',
    });
    void crossing.finished.then(finish, () => undefined);
  };

  return {
    show(selectedLanguage: Language, speed: Speed, avatar: Avatar, form: Form) {
      const reset = !initialized || language !== selectedLanguage || difficulty !== speed;
      initialized = true;
      language = selectedLanguage;
      difficulty = speed;
      title.textContent = copy().title;
      back.textContent = `← ${copy().back}`;
      rotateButton.setAttribute('aria-label', copy().rotate);
      rotateButton.title = copy().rotate;
      undo.setAttribute('aria-label', copy().undo);
      undo.title = copy().undo;
      tray.setAttribute('aria-label', copy().tray);
      grid.setAttribute('aria-label', copy().board);
      renderSound();
      const avatarArt = portrait(avatar, form);
      avatarArt.dataset.avatar = avatar;
      hero.replaceChildren(avatarArt);
      if (reset) {
        levels = puzzlesFor(difficulty);
        newPuzzle(0);
      }
      panel.hidden = false;
      title.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    },
    hide() {
      panel.hidden = true;
      crossing?.cancel();
      finish();
    },
  };
}
