# Expanded campaign baseline

Revision 8d53b63, measured before replacing the stage routes. Bounds use original world units. Every stage uses the same vertical world bounds, 0–500. Traversal sums the player's fixed-step two-dimensional movement, including jumps, climbs, lift rides and backtracking. It excludes position changes from doorway transitions and checkpoint resets. The baseline uses the original verified keyboard route and includes the Foundry checkpoint recovery.

| Stage | Bounds (x) | Traversal | Active seconds | Original timer | Encounters | Checkpoints |
| --- | ---: | ---: | ---: | ---: | --- | ---: |
| Crash Landing | 0–1160 | 1165 | 5.92 | 150 | 0 | 0 |
| Crystal Caverns | 0–1280 | 1510 | 8.72 | 175 | 0 | 0 |
| Robot Outpost | 0–1370 | 1426 | 7.27 | 155 | 1 patrol | 0 |
| Scrapyard Express | 0–1550 | 1757 | 10.65 | 105 | 0 | 1 |
| Sky Islands | 0–1670 | 1828 | 11.42 | 110 | 0 | 1 |
| Frozen Research Base | 0–1610 | 1787 | 9.50 | 100 | 0 | 1 |
| Volcanic Foundry | 0–1660 | 2510 | 11.40 | 68 | 0 | 1 |
| Neon Labyrinth | 0–1750 | 2090 | 11.48 | 78 | 0 | 1 |
| Storm Citadel | 0–1860 | 2186 | 12.48 | 65 | 1 patrol, 1 drone | 1 |
| The Robot Fortress | 0–1920 | 2454 | 14.00 | 82 | 1 patrol, 1 drone, 1 friendly guardian | 1 |
| Escape from Lost World | 0–2190 | 2565 | 13.78 | 80 | 1 drone | 2 |

The existing Vitest run passed 139 checks and the original Lost World Edge suite passed all four scenarios. The released revision also passed 62 shared and existing-game browser regressions. The baseline instrumentation does not accept or modify player inputs.
