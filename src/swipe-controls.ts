import type { Direction } from './maze';

const minimumSwipeDistance = 24;

export function bindSwipeControls(element: HTMLElement, move: (direction: Direction) => void): () => void {
  let start: { pointerId: number; x: number; y: number } | undefined;
  const cancel = () => { start = undefined; };

  element.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'touch' && event.pointerType !== 'pen') return;
    if (!event.isPrimary) {
      cancel();
      return;
    }
    start = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
    element.setPointerCapture(event.pointerId);
  });

  element.addEventListener('pointerup', event => {
    if (event.pointerId !== start?.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    cancel();

    const horizontal = Math.abs(dx) >= Math.abs(dy);
    if (Math.abs(horizontal ? dx : dy) < minimumSwipeDistance) return;
    if (horizontal) move(dx > 0 ? 'right' : 'left');
    else move(dy > 0 ? 'down' : 'up');
  });

  const cancelPointer = (event: PointerEvent) => {
    if (event.pointerId === start?.pointerId) cancel();
  };
  element.addEventListener('pointercancel', cancelPointer);
  element.addEventListener('lostpointercapture', cancelPointer);
  return cancel;
}
