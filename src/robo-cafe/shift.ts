import type { Speed } from '../movement';
import { cafeTiming, difficulties, ingredients, menu, shiftSize, type Ingredient, type Station, type Step, type StorageArea } from './recipes';

export { shiftSize } from './recipes';
export const celebrationMs = 1350;
const stockByStorage = (storage: StorageArea) =>
  (Object.keys(ingredients) as Ingredient[]).filter(item => ingredients[item].storage === storage);
const shelves = { fridge: stockByStorage('fridge'), pantry: stockByStorage('pantry') };

export type Order = ReturnType<typeof menu> & {
  id: number;
  seat: number;
  menuIndex: number;
  needs: Partial<Record<Ingredient, number>>;
  picked: Partial<Record<Ingredient, number>>;
  jobs: Record<string, number>;
  remaining: number;
  state: 'active' | 'served' | 'left';
  departureAge: number;
};

export function patienceBand(order: Pick<Order, 'remaining' | 'patienceMs'>) {
  const fraction = order.remaining / order.patienceMs;
  if (fraction < cafeTiming.lowFraction) return 'low';
  return fraction <= cafeTiming.middleFraction ? 'middle' : 'high';
}

export type CafeResult = 'picked' | 'wrongIngredient' | 'enough' | 'working' | 'busy' |
  'wrongStation' | 'tray' | 'notReady' | 'wrongCustomer' | 'served' | 'blocked';

export class CafeShift {
  readonly level;
  orders: Order[] = [];
  meals = 0;
  cubes = 0;
  paused = false;
  background = false;
  tray?: number;
  selected = 0;
  private nextOrder = 0;
  private openSeats = 1;
  private untilArrival = cafeTiming.arrivalMs as number;
  private readonly queue = Array.from({ length: shiftSize }, (_, index) => index);

  constructor(readonly speed: Speed, readonly startingMeals: number) {
    this.level = difficulties[speed];
    this.fillSeats();
  }

  get selectedOrder() { return this.orders.find(order => order.id === this.selected); }
  get complete() { return this.meals === shiftSize && this.orders.length === 0; }
  private get blocked() { return this.paused || this.background || this.complete; }

  private fillSeats() {
    let arrived = false;
    while (this.orders.length < this.openSeats && this.queue.length) {
      const seat = Array.from({ length: this.openSeats }, (_, index) => index)
        .find(index => !this.orders.some(order => order.seat === index))!;
      const id = this.nextOrder++;
      const menuIndex = this.queue.shift()!;
      const ticket = menu(this.speed, menuIndex, this.startingMeals);
      const needs: Order['needs'] = {};
      for (const [item, count] of [...ticket.food, ...ticket.beverage]) needs[item] = (needs[item] ?? 0) + count;
      this.orders.push({ ...ticket, id, seat, menuIndex, needs, picked: {}, jobs: {},
        remaining: ticket.patienceMs, state: 'active', departureAge: 0 });
      arrived = true;
    }
    return arrived;
  }

  private selectAvailable() {
    if (this.selectedOrder?.state !== 'active') {
      this.selected = this.orders.find(order => order.state === 'active')?.id ?? this.selected;
    }
  }

  stock(storage: StorageArea): Ingredient[] {
    const order = this.selectedOrder;
    if (!order || order.state !== 'active') return [];
    const shelf = shelves[storage];
    const offset = (this.startingMeals + order.id * 3) % shelf.length;
    const rotated = [...shelf.slice(offset), ...shelf.slice(0, offset)];
    const extra = rotated.find(item => order.needs[item] === undefined);
    return rotated.filter(item => item === extra || order.needs[item] !== undefined);
  }

  select(id: number) {
    if (this.blocked || this.tray !== undefined || !this.orders.some(order => order.id === id && order.state === 'active')) return;
    this.selected = id;
  }

