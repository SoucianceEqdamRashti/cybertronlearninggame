import { expect, it } from 'vitest';
import { AlphabetHuntPractice, selectExercise } from '../src/alphabet-hunt';

it.each([
  { language: 'en-GB', alphabet: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' },
  { language: 'sv-SE', alphabet: 'ABCDEFGHIJKLMNOPQRSTUVWXYZÅÄÖ' },
] as const)('uses the complete $language alphabet and matching recordings', ({ language, alphabet }) => {
  const exercises = Array.from(alphabet, (_, roundNumber) => selectExercise(language, roundNumber));

  expect(exercises.map(exercise => exercise.letter).join('')).toBe(`${alphabet.slice(1)}A`);
  expect(selectExercise(language, alphabet.length)).toEqual(exercises[0]);

  for (const { letter, audio, choices } of exercises) {
    expect(decodeURIComponent(audio).split('/').at(-1)).toBe(`${language.toLowerCase()}-${letter.toLowerCase()}.wav`);
    expect(choices).toHaveLength(4);
    expect(new Set(choices).size).toBe(4);
    expect(choices).toContain(letter);
    expect(choices.every(choice => alphabet.includes(choice))).toBe(true);
  }
});

it('inserts one review after another letter and resumes the regular sequence after a clean review', () => {
  const practice = new AlphabetHuntPractice();
  practice.recordMiss();
  practice.recordMiss();
  practice.completeExercise();

  practice.advance();
  expect(practice.exercise.letter).toBe('C');
  practice.advance();
  expect(practice.exercise).toEqual(selectExercise('en-GB', 0));
  practice.completeExercise();
  practice.advance();
  expect(practice.exercise.letter).toBe('D');
  practice.advance();
  expect(practice.exercise.letter).toBe('E');
});

it('keeps skipped and missed reviews queued with another exercise between repeats', () => {
  const practice = new AlphabetHuntPractice();
  practice.recordMiss();
  practice.advance(); // C
  practice.advance(); // Review B
  expect(practice.exercise.letter).toBe('B');

  practice.advance(); // Skip review B
  expect(practice.exercise.letter).toBe('D');
  practice.advance();
  expect(practice.exercise.letter).toBe('B');
  practice.recordMiss();
  practice.completeExercise();

  practice.advance();
  expect(practice.exercise.letter).toBe('E');
  practice.advance();
  expect(practice.exercise.letter).toBe('B');
});

it('gives each queued letter a turn even when the first review is skipped', () => {
  const practice = new AlphabetHuntPractice();
  practice.recordMiss(); // B
  practice.advance();
  practice.recordMiss(); // C
  practice.advance();
  expect(practice.exercise.letter).toBe('B');
  practice.advance();
  expect(practice.exercise.letter).toBe('D');
  practice.advance();
  expect(practice.exercise.letter).toBe('C');
  practice.completeExercise();
  practice.advance();
  expect(practice.exercise.letter).toBe('E');
  practice.advance();
  expect(practice.exercise.letter).toBe('B');
});
