import { parseSpeed, type Speed, validMotion, type MotionSave } from './movement';
import { AlphabetHuntPractice, isLetterIn, type PracticeCheckpoint } from './alphabet-hunt';
import { Campaign, parseCampaign, type CampaignCheckpoint } from './campaign';
import { locales, type Language } from './locale';
import { createRound, restoreRound, type PlayStyle, type RoundCheckpoint } from './maze';

const saveKey = 'cybertron-learning-quest.alphabet-hunt';
const version = 5;
const legacyPatrolStepMs = 650;

export type AudioLevels = Readonly<{ speech: number; effects: number }>;
export const defaultAudioLevels: AudioLevels = { speech: 100, effects: 100 };

type SaveCheckpoint = Readonly<{
  playStyle: PlayStyle;
  speed: Speed;
  audio: AudioLevels;
  briefing?: boolean;
  tutorialComplete: boolean;
  campaign: CampaignCheckpoint;
  roundNumber: number;
  practice: PracticeCheckpoint;
  round: RoundCheckpoint;
  motion?: MotionSave;
}>;

type RestoredGame = Omit<SaveCheckpoint, 'practice' | 'round' | 'campaign'> & {
  practice: AlphabetHuntPractice;
  campaign: Campaign;
  startingRound: ReturnType<typeof createRound>;
  round: ReturnType<typeof createRound>;
};

type SaveState = 'ready' | 'invalid' | 'unsupported' | 'unavailable' | 'stale';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function parseAudio(value: unknown): AudioLevels | undefined {
  if (!isRecord(value)) return;
  const { speech, effects } = value;
  if (!isCount(speech) || speech > 100 || speech % 5 !== 0
    || !isCount(effects) || effects > 100 || effects % 5 !== 0) return;
  return { speech, effects };
}

function isLetterList(value: unknown, language: Language): value is string[] {
  return Array.isArray(value) && value.length <= 29 && new Set(value).size === value.length
    && value.every(letter => isLetterIn(language, letter));
}

function parsePractice(value: unknown): PracticeCheckpoint | undefined {
  if (!isRecord(value)) return;
  const { language, regularRound, completedRounds, pending, review, cursors } = value;
  if (language !== 'en-GB' && language !== 'sv-SE') return;
  if (!isCount(regularRound) || !isCount(completedRounds) || !isRecord(pending)) return;
  const english = pending['en-GB'];
  const swedish = pending['sv-SE'];
  if (!isLetterList(english, 'en-GB') || !isLetterList(swedish, 'sv-SE')) return;
  const independent = cursors === undefined ? { 'en-GB': regularRound, 'sv-SE': regularRound } : cursors;
  if (!isRecord(independent) || !isCount(independent['en-GB']) || !isCount(independent['sv-SE'])) return;

  const base: Omit<PracticeCheckpoint, 'review'> = {
    language, regularRound, completedRounds, pending: { 'en-GB': english, 'sv-SE': swedish },
    cursors: { 'en-GB': independent['en-GB'], 'sv-SE': independent['sv-SE'] },
  };
  if (review === null) return { ...base, review };
  if (!isRecord(review) || !isLetterIn(language, review.letter) || typeof review.missed !== 'boolean') return;
  return { ...base, review: { letter: review.letter, missed: review.missed } };
}

function parseRound(value: unknown): RoundCheckpoint | undefined {
  if (!isRecord(value)) return;
  const { player, patrolStep, status, wrongPickups, hunters, stage = 0 } = value;
  if (!isRecord(player) || !isCount(player.x) || !isCount(player.y) || !isCount(wrongPickups)) return;
  if ((patrolStep !== null && !isCount(patrolStep)) || !isCount(stage)) return;
  if (status !== 'playing' && status !== 'retry' && status !== 'bumped' && status !== 'restarted'
    && status !== 'complete' && status !== 'stage' && status !== 'exit') return;
  if (hunters !== undefined && (!Array.isArray(hunters) || hunters.length > 2
    || !hunters.every(tile => isRecord(tile) && isCount(tile.x) && isCount(tile.y)))) return;
  return { player: { x: player.x, y: player.y }, patrolStep, status, wrongPickups, stage, hunters };
}

