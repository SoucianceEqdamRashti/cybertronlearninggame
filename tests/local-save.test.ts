import { expect, it } from 'vitest';
import { AlphabetHuntPractice } from '../src/alphabet-hunt';
import { decodeSave } from '../src/local-save';
import { advancePatrol, createRound } from '../src/maze';

function reviewSave() {
  const practice = new AlphabetHuntPractice();
  practice.recordMiss();
  practice.changeLanguage('sv-SE');
  practice.recordMiss();
  practice.advance();
  practice.advance();
  practice.recordMiss();
  const startingRound = createRound(2, practice.exercise, 'arcade');
  return {
    version: 1, playStyle: 'arcade', roundNumber: 2, patrolRemainingMs: 125,
    practice: practice.checkpoint(),
    round: { player: { x: 2, y: 1 }, patrolStep: 1, wrongPickups: 1, status: 'playing' },
    expected: { ...advancePatrol(startingRound), player: { x: 2, y: 1 }, wrongPickups: 1 },
  };
}

it('reconstructs the seeded maze and a review in the saved language', () => {
  const { expected, ...save } = reviewSave();
  const loaded = decodeSave(JSON.stringify(save));
  if (typeof loaded === 'string') throw new Error(loaded);

  expect(loaded.round).toEqual(expected);
  expect(loaded.patrolRemainingMs).toBe(125);
  expect(loaded.audio).toEqual({ speech: 100, effects: 100 });
  expect(loaded.practice.checkpoint()).toEqual(save.practice);
  loaded.practice.completeExercise();
  expect(loaded.practice.checkpoint().pending).toEqual({ 'en-GB': ['B'], 'sv-SE': ['B'] });
});

it('reconstructs a finished round without restoring its collected cube or awarding completion again', () => {
  const practice = new AlphabetHuntPractice();
  practice.completeExercise();
  const save = {
    version: 1, playStyle: 'relaxed', roundNumber: 0, patrolRemainingMs: 650,
    practice: practice.checkpoint(),
    round: { player: { x: 11, y: 1 }, patrolStep: null, wrongPickups: 0, status: 'complete' },
  };
  const loaded = decodeSave(JSON.stringify(save));
  if (typeof loaded === 'string') throw new Error(loaded);

  expect(loaded.round.cubes.map(cube => cube.letter)).not.toContain('B');
  expect(loaded.practice.checkpoint().completedRounds).toBe(1);
});

it('rejects invalid snapshots and preserves unfamiliar versions for the matching release', () => {
  const { expected, ...save } = reviewSave();
  expect(decodeSave('{')).toBe('invalid');
  expect(decodeSave(JSON.stringify({ ...save, version: 4 }))).toBe('unsupported');
  expect(decodeSave(JSON.stringify({ ...save, round: { ...save.round, player: { x: 0, y: 0 } } }))).toBe('invalid');
  expect(decodeSave(JSON.stringify({ ...save, round: { ...save.round, patrolStep: 99 } }))).toBe('invalid');
  expect(decodeSave(JSON.stringify({ ...save, round: { ...save.round, wrongPickups: 5 } }))).toBe('invalid');
  expect(decodeSave(JSON.stringify({ ...save, practice: { ...save.practice, pending: { 'en-GB': ['Å'], 'sv-SE': [] } } }))).toBe('invalid');
});

it('keeps both version 2 audio levels, including zero, and validates damaged volumes', () => {
  const { expected, ...save } = reviewSave();
  const versionTwo = { ...save, version: 2, audio: { speech: 0, effects: 35 } };
  const loaded = decodeSave(JSON.stringify(versionTwo));
  if (typeof loaded === 'string') throw new Error(loaded);

  expect(loaded.audio).toEqual({ speech: 0, effects: 35 });
  expect(decodeSave(JSON.stringify({ ...versionTwo, audio: { speech: -5, effects: 35 } }))).toBe('invalid');
  expect(decodeSave(JSON.stringify({ ...versionTwo, audio: { speech: 0, effects: 101 } }))).toBe('invalid');
  expect(decodeSave(JSON.stringify({ ...versionTwo, audio: { speech: 33, effects: 35 } }))).toBe('invalid');
});
