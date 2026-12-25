export type CafeProgress = { meals: number; cubes: number; tutorialDone: boolean; muted: boolean };
export type CafeProgressChange = { cubesEarned?: number; tutorialDone?: true; muted?: boolean };
const saveKey = 'cybertron-learning-quest.robo-cafe';
const initial: CafeProgress = { meals: 0, cubes: 0, tutorialDone: false, muted: false };

export function loadCafeProgress(storage: Pick<Storage, 'getItem'>): CafeProgress {
  try {
    const value = JSON.parse(storage.getItem(saveKey) ?? 'null');
    if (value?.version === 1 && Number.isSafeInteger(value.meals) && value.meals >= 0
      && Number.isSafeInteger(value.cubes) && value.cubes >= 0
      && typeof value.tutorialDone === 'boolean' && typeof value.muted === 'boolean') {
      return { meals: value.meals, cubes: value.cubes, tutorialDone: value.tutorialDone, muted: value.muted };
    }
  } catch { /* Start fresh when storage cannot be read. */ }
  return { ...initial };
}

export function saveCafeProgress(storage: Pick<Storage, 'setItem'>, progress: CafeProgress) {
  try {
    storage.setItem(saveKey, JSON.stringify({ version: 1, ...progress }));
    return true;
  } catch { return false; }
}

export function applyCafeProgress(progress: CafeProgress, change: CafeProgressChange): CafeProgress {
  return {
    meals: progress.meals + (change.cubesEarned === undefined ? 0 : 1),
    cubes: progress.cubes + (change.cubesEarned ?? 0),
    tutorialDone: progress.tutorialDone || change.tutorialDone === true,
    muted: change.muted ?? progress.muted,
  };
}

export function updateCafeProgress(change: CafeProgressChange) {
  const update = () => {
    const storage = window.localStorage;
    const progress = applyCafeProgress(loadCafeProgress(storage), change);
    return saveCafeProgress(storage, progress) ? progress : undefined;
  };
  // Read and apply rewards under one lock so another open tab cannot overwrite them.
  return Promise.resolve().then(() => navigator.locks ? navigator.locks.request(saveKey, update) : update())
    .catch(() => undefined);
}
