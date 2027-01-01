import type { Language } from '../locale';
import type { Avatar } from '../worlds';
import { paintWorld } from './art';
import { levels, requiredRescues } from './levels';
import { countRescues, powerSeconds, startLevel, step, stepSeconds, type Action, type Session } from './physics';
import { loadProgress, saveProgress } from './progress';
import { createLostWorldSound } from './sound';
import './lost-world.css';

const strings = {
  'en-GB': {
    games: 'Game selection', levels: 'Expedition map', pause: 'Pause', resume: 'Resume',
    mute: 'Mute effects', motion: 'Reduced motion', energy: 'Energon', robots: 'Robots', time: 'Time', power: 'Power', health: 'Health',
    none: 'Standard', charged: 'Charged', blaster: 'Blaster', shield: 'Shield', boost: 'High jump', flight: 'Flight',
    left: 'Move left', right: 'Move right', down: 'Crouch / fly down', up: 'Interact / climb / fly up', jump: 'Jump', shoot: 'Shoot',
    lesson: ['← → Move to a crystal', 'D Jump. Hold D to jump higher.', 'Find the robot, then press ↑ at the gate.'],
    shortLesson: ['Use ← → to reach a crystal', 'Tap Jump. Hold it to jump higher.', 'Find the robot and tap ↑ at the gate.'],
    gate: 'Robot safe! Follow the trail to find the rest of the team.',
    controls: '← → Move · ↓ Crouch · ↑ Interact / Climb · D Jump · S Pulse',
    rescue: 'Find the remaining robots to open the gate.', switch: 'Find the switch to power the gate.',
    guardian: 'Bring the team together and I’ll let you through!', checkpoint: 'Checkpoint reached!', secret: 'Hidden chamber discovered!',
    recover: 'Try again from here!', fuel: 'Fuel low. Find a place to land!',
    secure: 'Rescue complete!', timeout: 'Time’s up! Ready for another try?', victory: 'Everyone made it home!',
    retry: 'Retry', next: 'Next level', crystals: 'Crystals', secrets: 'Hidden chambers', locked: 'Locked',
    launch: 'All robots aboard. Gateway open!', objective: 'An alien signal disabled our expedition. Rescue the stranded robots, collect Energon and restore the gateway to bring everyone home.',
  },
  'sv-SE': {
    games: 'Spelval', levels: 'Expeditionskarta', pause: 'Pausa', resume: 'Fortsätt',
    mute: 'Stäng av ljudeffekter', motion: 'Minskad rörelse', energy: 'Energon', robots: 'Robotar', time: 'Tid', power: 'Kraft', health: 'Hälsa',
    none: 'Standard', charged: 'Laddad', blaster: 'Pulsvapen', shield: 'Sköld', boost: 'Höghopp', flight: 'Flygning',
    left: 'Gå åt vänster', right: 'Gå åt höger', down: 'Huka / flyg ned', up: 'Interagera / klättra / flyg upp', jump: 'Hoppa', shoot: 'Skjut',
    lesson: ['← → Gå fram till en kristall', 'D Hoppa. Håll inne D för att hoppa högre.', 'Hitta roboten och tryck ↑ vid porten.'],
    shortLesson: ['Använd ← → för att nå en kristall', 'Tryck på Hoppa. Håll inne för att hoppa högre.', 'Hitta roboten och tryck ↑ vid porten.'],
    gate: 'Roboten är räddad! Följ spåret för att hitta resten av laget.',
    controls: '← → Gå · ↓ Huka · ↑ Interagera / Klättra · D Hoppa · S Puls',
    rescue: 'Hitta de återstående robotarna för att öppna porten.', switch: 'Hitta brytaren som startar porten.',
    guardian: 'Samla laget så släpper jag förbi dig!', checkpoint: 'Kontrollpunkt nådd!', secret: 'Hemlig kammare upptäckt!',
    recover: 'Försök igen härifrån!', fuel: 'Lite bränsle kvar. Hitta en plats att landa!',
    secure: 'Räddningen lyckades!', timeout: 'Tiden är slut! Redo för ett nytt försök?', victory: 'Alla kom hem!',
    retry: 'Försök igen', next: 'Nästa nivå', crystals: 'Kristaller', secrets: 'Hemliga kammare', locked: 'Låst',
    launch: 'Alla robotar ombord. Porten är öppen!', objective: 'En främmande signal slog ut expeditionen. Rädda de strandsatta robotarna, samla Energon och starta porten så att alla kan komma hem.',
  },
};

