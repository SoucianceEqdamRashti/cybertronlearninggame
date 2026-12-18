import type { Language } from '../locale';
import { alphabet, difficulties, type Difficulty, type Entry } from './game';
import english from './en-GB.txt?raw';
import swedish from './sv-SE.txt?raw';

type WordBank = Readonly<Record<Difficulty, readonly Entry[]>>;
const wordLengths = { easy: [3, 4], normal: [4, 6], difficult: [7, 12] } as const;
export const cluePictures = import.meta.glob<string>('../pictures/*.png', { eager: true, import: 'default', query: '?url' });

export function parseWordBank(language: Language, source: string): WordBank {
  const pools: Record<Difficulty, Entry[]> = { easy: [], normal: [], difficult: [], veryDifficult: [] };
  const sections = new Set<Difficulty>();
  const answers = new Set<string>();
  const letters = alphabet(language).join('');
  const phraseWord = new RegExp(`^[${letters}]+(?:['-][${letters}]+)*[,.!?]?$`, 'u');
  const foreign = new RegExp(`[^-${letters} ,.!?']`, 'u');
  let difficulty: Difficulty | undefined;
  for (const [index, raw] of source.split(/\r?\n/).entries()) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const fail = (message: string): never => { throw new Error(`${language} line ${index + 1}: ${message}`); };
    if (line.startsWith('[')) {
      difficulty = difficulties.find(tier => line === `[${tier}]`);
      if (!difficulty) throw new Error(`${language} line ${index + 1}: unknown difficulty section`);
      if (sections.has(difficulty)) fail('duplicate difficulty section');
      sections.add(difficulty);
      continue;
    }
    if (!difficulty) throw new Error(`${language} line ${index + 1}: missing difficulty section`);
    const [answer, clue, picture, ...extra] = line.split('|').map(field => field.trim());
    if (extra.length) fail('expected answer, optional clue and optional picture');
    if (!answer || foreign.test(answer)) fail('answer uses letters outside its alphabet');
    if (difficulty === 'veryDifficult') {
      const words = answer.split(' ');
      if (words.some(word => !phraseWord.test(word))) fail('invalid punctuation or spacing');
      if (words.length < 3 || words.length > 4) fail('expected 3–4 words');
      if (words.some(word => word.replace(/[^\p{L}]/gu, '').length > 12)) fail('phrase words must fit in 12 letter slots');
    } else {
      const [min, max] = wordLengths[difficulty];
      if (answer.length < min || answer.length > max || ![...answer].every(letter => letters.includes(letter))) {
        fail(`expected one word of ${min}–${max} letters`);
      }
    }
    if ((difficulty === 'easy' || difficulty === 'normal') && !clue) fail('missing clue');
    if (picture && !Object.hasOwn(cluePictures, `../pictures/${picture}.png`)) fail('unknown clue picture');
    const identity = answer.replace(/[^\p{L} ]/gu, '');
    if (answers.has(identity)) fail(`duplicate answer ${answer}`);
    answers.add(identity);
    pools[difficulty].push({ answer, clue: clue || undefined, picture: picture || undefined });
  }
  for (const difficulty of difficulties) {
    if (pools[difficulty].length < 2) throw new Error(`${language} ${difficulty}: expected at least two entries`);
  }
  return pools;
}

export const wordBanks: Readonly<Record<Language, WordBank>> = {
  'en-GB': parseWordBank('en-GB', english),
  'sv-SE': parseWordBank('sv-SE', swedish),
};

type DeckState = { seen: string[]; last?: string };
type DeckStorage = Pick<Storage, 'getItem' | 'setItem'>;

export class WordDeck {
  private readonly sessions = new Map<string, DeckState>();

  constructor(private storage?: DeckStorage, private readonly random = Math.random) {}

  private read(key: string): DeckState {
    try {
      const raw = this.storage?.getItem(key);
      if (raw) {
        const saved: DeckState | null = JSON.parse(raw);
        if (saved && Array.isArray(saved.seen)) {
          return {
            seen: saved.seen.filter(answer => typeof answer === 'string'),
            last: typeof saved.last === 'string' ? saved.last : undefined,
          };
        }
      }
    } catch {
      // Private browsing or a damaged save should still allow play.
    }
    return this.sessions.get(key) ?? { seen: [] };
  }

  next(language: Language, difficulty: Difficulty, entries: readonly Entry[]): Entry {
    const key = `cybertron-learning-quest.energon.v1.${language}.${difficulty}`;
    const previous = this.read(key);
    const seen = new Set(previous.seen);
    let available = entries.filter(entry => !seen.has(entry.answer));
    if (!available.length) {
      seen.clear();
      available = entries.length > 1 ? entries.filter(entry => entry.answer !== previous.last) : [...entries];
    }
    const entry = available[Math.floor(this.random() * available.length)];
    seen.add(entry.answer);
    const updated = { seen: entries.filter(candidate => seen.has(candidate.answer)).map(candidate => candidate.answer), last: entry.answer };
    this.sessions.set(key, updated);
    try {
      this.storage?.setItem(key, JSON.stringify(updated));
    } catch {
      this.storage = undefined;
    }
    return entry;
  }
}

function localDeckStorage(): DeckStorage | undefined {
  try { return window.localStorage; } catch { return undefined; }
}

const deck = new WordDeck(localDeckStorage());

export function nextEntry(language: Language, difficulty: Difficulty): Entry {
  return deck.next(language, difficulty, wordBanks[language][difficulty]);
}
