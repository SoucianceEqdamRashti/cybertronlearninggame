import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { alphabetLetters, examples, firstSums, laterSums, words } from '../src/lesson-inventory.ts';

const packageDirectory = process.argv[2];
if (!packageDirectory) throw new Error('Pass the directory containing the pinned Spellophone installation.');
const require = createRequire(resolve(packageDirectory, 'package.json'));
const { createEspeak, encodeWav } = await import(pathToFileURL(require.resolve('@spelling-creator/spellophone/node')));
const engine = await createEspeak();
const destination = new URL('../src/lesson-audio/', import.meta.url);
await mkdir(destination, { recursive: true });

for (const language of ['en-GB', 'sv-SE']) {
  const swedish = language === 'sv-SE';
  const lines = swedish ? {
    difficulty: 'Välj hur svårt det ska vara. En stjärna är lätt. Då finns det inga fiender.',
    character: 'Välj vem du vill spela som. Tryck på en bild.',
    resume: 'Tryck på den gröna pilen för att fortsätta, eller välj hur svårt det ska vara.',
    gate: 'Gå till den gröna porten längst ner till höger.',
    move: 'Tryck på pilarna eller svep för att flytta dig.',
  } : {
    difficulty: 'Choose how hard to play. One star is easy. There are no enemies.',
    character: 'Choose who to play as. Tap a picture.',
    resume: 'Tap the green arrow to continue, or choose how hard to play.',
    gate: 'Go to the green gate at the bottom right.',
    move: 'Tap the arrows or swipe to move.',
  };
  for (const letter of alphabetLetters[language]) {
    lines[`lower-${letter.toLowerCase()}`] = `${swedish ? 'Hitta lilla' : 'Find lowercase'} <say-as interpret-as="characters">${letter}</say-as>.`;
  }
  for (const { id, [language]: word } of words) lines[`word-${id}`] = `${word}.`;
  for (const word of examples[language]) {
    lines[`sound-${word}`] = swedish ? `Lyssna på det första ljudet i ${word}.` : `Listen to the first sound in ${word}.`;
  }
  for (let value = 0; value <= 10; value += 1) lines[`number-${value}`] = swedish ? `Hitta talet ${value}.` : `Find the number ${value}.`;
  lines.count = swedish ? 'Räkna energikuberna.' : 'Count the energy cubes.';
  for (const [first, second] of [...firstSums, ...laterSums]) {
    lines[`sum-${first}-${second}`] = swedish ? `Vad är ${first} plus ${second}?` : `What is ${first} plus ${second}?`;
  }
  for (const [id, text] of Object.entries(lines)) {
    const { samples, sampleRate } = engine.synthesize(text, { voice: swedish ? 'sv' : 'en-gb', rate: 145, ssml: true });
    await writeFile(new URL(`${language.toLowerCase()}-${id}.wav`, destination), encodeWav(samples, sampleRate));
  }
}
