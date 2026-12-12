export const alphabetLetters = { 'en-GB': 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'sv-SE': 'ABCDEFGHIJKLMNOPQRSTUVWXYZÅÄÖ' };

export const words = [
  { id: 'cat', 'en-GB': 'cat', 'sv-SE': 'katt' },
  { id: 'sun', 'en-GB': 'sun', 'sv-SE': 'sol' },
  { id: 'book', 'en-GB': 'book', 'sv-SE': 'bok' },
  { id: 'hat', 'en-GB': 'hat', 'sv-SE': 'hatt' },
  { id: 'fish', 'en-GB': 'fish', 'sv-SE': 'fisk' },
  { id: 'apple', 'en-GB': 'apple', 'sv-SE': 'äpple' },
  { id: 'bear', 'en-GB': 'bear', 'sv-SE': 'björn' },
  { id: 'rocket', 'en-GB': 'rocket', 'sv-SE': 'raket' },
  { id: 'moon', 'en-GB': 'moon', 'sv-SE': 'måne' },
  { id: 'apple-tree', 'en-GB': 'tree', 'sv-SE': 'träd' },
  { id: 'flower', 'en-GB': 'flower', 'sv-SE': 'blomma' },
  { id: 'rabbit', 'en-GB': 'rabbit', 'sv-SE': 'kanin' },
] as const;

export const examples = {
  'en-GB': ['fish', 'moon', 'sun', 'hat', 'bear', 'rocket', 'cat', 'top'],
  'sv-SE': ['fisk', 'måne', 'sol', 'hatt', 'björn', 'raket', 'katt', 'äpple'],
} as const;

export const firstSums = [[2, 2], [3, 2], [5, 1], [4, 3], [6, 2], [3, 6], [9, 1]] as const;
export const laterSums = [[7, 4], [6, 6], [10, 3], [9, 5], [8, 7], [12, 4], [9, 8], [11, 7], [10, 9], [12, 8]] as const;
