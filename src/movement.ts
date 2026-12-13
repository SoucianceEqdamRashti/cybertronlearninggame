import type { Direction, PlayStyle } from './maze';

export const stepIntervalMs: Record<PlayStyle, number> = { relaxed: 150, arcade: 80 };

export function createMovementPacer(playStyle: () => PlayStyle, move: (direction: Direction) => boolean) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pending: Direction | undefined;

  function clear() {
    clearTimeout(timer);
    timer = undefined;
    pending = undefined;
  }

  function request(direction: Direction) {
    if (timer !== undefined) {
      pending = direction;
      return;
    }

    // Arm the timer first so a move that ends or restarts the round can clear it.
    timer = setTimeout(() => {
      const next = pending;
      clear();
      if (next) request(next);
    }, stepIntervalMs[playStyle()]);

    if (!move(direction)) clear();
  }

  return { request, clear };
}
