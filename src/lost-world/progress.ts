import { levels } from './levels';

export const saveKey = 'cybertron-learning-quest.lost-world.v1';
export type Progress = { completed: number; muted: boolean; reduced: boolean };
type ProgressStorage = Pick<Storage, 'getItem' | 'setItem'>;

export function loadProgress(storage: ProgressStorage): Progress {
  try {
    const raw = JSON.parse(storage.getItem(saveKey) ?? '{}');
    return {
      completed: Number.isInteger(raw?.completed) ? Math.min(levels.length, Math.max(0, raw.completed)) : 0,
      muted: raw?.muted === true,
      reduced: raw?.reduced === true,
    };
  } catch {
    return { completed: 0, muted: false, reduced: false };
  }
}

export function saveProgress(storage: ProgressStorage, progress: Progress) {
  try { storage.setItem(saveKey, JSON.stringify(progress)); }
  catch { /* The campaign remains playable when storage is disabled. */ }
}
