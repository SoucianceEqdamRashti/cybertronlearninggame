# Cybertron Learning Quest

## Start playing

1. Tap the Swedish or British flag.
2. Pick **Maze / Labyrint**, **Energon Rescue / Energonräddningen**, **Robot Pet Rescue / Robotdjursräddningen**, or **Cybertron Robo Café / Robotkaféet**.
3. Pick **Easy / Lätt**, **Normal**, **Difficult / Svår** or **Very Difficult / Mycket svår**, then choose your hero to start.

Use the back button to return to the game picker with your choices. Select a game to play with the same choices, or use **Change difficulty or hero** to update them.

## Cybertron Robo Café

Choose a customer's ticket, match its pictures and quantities at the fridge and pantry, and tap the kitchen stations shown on the ticket. Take the tray and serve it to the matching seat. The shelves draw from 50 ingredients as orders change. Fruit salad and sushi appear in the opening shift at every level.

Customer patience starts at 120 seconds on Easy, 90 on Normal, 75 on Difficult, and 60 on Very Difficult. Each step beyond the basic version of the recipe adds 10 seconds. New seats open gradually. The clock stops during the tutorial, pause and help dialogs, and when the browser is inactive. On Easy an overdue customer stays and the bonus cube expires. On higher levels an overdue customer says goodbye and a new customer takes their place. Cubes already earned count toward your collection, and the next unlock appears at the top of the café.

## Robot Pet Rescue

Pick a bridge piece and tap a rooftop gap to place it. Use **Rotate** and **Undo** to adjust your bridge. Press **Go!** when you think the kitten can reach your hero. If the route is incomplete, the game marks where the kitten can get to. The first three rooftops introduce a straight bridge, a corner, and a route around a garden. **Next rescue** continues through 13 Easy, 18 Normal, 23 Difficult, or 33 Very Difficult rooftops before looping. The two rescue games share a mute setting.

## Maze

Tap 🚀, find the cube that matches the clue, then reach the green gate. Tap the clue to hear it again. Hold an arrow key or touch arrow to keep moving, or tap once to move one tile. A swipe also moves one tile. The four difficulties have 13 × 9, 15 × 11, 17 × 13 and 19 × 14 mazes. Easy has no patrol robots. The other levels use faster movement and larger districts.

Open the ⚙️ menu to pause, resume, restart the current clue, change learning settings or adjust spoken clues, sound effects and music. Music gets quieter under narration and keeps playing when you switch browser tabs. On a portrait phone the clue sits above the board and the large arrows are centered below it.

**Next** takes you from Alphabet Hunt in Neon Market to Word Builder in Transit Works, then Number Mission in Sky Gardens. The three districts repeat with new clues. **Learning** lets you select a mode and learning level separately. Starting a level there stays on that track.

| Mode | Learning progression |
|---|---|
| Alphabet Hunt | Uppercase names, lowercase names, sounds at the start of words, and whole-word listening. |
| Word Builder | Illustrated, spoken words. Collect each letter in order, including repeated letters. |
| Number Mission | Count pictured cubes, recognize numerals, and solve additions up to 20. |

Choose the repair robot or one of three pop performers, **Nova**, **Lyra**, and **Echo**, from the start. Clearing districts unlocks the courier and two repair robot forms for the current visit. A playful emoji appears above the hero after a wrong pickup. The second miss replays the clue when speech is enabled and the fourth highlights it. A patrol collision sends you back to the starting tile, and five misses on a level with patrols restart that clue.

## Energon Rescue

Tap a letter or type it to fuel the ship. A correct guess reveals every copy of that letter. Each new miss moves the patrol bot one step. Fill the meter to launch, or get a friendly boop from the patrol bot when it arrives. The result shows the answer and the letters you found. After a boop, **Try again** resets the same puzzle. **Next word** draws from the remaining answers after either outcome. Use the sound button to mute the letter effects. The game remembers your choice on this browser.

Easy shows a clue and allows eight misses. Normal offers a hint button and allows seven misses, as do Difficult and Very Difficult. Difficulty increases from short words to longer words and then phrases.

Reloading starts at language selection with fresh settings and maze progress. Energon remembers which answers you have seen separately for each language and difficulty in browser storage. The game caches its assets and both language packs for offline play.

Each [English](src/energon/en-GB.txt) and [Swedish](src/energon/sv-SE.txt) bank has 150 Easy, 150 Normal, 100 Difficult and 50 Very Difficult entries. In those files, use one uppercase answer per line under its difficulty heading. Put a clue and optional image name after the answer, separated by `|`. Image names come from [src/pictures](src/pictures) without the extension. Easy and Normal require a clue. The unit tests validate alphabet, duplicates and tier rules. Edit [attemptLimits in game.ts](src/energon/game.ts) to change how many misses each difficulty allows.

See the [design](docs/design.md), [audio and art provenance](docs/prompt-audio.md), and [release verification and device checklist](docs/release-verification.md).

## Run locally

Use the Node.js version in [.node-version](.node-version). From the repository directory:

```sh
npm ci
npm run dev
```

Open the localhost URL printed by Vite.

Choose **Cybertron: Lost World** and a hero to open the expedition map. The campaign has 11 stages and saves completed levels, mute and reduced motion in the current browser. Use the arrows to move, crouch and interact, **D** to jump and **S** to fire. On touch screens, use the buttons below the play area.

## Validate and build

```sh
npm test
npm run build
npx playwright install chromium
npm run test:browser
npm run test:lost-world
```

To use an installed Microsoft Edge for browser tests, set `PLAYWRIGHT_CHANNEL` to `msedge`. The browser tests serve the production build on localhost. Use `npm run preview` to try that build manually. The build output in `dist/` can be served by a static HTTPS host.

The Lost World suite starts the Vite development server and drives the campaign with browser input. Playwright writes screenshots and timing attachments under `test-results/`.

For WebKit checks, install the pinned browser with `npx playwright install webkit` and set `PLAYWRIGHT_BROWSER=webkit` with `PLAYWRIGHT_CHANNEL` unset. Windows Edge owns the phone and desktop screenshot baselines. Update those snapshots only after inspecting intentional visual changes.

Publish all of `dist/` together. Serve `index.html` and `sw.js` with revalidation where the hosting service allows it, and cache content-hashed assets normally. The production homepage checks the online release before the player leaves language selection. If the homepage is stale, it opens the current release as soon as the host serves it. Open rounds can continue on their original release. In **⚙️ → Learning**, **Ready to play offline** means the service worker has cached the game and both voice packs. Offline visits open the latest fully cached release. Old cached build assets support other open tabs and count toward the browser’s storage quota.

Browsers with the original cache-first worker can show the previous release during the first visit that downloads the automatic updater. Subsequent visits use the new worker after it finishes caching.

## Publish to GitHub Pages

In the repository’s **Settings → Pages**, set the source to **GitHub Actions**. Run **Publish game to GitHub Pages** from the default branch in the **Actions** tab. The workflow tests and builds the game, publishes `dist/`, and checks that the public URL serves the expected build. The deployment summary includes the game link, commit and build ID. Pull requests run the tests and build without publishing.
