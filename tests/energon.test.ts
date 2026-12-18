import { describe, expect, it } from 'vitest';
import { RescueRound, attemptLimits } from '../src/energon/game';
import { WordDeck, parseWordBank, wordBanks } from '../src/energon/words';

describe('Energon rounds', () => {
  it('reveals every repeated letter and proportions fuel by position', () => {
    const round = new RescueRound({ answer: 'KATT' }, 'sv-SE', 7);
    expect(round.guess('t')).toBe(true);
    expect(round.guesses.get('T')).toBe('correct');
    expect(round.revealed / round.total).toBe(0.5);
    expect(round.guess('T')).toBe(false);
    expect(round.revealed).toBe(2);
    expect(round.misses).toBe(0);
  });

  it('keeps Å, Ä and Ö distinct and rejects unsupported input', () => {
    const round = new RescueRound({ answer: 'Å Ä Ö' }, 'sv-SE', 7);
    for (const key of ['A', 'O']) expect(round.guess(key)).toBe(true);
    expect(round.guess('a')).toBe(false);
    expect(round.misses).toBe(2);
    expect(round.revealed).toBe(0);
    for (const key of ['ArrowRight', ' ', 'ß', 'ſ', '!', '1', 'É', 'AA']) expect(round.guess(key)).toBe(false);
    for (const key of ['å', 'ä', 'ö']) expect(round.guess(key)).toBe(true);
    expect(round.outcome).toBe('won');
    expect(new RescueRound({ answer: 'CAT' }, 'en-GB', 7).guess('Å')).toBe(false);
  });

  it('wins with one miss left and ends fuel and patrol changes at the boundary', () => {
    const round = new RescueRound({ answer: 'GO, GO!' }, 'en-GB', 2);
    expect(round.total).toBe(4);
    round.guess('X');
    expect(round.guesses.get('X')).toBe('wrong');
    expect(round.misses).toBe(1);
    round.guess('G');
    expect(round.revealed).toBe(2);
    expect(round.outcome).toBe('playing');
    round.guess('O');
    expect(round.outcome).toBe('won');
    expect(round.revealed).toBe(4);
    expect(round.guess('Y')).toBe(false);
    expect(round.misses).toBe(1);
  });

  it('loses only on the final distinct miss and retries with a fresh round', () => {
    const round = new RescueRound({ answer: 'CAT' }, 'en-GB', 2);
    round.guess('A');
    round.guess('X');
    round.guess('x');
    expect(round.misses).toBe(1);
    expect(round.outcome).toBe('playing');
    round.guess('Y');
    expect(round.misses).toBe(2);
    expect(round.outcome).toBe('lost');
    expect(round.guess('C')).toBe(false);
    expect(round.revealed).toBe(1);
    const replay = new RescueRound(round.entry, 'en-GB', round.maxMisses);
    expect(replay.entry).toBe(round.entry);
    expect(replay.misses).toBe(0);
    expect(replay.revealed).toBe(0);
    expect(replay.outcome).toBe('playing');
  });
});

describe('Energon word selection', () => {
  const entries = [{ answer: 'CAT' }, { answer: 'SUN' }, { answer: 'HAT' }];

  it('draws all entries across reloads before repeating and avoids a boundary repeat', () => {
    const data = new Map<string, string>();
    const storage = { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => { data.set(key, value); } };
    const draw = (random: number) => new WordDeck(storage, () => random).next('en-GB', 'easy', entries);
    expect(draw(0.4).answer).toBe('SUN');
    expect(draw(0.9).answer).toBe('HAT');
    const final = draw(0);
    expect(final.answer).toBe('CAT');
    const retry = new RescueRound(final, 'en-GB', attemptLimits.easy);
    expect(retry.entry.answer).toBe('CAT');
    expect(draw(0).answer).toBe('SUN');
    expect(draw(0).answer).toBe('CAT');
    expect(draw(0).answer).toBe('HAT');
  });

  it('keeps pools independent and works in memory when storage throws', () => {
    const denied = () => { throw new Error('Storage unavailable'); };
    const deck = new WordDeck({ getItem: denied, setItem: denied }, () => 0);
    expect(deck.next('en-GB', 'easy', entries).answer).toBe('CAT');
    expect(deck.next('sv-SE', 'easy', entries).answer).toBe('CAT');
    expect(deck.next('en-GB', 'normal', entries).answer).toBe('CAT');
    expect(deck.next('en-GB', 'easy', entries).answer).toBe('SUN');
  });

  it('keeps previously seen answers when a pool changes', () => {
    const deck = new WordDeck(undefined, () => 0);
    expect(deck.next('en-GB', 'easy', entries).answer).toBe('CAT');
    expect(deck.next('en-GB', 'easy', [{ answer: 'CAT' }, { answer: 'DOG' }]).answer).toBe('DOG');
  });

  it('validates every shipped pool and gives the easiest level more tries', () => {
    for (const pools of Object.values(wordBanks)) {
      for (const pool of Object.values(pools)) expect(pool.length).toBeGreaterThan(1);
    }
    expect(attemptLimits.easy).toBeGreaterThan(attemptLimits.normal);
    expect(attemptLimits.normal).toBeGreaterThanOrEqual(attemptLimits.difficult);
  });

  it.each([
    ['easy', 'ÅLAR|A clue', 'alphabet'],
    ['easy', 'A|A clue', '3–4'],
    ['easy', 'CAT', 'clue'],
    ['normal', 'CAT|A clue', '4–6'],
    ['difficult', 'CAT', '7–12'],
    ['veryDifficult', 'A CAT', '3–4 words'],
    ['veryDifficult', 'A CAT IS ON TOP', '3–4 words'],
    ['veryDifficult', 'THE  CAT FLIES', 'spacing'],
  ])('rejects invalid %s entry %s', (difficulty, entry, error) => {
    expect(() => parseWordBank('en-GB', `[${difficulty}]\n${entry}`)).toThrow(error);
  });

  it('rejects duplicate answers across tiers and punctuation variants', () => {
    expect(() => parseWordBank('en-GB', '[easy]\nLION|Big cat\n[normal]\nLION|Big cat')).toThrow('duplicate');
    expect(() => parseWordBank('en-GB', '[veryDifficult]\nTHE CAT FLIES\nTHE CAT FLIES!')).toThrow('duplicate');
  });
});