const keys: Record<string, Action | undefined> = {
  ArrowLeft: 'left', ArrowRight: 'right', ArrowDown: 'down', ArrowUp: 'up', KeyD: 'jump', KeyS: 'shoot',
};
const fieldNotes = [
  ['Follow the expedition’s Energon trail through the wreckage.', 'Följ expeditionens Energonspår genom vrakdelarna.'],
  ['The crystals light up where the expedition passed.', 'Kristallerna lyser där expeditionen gick.'],
  ['The cargo lifts still work. Wait for the platform to come back.', 'Lastliftarna fungerar. Vänta tills plattformen kommer tillbaka.'],
  ['Watch for a light before a guard fires. You can jump over its pulse.', 'Se efter ljuset innan vakten skjuter. Du kan hoppa över pulsen.'],
  ['The old weather crew left sheltered landing pads.', 'Den gamla vädergruppen lämnade skyddade landningsplatser.'],
  ['When a ram lowers its head, get ready to jump.', 'När en stångare sänker huvudet är det dags att hoppa.'],
  ['A violet tether shields an ally. Aim for the lantern robot.', 'En violett länk skyddar en fiende. Sikta på lyktroboten.'],
  ['Watch the kite’s dotted line, then step out of its shot.', 'Se drönarens prickade linje och kliv undan innan skottet.'],
  ['The weather team marked safe landing spots with green flags.', 'Vädergruppen märkte säkra landningsplatser med gröna flaggor.'],
  ['A raised shield blocks pulses. Look for another way past.', 'En uppfälld sköld stoppar pulser. Leta efter en annan väg förbi.'],
  ['The launch crew left one last trail to the gateway.', 'Uppskjutningslaget lämnade ett sista spår till porten.'],
];

