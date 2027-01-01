# Lost World verification plan

- Exercise fixed-step movement, coyote time, jump buffering, collision, moving platforms and safe changes in body size.
- Exercise all capsule lifetimes, damage, pulse collisions, checkpoints, timeout, pause and progress decoding with isolated fixtures.
- Check every authored level for bounds, unique entity IDs, exits, rescue counts, links and valid checkpoint landings.
- Drive the campaign through the real picker and keyboard in Chromium. Record completion times and use route failures to identify unreachable jumps, stranded rescues, inaccessible switches and recovery loops.
- Check touch and both languages, then capture the easy, medium and hard environments, flight and the ending at representative viewport sizes.

Run the mechanic and geometry checks with `npm test -- tests/lost-world`. Run the Vite-backed browser suite with `npm run test:lost-world`. The latter launches from the shared picker, sends keyboard events to the game canvas and advances the browser clock between events. It checks that the level countdown freezes on pause and at results. Read-only frame snapshots are available in development builds. A separate real-clock case checks normal requestAnimationFrame cadence and key release.

The platform routes cover the waiting ledge in Scrapyard Express, a full flight expiry in Sky Islands, an intentional recovery at Volcanic Foundry and both Neon Labyrinth routes. The upper Neon route uses the hidden chamber and the lower route checks the exit rejection. The campaign also checks each of the other three hidden rooms and the final launch. This suite measures a coached route. The time limits leave room for exploration and additional attempts, especially in the first three levels.
