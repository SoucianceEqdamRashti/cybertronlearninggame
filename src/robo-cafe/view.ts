import { gamePickerCopy } from '../game-cards';
import { locales, type Language } from '../locale';
import type { Speed } from '../movement';
import { welcomeCopy } from '../onboarding';
import { portrait } from '../sprite-art';
import type { Avatar, Form } from '../worlds';
import { cafeArt, customerArt, guestChefArt } from './art';
import { cafeCopy } from './copy';
import { applyCafeProgress, loadCafeProgress, updateCafeProgress, type CafeProgressChange } from './progress';
import { recipes, type Ingredient, type Station, type StorageArea } from './recipes';
import { CafeShift, celebrationMs, patienceBand, shiftSize, type CafeResult, type Order } from './shift';
import { createCafeSound, type CafeSound } from './sound';
import './cafe.css';

const stations = ['chop', 'grill', 'assemble', 'oven', 'mix'] as const;
const decorations = [2, 6];
const customers = ['Pip', 'Bolt', 'Zig', 'Mira', 'Io', 'Tink', 'Kiko', 'Nox'];

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', label = '') {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = label;
  return node;
}

function control(key: string, label: string, action: () => void) {
  const button = element('button', '', label);
  button.type = 'button';
  button.dataset.control = key;
  button.onclick = action;
  return button;
}

function meter(label: string, className: string) {
  const bar = element('progress', className);
  bar.max = 100;
  bar.value = 0;
  bar.setAttribute('aria-label', label);
  return bar;
}

