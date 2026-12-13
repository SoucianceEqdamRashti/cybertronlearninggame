import type { Exercise } from './alphabet-hunt';
import { curriculum, gameModes, learningLevels, lessonIds, selectLesson, type Curriculum, type GameMode, type LearningLevel } from './learning-content';
import type { Language } from './locale';
import { avatars, forms, worldIds, type Avatar, type Form, type WorldId } from './worlds';

const languages = ['en-GB', 'sv-SE'] as const;
type Course = `${Language}:${Curriculum}`;
type CourseState = { next: number; pending: string[] };
export type CampaignCheckpoint = {
  mode: GameMode; learning: LearningLevel; world: WorldId; avatar: Avatar; form: Form;
  // Absent on saves from before the difficulty picker.
  guided?: boolean;
  districtPlay: boolean; score: number; cleared: WorldId[]; reviewed: boolean; reducedMotion: boolean; music: number;
  courses: Partial<Record<Course, CourseState>>;
  review: { id: string; missed: boolean } | null;
};

export const initialCampaign: CampaignCheckpoint = {
  mode: 'alphabet', learning: 'intro', world: 'neon', avatar: 'repair', form: 'standard',
  districtPlay: false, score: 0, cleared: [], reviewed: false, reducedMotion: false, music: 35,
  courses: {}, review: null,
};

function member<const T extends readonly string[]>(values: T, value: unknown): value is T[number] {
  return typeof value === 'string' && values.includes(value);
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function natural(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

export function worldAvailable(world: WorldId, cleared: readonly WorldId[]): boolean {
  const index = worldIds.indexOf(world);
  return index === 0 || cleared.includes(worldIds[index - 1]);
}

export function avatarAvailable(avatar: Avatar, cleared: readonly WorldId[]): boolean {
  return avatar !== 'courier' || cleared.includes('neon');
}

export function formAvailable(form: Form, cleared: readonly WorldId[]): boolean {
  return form === 'standard' || cleared.includes(form === 'turbo' ? 'transit' : 'garden');
}

export function parseCampaign(value: unknown, language: Language): CampaignCheckpoint | undefined {
  if (value === undefined) return structuredClone(initialCampaign);
  if (!record(value)) return;
  const { mode, learning, world, avatar, form, districtPlay, score, cleared, reviewed, reducedMotion, music, courses, review } = value;
  if (!member(gameModes, mode) || !member(learningLevels, learning) || !member(worldIds, world)
    || !member(avatars, avatar) || !member(forms, form)) return;
  if (typeof districtPlay !== 'boolean' || typeof reviewed !== 'boolean' || typeof reducedMotion !== 'boolean'
    || !natural(score) || !natural(music) || music > 100 || music % 5 !== 0 || !record(courses)) return;
  if (!Array.isArray(cleared) || !cleared.every(id => member(worldIds, id)) || new Set(cleared).size !== cleared.length
    || !cleared.every(id => worldAvailable(id, cleared)) || !worldAvailable(world, cleared)
    || !avatarAvailable(avatar, cleared) || !formAvailable(form, cleared)) return;

  if (value.guided !== undefined && (typeof value.guided !== 'boolean' || !districtPlay)) return;
  const normalized: CampaignCheckpoint['courses'] = {};
  for (const [key, state] of Object.entries(courses)) {
    // Locale tags contain a hyphen, so split the key at its separator first.
    const [code, lesson, tail] = key.split(':');
    const [courseMode, courseLevel, suffix] = (lesson ?? '').split('-');
    if (tail || suffix || !member(languages, code) || !member(gameModes, courseMode) || !member(learningLevels, courseLevel)
      || !record(state) || !natural(state.next) || !Array.isArray(state.pending)) return;
    const ids = lessonIds(code, curriculum(courseMode, courseLevel));
    if (new Set(state.pending).size !== state.pending.length || !state.pending.every(id => ids.includes(id))) return;
    normalized[`${code}:${curriculum(courseMode, courseLevel)}`] = { next: state.next, pending: state.pending };
  }
  let active: CampaignCheckpoint['review'] = null;
  if (review !== null) {
    if (!record(review) || typeof review.id !== 'string' || typeof review.missed !== 'boolean'
      || !lessonIds(language, curriculum(mode, learning)).includes(review.id)) return;
    active = { id: review.id, missed: review.missed };
  }
  return { guided: value.guided, mode, learning, world, avatar, form, districtPlay, score, cleared, reviewed, reducedMotion, music, courses: normalized, review: active };
}

export class Campaign {
  readonly state: CampaignCheckpoint;

  constructor(checkpoint?: CampaignCheckpoint) {
    this.state = structuredClone(checkpoint ?? initialCampaign);
  }

  get usesAlphabet(): boolean { return this.state.mode === 'alphabet' && this.state.learning === 'intro'; }

  private course(language: Language): CourseState {
    const key: Course = `${language}:${curriculum(this.state.mode, this.state.learning)}`;
    return this.state.courses[key] ??= { next: 0, pending: [] };
  }

  exercise(language: Language, alphabetExercise: Exercise, alphabetPrompt: string): Exercise {
    if (this.usesAlphabet) {
      if (!this.state.districtPlay) return alphabetExercise;
      return { ...alphabetExercise, lesson: {
        id: alphabetExercise.letter, prompt: alphabetPrompt, steps: [{ letter: alphabetExercise.letter, choices: alphabetExercise.choices }],
      } };
    }
    return selectLesson(language, curriculum(this.state.mode, this.state.learning), this.course(language).next, this.state.review?.id);
  }

  recordMiss(language: Language, exercise: Exercise) {
    if (this.usesAlphabet || !exercise.lesson) return;
    const pending = this.course(language).pending;
    if (!pending.includes(exercise.lesson.id)) pending.push(exercise.lesson.id);
    if (this.state.review) this.state.review.missed = true;
  }

  complete(language: Language, exercise: Exercise, cleanAlphabetReview: boolean) {
    this.state.score = Math.min(Number.MAX_SAFE_INTEGER, this.state.score + (exercise.lesson?.steps.length ?? 1) * 10 + 25);
    if (this.state.districtPlay && !this.state.cleared.includes(this.state.world)) this.state.cleared.push(this.state.world);
    if (cleanAlphabetReview) this.state.reviewed = true;
    if (this.state.review && !this.state.review.missed) {
      const state = this.course(language);
      state.pending = state.pending.filter(id => id !== this.state.review?.id);
      this.state.reviewed = true;
    }
  }

  nextDistrict() {
    if (!this.state.guided || this.state.review) return;
    const index = worldIds.indexOf(this.state.world);
    this.state.world = worldIds[(index + 1) % worldIds.length];
    this.state.mode = gameModes[(index + 1) % gameModes.length];
  }

  advance(language: Language, exercise: Exercise) {
    if (this.usesAlphabet) return;
    const state = this.course(language);
    const previous = exercise.lesson?.id;
    const review = this.state.review ? undefined : state.pending.find(id => id !== previous);
    if (review) {
      state.pending = [...state.pending.filter(id => id !== review), review];
      this.state.review = { id: review, missed: false };
    } else {
      state.next += 1;
      const ids = lessonIds(language, curriculum(this.state.mode, this.state.learning));
      if (ids[state.next % ids.length] === previous) state.next += 1;
      this.state.review = null;
    }
  }
}
