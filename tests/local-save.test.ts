import { Motion } from '../src/movement';
import { expect, it } from 'vitest';
import { AlphabetHuntPractice } from '../src/alphabet-hunt';
import { Campaign } from '../src/campaign';
import { decodeSave } from '../src/local-save';
import { createRound, exitTile } from '../src/maze';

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
    expected: { ...startingRound, patrolStep: 1, player: { x: 2, y: 1 }, wrongPickups: 1 },
  };
}

it('reconstructs the seeded maze and a review in the saved language', () => {
  const { expected, ...save } = reviewSave();
  const loaded = decodeSave(JSON.stringify(save));
  if (typeof loaded === 'string') throw new Error(loaded);

  expect(loaded.round).toEqual(expected);
  expect(loaded.speed).toBe('normal');
  expect(loaded.round.patrolStep).toBe(1);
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
  expect(decodeSave(JSON.stringify({ ...save, version: 6 }))).toBe('unsupported');
  expect(decodeSave(JSON.stringify({ ...save, round: { ...save.round, player: { x: 0, y: 0 } } }))).toBe('invalid');
  expect(decodeSave(JSON.stringify({ ...save, round: { ...save.round, patrolStep: 99 } }))).toBe('invalid');
  expect(decodeSave(JSON.stringify({ ...save, round: { ...save.round, wrongPickups: 5 } }))).toBe('invalid');
  expect(decodeSave(JSON.stringify({ ...save, practice: { ...save.practice, pending: { 'en-GB': ['Å'], 'sv-SE': [] } } }))).toBe('invalid');
});

it('preserves a completed version 3 district and moves its checkpoint to the expanded exit', () => {
  const practice = new AlphabetHuntPractice();
  const campaign = new Campaign();
  campaign.state.mode = 'numbers';
  campaign.state.districtPlay = true;
  campaign.state.cleared = ['neon'];
  campaign.state.score = 35;
  const saved = decodeSave(JSON.stringify({
    version: 3, playStyle: 'relaxed', roundNumber: 0, patrolRemainingMs: 650, tutorialComplete: true,
    audio: { speech: 100, effects: 100 }, practice: practice.checkpoint(), campaign: campaign.state,
    round: { player: { x: 10, y: 6 }, patrolStep: null, wrongPickups: 0, status: 'complete', stage: 1 },
  }));
  if (typeof saved === 'string') throw new Error(saved);
  expect(saved.round).toMatchObject({ player: exitTile, status: 'complete', hunters: [] });
  expect(saved.campaign.state.score).toBe(35);
  expect(saved.tutorialComplete).toBe(true);
});

it('restores a version 4 checkpoint in the extension with both pursuing robots', () => {
  const { expected: _expected, ...save } = reviewSave();
  const newer = {
    ...save, version: 4, tutorialComplete: true, audio: { speech: 100, effects: 100 },
    round: { ...save.round, player: { x: 15, y: 12 }, hunters: [{ x: 16, y: 5 }, { x: 10, y: 12 }] },
  };
  const loaded = decodeSave(JSON.stringify(newer));
  if (typeof loaded === 'string') throw new Error(loaded);
  expect(loaded.round).toMatchObject(newer.round);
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

it('restores a mid-turn Arcade checkpoint and rejects an edge through a wall', () => {
  const { expected, ...save } = reviewSave();
  const motion = new Motion(expected);
  motion.tap('right');
  motion.advance(35, () => expected, () => {}, () => {});
  motion.tap('down');
  const snapshot = {
    ...save, version: 5, tutorialComplete: true, audio: { speech: 100, effects: 100 },
    round: { ...save.round, hunters: expected.hunters }, motion: motion.checkpoint(),
  };
  const loaded = decodeSave(JSON.stringify(snapshot));
  if (typeof loaded === 'string') throw new Error(loaded);
  const resumed = new Motion(loaded.round, loaded.motion);
  expect(resumed.player).toEqual(motion.player);
  expect(resumed.robots).toEqual(motion.robots);
  expect(resumed.checkpoint().turn).toBe('down');
  snapshot.motion.edge = 'up';
  expect(decodeSave(JSON.stringify(snapshot))).toBe('invalid');
});
