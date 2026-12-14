# Cybertron Learning Quest release verification

## Play-throughs

The Playwright campaign exercises cover an introductory round, English CAT, Swedish KATT, counting and addition in both languages, lowercase and initial-sound tracks, whole-word practice, and district and repair robot unlocks for the current visit. The offline exercises start fresh with networking disabled after a successful cache fill and replay both voice packs. They also verify automatic worker activation, online navigation to new releases, migration from the earlier cache-first worker, and continued playback of old audio in existing tabs. A failed download or an older cached bundle cannot mark the current release ready for offline play.

## Previous release candidate

Build `7e99b0661746915faa43` is available in `dist/` and in the ignored local archive `.local/release/cybertron-learning-quest-7e99b0661746915faa43.zip`. All 216 archived files match `dist/`. The archive SHA-256 is `23A9970A1D00E676196139D89286ACAD64BAD10A40499F4A64F61E8CBB218EEA`.

- Strict TypeScript and the Vite production build passed. All 30 Vitest tests passed. The audio inventory check verified 208 distinct, non-silent PCM recordings.
- The Windows Edge 159.0.4402.55 run passed all 40 scenarios, including eight screenshot comparisons for the menu, maze, word and number prompts at phone and desktop sizes. The strengthened offline unlock scenario and revised audio assertions also passed in focused runs.
- Windows Playwright WebKit 26.5 passed 30 scenarios on build `41d29ea520958c19a528` before the desktop selector layout change. The final build passed focused WebKit checks for the Swedish tutorial, campaign unlocks across language changes, and the landscape layout. Ten cases in the full run were skipped because they use Chromium-specific fixtures, Windows Edge screenshot baselines, or the Web Audio API absent from this Windows WebKit runner.
- Playwright Chromium 149.0.7827.55 passed 37 scenarios in an earlier run, with two Windows Edge snapshot cases skipped. Automated playthroughs of the tutorial, English Word Builder, Swedish Ordbygge and Number Mission are packaged in `.local/release/playthrough-videos.zip`. The recordings show screen activity in build `41d29ea520958c19a528`, before the desktop selector columns were widened.
- Independent route verification checked 4,284 exercise stages from 8,568 origins, including spawn and the preceding correct pickup, for routes that reach the answer without exhausting the retry allowance.

The build evidence above was collected locally. The GitHub Pages workflow records the public URL, Git commit and hosted build ID in its deployment summary. Fluent-language and physical-device acceptance remain open.

## Checks requiring a device or reviewer

| Check | Evidence still needed |
|---|---|
| English and Swedish speech | A fluent listener for each language confirms vocabulary, every letter-name recording, example-word pronunciation and initial-sound prompts. Pay special attention to Swedish W, Å, Ä, Ö and KATT. Confirm the pictures match the spoken labels and the number prompts match the arithmetic. |
| Android Chrome on a physical phone | Complete a touch and swipe round. Rotate while playing, check layout and focus targets, replay a clue after backgrounding, and verify offline cold open. Record phone, OS, and browser versions. |
| Safari on iPhone and iPad | Verify first-gesture audio, rapid replay, independent speech/effects/music volume and ducking, swipe cancellation and pinch, portrait and landscape, safe areas, rendering performance, and offline cold open. Record device and Safari versions. |
| Branded desktop Chrome and Safari | Verify the three mode cards, keyboard play, audio across tab switches, fresh sessions, and automatic release updates. Automated Chromium and WebKit are engine checks. |
| Startup on a physical phone | Measure first uncached visit and a returning visit until the maze responds to input. The Phaser-containing bundle is 1.65 MB before compression and 455 kB with gzip. It triggers Vite’s chunk-size warning. Use measured startup before deciding whether work is needed. |

## Local release checks

Use the pinned Node version and `npm ci`. Run `npm test` and `npm run build`, then run Playwright with `PLAYWRIGHT_CHANNEL=msedge` for the Windows Edge snapshots. Use `PLAYWRIGHT_BROWSER=webkit` without a channel for WebKit. Chromium-only scenarios cover automated touch dispatch, intercepted media failures and the offline worker. Screenshot comparisons use reduced motion and mask the background offline status so that loading timing cannot change the image.
