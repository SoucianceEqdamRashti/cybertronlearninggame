# Alphabet Hunt audio

## Spoken prompts

The 55 uppercase clips in `src/audio/` and 153 lesson clips plus ten instruction clips in `src/lesson-audio/` were generated locally with eSpeak NG via Spellophone 0.2.1. The game bundles mono PCM WAV files and can play them on devices without installed language voices. [Spellophone 0.2.1](https://www.npmjs.com/package/@spelling-creator/spellophone/v/0.2.1)

| Files | Voice | Inventory | Script |
|---|---|---|---|
| `en-gb-<letter>.wav` | `en-gb` | A–Z | Find the energy cube marked {letter}. |
| `sv-se-<letter>.wav` | `sv` | A–Z, Å, Ä, Ö | Hitta energikuben med bokstaven {letter}. |

The engine synthesized each line at 145 words per minute and used SSML character mode for the letter. Filenames use the lowercase letter. The synthesis engine reported /oː/, /ɛː/ and /øː/ for standalone Swedish Å, Ä and Ö. Fluent listening review of the full clips and playback checks on physical devices remain pending before release. [Synthesis method](https://spellophone.spellingcreator.org/guide/node#writing-audio-files)

Each language has five additional recordings for difficulty, character selection, returning players, movement and the exit gate. Lowercase prompts use the same voice and pace. Initial-sound prompts speak a familiar example word in context. Whole-word clips say the word, and Number Mission has counting, recognition, and addition clips. The [lesson inventory](../src/lesson-inventory.ts) is shared by the game and the [lesson voice generator](../tools/generate-lesson-audio.mjs). Install `@spelling-creator/spellophone@0.2.1` in an isolated tool directory and run `node tools/generate-lesson-audio.mjs <tool-directory>` to regenerate those lesson WAVs.

## Wrong-pickup sound

`src/sounds/wrong-pickup.wav` is an original 170 ms effect synthesized for this game from two descending sine sweeps with a soft envelope. It is a mono, 16-bit PCM WAV at 22,050 Hz. The effect yields to the second-miss replay when speech is enabled and whenever a clue is already playing. Written feedback appears on every miss.

The original district loop and pickup and patrol cues use simple synthesized tones. Run `node tools/generate-music.mjs` to regenerate them. The original 40-pixel word illustrations are drawn by `python tools/generate-pictures.py`. The game renders the character sprites, district palettes, and motion effects from the TypeScript artwork sources. The supplied reference images informed the direction and are excluded from the build.
