import { describe, expect, it } from 'vitest';
import { selectExercise } from '../src/alphabet-hunt';
import { Campaign, parseCampaign } from '../src/campaign';
import { curriculum, gameModes, learningLevels, lessonIds, selectLesson } from '../src/learning-content';
import { createRound, directions, exitIsOpen, exitTile, move, roundAnswer, type Direction, type Tile } from '../src/maze';
import { avatarAvailable, formAvailable, worldAvailable } from '../src/campaign';
import { worldIds } from '../src/worlds';

const location = ({ x, y }: Tile) => `${x},${y}`;

function legalTiles(round: ReturnType<typeof createRound>, avoidDistractors = false): Set<string> {
  const visited = new Set<string>();
  const pending = [round.player];
  for (const tile of pending) {
    if (visited.has(location(tile))) continue;
    visited.add(location(tile));
    for (const direction of directions) {
      const cubes = avoidDistractors ? round.cubes.filter(cube => cube.letter !== roundAnswer(round)) : [];
      const next = move({ ...round, player: tile, cubes }, direction);
      if (next.status !== 'retry' && !visited.has(location(next.player))) pending.push(next.player);
    }
  }
  return visited;
}

describe('Campaign lessons', () => {
  it.each(['en-GB', 'sv-SE'] as const)('loads valid localized media and reachable stages for %s in every district', language => {
    for (const mode of gameModes) {
      for (const level of learningLevels) {
        const key = curriculum(mode, level);
        for (const [seed, id] of lessonIds(language, key).entries()) {
          const exercise = selectLesson(language, key, seed);
          expect(exercise.lesson?.id).toBe(id);
          expect(exercise.audio).toBeTruthy();
          if (mode === 'words') expect(exercise.lesson?.picture).toBeTruthy();
          for (const world of worldIds) {
            let round = createRound(seed + 20, exercise, 'relaxed', world);
            let previous: string | undefined;
            for (const stage of exercise.lesson!.steps) {
              const answer = round.cubes.find(cube => cube.letter === stage.letter)!;
              expect(answer).toBeDefined();
              expect(location(answer.tile)).not.toBe(previous);
              expect(legalTiles(round, true).has(location(answer.tile))).toBe(true);
              expect(legalTiles({ ...round, player: { x: 1, y: 1 } }, true).has(location(answer.tile))).toBe(true);
              expect(new Set(round.cubes.map(cube => cube.letter)).size).toBe(stage.choices.length);
              round = pickup(round, answer.tile);
              previous = location(answer.tile);
            }
            expect(exitIsOpen(round)).toBe(true);
            expect(legalTiles(round).has(location(exitTile))).toBe(true);
            expect(pickup(round, exitTile).status).toBe('complete');
          }
        }
      }
    }
  });

  it('keeps the first exit locked and restarts the entire word after five wrong pickups', () => {
    const exercise = selectLesson('sv-SE', 'words-intro', 0);
    expect(exercise.lesson?.steps.map(stage => stage.letter)).toEqual(['K', 'A', 'T', 'T']);
    const start = createRound(0, exercise, 'arcade');
    expect(pickup(start, exitTile).status).toBe('playing');
    const answer = start.cubes.find(cube => cube.letter === 'K')!;
    let round = pickup(start, answer.tile);
    expect(roundAnswer(round)).toBe('A');
    const wrong = round.cubes.find(cube => cube.letter !== 'A')!;
    for (let attempt = 0; attempt < 5; attempt += 1) round = pickup(round, wrong.tile);
    expect(round).toEqual({ ...start, status: 'restarted' });
  });

  it('uses the sum as the answer and puts each number in the choices only once', () => {
    const lessons = lessonIds('en-GB', 'numbers-expert');
    for (let index = 0; index < lessons.length; index += 1) {
      const [, left, right] = lessons[index].split('-');
      const exercise = selectLesson('en-GB', 'numbers-expert', index);
      expect(Number(exercise.letter)).toBe(Number(left) + Number(right));
      expect(Number(exercise.letter)).toBeLessThanOrEqual(20);
      expect(exercise.choices.filter(choice => choice === exercise.letter)).toHaveLength(1);
    }
  });

  it('keeps scheduled word reviews before moving on to counting', () => {
    const campaign = new Campaign();
    Object.assign(campaign.state, { guided: true, districtPlay: true });
    const lesson = () => campaign.exercise('en-GB', selectExercise('en-GB', 0), '');
    function finish() {
      const current = lesson();
      campaign.complete('en-GB', current, false);
      campaign.advance('en-GB', current);
      campaign.nextDistrict();
    }
    finish();
    expect(campaign.state).toMatchObject({ world: 'transit', mode: 'words' });
    const first = lesson().lesson!.word;
    campaign.recordMiss('en-GB', lesson());
    finish();
    expect(campaign.state).toMatchObject({ world: 'garden', mode: 'numbers' });
    finish();
    expect(campaign.state).toMatchObject({ world: 'neon', mode: 'alphabet' });
    finish();
    expect(lesson().lesson!.word).not.toBe(first);
    finish();
    expect(lesson().lesson!.word).toBe(first);
    finish();
    expect(campaign.state.reviewed).toBe(true);
    expect(campaign.state.mode).toBe('numbers');
  });

  it('unlocks districts and characters across languages and keeps review queues in the original course', () => {
    const campaign = new Campaign();
    campaign.state.mode = 'words';
    campaign.state.districtPlay = true;
    const fallback = selectExercise('en-GB', 0);
    const english = campaign.exercise('en-GB', fallback, '');
    campaign.recordMiss('en-GB', english);
    campaign.advance('en-GB', english);
    const next = campaign.exercise('en-GB', fallback, '');
    expect(next.lesson?.id).not.toBe(english.lesson?.id);
    campaign.advance('en-GB', next);
    expect(campaign.exercise('en-GB', fallback, '').lesson?.id).toBe(english.lesson?.id);
    campaign.complete('en-GB', english, false);
    expect(campaign.state.reviewed).toBe(true);
    expect(worldAvailable('transit', campaign.state.cleared)).toBe(true);
    expect(avatarAvailable('courier', campaign.state.cleared)).toBe(true);
    expect(campaign.state.courses['sv-SE:words-intro']).toBeUndefined();
    campaign.state.world = 'transit';
    campaign.state.review = null;
    campaign.complete('sv-SE', campaign.exercise('sv-SE', fallback, ''), false);
    expect(worldAvailable('garden', campaign.state.cleared)).toBe(true);
    expect(formAvailable('turbo', campaign.state.cleared)).toBe(true);
    campaign.state.world = 'garden';
    campaign.complete('sv-SE', campaign.exercise('sv-SE', fallback, ''), false);
    expect(formAvailable('lumen', campaign.state.cleared)).toBe(true);
    expect(parseCampaign(JSON.parse(JSON.stringify(campaign.state)), 'sv-SE')).toEqual(campaign.state);
  });
});

function pickup(round: ReturnType<typeof createRound>, destination: Tile) {
  const from: Tile = { x: destination.x - 1, y: destination.y };
  return move({ ...round, player: from }, 'right' satisfies Direction);
}
