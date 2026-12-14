# Cybertron Learning Quest

## Start playing

1. Tap the Swedish or British flag.
2. Pick **Easy / Lätt**, **Normal**, **Difficult / Svår** or **Very Difficult / Mycket svår**. The mazes are 13 × 9, 15 × 11, 17 × 13 and 19 × 14 tiles respectively. Easy has no patrol robots. The other levels use faster movement and larger districts.
3. Pick a hero and tap 🚀. Find the cube that matches the clue, then reach the green gate. Tap the clue to hear it again. Hold an arrow key or touch arrow to keep moving, or tap once to move one tile. A swipe also moves one tile.

The header has a Back button and a ⚙️ settings menu. Open the gear to pause, resume, restart the current clue, change learning settings or adjust spoken clues, sound effects and music. Music gets quieter under narration and keeps playing when you switch browser tabs. On a portrait phone the clue sits above the board and the large arrows are centered below it.

**Next** takes you from Alphabet Hunt in Neon Market to Word Builder in Transit Works, then Number Mission in Sky Gardens. The three districts repeat with new clues. **Learning** lets you select a mode and learning level separately. Starting a level there stays on that track.

| Mode | Learning progression |
|---|---|
| Alphabet Hunt | Uppercase names, lowercase names, sounds at the start of words, and whole-word listening. |
| Word Builder | Illustrated, spoken words. Collect each letter in order, including repeated letters. |
| Number Mission | Count pictured cubes, recognize numerals, and solve additions up to 20. |

Choose the repair robot or one of three pop performers, **Nova**, **Lyra**, and **Echo**, from the start. Clearing districts unlocks the courier and two repair robot forms for the current visit. A playful emoji appears above the hero after a wrong pickup. The second miss replays the clue when speech is enabled and the fourth highlights it. A patrol collision sends you back to the starting tile, and five misses on a level with patrols restart that clue.

Every visit or reload starts at language selection with fresh progress and settings. The game caches its assets and both language packs for offline play.

See the [design](docs/design.md), [audio and art provenance](docs/prompt-audio.md), and [release verification and device checklist](docs/release-verification.md).

## Run locally

Use the Node.js version in [.node-version](.node-version). From the repository directory:

```sh
npm ci
npm run dev
```

Open the localhost URL printed by Vite.

## Validate and build

```sh
npm test
npm run build
npx playwright install chromium
npm run test:browser
```

To use an installed Microsoft Edge for browser tests, set `PLAYWRIGHT_CHANNEL` to `msedge`. The browser tests serve the production build on localhost. Use `npm run preview` to try that build manually. The build output in `dist/` can be served by a static HTTPS host.

For WebKit checks, install the pinned browser with `npx playwright install webkit` and set `PLAYWRIGHT_BROWSER=webkit` with `PLAYWRIGHT_CHANNEL` unset. Windows Edge owns the phone and desktop screenshot baselines. Update those snapshots only after inspecting intentional visual changes.

Publish all of `dist/` together. Serve `index.html` and `sw.js` with revalidation, and cache content-hashed assets normally. Opening or refreshing the game online loads the current release automatically. Open rounds can continue on their original release. In **⚙️ → Learning**, **Ready to play offline** means the service worker has cached the game and both voice packs. Offline visits open the latest fully cached release. Old cached build assets support other open tabs and count toward the browser’s storage quota.

Browsers with the original cache-first worker can show the previous release during the first visit that downloads the automatic updater. Subsequent visits use the new worker after it finishes caching.

## Publish to GitHub Pages

In the repository’s **Settings → Pages**, set the source to **GitHub Actions**. Run **Publish game to GitHub Pages** from the default branch in the **Actions** tab. The workflow tests and builds the game, publishes `dist/`, and checks that the public URL serves the expected build. The deployment summary includes the game link, commit and build ID. Pull requests run the tests and build without publishing.
