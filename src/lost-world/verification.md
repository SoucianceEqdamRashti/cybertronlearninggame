# Lost World verification plan

- Exercise fixed-step movement, coyote time, jump buffering, collision, moving platforms and safe changes in body size.
- Exercise all capsule lifetimes, damage, pulse collisions, checkpoints, timeout, pause and progress decoding with isolated fixtures.
- Check every authored level for bounds, unique entity IDs, exits, rescue counts, links and valid checkpoint landings.
- Drive the campaign through the real picker and keyboard in Chromium. Record completion times and use route failures to identify unreachable jumps, stranded rescues, inaccessible switches and recovery loops.
- Check touch and both languages, then capture the easy, medium and hard environments, flight and the ending at representative viewport sizes.

Run the mechanic and geometry checks with `npm test -- tests/lost-world`. Run the Vite-backed browser suite with `npm run test:lost-world`. The latter launches from the shared picker, sends keyboard events to the game canvas and advances the browser clock between events. It checks that the level countdown freezes on pause and at results. Read-only frame snapshots are available in development builds. A separate real-clock case checks normal requestAnimationFrame cadence and key release.

The platform routes cover the waiting ledge in Scrapyard Express, a full flight expiry in Sky Islands, an intentional recovery at Volcanic Foundry and both Neon Labyrinth routes. The upper Neon route uses the prism chamber, and the lower route meets it again at the junction ladder. The campaign also checks the other hidden rooms and the final launch. This suite measures a coached route. The time limits leave room for exploration and additional attempts, especially in the first three levels.

The expanded campaign keeps the original openings and adds five authored areas per stage. See the [baseline](expansion-baseline.md) for the original bounds, enemy counts and browser-measured distances. Both the horizontal gate distance and the browser-measured route must clear five times the baseline. Optional chambers and checkpoint resets do not add their instantaneous position changes to that count.

The encounter tests check attack telegraphs, activation and cooldown, contact and stomps, invulnerability, shield direction, guardian armor, checkpoint clearance, and normal return jumps at the original flight crossings. The browser route also tries the first expanded gate before rescuing the last robot, captures the hostile firing sequence and checks the frame cadence during the encounter.

The squad revision leaves the first three levels' enemy placements alone. It adds nine pairs across levels 4–6 and sixteen trios across levels 7–11. The mixed groups share attack turns. A Kite marks the trajectory of its shot, a Ram winds up before lunging along its own platform, and a Relay periodically shields one ally. The armor on a Ram lowers after the charge. The Relay stays exposed while shielding its ally.

The squad fixtures exercise timing, aimed fire, charge recovery, and shield interruption. The keyboard campaign verifies enemy group sizes and that groups shoot in each of the later levels. [The expansion comparison](expansion-results.md) records the release before the squad revision.