export function createLostWorldView(root: HTMLElement, back: () => void, effects: () => number) {
  root.innerHTML = `
    <header class="lw-top">
      <button type="button" class="lw-back"></button>
      <div class="lw-heading"><small>CYBERTRON / LOST WORLD</small><h1 id="lost-world-title" tabindex="-1"></h1></div>
      <button type="button" class="lw-map-button"></button>
      <button type="button" class="lw-pause"></button>
    </header>
    <div class="lw-hud" hidden>
      <div><span class="lw-energy-label"></span><meter class="lw-energy" min="0" max="7"></meter></div>
      <div><span class="lw-health-label"></span><strong class="lw-health"></strong></div>
      <div><span class="lw-rescue-label"></span><strong class="lw-rescues"></strong></div>
      <div><span class="lw-time-label"></span><strong class="lw-clock"></strong></div>
      <div><span class="lw-power-label"></span><strong class="lw-power"></strong><progress class="lw-fuel" max="1" hidden></progress></div>
    </div>
    <div class="lw-stage">
      <canvas class="lw-canvas" tabindex="0"></canvas>
      <div class="lw-district" hidden></div>
      <div class="lw-hint" hidden></div>
      <div class="lw-feedback" role="status" hidden></div>
      <div class="lw-panel" hidden></div>
    </div>
    <div class="lw-controls" hidden></div>
    <footer><span class="lw-keys"></span>
      <label><input class="lw-mute" type="checkbox"><span></span></label>
      <label><input class="lw-motion" type="checkbox"><span></span></label>
    </footer>`;
  const find = <T extends HTMLElement = HTMLElement>(query: string) => root.querySelector<T>(query)!;
  const canvas = find<HTMLCanvasElement>('.lw-canvas');
  const paint = canvas.getContext('2d')!;
  const stage = find('.lw-stage');
  const title = find('#lost-world-title');
  const panel = find('.lw-panel');
  const hud = find('.lw-hud');
  const hint = find('.lw-hint');
  const district = find('.lw-district');
  const notice = find('.lw-feedback');
  const touch = find('.lw-controls');
  const mute = find<HTMLInputElement>('.lw-mute');
  const motion = find<HTMLInputElement>('.lw-motion');
  const pause = find<HTMLButtonElement>('.lw-pause');
  const map = find<HTMLButtonElement>('.lw-map-button');
  const sound = createLostWorldSound();
  const keyboard = new Set<Action>();
  const pending = new Set<Action>();
  const pointers = new Map<number, Action>();
  const camera = { x: 0, y: 0 };
  const storage = {
    getItem: (key: string) => localStorage.getItem(key),
    setItem: (key: string, value: string) => localStorage.setItem(key, value),
  };
  const progress = loadProgress(storage);
  const touchDevice = matchMedia('(pointer: coarse)');
  let copy = strings['en-GB'];
  let languageIndex: 0 | 1 = 0;
  let avatar: Avatar = 'repair';
  let game: Session = startLevel(levels[0]);
  let screen: 'map' | 'level' | 'ending' | 'result' = 'map';
  let paused = false;
  let ending = 0;
  let frame = 0;
  let last = 0;
  let debt = 0;

  function clearInput() {
    keyboard.clear();
    pending.clear();
    pointers.clear();
  }

  function button(label: string, click: () => void) {
    const control = document.createElement('button');
    control.type = 'button';
    control.textContent = label;
    control.onclick = click;
    return control;
  }

  function present(heading: string, ...content: HTMLElement[]) {
    const h = document.createElement('h2');
    h.textContent = heading;
    panel.replaceChildren(h, ...content);
    panel.hidden = false;
    panel.querySelector<HTMLElement>('button:not(:disabled)')?.focus({ preventScroll: true });
  }

  function setTitle(value: string) {
    title.textContent = value;
  }

  function showMap() {
    screen = 'map';
    ending = 0;
    paused = false;
    clearInput();
    hud.hidden = touch.hidden = pause.hidden = map.hidden = hint.hidden = notice.hidden = true;
    district.hidden = true;
    setTitle(copy.levels);
    const list = document.createElement('div');
    list.className = 'lw-levels';
    levels.forEach((level, index) => {
      const locked = index > progress.completed;
      const item = button(`${index + 1}. ${level.name[languageIndex]}${index < progress.completed ? ' ✓' : ''}`, () => start(index));
      item.disabled = locked;
      if (locked) item.title = copy.locked;
      list.append(item);
    });
    const text = document.createElement('p');
    text.textContent = copy.objective;
    present(copy.levels, text, list);
    list.children[Math.min(progress.completed, levels.length - 1)].scrollIntoView({ block: 'nearest' });
  }

  function start(index: number) {
    screen = 'level';
    ending = 0;
    paused = false;
    clearInput();
    sound.unlock();
    debt = 0;
    game = startLevel(levels[index]);
    camera.x = 0;
    camera.y = 0;
    hud.hidden = pause.hidden = map.hidden = false;
    panel.hidden = true;
    touch.hidden = false;
    notice.hidden = true;
    pause.textContent = copy.pause;
    setTitle(`${index + 1}. ${game.level.name[languageIndex]}`);
    canvas.focus({ preventScroll: true });
    updateHud();
  }

  function togglePause() {
    if (screen !== 'level') return;
    paused = !paused;
    debt = 0;
    clearInput();
    pause.textContent = paused ? copy.resume : copy.pause;
    if (paused) present(copy.pause, button(copy.resume, togglePause), button(copy.levels, showMap));
    else {
      panel.hidden = true;
      canvas.focus({ preventScroll: true });
    }
  }

  function result() {
    const index = levels.indexOf(game.level);
    const won = game.status === 'complete';
    const final = index === levels.length - 1 && won;
    screen = 'result';
    touch.hidden = pause.hidden = hint.hidden = notice.hidden = true;
    const metrics = document.createElement('p');
    const crystals = game.level.entities.filter(item => item.kind === 'gem' && game.carried.has(item.id)).length;
    metrics.textContent = `${copy.robots} ${game.rescued.size} · ${copy.crystals} ${crystals} · ${copy.secrets} ${game.secrets.size} · ${copy.time} ${clock(game.time)}`;
    const buttons = [button(copy.retry, () => start(index))];
    if (won && !final) buttons.unshift(button(copy.next, () => start(index + 1)));
    if (final) buttons.unshift(button(copy.levels, showMap));
    present(final ? copy.victory : won ? copy.secure : copy.timeout, metrics, ...buttons);
  }

  function clock(time: number) {
    const s = Math.ceil(time);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }
  function updateHud() {
    const energy = find<HTMLMeterElement>('.lw-energy');
    energy.value = game.energy;
    function update(selector: string, value: string) {
      const element = find(selector);
      if (element.textContent !== value) element.textContent = value;
    }
    update('.lw-clock', clock(game.time));
    update('.lw-health', '♥'.repeat(game.robot.hearts) + '♡'.repeat(2 - game.robot.hearts));
    update('.lw-rescues', `${countRescues(game)}/${requiredRescues(game.level).length}`);
    update('.lw-power', game.power ? copy[game.power] : game.energy >= 4 ? copy.charged : copy.none);
    const fuel = find<HTMLProgressElement>('.lw-fuel');
    fuel.hidden = !game.power;
    fuel.value = game.power ? game.charge / powerSeconds[game.power] : 0;
    fuel.setAttribute('aria-label', copy.power);
    const lesson = game.level === levels[0] && game.elapsed < 25;
    const area = game.level.areas?.find(area => game.robot.x >= area.x && game.robot.x < area.end);
    district.hidden = !area;
    if (area) update('.lw-district', area.title[languageIndex]);
    const fieldNote = area && area === game.level.areas?.[0] && game.robot.x < area.x + 185 ?
      fieldNotes[levels.indexOf(game.level)][languageIndex] : undefined;
    hint.hidden = screen !== 'level' || paused || (!fieldNote && (!!area || !lesson && game.elapsed > 6));
    if (!hint.hidden) {
      const tutorial = touchDevice.matches ? copy.shortLesson : copy.lesson;
      const instruction = game.rescued.size > 0 ? copy.gate : tutorial[game.energy === 0 ? 0 : game.visited.has('jump') ? 2 : 1];
      update('.lw-hint', fieldNote ?? (lesson ? instruction : game.level.briefing[languageIndex]));
    }
    const message = game.power === 'flight' && game.charge < 2.4 ? copy.fuel :
      game.feedback > 0 && game.message ? copy[game.message] : '';
    notice.hidden = !message || screen !== 'level' || paused;
    if (message && notice.textContent !== message) notice.textContent = message;
  }

  function keyDown(event: KeyboardEvent) {
    if (root.hidden || screen !== 'level') return;
    if (event.code === 'Escape' && !event.repeat) {
      event.preventDefault();
      togglePause();
      return;
    }
    const action = keys[event.code];
    if (!action || paused || event.target !== canvas || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    sound.unlock();
    keyboard.add(action);
    if (!event.repeat) pending.add(action);
  }
  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', event => { const action = keys[event.code]; if (action) keyboard.delete(action); });
  window.addEventListener('blur', clearInput);
  canvas.addEventListener('blur', () => { keyboard.clear(); pending.clear(); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && !root.hidden && screen === 'level' && !paused) togglePause();
  });
  const controlGlyph = { left: '←', down: '↓', up: '↑', right: '→', jump: 'D', shoot: 'S' };
  const touchActions: Action[] = ['left', 'down', 'up', 'right', 'jump', 'shoot'];
  const actionButtons = touchActions.map(action => {
    const control = button(controlGlyph[action], () => {});
    control.dataset.action = action;
    control.onpointerdown = event => {
      if (screen !== 'level' || paused) return;
      event.preventDefault();
      canvas.focus({ preventScroll: true });
      sound.unlock();
      pointers.set(event.pointerId, action);
      pending.add(action);
      control.setPointerCapture(event.pointerId);
    };
    control.onpointerup = control.onpointercancel = control.onlostpointercapture =
      event => { pointers.delete(event.pointerId); };
    touch.append(control);
    return control;
  });
  const settings = () => {
    progress.muted = mute.checked;
    progress.reduced = motion.checked;
    sound.volume(progress.muted ? 0 : effects() / 100);
    saveProgress(storage, progress);
  };
  mute.onchange = motion.onchange = settings;
  find<HTMLButtonElement>('.lw-back').onclick = back;
  pause.onclick = togglePause;
  map.onclick = showMap;

  function draw(now: number) {
    const delta = Math.max(0, Math.min(0.1, (now - last) / 1000));
    last = now;
    const reduced = motion.checked;
    const size = stage.getBoundingClientRect();
    if (screen === 'level' && !paused) {
      debt += delta;
      while (debt >= stepSeconds) {
        const interactive = game.downtime <= 0;
        step(game, new Set([...keyboard, ...pointers.values(), ...pending]));
        if (interactive) pending.clear();
        debt -= stepSeconds;
      }
      sound.volume(progress.muted ? 0 : effects() / 100);
      for (const cue of game.cues.splice(0)) if (!progress.muted) sound.play(cue);
      if (game.status === 'timeout') result();
      else if (game.status === 'complete') {
        const index = levels.indexOf(game.level);
        progress.completed = Math.max(progress.completed, index + 1);
        saveProgress(storage, progress);
        screen = 'ending';
        ending = 0.01;
        pause.hidden = touch.hidden = hint.hidden = true;
        notice.textContent = index === levels.length - 1 ? copy.launch : copy.secure;
        notice.hidden = false;
      } else updateHud();
    } else if (screen === 'ending') {
      ending += delta;
      const final = game.level === levels.at(-1);
      if (ending > (final ? reduced ? 1.25 : 3.6 : 0.65)) result();
    }
    const scale = Math.max(size.height / 290, size.width / 1050, 0.8);
    const w = Math.max(100, Math.round(size.width / scale));
    const h = Math.max(100, Math.round(size.height / scale));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const x = Math.max(0, Math.min(game.level.width - w, game.robot.x - w * 0.39));
    const y = Math.max(0, Math.min(500 - h, game.robot.y - h * 0.7));
    const ease = reduced ? 1 : Math.min(1, delta * 9);
    camera.x += (x - camera.x) * ease;
    camera.y += (y - camera.y) * ease;
    paintWorld(paint, game, avatar, camera, reduced, ending);
    if (import.meta.env.DEV) {
      canvas.dataset.state = JSON.stringify({
        distance: game.distance,
        level: game.level.id, x: game.robot.x, y: game.robot.y, vx: game.robot.vx, vy: game.robot.vy,
        floor: !!game.robot.floor, timer: game.time, elapsed: game.elapsed, status: game.status, enabled: !paused,
        energy: game.energy, power: game.power, form: game.robot.form, charge: game.charge,
        hearts: game.robot.hearts, hurt: game.robot.hurt, hostile: game.hostile.length,
        stuns: game.stuns, warnings: game.warnings, shotsFired: game.shotsFired,
        squadPeak: game.squadPeak, squadShots: game.squadShots, rushes: game.rushes, relayBlocks: game.relayBlocks,
        rescues: [...game.rescued.keys()], secrets: [...game.secrets], carried: [...game.carried],
        disabled: [...game.disabled].filter(([, until]) => until > game.elapsed).map(([id]) => id),
        checkpoint: game.checkpoint, recoveries: game.recoveries, downtime: game.downtime,
        avatar, frameMs: delta * 1000,
      });
    }
    frame = requestAnimationFrame(draw);
  }

  return {
    show(language: Language, hero: Avatar) {
      root.hidden = false;
      avatar = hero;
      copy = strings[language];
      languageIndex = language === 'sv-SE' ? 1 : 0;
      find('.lw-back').textContent = '‹ ' + copy.games;
      map.textContent = copy.levels;
      find('.lw-energy-label').textContent = copy.energy;
      find('.lw-health-label').textContent = copy.health;
      find('.lw-rescue-label').textContent = copy.robots;
      find('.lw-time-label').textContent = copy.time;
      find('.lw-power-label').textContent = copy.power;
      find('.lw-keys').textContent = copy.controls;
      find('.lw-mute + span').textContent = copy.mute;
      find('.lw-motion + span').textContent = copy.motion;
      mute.checked = progress.muted;
      motion.checked = progress.reduced || matchMedia('(prefers-reduced-motion: reduce)').matches;
      actionButtons.forEach((item, index) => {
        const action = touchActions[index];
        item.setAttribute('aria-label', copy[action]);
        if (action === 'jump' || action === 'shoot') item.textContent = copy[action];
      });
      canvas.setAttribute('aria-label', copy.controls);
      showMap();
      last = performance.now();
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(draw);
    },
    hide() {
      cancelAnimationFrame(frame);
      clearInput();
      sound.volume(0);
      root.hidden = true;
    },
  };
}