export function decodeSave(raw: string): RestoredGame | 'invalid' | 'unsupported' {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return 'invalid';
  }
  if (!isRecord(value)) return 'invalid';
  if (value.version !== 1 && value.version !== 2 && value.version !== 3 && value.version !== 4 && value.version !== version) {
    return isCount(value.version) ? 'unsupported' : 'invalid';
  }

  const { playStyle, roundNumber, patrolRemainingMs = 0 } = value;
  if (playStyle !== 'relaxed' && playStyle !== 'arcade') return 'invalid';
  if (!isCount(roundNumber) || typeof patrolRemainingMs !== 'number' || !Number.isFinite(patrolRemainingMs)
    || patrolRemainingMs < 0 || patrolRemainingMs > legacyPatrolStepMs) return 'invalid';
  const practiceCheckpoint = parsePractice(value.practice);
  const roundCheckpoint = parseRound(value.round);
  const audio = value.version === 1 ? defaultAudioLevels : parseAudio(value.audio);
  if (!practiceCheckpoint || !roundCheckpoint || !audio || (value.version >= 4 && roundCheckpoint.hunters === undefined)) return 'invalid';
  const tutorialComplete = value.version >= 3 ? value.tutorialComplete : practiceCheckpoint.completedRounds > 0;
  if (typeof tutorialComplete !== 'boolean') return 'invalid';

  const { review, language, pending } = practiceCheckpoint;
  if (review?.missed && !pending[language].includes(review.letter)) return 'invalid';
  const settings = parseCampaign(value.campaign, language);
  if (!settings) return 'invalid';
  if (value.campaign === undefined && practiceCheckpoint.completedRounds > 0) {
    settings.cleared = ['neon'];
    settings.score = Math.min(Number.MAX_SAFE_INTEGER, practiceCheckpoint.completedRounds * 35);
  }

  const practice = new AlphabetHuntPractice(practiceCheckpoint);
  const campaign = new Campaign(settings);
  const exercise = campaign.exercise(language, practice.exercise, locales[language].objective(practice.exercise.letter));
  const startingRound = createRound(roundNumber, exercise, playStyle, campaign.state.world, settings.guided === undefined ? undefined : parseSpeed(value.speed));
  const round = restoreRound(startingRound, roundCheckpoint);
  if (!round) return 'invalid';
  const motion = value.version === version ? value.motion as MotionSave : undefined;
  if (value.version === version && (!motion || !validMotion(round, motion))) return 'invalid';
  return { briefing: value.briefing === true, playStyle, speed: parseSpeed(value.speed), audio, tutorialComplete, campaign, roundNumber, motion, practice, startingRound, round };
}

export function openLocalSave() {
  let storage: Storage | undefined;
  let locks: LockManager | undefined;
  let observed: string | null = null;
  let game: RestoredGame | undefined;
  let state: SaveState = 'ready';
  let pending = Promise.resolve();

  try {
    storage = window.localStorage;
    locks = navigator.locks;
    observed = storage.getItem(saveKey);
    if (observed !== null) {
      const restored = decodeSave(observed);
      if (typeof restored === 'string') state = restored;
      else game = restored;
    }
    if (!locks && state !== 'unsupported') state = 'unavailable';
  } catch {
    state = 'unavailable';
  }

  function write(checkpoint: SaveCheckpoint): Promise<void> {
    const raw = JSON.stringify({ version, ...checkpoint });
    pending = pending.then(async () => {
      if (!storage || !locks || (state !== 'ready' && state !== 'invalid')) return;
      const target = storage;
      await locks.request(saveKey, () => {
        if (target.getItem(saveKey) !== observed) {
          state = 'stale';
          return;
        }
        target.setItem(saveKey, raw);
        observed = raw;
        state = 'ready';
      });
    }).catch(() => {
      state = 'unavailable';
    });
    return pending;
  }

  return { game, write, get state(): SaveState { return state; } };
}
