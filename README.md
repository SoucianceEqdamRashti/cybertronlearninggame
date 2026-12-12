# Cybertron Learning Quest

The first playable increment is an Alphabet Hunt round in Neon Market. Guide the repair robot to the energy cube marked **B** with the arrow keys or the on-screen direction buttons. Select **New round** to change the cube placement.

Choose **English** or **Svenska** for the game text and prompt. Select **Hear the letter** or **Hör bokstaven** to hear the current clue again. If you change languages after moving, the game asks before restarting the round.

The [approved design and release plan](docs/design.md) describe the remaining Alphabet Hunt work and the later learning modes. This increment has one authored maze and bundled synthetic B prompts in both languages. The [audio provenance](docs/prompt-audio.md) records how those clips were made.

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
