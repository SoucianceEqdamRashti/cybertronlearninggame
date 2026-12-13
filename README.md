# Cybertron Learning Quest

Choose a level to play **Alphabet Hunt**, **Word Builder**, or **Number Mission** in English or Swedish. Use arrow keys, direction buttons, or swipes to move. The optional first-round guide teaches movement and clue replay as you collect **B**.

Each district has a 19 × 14 maze. On wider screens, the controls sit to the left, the objective stays above the board, and the board follows your character if the whole maze cannot fit vertically. On a portrait phone, the maze uses the available width.

| Mode | Learning progression |
|---|---|
| Alphabet Hunt | Uppercase names, lowercase names, sounds at the start of words, and whole-word listening. |
| Word Builder | Illustrated, spoken words. Collect each letter in order, including repeated letters. |
| Number Mission | Count pictured cubes, recognize numerals, and solve additions up to 20. |

Choose the repair robot or one of three pop performers, **Nova**, **Lyra**, and **Echo**, from the start. Clear a district by solving the clue and reaching the green exit. Clearing **Neon Market**, **Transit Works**, and **Sky Gardens** opens new districts, the courier, and two repair robot forms. The level menu shows your score and practice achievements. **Reduce motion** suppresses decorative motion and pickup bursts.

Choose **English** or **Svenska** for game text and prompts. Select **Hear the letter** or **Hear the clue** to replay it. Later spelling exercises offer **Show written clue**. If you change languages mid-round, the game asks before replacing the active round. Saved learning progress and missed-letter practice stay with their language.

Open **Audio settings** to adjust **Spoken clues**, **Sound effects**, and **Music** separately. Set any slider to zero to mute that channel. Music starts when you enter a district and becomes quieter during narration.

After a wrong cube, a short sound and a written cue encourage you to try again. The second miss replays the clue when speech is enabled, the fourth highlights it, and the fifth resets the same level with its original exercise sequence.

Missed letters come back for practice after another letter. English and Swedish keep separate review queues, including when a round restarts or you change languages.

**Relaxed** is the default play style, with a gentler movement pace and no enemies or time limit. Set **Play style → Arcade** for faster movement, one robot on patrol and two robots that pursue you, starting in **Neon Market**. A bump sends you back to the starting tile while keeping the same clue and wrong-pickup count. Changing play style restarts the current round.

Select **Pause** to save your exact spot. The game also saves at new rounds, wrong pickups, completions, and settings changes. A saved round opens paused after a reload, and you can hear the clue before selecting **Resume**. Saves stay in this browser. Use the HTTPS site or the localhost preview for saving. If another tab saves newer progress, reload to continue from that save.

The three districts, twelve word pictures, and audio effects were made for this game. The two language packs include all 26 English and all 29 Swedish letters in both cases. See the [design](docs/design.md), [audio and art provenance](docs/prompt-audio.md), and [release verification and device checklist](docs/release-verification.md).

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

Publish all of `dist/` together. Serve `index.html` and `sw.js` with revalidation, and cache content-hashed assets normally. The level menu says **Ready to play offline** after the service worker has cached the game and both voice packs. Apply an available update from that menu. That saves and reloads the game at its last saved decision point. Old cached build assets are retained to support other open tabs and count toward the browser’s storage quota.

## Publish to GitHub Pages

In the repository’s **Settings → Pages**, set the source to **GitHub Actions**. Run **Publish game to GitHub Pages** from the default branch in the **Actions** tab. The workflow tests and builds the game, publishes `dist/`, and checks that the public URL serves the expected build. The deployment summary includes the game link, commit and build ID. Pull requests run the tests and build without publishing.