  pick(item: Ingredient): CafeResult {
    const order = this.selectedOrder;
    if (this.blocked || this.tray !== undefined || !order || order.state !== 'active') return 'blocked';
    const needed = order.needs[item];
    if (!needed) return 'wrongIngredient';
    const count = order.picked[item] ?? 0;
    if (count >= needed) return 'enough';
    order.picked[item] = count + 1;
    return 'picked';
  }

  canStart(order: Order, step: Step) {
    return order.state === 'active' && order.jobs[step.id] === undefined
      && step.after.every(id => order.jobs[id] === 0)
      && step.portions.every(([item, count]) => {
        // Set aside the meal's fruit before mixing its extra juice portion.
        const reserved = step.id === 'drink' ? order.food.find(([food]) => food === item)?.[1] ?? 0 : 0;
        return (order.picked[item] ?? 0) >= count + reserved;
      });
  }

  stationJobs(station: Station) {
    return this.orders.filter(order => order.state === 'active')
      .flatMap(order => order.steps.filter(step => step.station === station && order.jobs[step.id] > 0)
      .map(step => ({ order, step })));
  }

  start(station: Station): CafeResult {
    const order = this.selectedOrder;
    if (this.blocked || this.tray !== undefined || !order || order.state !== 'active') return 'blocked';
    const step = order.steps.find(candidate => candidate.station === station && this.canStart(order, candidate));
    if (!step) return 'wrongStation';
    if (this.stationJobs(station).length >= this.level.stationSlots) return 'busy';
    order.jobs[step.id] = step.duration;
    return 'working';
  }

  ready(order: Order) {
    return order.state === 'active' && order.steps.every(step => order.jobs[step.id] === 0);
  }

  liftTray(): CafeResult {
    if (this.blocked) return 'blocked';
    if (this.tray !== undefined) {
      this.tray = undefined;
      return 'tray';
    }
    const order = this.selectedOrder;
    if (!order || !this.ready(order)) return 'notReady';
    this.tray = order.id;
    return 'tray';
  }

  serve(customerId: number): CafeResult {
    if (this.blocked) return 'blocked';
    if (this.tray === undefined) return 'notReady';
    if (this.tray !== customerId) return 'wrongCustomer';
    const order = this.orders.find(candidate => candidate.id === customerId);
    if (!order || !this.ready(order)) return 'notReady';
    this.tray = undefined;
    order.state = 'served';
    this.meals++;
    this.cubes += order.remaining > 0 ? 4 : 3;
    this.selectAvailable();
    return 'served';
  }

  // The host supplies elapsed foreground time. The tutorial lets cooking run while patience is paused.
  tick(milliseconds: number, tutorial = false) {
    if (this.blocked || !Number.isFinite(milliseconds) || milliseconds <= 0) return false;
    let changed = false;
    for (const order of this.orders) {
      if (order.state !== 'active') {
        order.departureAge += milliseconds;
        continue;
      }
      if (!tutorial && order.remaining > 0) {
        order.remaining = Math.max(0, order.remaining - milliseconds);
        if (!order.remaining) {
          changed = true;
          if (!this.level.allowLate) {
            order.state = 'left';
            this.queue.push(order.menuIndex);
            if (this.tray === order.id) this.tray = undefined;
            continue;
          }
        }
      }
      for (const step of order.steps) {
        if (order.jobs[step.id] > 0) {
          order.jobs[step.id] = Math.max(0, order.jobs[step.id] - milliseconds);
          if (!order.jobs[step.id]) changed = true;
        }
      }
    }
    if (!tutorial && this.openSeats < this.level.customers) {
      this.untilArrival -= milliseconds;
      if (this.untilArrival <= 0) {
        this.openSeats++;
        this.untilArrival = cafeTiming.arrivalMs;
      }
    }
    if (this.orders.some(order => order.departureAge >= celebrationMs)) {
      this.orders = this.orders.filter(order => order.departureAge < celebrationMs);
      changed = true;
    }
    const arrived = this.fillSeats();
    this.selectAvailable();
    return changed || arrived;
  }
}