export function createCafeView(root: HTMLElement, back: () => void, effectsVolume: () => number,
  clock: Pick<Performance, 'now'> = performance) {
  let language: Language = 'en-GB';
  let text = cafeCopy(language);
  let speed: Speed;
  let shift: CafeShift;
  let progress = loadCafeProgress({ getItem: key => localStorage.getItem(key) });
  let saveRevision = 0;
  const sound = createCafeSound();
  let active = false;
  let tutorial = false;
  let timer: number | undefined;
  let lastFrame = 0;
  let feedback = '';
  let lastAction = '';
  let lastEffect = '';
  const unlocks: { threshold: number; label: () => string }[] = [
    ...decorations.map((threshold, index) => ({ threshold, label: () => text.decor[index] })),
    ...Object.entries(recipes).filter(([, recipe]) => recipe.unlock > 0)
      .map(([id, recipe]) => ({ threshold: recipe.unlock, label: () => text.words[id as keyof typeof recipes] })),
  ].sort((a, b) => a.threshold - b.threshold);

  const top = element('header', 'cafe-top');
  const orders = element('section', 'cafe-orders');
  const tickets = element('div', 'cafe-tickets');
  const seats = element('nav', 'cafe-seats');
  const kitchen = element('section', 'cafe-kitchen');
  const workbench = element('div', 'cafe-workbench');
  const shelves = element('div', 'cafe-shelves');
  const message = element('p', 'cafe-message');
  const collection = element('div', 'cafe-collection');
  const overlay = element('dialog', 'cafe-modal');
  overlay.setAttribute('aria-labelledby', 'cafe-dialog-title');
  message.setAttribute('role', 'status');
  const surface = element('div', 'cafe-surface');
  surface.append(orders, kitchen);
  root.append(top, surface, overlay);

  const wallets = element('strong', 'cafe-wallet');
  const tally = element('span', 'cafe-tally');
  const pause = control('pause', '', () => showHelpOrPause('pause'));
  const mute = control('mute', '', () => {
    persist({ muted: !progress.muted });
    updateVolume();
    mute.setAttribute('aria-pressed', String(!progress.muted));
    if (!progress.muted) void sound.play('pick');
  });

  function persist(change: CafeProgressChange) {
    progress = applyCafeProgress(progress, change);
    const revision = ++saveRevision;
    void updateCafeProgress(change).then(saved => {
      if (!saved || revision !== saveRevision) return;
      progress = saved;
      if (!active) return;
      updateRewards();
      updateVolume();
      mute.setAttribute('aria-pressed', String(!progress.muted));
    });
  }

  function updateVolume() {
    sound.volume(active && !progress.muted && !shift.paused && !shift.background ? effectsVolume() / 100 : 0);
  }

  function dismissTutorial() {
    advance();
    tutorial = false;
    persist({ tutorialDone: true });
  }

  function handle(result: CafeResult, key: string, effect?: CafeSound) {
    if (result === 'blocked') return;
    feedback = result in text.feedback ? text.feedback[result as keyof typeof text.feedback] : '';
    lastAction = key;
    lastEffect = feedback ? 'hint' : effect ?? 'pick';
    void sound.play(feedback ? 'hint' : effect ?? 'pick');
    render();
  }

  function act(action: () => CafeResult, key: string, effect?: CafeSound) {
    const intendedOrder = shift.selected;
    return () => {
      advance();
      if (shift.selected !== intendedOrder) return;
      handle(action(), key, effect);
    };
  }

  function serve(id: number) {
    advance();
    if (!shift.orders.some(order => order.id === id && order.state === 'active')) return;
    const before = shift.cubes;
    const result = shift.serve(id);
    if (result === 'served') {
      persist({ cubesEarned: shift.cubes - before, tutorialDone: tutorial ? true : undefined });
      tutorial = false;
    }
    handle(result, `serve-${id}`, 'serve');
    if (result === 'served') {
      say(message, text.great);
      revealTicket(id);
      tickets.querySelector<HTMLButtonElement>(`[data-control="order-${shift.selected}"]`)?.focus({ preventScroll: true });
    }
  }

  function nextControl(): string | undefined {
    if (shift.tray !== undefined) return `serve-${shift.tray}`;
    const order = shift.selectedOrder;
    if (!order || order.state !== 'active') return;
    if (shift.ready(order)) return 'pass';
    const missing = (Object.keys(order.needs) as Ingredient[]).find(item => (order.needs[item] ?? 0) > (order.picked[item] ?? 0));
    const workable = order.steps.find(step => shift.canStart(order, step) && shift.stationJobs(step.station).length < shift.level.stationSlots);
    const full = tutorial || shift.level.guidance === 'full';
    if (full && missing) return `pick-${missing}`;
    if (workable && (full || shift.level.guidance === 'gentle')) return workable.station;
  }

  function say(node: HTMLElement, value: string) {
    if (node.textContent !== value) node.textContent = value;
  }

  function ticket(order: Order, next?: string) {
    const served = order.state === 'served';
    const selected = order.id === shift.selected;
    const name = customers[order.id % customers.length];
    const card = element('article', 'cafe-ticket');
    card.dataset.order = String(order.id);
    card.dataset.selected = String(selected);
    card.dataset.served = String(served);
    card.dataset.state = order.state;
    card.setAttribute('aria-label', `${text.orderFor} ${name}`);

    const select = control(`order-${order.id}`, '', () => {
      chooseTicket(order.id);
    });
    select.className = 'cafe-ticket-head';
    select.disabled = order.state !== 'active';
    select.setAttribute('aria-label', `${text.seat} ${order.seat + 1}, ${name}: ${text.words[order.recipe]}`);
    select.setAttribute('aria-pressed', String(selected));
    select.append(customerArt(order.id, served));
    const heading = element('span', 'cafe-ticket-heading');
    heading.append(element('span', 'cafe-seat', `${text.seat} ${order.seat + 1} · ${name}`));
    heading.append(element('strong', 'cafe-dish-name', text.words[order.recipe]));
    select.append(heading, cafeArt(order.recipe));
    if (order.drink) {
      const drink = cafeArt('juice');
      drink.alt = text.words.juice;
      drink.classList.add('cafe-drink');
      select.append(drink);
    }
    const items = element('ul', 'cafe-ticket-items');
    for (const [item, needed] of Object.entries(order.needs) as [Ingredient, number][]) {
      const count = order.picked[item] ?? 0;
      const itemRow = element('li', '', '');
      const image = cafeArt(item);
      const label = element('span', '', text.words[item]);
      const quantity = element('b', '', `${count}/${needed}`);
      const portion = element('div', 'cafe-portion');
      itemRow.dataset.item = item;
      itemRow.dataset.done = String(count === needed);
      portion.append(image, quantity);
      itemRow.append(portion, label);
      items.append(itemRow);
    }

    const steps = element('ol', 'cafe-ticket-steps');
    for (const step of order.steps) {
      const task = element('li');
      task.dataset.step = step.id;
      const remaining = order.jobs[step.id];
      task.dataset.status = remaining === 0 ? 'done' : remaining > 0 ? 'working' : 'todo';
      task.title = text.words[step.station];
      task.append(cafeArt(step.station), element('span', '', text.words[step.station]));
      if (remaining === 0) task.append(element('b', '', '✓'));
      steps.append(task);
    }

    const bottom = element('div', 'cafe-ticket-bottom');
    if (served) {
      const delivery = element('span', 'cafe-delivery');
      delivery.append(cafeArt(order.recipe));
      if (order.drink) delivery.append(cafeArt('juice'));
      bottom.append(meter(text.energy, 'cafe-energy'), delivery, element('strong', 'cafe-served', `✦ ${text.great}`));
    } else if (order.state === 'left') {
      const goodbye = element('strong', 'cafe-goodbye', text.goodbye);
      goodbye.setAttribute('role', 'status');
      bottom.append(goodbye);
    } else {
      const timer = element('div', 'cafe-patience');
      const clockIcon = element('span', 'cafe-clock', '◷');
      clockIcon.setAttribute('aria-hidden', 'true');
      const seconds = element('strong', 'cafe-seconds');
      seconds.setAttribute('aria-hidden', 'true');
      timer.append(clockIcon, meter(text.patience, 'cafe-countdown'), seconds);
      bottom.append(timer);
      if (shift.tray !== undefined) {
        const button = control(`serve-${order.id}`, `${text.serve} ${order.seat + 1}`, () => serve(order.id));
        button.dataset.guide = String(next === button.dataset.control);
        bottom.append(button);
      } else if (shift.ready(order)) {
        bottom.append(element('strong', 'cafe-ready', `✓ ${text.ready}`));
      } else if (!order.remaining) {
        bottom.append(element('span', 'cafe-bonus-ended', text.bonusEnded));
      }
    }
    card.append(select, items, steps, bottom);
    return card;
  }

  function buildStation(station: Station, next?: string) {
    const jobs = shift.stationJobs(station);
    const card = element('div', 'cafe-station');
    card.dataset.running = String(jobs.length > 0);
    card.dataset.station = station;
    const button = control(station, '', act(() => shift.start(station), station,
      station === 'grill' || station === 'oven' ? 'sizzle' : station === 'chop' ? 'chop' : 'pick'));
    button.append(cafeArt(station), element('span', '', text.words[station]));
    button.dataset.guide = String(next === station);
    const jobsPanel = element('div', 'cafe-jobs');
    if (jobs.length) {
      for (const { order, step } of jobs) {
        const job = element('div', 'cafe-job');
        job.dataset.job = `${order.id}-${step.id}`;
        job.append(element('b', '', String(order.seat + 1)), meter(`${text.cooking} · ${text.seat} ${order.seat + 1}`, 'cafe-cooking'));
        jobsPanel.append(job);
      }
    } else {
      jobsPanel.append(element('i'), element('i'));
    }
    card.append(button, jobsPanel);
    return card;
  }

  function buildPass(next?: string) {
    const card = element('div', 'cafe-station cafe-pass');
    const carrying = shift.tray !== undefined;
    const order = shift.selectedOrder;
    const liftTray = act(() => shift.liftTray(), 'pass');
    const button = control('pass', '', () => {
      liftTray();
      if (shift.tray === undefined) return;
      revealTicket(shift.tray);
      tickets.querySelector<HTMLButtonElement>(`[data-control="serve-${shift.tray}"]`)?.focus({ preventScroll: true });
    });
    const platter = element('span', 'cafe-platter');
    const plated = order && shift.ready(order);
    platter.append(cafeArt(plated ? order.recipe : 'pass'));
    if (plated && order.drink) platter.append(cafeArt('juice'));
    button.append(platter, element('span', '', carrying ? text.cancelTray : text.words.pass));
    button.dataset.guide = String(next === 'pass');
    const belt = element('div', 'cafe-belt', carrying && order ? `${text.seat} ${order.seat + 1}` : '');
    if (carrying) belt.dataset.carrying = 'true';
    card.append(button, belt);
    return card;
  }

  function shelf(storage: StorageArea, next?: string) {
    const section = element('section', 'cafe-shelf');
    const label = element('h3', '', text.words[storage]);
    label.prepend(cafeArt(storage));
    const buttons = element('div', 'cafe-ingredients');
    for (const item of shift.stock(storage)) {
      const button = control(`pick-${item}`, '', act(() => shift.pick(item), `pick-${item}`));
      button.append(cafeArt(item), element('span', '', text.words[item]));
      button.dataset.guide = String(next === button.dataset.control);
      buttons.append(button);
    }
    section.append(label, buttons);
    return section;
  }

  function updateBars() {
    for (const order of shift.orders) {
      const card = tickets.querySelector(`[data-order="${order.id}"]`);
      const energy = card?.querySelector<HTMLProgressElement>('.cafe-energy');
      if (energy) energy.value = Math.min(100, 14 + order.departureAge / celebrationMs * 125);
      const countdown = card?.querySelector<HTMLProgressElement>('.cafe-countdown');
      if (countdown) {
        countdown.value = order.remaining / order.patienceMs * 100;
        const timer = countdown.parentElement!;
        timer.dataset.band = patienceBand(order);
        const seconds = Math.ceil(order.remaining / 1000);
        const label = timer.querySelector<HTMLElement>('.cafe-seconds')!;
        const display = `${seconds}s`;
        if (label.textContent !== display) {
          say(label, display);
          countdown.setAttribute('aria-valuetext', `${seconds} ${text.seconds}`);
        }
      }
      for (const step of order.steps) {
        const bar = workbench.querySelector<HTMLProgressElement>(`[data-job="${order.id}-${step.id}"] progress`);
        if (bar) bar.value = 100 * (1 - order.jobs[step.id] / step.duration);
      }
    }
  }

  function revealTicket(id: number) {
    const card = tickets.querySelector<HTMLElement>(`[data-order="${id}"]`);
    if (!card) return;
    const bounds = card.getBoundingClientRect();
    const track = tickets.getBoundingClientRect();
    if (bounds.left < track.left || bounds.right > track.right) tickets.scrollLeft += bounds.left - track.left - 3;
  }

  function chooseTicket(id: number) {
    advance();
    if (shift.tray === undefined) {
      shift.select(id);
      feedback = lastAction = '';
      render();
    }
    revealTicket(id);
  }

  function updateRewards() {
    wallets.replaceChildren(cafeArt('cube'), String(progress.cubes));
    wallets.setAttribute('aria-label', `${text.words.cube}: ${progress.cubes}`);
    root.dataset.moon = String(progress.meals >= decorations[0]);
    root.dataset.star = String(progress.meals >= decorations[1]);
    const next = unlocks.find(unlock => unlock.threshold > progress.meals);
    say(collection, next ? `${text.nextUnlock} ${next.threshold} · ${next.label()}` : text.allUnlocked);
  }

  function render(revealOrder = false) {
    const focused = document.activeElement instanceof HTMLElement ? document.activeElement.dataset.control : undefined;
    const scroll = tickets.scrollLeft;
    const next = nextControl();
    tickets.replaceChildren(...shift.orders.map(order => ticket(order, next)));
    tickets.scrollLeft = scroll;
    if (revealOrder || (shift.orders[0]?.id === shift.selected && scroll === 0)) revealTicket(shift.selected);
    seats.hidden = shift.orders.length < 2;
    seats.replaceChildren(...shift.orders.map(order => {
      const button = control(`seat-${order.id}`, String(order.seat + 1), () => chooseTicket(order.id));
      button.disabled = order.state !== 'active';
      button.setAttribute('aria-label', `${text.seat} ${order.seat + 1}`);
      button.setAttribute('aria-pressed', String(order.id === shift.selected));
      return button;
    }));
    root.dataset.tutorial = String(tutorial);
    say(message, feedback);
    tally.textContent = `${text.meals} ${shift.meals}/${shiftSize}`;
    updateRewards();
    workbench.replaceChildren(...stations.filter(station => station !== 'mix' || shift.level.drinks)
      .map(station => buildStation(station, next)), buildPass(next));
    shelves.replaceChildren(shelf('fridge', next), shelf('pantry', next));
    if (lastAction) {
      const target = surface.querySelector<HTMLElement>(`[data-control="${lastAction}"]`);
      if (target) {
        target.dataset.effect = lastEffect;
        target.addEventListener('animationend', () => delete target.dataset.effect, { once: true });
      }
      lastAction = '';
    }
    const skip = orders.querySelector<HTMLButtonElement>('[data-control="skip"]');
    if (skip) skip.hidden = !tutorial;
    updateBars();
    if (focused && !overlay.open && document.activeElement === document.body) {
      root.querySelector<HTMLElement>(`[data-control="${focused}"]`)?.focus({ preventScroll: true });
    }
    if (shift.complete && !overlay.open) openDialog('summary');
  }

  function advance() {
    const now = clock.now();
    const elapsed = now - lastFrame;
    lastFrame = now;
    const hadJobs = shift.orders.some(order => Object.values(order.jobs).some(remaining => remaining > 0));
    const readyBefore = shift.orders.filter(order => shift.ready(order)).length;
    const warnable = shift.orders.filter(order => order.state === 'active' && patienceBand(order) !== 'low');
    const changed = shift.tick(elapsed, tutorial);
    if (warnable.some(order => order.state === 'active' && patienceBand(order) === 'low')) void sound.play('low');
    if (changed) {
      if (hadJobs && shift.orders.filter(order => shift.ready(order)).length > readyBefore) void sound.play('ready');
      render(true);
    } else if (!shift.paused && !shift.background) updateBars();
  }

  function start() {
    shift = new CafeShift(speed, progress.meals);
    shift.background = document.hidden || !document.hasFocus();
    root.dataset.paused = String(shift.background);
    tutorial = !progress.tutorialDone;
    feedback = lastAction = '';
    tickets.scrollLeft = 0;
    updateVolume();
    render(true);
    lastFrame = clock.now();
  }

  function showHelpOrPause(mode: 'pause' | 'help') {
    advance();
    if (!overlay.open) openDialog(mode);
  }

  function openDialog(mode: 'pause' | 'help' | 'summary') {
    shift.paused = true;
    updateVolume();
    root.dataset.paused = 'true';
    overlay.dataset.mode = mode;
    const title = element('h2', '', mode === 'summary' ? text.done : mode === 'help' ? text.help : text.pause);
    title.id = 'cafe-dialog-title';
    const close = () => overlay.close();
    if (mode === 'summary') {
      const rewards = element('p', 'cafe-summary-cubes', `${shift.cubes} ${text.thisShift.toLocaleLowerCase(language)}`);
      rewards.prepend(cafeArt('cube'));
      const actions = element('div', 'cafe-summary-actions');
      actions.append(control('again', text.again, () => { close(); start(); document.querySelector<HTMLElement>('#cafe-title')?.focus(); }),
        control('summary-back', '← ' + text.menu, back));
      overlay.replaceChildren(customerArt(0, true), title, element('p', '', `${text.meals} · ${shift.meals}`),
        rewards, actions);
    } else {
      const instructions = element('ol');
      for (const step of text.helpSteps) instructions.append(element('li', '', step));
      overlay.replaceChildren(title, mode === 'help' ? instructions : element('p', '', text.paused),
        control('resume', text.resume, close));
    }
    overlay.showModal();
  }

  overlay.addEventListener('cancel', event => {
    if (overlay.dataset.mode === 'summary') event.preventDefault();
  });
  overlay.addEventListener('close', () => {
    if (!active || overlay.open || shift.complete) return;
    lastFrame = clock.now();
    shift.paused = false;
    root.dataset.paused = String(shift.background);
    updateVolume();
  });

  function visibility() {
    const inactive = document.hidden || !document.hasFocus();
    if (inactive && !shift.background) advance();
    shift.background = inactive;
    root.dataset.paused = String(shift.paused || shift.background);
    lastFrame = clock.now();
    updateVolume();
  }

  return {
    show(selectedLanguage: Language, selectedSpeed: Speed, selectedAvatar: Avatar, selectedForm: Form, guestChef = false) {
      language = selectedLanguage;
      speed = selectedSpeed;
      text = cafeCopy(language);
      active = true;
      root.hidden = false;
      root.dataset.paused = 'false';
      const identity = element('div', 'cafe-identity');
      const hero = guestChef ? guestChefArt() : portrait(selectedAvatar, selectedForm);
      hero.setAttribute('aria-hidden', 'true');
      identity.append(hero);
      const brand = element('div');
      const title = element('h1', '', gamePickerCopy[language].cafe);
      title.id = 'cafe-title';
      title.tabIndex = -1;
      const chef = guestChef ? welcomeCopy[language].cafeChef :
        selectedAvatar === 'repair' ? 'Robot' : locales[language].campaign.heroes[selectedAvatar];
      brand.append(title, element('span', 'cafe-chef', chef));
      identity.append(brand);
      const stats = element('div', 'cafe-stats');
      stats.append(wallets, tally);
      const controls = element('nav', 'cafe-controls');
      controls.setAttribute('aria-label', gamePickerCopy[language].back);
      pause.textContent = text.pause;
      mute.textContent = text.sound;
      mute.setAttribute('aria-pressed', String(!progress.muted));
      controls.append(control('back', '← ' + text.menu, back), pause,
        control('restart', text.restart, start), mute, control('help', '?', () => showHelpOrPause('help')));
      controls.lastElementChild!.setAttribute('aria-label', text.help);
      top.replaceChildren(identity, stats, controls, collection);

      const orderHead = element('div', 'cafe-order-heading');
      const orderTitle = element('h2', '', text.orders);
      orderTitle.id = 'cafe-orders-title';
      orderHead.append(orderTitle, control('skip', text.skip, () => { dismissTutorial(); render(); }));
      orders.setAttribute('aria-labelledby', orderTitle.id);
      tickets.setAttribute('aria-label', text.orders);
      seats.setAttribute('aria-label', text.orders);
      orders.replaceChildren(orderHead, seats, tickets, message);

      const kitchenHeading = element('div', 'cafe-kitchen-heading');
      const kitchenTitle = element('h2', '', text.stations);
      kitchenTitle.id = 'cafe-kitchen-title';
      const waiter = cafeArt('waiter');
      waiter.alt = text.waiter;
      kitchenHeading.append(kitchenTitle, waiter);
      kitchen.setAttribute('aria-labelledby', kitchenTitle.id);
      kitchen.replaceChildren(kitchenHeading, workbench, shelves);
      start();
      document.addEventListener('visibilitychange', visibility);
      window.addEventListener('blur', visibility);
      window.addEventListener('focus', visibility);
      timer = window.setInterval(advance, 75);
      title.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    },
    hide() {
      if (!active) return;
      active = false;
      if (overlay.open) overlay.close();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('blur', visibility);
      window.removeEventListener('focus', visibility);
      updateVolume();
      root.hidden = true;
    },
  };
}
