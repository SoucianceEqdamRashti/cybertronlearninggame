# Gameplay acceptance

## Compare the same inputs

In Neon Market, hold down, right, left and down, then leave the controls alone. Watch the blue player continue after release in Arcade and follow the three robots between intersections. The desktop view should show the southern exit from the start.

| Playwright Edge capture | Previous game (d1399f6) | Continuous movement |
| --- | --- | --- |
| Desktop keyboard, 1440 × 900 | [Before](gameplay-recordings/before-desktop.webm) | [After](gameplay-recordings/after-desktop.webm) |
| Phone touch emulation, 390 × 844 | [Before](gameplay-recordings/before-mobile.webm) | [After](gameplay-recordings/after-mobile.webm) |

Both runs use the same timed inputs. The routes diverge because Arcade continues moving. The clips show the first exercise. The automated checks also cover Word Builder, Number Mission, English and Swedish.

## Acceptance checklist

- [x] Hold a key or direction button, release in Relaxed, swipe twice quickly, buffer an Arcade turn, reverse mid-tile and stop at walls.
- [x] Compare split and uninterrupted frames. Pause, resume and restore the player and robots between tiles. Read save versions 1 through 4 and validate version 5.
- [x] Check direct pursuit, interception, roaming while the player is protected, temporary congestion and the upper-left escape route in Neon Market, Transit Works and Sky Gardens.
- [x] Detect overlaps and crossings. Protect the starting area, provide 1.5 seconds of initial grace and allow 1.8 seconds after contact.
- [x] Keep Relaxed free of enemies. Replay the second missed clue, highlight the fourth and keep practicing past five mistakes.
- [x] Fit the entire desktop maze, preserve its aspect ratio and check the objective on a short screen. Inspect successive frames from both recording sizes.
- [ ] Play with children aged 6–8 on physical phones and desktops to confirm the pacing and difficulty feel comfortable.

## Reproduce the checks

Run `npm test`, `npm run build` and `npm run test:browser` with the configured Playwright browser. The Windows run used Edge with two workers and six focused WebKit scenarios. Native touch holds and swipes use Chromium's touch protocol. Phone emulation cannot measure physical input latency.

The [simulation](../src/movement.ts) uses 5 ms increments. At Very fast, in milliseconds per tile, Relaxed takes 150, Arcade takes 80, the pursuer takes 300, the interceptor takes 340 and the patrol takes 380. Normal halves the simulation speed, doubling the time per tile and the protection windows. The comparison clips show the original pace, now called Very fast. The interceptor looks up to four open tiles ahead. A long browser stall advances at most 100 ms on the next frame to limit unseen collisions.
