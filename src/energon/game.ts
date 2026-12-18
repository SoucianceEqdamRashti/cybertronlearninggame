import type { Language } from '../locale';
import type { Speed } from '../movement';

export type Entry = Readonly<{ answer: string; clue?: string; picture?: string }>;
export const difficulties = ['easy', 'normal', 'difficult', 'veryDifficult'] as const;
export type Difficulty = typeof difficulties[number];

export const difficultyBySpeed: Readonly<Record<Speed, Difficulty>> = {
  slow: 'easy', normal: 'normal', fast: 'difficult', veryFast: 'veryDifficult',
};

export const attemptLimits: Readonly<Record<Difficulty, number>> = {
  easy: 8, normal: 7, difficult: 7, veryDifficult: 7,
};

const englishLetters = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
const swedishLetters = [...englishLetters, 'Å', 'Ä', 'Ö'];

export function alphabet(language: Language): readonly string[] {
  return language === 'sv-SE' ? swedishLetters : englishLetters;
}

export class RescueRound {
  private readonly tried = new Map<string, 'correct' | 'wrong'>();
  private readonly occurrences = new Map<string, number>();
  private lettersRevealed = 0;
  private patrolStep = 0;
  readonly total: number;

  constructor(readonly entry: Entry, private readonly language: Language, readonly maxMisses: number) {
    let total = 0;
    for (const letter of entry.answer) {
      if (!alphabet(language).includes(letter)) continue;
      this.occurrences.set(letter, (this.occurrences.get(letter) ?? 0) + 1);
      total++;
    }
    this.total = total;
  }

  get guesses(): ReadonlyMap<string, 'correct' | 'wrong'> { return this.tried; }
  get revealed(): number { return this.lettersRevealed; }
  get misses(): number { return this.patrolStep; }
  get outcome(): 'playing' | 'won' | 'lost' {
    if (this.revealed === this.total) return 'won';
    return this.misses >= this.maxMisses ? 'lost' : 'playing';
  }

  guess(key: string): boolean {
    if (this.outcome !== 'playing' || !/^[a-zA-ZåäöÅÄÖ]$/u.test(key)) return false;
    const letter = key.toUpperCase();
    if (!alphabet(this.language).includes(letter) || this.tried.has(letter)) return false;
    const count = this.occurrences.get(letter);
    if (count) {
      this.tried.set(letter, 'correct');
      this.lettersRevealed += count;
    } else {
      this.tried.set(letter, 'wrong');
      this.patrolStep++;
    }
    return true;
  }
}
