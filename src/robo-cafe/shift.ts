import type { Speed } from '../movement';
import { difficulties, ingredients, menu, shiftSize, type Ingredient, type Station, type Step, type StorageArea } from './recipes';

export { shiftSize } from './recipes';
export const celebrationMs = 1350;
const stockByStorage = (storage: StorageArea) =>
  (Object.keys(ingredients) as Ingredient[]).filter(item => ingredients[item].storage === storage);
const shelves = { fridge: stockByStorage('fridge'), pantry: stockByStorage('pantry') };

export type Order = ReturnType<typeof menu> & {
  id: number;
  needs: Partial<Record<Ingredient, number>>;
  picked: Partial<Record<Ingredient, number>>;
  jobs: Record<string, number>;
  remaining: number;
  started: boolean;
  servedFor?: number;
};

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

  constructor(readonly speed: Speed, readonly startingMeals: number) {
    this.level = difficulties[speed];
    this.fillSeats();
  }

  get selectedOrder() { return this.orders.find(order => order.id === this.selected); }
  get complete() { return this.meals === shiftSize && this.orders.length === 0; }
  private get blocked() { return this.paused || this.background || this.complete; }

  private fillSeats() {
    while (this.orders.length < this.level.customers && this.nextOrder < shiftSize) {
      const id = this.nextOrder++;
      const ticket = menu(this.speed, id, this.startingMeals);
      const needs: Order['needs'] = {};
      for (const [item, count] of [...ticket.food, ...ticket.beverage]) needs[item] = (needs[item] ?? 0) + count;
      this.orders.push({ ...ticket, id, needs, picked: {}, jobs: {}, remaining: this.level.limit, started: false });
    }
  }

  stock(storage: StorageArea): Ingredient[] {
    const order = this.selectedOrder;
    if (!order || order.servedFor !== undefined) return [];
    const shelf = shelves[storage];
    const offset = (this.startingMeals + order.id * 3) % shelf.length;
    const rotated = [...shelf.slice(offset), ...shelf.slice(0, offset)];
    const extra = rotated.find(item => order.needs[item] === undefined);
    return rotated.filter(item => item === extra || order.needs[item] !== undefined);
  }

  select(id: number) {
    if (this.blocked || this.tray !== undefined || !this.orders.some(order => order.id === id && order.servedFor === undefined)) return;
    this.selected = id;
  }

  pick(item: Ingredient): CafeResult {
    const order = this.selectedOrder;
    if (this.blocked || this.tray !== undefined || !order || order.servedFor !== undefined) return 'blocked';
    const needed = order.needs[item];
    if (!needed) return 'wrongIngredient';
    const count = order.picked[item] ?? 0;
    if (count >= needed) return 'enough';
    order.picked[item] = count + 1;
    order.started = true;
    return 'picked';
  }

  canStart(order: Order, step: Step) {
    return order.jobs[step.id] === undefined
      && step.after.every(id => order.jobs[id] === 0)
      && step.portions.every(([item, count]) => {
        // Set aside the meal's fruit before mixing its extra juice portion.
        const reserved = step.id === 'drink' ? order.food.find(([food]) => food === item)?.[1] ?? 0 : 0;
        return (order.picked[item] ?? 0) >= count + reserved;
      });
  }

  stationJobs(station: Station) {
    return this.orders.flatMap(order => order.steps.filter(step => step.station === station && order.jobs[step.id] > 0)
      .map(step => ({ order, step })));
  }

  start(station: Station): CafeResult {
    const order = this.selectedOrder;
    if (this.blocked || this.tray !== undefined || !order || order.servedFor !== undefined) return 'blocked';
    const step = order.steps.find(candidate => candidate.station === station && this.canStart(order, candidate));
    if (!step) return 'wrongStation';
    if (this.stationJobs(station).length >= this.level.stationSlots) return 'busy';
    order.jobs[step.id] = step.duration;
    return 'working';
  }

  ready(order: Order) {
    return order.servedFor === undefined && order.steps.every(step => order.jobs[step.id] === 0);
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
    order.servedFor = 0;
    this.meals++;
    this.cubes += this.level.limit > 0 && order.remaining > 0 ? 4 : 3;
    this.selected = this.orders.find(candidate => candidate.servedFor === undefined)?.id ?? customerId;
    return 'served';
  }

  // The host supplies elapsed foreground time only. Waiting customers stay after the bonus ends.
  tick(milliseconds: number, tutorial = false) {
    if (this.blocked || !Number.isFinite(milliseconds) || milliseconds <= 0) return false;
    let changed = false;
    for (const order of this.orders) {
      if (order.servedFor !== undefined) {
        order.servedFor += milliseconds;
        continue;
      }
      if (!tutorial && order.started && order.remaining > 0) {
        order.remaining = Math.max(0, order.remaining - milliseconds);
        if (!order.remaining) changed = true;
      }
      for (const step of order.steps) {
        if (order.jobs[step.id] > 0) {
          order.jobs[step.id] = Math.max(0, order.jobs[step.id] - milliseconds);
          if (!order.jobs[step.id]) changed = true;
        }
      }
    }
    if (this.orders.some(order => (order.servedFor ?? 0) >= celebrationMs)) {
      this.orders = this.orders.filter(order => (order.servedFor ?? 0) < celebrationMs);
      this.fillSeats();
      if (!this.selectedOrder) this.selected = this.orders.find(order => order.servedFor === undefined)?.id ?? this.selected;
      changed = true;
    }
    return changed;
  }
}
