# Cybertron Learning Quest

## Start playing

1. Tap the Swedish or British flag.
2. Pick **Easy / Lätt**, **Normal**, **Difficult / Svår** or **Very Difficult / Mycket svår**. More stars mean faster movement, faster patrols and fewer shortcuts. One star has no enemies.
3. Tap a portrait to start Alphabet Hunt in Neon Market. The robot shows the mission and speaks in your language. Tap **Ready / Spela!** to move. Use the arrows or swipe to find **B**, then go to the green gate. The speaker beside the robot repeats the briefing. During play, use the speaker above the maze. Count the cubes and find the matching number. A short message follows your character after a mistake or collision. Changing levels mid-round opens an in-game choice to go back or restart. Each collected letter lights a slot. Listening exercises leave the remaining slots blank.

Easy stays enemy-free. Normal robots move 50% faster than before. Difficult robots match your speed. Very Difficult robots move at half your speed, but you have just 80 ms per tile to steer through the full maze compared with about 107 ms on Difficult. Earlier saves using separate play style and speed controls retain their original presentation and timing. Choose a star rating to use the new missions.

Use the speaker for help and the back arrow to change a choice. **Next** takes you to illustrated words in Transit Works, then counting in Sky Gardens. The three districts repeat with new clues. Scheduled reviews may give you another exercise before you move on. **Learning** lets you choose a mode and learning level separately during play. Starting a level there stays on that track. Pick a difficulty and portrait again to return to guided play.

**Can a six-year-old start playing independently, without an adult explaining any menu?** To check, offer a fresh game without prompting. Observe whether the child picks a flag, difficulty and portrait, moves and finds the first letter. Repeat on a touch device and check whether they can find Continue on a return visit. Record any hesitation or help needed.

Each district has a 19 × 14 maze. On wider screens, the controls sit to the left, the objective stays above the board, and the whole board scales to fit the window. On a portrait phone, the maze uses the available width.

| Mode | Learning progression |
|---|---|
| Alphabet Hunt | Uppercase names, lowercase names, sounds at the start of words, and whole-word listening. |
| Word Builder | Illustrated, spoken words. Collect each letter in order, including repeated letters. |
| Number Mission | Count pictured cubes, recognize numerals, and solve additions up to 20. |

Choose the repair robot or one of three pop performers, **Nova**, **Lyra**, and **Echo**, from the start. Clear a district by solving the clue and reaching the green exit. Clearing **Neon Market**, **Transit Works**, and **Sky Gardens** opens new districts, the courier, and two repair robot forms. The level menu shows your score and practice achievements. **Reduce motion** suppresses decorative motion and pickup bursts.

Choose **English** or **Svenska** for game text and prompts. Select **Hear the letter** or **Hear the clue** to replay it. Later spelling exercises offer **Show written clue**. If you change languages mid-round, the game asks before replacing the active round. Saved learning progress and missed-letter practice stay with their language.

Open **Audio settings** to adjust **Spoken clues**, **Sound effects**, and **Music** separately. Set any slider to zero to mute that channel. Music starts when you enter a district and becomes quieter during narration.

After a wrong cube, a short sound and a written cue encourage you to try again. The second miss replays the clue when speech is enabled, and the fourth highlights it. Relaxed keeps your progress through as many attempts as you need. In Arcade the fifth miss restarts the same level.

Missed letters come back for practice after another letter. English and Swedish keep separate review queues, including when a round restarts or you change languages.

Older saves retain their play style and speed controls. **Relaxed** is the one-star play style, with a gentler movement pace and no enemies or time limit. Set **Play style → Arcade** for faster movement, a roaming patrol, a direct pursuer and an interceptor that aims ahead of you, starting in **Neon Market**. A bump sends you back to the starting tile while keeping the same clue and wrong-pickup count. Changing play style restarts the current round.

**Movement speed** changes the pace immediately without restarting a round. Choose **Slow** (30%), **Normal** (50%, the default), **Fast** (75%) or **Very fast** (the original pace). Arcade robots slow down with you. The game remembers your choice on this device.

Hold an arrow key or direction button to keep moving. In Relaxed, release it to stop at the next tile center. In Arcade, tap or swipe once to keep going, turn early to take the next opening, or reverse immediately. Robots patrol away from the starting area and give you a short head start after a bump. [Compare gameplay recordings and checks](docs/gameplay-acceptance.md).

Select **Pause** to save your exact spot. The game also saves at new rounds, wrong pickups, completions, and settings changes. After reloading, choose the same flag and **Continue** to resume your saved round. Switching languages can restart an unfinished clue after confirmation. Saves stay in this browser. Use the HTTPS site or the localhost preview for saving. If another tab saves newer progress, reload to continue from that save.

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
