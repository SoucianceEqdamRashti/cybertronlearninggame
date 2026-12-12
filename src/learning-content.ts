import type { Exercise } from './alphabet-hunt';
import type { Language } from './locale';
import { alphabetLetters as alphabets, examples, firstSums, laterSums, words } from './lesson-inventory';

export const gameModes = ['alphabet', 'words', 'numbers'] as const;
export type GameMode = typeof gameModes[number];
export const learningLevels = ['intro', 'practice', 'challenge', 'expert'] as const;
export type LearningLevel = typeof learningLevels[number];
export type Curriculum = `${GameMode}-${LearningLevel}`;

const recordings = import.meta.glob<string>('./lesson-audio/*.wav', { eager: true, import: 'default', query: '?url' });
const pictures = import.meta.glob<string>('./pictures/*.png', { eager: true, import: 'default', query: '?url' });

function letterChoices(letter: string, alphabet: string, amount: number): string[] {
  const index = alphabet.indexOf(letter);
  return Array.from({ length: amount }, (_, offset) => alphabet[(index + offset) % alphabet.length]);
}

function numberChoices(value: number, max: number, count: number): string[] {
  return Array.from({ length: count }, (_, offset) => String((value + offset) % (max + 1)));
}

function exercise(language: Language, id: string, prompt: string, answers: readonly string[], options: {
  choices: (answer: string) => string[]; picture?: string; count?: number; word?: string;
}): Exercise {
  const stem = id.startsWith('count-') ? 'count' : id;
  const path = `./lesson-audio/${language.toLowerCase()}-${stem}.wav`;
  const audio = recordings[path];
  if (!audio) throw new Error(`Missing lesson recording ${path}`);
  const picture = options.picture ? pictures[`./pictures/${options.picture}.png`] : undefined;
  if (options.picture && !picture) throw new Error(`Missing lesson picture ${options.picture}`);
  const steps = answers.map(letter => ({ letter, choices: options.choices(letter) }));
  return { ...steps[0], audio, lesson: { id, prompt, picture, count: options.count, word: options.word, steps } };
}

export function curriculum(mode: GameMode, level: LearningLevel): Curriculum {
  return `${mode}-${level}`;
}

export function lessonIds(language: Language, key: Curriculum): string[] {
  if (key === 'alphabet-intro') return [];
  if (key === 'alphabet-practice') return [...alphabets[language].toLowerCase()].map(letter => `lower-${letter}`);
  if (key === 'alphabet-challenge') return examples[language].map(word => `sound-${word}`);
  if (key === 'alphabet-expert') return words.map(word => `word-${word.id}`);
  if (key.startsWith('words-')) {
    const level = key.split('-')[1];
    const start = level === 'intro' ? 0 : level === 'practice' ? 3 : 6;
    return words.slice(start, start + 6).map(word => `word-${word.id}`);
  }
  if (key === 'numbers-intro') return [1, 2, 3, 4, 5].map(value => `count-${value}`);
  if (key === 'numbers-practice') return Array.from({ length: 11 }, (_, value) => [`count-${value}`, `number-${value}`]).flat();
  return (key === 'numbers-expert' ? [...firstSums, ...laterSums] : firstSums).map(([first, second]) => `sum-${first}-${second}`);
}

export function selectLesson(language: Language, key: Curriculum, sequence: number, reviewId?: string): Exercise {
  const ids = lessonIds(language, key);
  const id = reviewId ?? ids[sequence % ids.length];
  if (!ids.includes(id)) throw new Error(`Unknown lesson ${id} in ${key}`);
  const sv = language === 'sv-SE';
  const alphabet = alphabets[language];
  const amount = key.endsWith('-intro') ? 3 : key.endsWith('-expert') ? 5 : 4;
  if (id.startsWith('lower-')) {
    const answer = id.slice(6);
    return exercise(language, id, sv ? `Hitta lilla ${answer}.` : `Find lowercase ${answer}.`, [answer], {
      choices: letter => letterChoices(letter, alphabet.toLowerCase(), amount),
    });
  }
  if (id.startsWith('sound-')) {
    const word = id.slice(6);
    const answer = word[0].toUpperCase();
    return exercise(language, id, sv ? `Vilken bokstav börjar ${word} med?` : `Which letter starts ${word}?`, [answer], {
      choices: letter => letterChoices(letter, alphabet, amount),
    });
  }
  if (id.startsWith('word-')) {
    const entry = words.find(word => word.id === id.slice(5))!;
    const word = entry[language].toUpperCase();
    const prompt = sv ? 'Samla bokstäverna i rätt ordning.' : 'Collect the letters in order.';
    return exercise(language, id, prompt, [...word], {
      choices: letter => letterChoices(letter, alphabet, amount), word,
      picture: key.startsWith('words-') ? entry.id : undefined,
    });
  }

  const [kind, first, second] = id.split('-');
  const value = Number(first);
  const answer = kind === 'sum' ? value + Number(second) : value;
  const prompt = kind === 'count'
    ? sv ? 'Räkna energikuberna.' : 'Count the energy cubes.'
    : kind === 'number'
      ? sv ? `Hitta talet ${value}.` : `Find the number ${value}.`
      : sv ? `Vad är ${first} + ${second}?` : `What is ${first} + ${second}?`;
  return exercise(language, id, prompt, [String(answer)], {
    choices: letter => numberChoices(Number(letter), key === 'numbers-intro' ? 5 : key === 'numbers-expert' ? 20 : 10, amount),
    count: kind === 'count' ? value : undefined,
  });
}
