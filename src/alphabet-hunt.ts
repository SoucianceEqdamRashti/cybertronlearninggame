import type { Language } from './locale';
import { alphabetLetters as alphabets } from './lesson-inventory';

const recordings = import.meta.glob<string>('./audio/*.wav', {
  eager: true,
  import: 'default',
  query: '?url',
});

export type Exercise = Readonly<{
  letter: string;
  audio: string;
  choices: readonly string[];
  lesson?: Readonly<{
    id: string;
    prompt: string;
    picture?: string;
    count?: number;
    word?: string;
    steps: readonly Readonly<{ letter: string; choices: readonly string[] }>[];
  }>;
}>;

export type PracticeCheckpoint = Readonly<{
  language: Language;
  regularRound: number;
  cursors?: Record<Language, number>;
  completedRounds: number;
  pending: Record<Language, readonly string[]>;
  review: Readonly<{ letter: string; missed: boolean }> | null;
}>;

export function isLetterIn(language: Language, value: unknown): value is string {
  return typeof value === 'string' && value.length === 1 && alphabets[language].includes(value);
}

export function selectExercise(language: Language, roundNumber: number): Exercise {
  // Keep the original B opening round, then cycle through the alphabet.
  const length = alphabets[language].length;
  return exerciseAt(language, (roundNumber % length + 1) % length);
}

function exerciseAt(language: Language, index: number): Exercise {
  const alphabet = alphabets[language];
  const letter = alphabet[index];
  const path = `./audio/${language.toLowerCase()}-${letter.toLowerCase()}.wav`;
  const audio = recordings[path];
  if (!audio) throw new Error(`Missing Alphabet Hunt recording: ${path}`);

  const choices = Array.from({ length: 4 }, (_, offset) => alphabet[(index + offset) % alphabet.length]);
  return { letter, audio, choices };
}

export class AlphabetHuntPractice {
  private readonly pending: Record<Language, Set<string>>;
  private activeLanguage: Language;
  private readonly cursors: Record<Language, number>;
  private completedRounds: number;
  private activeExercise: Exercise;
  private review: { missed: boolean } | undefined;

  constructor(checkpoint?: PracticeCheckpoint) {
    this.activeLanguage = checkpoint?.language ?? 'en-GB';
    const previousCursor = checkpoint?.regularRound ?? 0;
    this.cursors = checkpoint?.cursors ? { ...checkpoint.cursors } : { 'en-GB': previousCursor, 'sv-SE': previousCursor };
    this.completedRounds = checkpoint?.completedRounds ?? 0;
    this.pending = {
      'en-GB': new Set(checkpoint?.pending['en-GB']),
      'sv-SE': new Set(checkpoint?.pending['sv-SE']),
    };
    const review = checkpoint?.review;
    this.review = review ? { missed: review.missed } : undefined;
    this.activeExercise = review
      ? exerciseAt(this.language, alphabets[this.language].indexOf(review.letter))
      : selectExercise(this.language, this.cursors[this.language]);
  }

  get language(): Language { return this.activeLanguage; }
  get exercise(): Exercise { return this.activeExercise; }
  get isCleanReview(): boolean { return this.review !== undefined && !this.review.missed; }

  checkpoint(): PracticeCheckpoint {
    return {
      language: this.language,
      regularRound: this.cursors[this.language],
      cursors: { ...this.cursors },
      completedRounds: this.completedRounds,
      pending: { 'en-GB': [...this.pending['en-GB']], 'sv-SE': [...this.pending['sv-SE']] },
      review: this.review ? { letter: this.exercise.letter, missed: this.review.missed } : null,
    };
  }

  changeLanguage(language: Language) {
    this.activeLanguage = language;
    this.review = undefined;
    this.activeExercise = selectExercise(language, this.cursors[language]);
  }

  recordMiss() {
    this.pending[this.language].add(this.exercise.letter);
    if (this.review) this.review.missed = true;
  }

  completeExercise() {
    this.completedRounds += 1;
    if (this.review && !this.review.missed) {
      this.pending[this.language].delete(this.exercise.letter);
    }
  }

  advance() {
    const previousLetter = this.exercise.letter;
    const pending = this.pending[this.language];
    // Alternate review with regular practice and keep a different letter between retries.
    const reviewLetter = this.review ? undefined : [...pending].find(letter => letter !== previousLetter);
    if (reviewLetter) {
      // Keep unfinished reviews pending while giving other missed letters a turn.
      pending.delete(reviewLetter);
      pending.add(reviewLetter);
      this.activeExercise = exerciseAt(this.language, alphabets[this.language].indexOf(reviewLetter));
      this.review = { missed: false };
      return;
    }

    this.cursors[this.language] += 1;
    this.activeExercise = selectExercise(this.language, this.cursors[this.language]);
    if (this.activeExercise.letter === previousLetter) {
      this.cursors[this.language] += 1;
      this.activeExercise = selectExercise(this.language, this.cursors[this.language]);
    }
    this.review = undefined;
  }
}
