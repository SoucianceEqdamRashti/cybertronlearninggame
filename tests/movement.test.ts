import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createMovementPacer } from '../src/movement';
import type { Direction } from '../src/maze';

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

it.each([
  { style: 'relaxed', interval: 150 },
  { style: 'arcade', interval: 80 },
] as const)('runs one move immediately and buffers only the latest in $style', ({ style, interval }) => {
  const move = vi.fn(() => true);
  const movement = createMovementPacer(() => style, move);

  movement.request('right');
  movement.request('up');
  movement.request('down');
  vi.advanceTimersByTime(interval - 1);
  expect(move.mock.calls).toEqual([['right']]);

  vi.advanceTimersByTime(1);
  expect(move.mock.calls).toEqual([['right'], ['down']]);
  vi.runAllTimers();
  expect(move).toHaveBeenCalledTimes(2);
});

it('allows a legal move immediately after a buffered request hits a wall', () => {
  const move = vi.fn((direction: Direction) => direction !== 'up');
  const movement = createMovementPacer(() => 'relaxed', move);

  movement.request('right');
  movement.request('up');
  vi.advanceTimersByTime(150);
  movement.request('left');

  expect(move.mock.calls).toEqual([['right'], ['up'], ['left']]);
});

it('drops buffered movement when cleared and allows fresh input immediately', () => {
  const move = vi.fn(() => true);
  const movement = createMovementPacer(() => 'arcade', move);

  movement.request('right');
  movement.request('up');
  movement.clear();
  movement.request('left');
  vi.runAllTimers();

  expect(move.mock.calls).toEqual([['right'], ['left']]);
});

it('keeps cooldown cleared when the move itself restarts the round', () => {
  const move = vi.fn((direction: Direction) => {
    if (direction === 'up') movement.clear();
    return true;
  });
  const movement = createMovementPacer(() => 'arcade', move);

  movement.request('right');
  movement.request('up');
  vi.advanceTimersByTime(80);
  movement.request('left');

  expect(move.mock.calls).toEqual([['right'], ['up'], ['left']]);
});
