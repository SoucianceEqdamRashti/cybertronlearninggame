# Alphabet Hunt prompt audio

The two clips in `src/audio/` were generated locally with eSpeak NG via [Spellophone 0.2.1](https://www.npmjs.com/package/@spelling-creator/spellophone/v/0.2.1). Only the resulting mono PCM WAV files are bundled. These synthetic clips allow playback checks on devices without installed language voices.

| Clip | Voice | Script |
|---|---|---|
| `en-gb-b.wav` | `en-gb` | Find the energy cube marked B. |
| `sv-se-b.wav` | `sv` | Hitta energikuben med bokstaven B. |

Both clips were synthesized at 145 words per minute with SSML character mode for B. The generator reported the English letter name as /biː/ and the Swedish letter name as /beː/. The clips still need fluent listening review before release. [Synthesis method](https://spellophone.spellingcreator.org/guide/node#writing-audio-files)
