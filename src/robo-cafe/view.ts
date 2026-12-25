import { gamePickerCopy } from '../game-cards';
import type { Language } from '../locale';
import type { Speed } from '../movement';
import { welcomeCopy } from '../onboarding';
import { portrait } from '../sprite-art';
import type { Avatar, Form } from '../worlds';
import { cafeArt, customerArt, guestChefArt } from './art';
import { cafeCopy } from './copy';
import { applyCafeProgress, loadCafeProgress, updateCafeProgress, type CafeProgressChange } from './progress';
import { ingredients, recipes, type Ingredient, type Station } from './recipes';
import { CafeShift, celebrationMs, shiftSize, type CafeResult, type Order } from './shift';
import { createCafeSound, type CafeSound } from './sound';
import './cafe.css';

const stations = ['chop', 'grill', 'assemble', 'oven', 'mix'] as const;
const ingredientIds = Object.keys(ingredients) as Ingredient[];
const decorations = [2, 6];
type Hint = { text: string; control?: string };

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

export function createCafeView(root: HTMLElement, back: () => void, effectsVolume: () => number) {
  let language: Language = 'en-GB';
  let text = cafeCopy(language);
  let speed: Speed;
  let avatar: Avatar;
  let form: Form;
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
  let notice = '';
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
  const footer = element('footer', 'cafe-footer');
  const coach = element('div', 'cafe-coach');
  const message = element('p', 'cafe-message');
  const collection = element('div', 'cafe-collection');
  const overlay = element('dialog', 'cafe-modal');
  overlay.setAttribute('aria-labelledby', 'cafe-dialog-title');
  coach.setAttribute('role', 'status');
  message.setAttribute('role', 'status');
  const surface = element('div', 'cafe-surface');
  surface.append(orders, kitchen, footer);
  root.append(top, surface, overlay);

  const wallets = element('strong', 'cafe-wallet');
  const tally = element('span', 'cafe-tally');
  const pause = control('pause', '', () => openDialog('pause'));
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
    return () => {
      advance();
      handle(action(), key, effect);
    };
  }

  function serve(id: number) {
    advance();
    const before = shift.cubes;
    const result = shift.serve(id);
    if (result === 'served') {
      persist({ cubesEarned: shift.cubes - before, tutorialDone: tutorial ? true : undefined });
      const earned = unlocks.find(unlock => unlock.threshold === progress.meals);
      if (earned) notice = `${text.newUnlock} · ${earned.label()}`;
      tutorial = false;
    }
    handle(result, `serve-${id}`, 'serve');
    if (result === 'served') {
      say(message, text.great);
      revealTicket(id);
      tickets.querySelector<HTMLButtonElement>(`[data-control="order-${shift.selected}"]`)?.focus({ preventScroll: true });
    }
  }

  function nextHint(): Hint {
    if (shift.tray !== undefined) return { text: `${text.deliver} ${shift.tray + 1}.`, control: `serve-${shift.tray}` };
    const order = shift.selectedOrder;
    if (!order || order.servedFor !== undefined) return { text: text.choose };
    if (shift.ready(order)) return { text: text.carry, control: 'pass' };
    const missing = ingredientIds.find(item => (order.needs[item] ?? 0) > (order.picked[item] ?? 0));
    const workable = order.steps.find(step => shift.canStart(order, step) && shift.stationJobs(step.station).length < shift.level.stationSlots);
    const full = tutorial || shift.level.guidance === 'full';
    if (full && missing) return { text: `${text.pick} ${text.words[missing].toLocaleLowerCase(language)}.`, control: `pick-${missing}` };
    if (workable && (full || shift.level.guidance === 'gentle')) return { text: `${text.words[workable.station]}!`, control: workable.station };
    if (missing) return { text: text.pickAny };
    if (workable) return { text: text.feedback.wrongStation };
    return { text: text.wait };
  }

  function say(node: HTMLElement, value: string) {
    if (node.textContent !== value) node.textContent = value;
  }

  function ticket(order: Order, hint: Hint) {
    const served = order.servedFor !== undefined;
    const selected = order.id === shift.selected;
    const name = ['Pip', 'Bolt', 'Zig', 'Mira', 'Io', 'Tink', 'Kiko', 'Nox'][order.id];
    const card = element('article', 'cafe-ticket');
    card.dataset.order = String(order.id);
    card.dataset.selected = String(selected);
    card.dataset.served = String(served);
    card.setAttribute('aria-label', `${text.orderFor} ${name}`);

    const select = control(`order-${order.id}`, '', () => {
      chooseTicket(order.id);
    });
    select.className = 'cafe-ticket-head';
    select.setAttribute('aria-label', `${text.seat} ${order.id + 1}, ${name}: ${text.words[order.recipe]}`);
    select.setAttribute('aria-pressed', String(selected));
    select.append(customerArt(order.id, served));
    const heading = element('span', 'cafe-ticket-heading');
    heading.append(element('span', 'cafe-seat', `${text.seat} ${order.id + 1} · ${name}`));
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
    const energy = meter(text.energy, 'cafe-energy');
    bottom.append(energy);
    if (served) {
      const delivery = element('span', 'cafe-delivery');
      delivery.append(cafeArt(order.recipe));
      if (order.drink) delivery.append(cafeArt('juice'));
      bottom.append(delivery, element('strong', 'cafe-served', `✦ ${text.great}`));
    } else if (shift.tray !== undefined) {
      const button = control(`serve-${order.id}`, `${text.serve} ${order.id + 1}`, () => serve(order.id));
      button.dataset.guide = String(hint.control === button.dataset.control);
      bottom.append(button);
    } else if (shift.ready(order)) {
      bottom.append(element('strong', 'cafe-ready', `✓ ${text.ready}`));
    } else if (shift.level.limit) {
      const bonus = element('span', 'cafe-bonus', order.remaining > 0 ? text.bonus : text.patient);
      if (order.remaining > 0) bonus.append(meter(text.bonus, 'cafe-countdown'));
      bottom.append(bonus);
    } else {
      bottom.append(element('span', 'cafe-waiting', text.waiting));
    }
    card.append(select, items, steps, bottom);
    return card;
  }

  function buildStation(station: Station, hint: Hint) {
    const jobs = shift.stationJobs(station);
    const card = element('div', 'cafe-station');
    card.dataset.running = String(jobs.length > 0);
    card.dataset.station = station;
    const button = control(station, '', act(() => shift.start(station), station,
      station === 'grill' || station === 'oven' ? 'sizzle' : station === 'chop' ? 'chop' : 'pick'));
    button.append(cafeArt(station), element('span', '', text.words[station]));
    button.dataset.guide = String(hint.control === station);
    const jobsPanel = element('div', 'cafe-jobs');
    if (jobs.length) {
      for (const { order, step } of jobs) {
        const job = element('div', 'cafe-job');
        job.dataset.job = `${order.id}-${step.id}`;
        job.append(element('b', '', String(order.id + 1)), meter(`${text.cooking} · ${text.seat} ${order.id + 1}`, 'cafe-cooking'));
        jobsPanel.append(job);
      }
    } else {
      jobsPanel.append(element('i'), element('i'));
    }
    card.append(button, jobsPanel);
    return card;
  }

  function buildPass(hint: Hint) {
    const card = element('div', 'cafe-station cafe-pass');
    const carrying = shift.tray !== undefined;
    const order = shift.selectedOrder;
    const button = control('pass', '', () => {
      act(() => shift.liftTray(), 'pass')();
      if (shift.tray === undefined) return;
      revealTicket(shift.tray);
      tickets.querySelector<HTMLButtonElement>(`[data-control="serve-${shift.tray}"]`)?.focus({ preventScroll: true });
    });
    const platter = element('span', 'cafe-platter');
    const plated = order && shift.ready(order);
    platter.append(cafeArt(plated ? order.recipe : 'pass'));
    if (plated && order.drink) platter.append(cafeArt('juice'));
    button.append(platter, element('span', '', carrying ? text.cancelTray : text.words.pass));
    button.dataset.guide = String(hint.control === 'pass');
    const belt = element('div', 'cafe-belt', carrying ? `${text.seat} ${shift.tray! + 1}` : '');
    if (carrying) belt.dataset.carrying = 'true';
    card.append(button, belt);
    return card;
  }

  function shelf(storage: 'fridge' | 'pantry', hint: Hint) {
    const section = element('section', 'cafe-shelf');
    const label = element('h3', '', text.words[storage]);
    label.prepend(cafeArt(storage));
    const buttons = element('div', 'cafe-ingredients');
    for (const item of ingredientIds.filter(id => ingredients[id].storage === storage)) {
      const button = control(`pick-${item}`, '', act(() => shift.pick(item), `pick-${item}`));
      button.append(cafeArt(item), element('span', '', text.words[item]));
      button.dataset.guide = String(hint.control === button.dataset.control);
      buttons.append(button);
    }
    section.append(label, buttons);
    return section;
  }

  function updateBars() {
    for (const order of shift.orders) {
      const card = tickets.querySelector(`[data-order="${order.id}"]`);
      const energy = card?.querySelector<HTMLProgressElement>('.cafe-energy');
      if (energy) energy.value = order.servedFor === undefined ? 14 : Math.min(100, 14 + order.servedFor / celebrationMs * 125);
      const clock = card?.querySelector<HTMLProgressElement>('.cafe-countdown');
      if (clock) clock.value = order.remaining / shift.level.limit * 100;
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
    const collected = unlocks.filter(unlock => progress.meals >= unlock.threshold);
    collection.textContent = notice || (next ? `${text.nextUnlock} ${next.threshold} · ${next.label()}` :
      `${text.progress} · ${collected.map(unlock => unlock.label()).join(' · ')}`);
  }

  function render(revealOrder = false) {
    const focused = document.activeElement instanceof HTMLElement ? document.activeElement.dataset.control : undefined;
    const scroll = tickets.scrollLeft;
    const hint = nextHint();
    tickets.replaceChildren(...shift.orders.map(order => ticket(order, hint)));
    tickets.scrollLeft = scroll;
    if (revealOrder || (shift.orders[0]?.id === shift.selected && scroll === 0)) revealTicket(shift.selected);
    seats.hidden = shift.orders.length < 2;
    seats.replaceChildren(...shift.orders.map(order => {
      const button = control(`seat-${order.id}`, String(order.id + 1), () => chooseTicket(order.id));
      button.setAttribute('aria-label', `${text.seat} ${order.id + 1}`);
      button.setAttribute('aria-pressed', String(order.id === shift.selected));
      return button;
    }));
    root.dataset.tutorial = String(tutorial);
    const guidance = tutorial ? `${text.tutorial} · ${hint.text}` : hint.text;
    say(coach, guidance);
    say(message, feedback);
    tally.textContent = `${text.meals} ${shift.meals}/${shiftSize}`;
    updateRewards();
    workbench.replaceChildren(...stations.filter(station => station !== 'mix' || shift.level.drinks)
      .map(station => buildStation(station, hint)), buildPass(hint));
    shelves.replaceChildren(shelf('fridge', hint), shelf('pantry', hint));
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
    const now = performance.now();
    const elapsed = now - lastFrame;
    lastFrame = now;
    const hadJobs = shift.orders.some(order => Object.values(order.jobs).some(remaining => remaining > 0));
    const readyBefore = shift.orders.filter(order => shift.ready(order)).length;
    if (shift.tick(elapsed, tutorial)) {
      if (hadJobs && shift.orders.filter(order => shift.ready(order)).length > readyBefore) void sound.play('ready');
      render(true);
    } else if (!shift.paused && !shift.background) updateBars();
  }

  function start() {
    shift = new CafeShift(speed, progress.meals);
    shift.background = document.hidden;
    root.dataset.paused = 'false';
    tutorial = !progress.tutorialDone;
    lastFrame = performance.now();
    feedback = lastAction = notice = '';
    tickets.scrollLeft = 0;
    updateVolume();
    render(true);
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
    lastFrame = performance.now();
    shift.paused = false;
    root.dataset.paused = String(shift.background);
    updateVolume();
  });

  function visibility() {
    if (document.hidden) advance();
    shift.background = document.hidden;
    root.dataset.paused = String(shift.paused || shift.background);
    lastFrame = performance.now();
    updateVolume();
  }

  return {
    show(selectedLanguage: Language, selectedSpeed: Speed, selectedAvatar: Avatar, selectedForm: Form, guestChef = false) {
      language = selectedLanguage;
      speed = selectedSpeed;
      avatar = selectedAvatar;
      form = selectedForm;
      text = cafeCopy(language);
      active = true;
      root.hidden = false;
      root.dataset.paused = 'false';
      const identity = element('div', 'cafe-identity');
      const hero = guestChef ? guestChefArt() : portrait(avatar, form);
      hero.setAttribute('aria-hidden', 'true');
      identity.append(hero);
      const brand = element('div');
      const title = element('h1', '', gamePickerCopy[language].cafe);
      title.id = 'cafe-title';
      title.tabIndex = -1;
      const difficulty = welcomeCopy[language].levels[(['slow', 'normal', 'fast', 'veryFast'] as const).indexOf(speed)];
      const chef = guestChef ? welcomeCopy[language].cafeChef : text.chef;
      brand.append(title, element('span', 'cafe-level', `${chef} · ${difficulty}`));
      identity.append(brand);
      const stats = element('div', 'cafe-stats');
      stats.append(wallets, tally);
      const controls = element('nav', 'cafe-controls');
      controls.setAttribute('aria-label', gamePickerCopy[language].back);
      pause.textContent = text.pause;
      mute.textContent = text.sound;
      mute.setAttribute('aria-pressed', String(!progress.muted));
      controls.append(control('back', '← ' + text.menu, back), pause,
        control('restart', text.restart, start), mute, control('help', '?', () => openDialog('help')));
      controls.lastElementChild!.setAttribute('aria-label', text.help);
      top.replaceChildren(identity, stats, controls);

      const orderHead = element('div', 'cafe-order-heading');
      const orderTitle = element('h2', '', text.orders);
      orderTitle.id = 'cafe-orders-title';
      orderHead.append(orderTitle, coach, control('skip', text.skip, () => { dismissTutorial(); render(); }));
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
      footer.replaceChildren(collection);
      start();
      document.addEventListener('visibilitychange', visibility);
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
      updateVolume();
      root.hidden = true;
    },
  };
}
