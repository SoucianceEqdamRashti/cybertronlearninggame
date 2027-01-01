# Expanded campaign verification

All eleven levels completed in Edge through normal key input from the shared picker. The route distance includes jumps, climbs, lift rides and backtracking. It excludes position changes at portals and checkpoint resets. Active play time is the level clock and excludes pause, transitions and recovery downtime. See the [baseline](expansion-baseline.md) for the original route measurements.

| Level | Bounds width | Travel before → after | Ratio | Active seconds before → after | Timer seconds before → after | Checkpoints before → after |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Crash Landing | 1160 → 10570 | 1165 → 13410 | 11.51× | 5.92 → 69.52 | 150 → 310 | 0 → 5 |
| Crystal Caverns | 1280 → 11600 | 1510 → 14156 | 9.37× | 8.72 → 75.10 | 175 → 335 | 0 → 5 |
| Robot Outpost | 1370 → 12360 | 1426 → 14570 | 10.22× | 7.27 → 80.15 | 155 → 320 | 0 → 6 |
| Scrapyard Express | 1550 → 13260 | 1757 → 15929 | 9.07× | 10.65 → 86.28 | 105 → 295 | 1 → 8 |
| Sky Islands | 1670 → 13960 | 1828 → 16599 | 9.08× | 11.42 → 87.33 | 110 → 320 | 1 → 9 |
| Frozen Research Base | 1610 → 13870 | 1787 → 16436 | 9.20× | 9.50 → 88.43 | 100 → 300 | 1 → 7 |
| Volcanic Foundry | 1660 → 15650 | 2510 → 19476 | 7.76× | 11.40 → 97.40 | 68 → 280 | 1 → 7 |
| Neon Labyrinth | 1750 → 16270 | 2090 → 19484 | 9.32× | 11.48 → 99.08 | 78 → 300 | 1 → 7 |
| Storm Citadel | 1860 → 17230 | 2186 → 19535 | 8.94× | 12.48 → 99.28 | 65 → 275 | 1 → 9 |
| The Robot Fortress | 1920 → 17750 | 2454 → 21280 | 8.67× | 14.00 → 109.10 | 82 → 295 | 1 → 7 |
| Escape from Lost World | 2190 → 19005 | 2565 → 21987 | 8.57× | 13.78 → 112.57 | 80 → 320 | 2 → 9 |

| Level | Original encounters | Expanded encounters | New challenges |
| --- | --- | --- | --- |
| Crash Landing | 0 | 15 (beetle ×15) | Debris shelves, crawlspace, beacon key and river vault |
| Crystal Caverns | 0 | 15 (beetle ×5, vine ×10) | Mushroom sump, crystal stairs and two chamber routes |
| Robot Outpost | 1 patrol | 16 (patrol ×1, crawler ×6, beetle ×2, blob ×6, vine ×1) | Cargo lift, pulse battles, key and relay switches |
| Scrapyard Express | 0 | 20 (crawler ×4, hover drone ×4, guard ×4, burrower ×2, vine ×2, turret ×2, blob ×1, beetle ×1) | Conveyors, two lift crossings, timed vents and guard fire |
| Sky Islands | 0 | 20 (hover drone ×8, blob ×2, guard ×4, beetle ×1, burrower ×1, turret ×3, vine ×1) | Island flight legs, bridge lift, safe reversion and cistern vault |
| Frozen Research Base | 0 | 20 (crawler ×3, burrower ×4, turret ×4, guard ×4, vine ×1, hover drone ×4) | Ice approaches, fossil tunnel, reactor lift and vents |
| Volcanic Foundry | 0 | 30 (crawler ×5, burrower ×4, turret ×5, hover drone ×5, shield robot ×4, guard ×4, vine ×2, blob ×1) | Obsidian steps, magma lift, shield robots and moving vents |
| Neon Labyrinth | 0 | 29 (shield robot ×5, turret ×5, hover drone ×4, crawler ×3, guard ×5, burrower ×3, vine ×2, blob ×2) | Upper and lower approaches, memory key, relays and prism rooms |
| Storm Citadel | 1 patrol, 1 drone | 32 (legacy drone ×1, patrol ×1, hover drone ×8, turret ×6, guard ×5, shield robot ×5, burrower ×3, vine ×1, crawler ×1, guardian mech ×1) | Two long flights, two lifts, lightning and a guardian mech |
| The Robot Fortress | 1 patrol, 1 drone, 1 friendly guardian | 33 (patrol ×1, legacy drone ×1, friendly guardian ×1, guard ×6, shield robot ×6, turret ×5, hover drone ×5, crawler ×3, burrower ×1, vine ×1, blob ×1, guardian mech ×2) | Watchtower heights, tunnels and guardian mechs |
| Escape from Lost World | 1 drone | 31 (legacy drone ×1, crawler ×3, turret ×5, hover drone ×5, shield robot ×5, burrower ×3, guard ×5, guardian mech ×3, vine ×1) | Rescue terraces, emergency flight, buried transit, guardian mechs and final gateway |

The target route was used to tune timer margins, pacing and checkpoint placement. The first three stages allow 310–335 seconds for exploration. Later stages use 275–320 seconds, with longer budgets for stages with more flight or puzzle traversal. The browser verified that a missed rescue blocks the first final gate until the player returns for the robot.

## Checks

- 191 Vitest checks passed, including 81 Lost World mechanic and geometry checks.
- 4 Lost World Playwright tests passed. The campaign exercised all applicable hidden chambers, the lower Neon route, a missed rescue, a Foundry recovery, flight expiry, hostile fire and the final escape.
- 62 existing Playwright regressions passed. The production build and keyboard smoke test into Debris Trail passed.
- The 30-frame real-time probe beside the Scrapyard guard measured 16.0 ms at the median and 17.0 ms at the 90th percentile. The full campaign recorded no console errors or failed responses.
- Visual checks cover captured screenshots of all 11 stages and narrow Swedish touch. Physical devices and playtests with children remain unverified. Vite reports a bundle-size warning.
