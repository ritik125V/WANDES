# T1: GPU performance across ten destinations and Nainital Road

- **Date:** 2026-12-19
- **Tester:** Codex with the project Chrome driver
- **Build:** High began at e9c975e Phase 13e: a walk that keeps step, footsteps on the heel strike, breath and landings; place and time above the map, plus uncommitted changes. Low ran at a6e3e97 Team workflow: tester brief, task board, report template and browser driver, plus tester changes.
- **How tested:** Google Chrome 158.0.8127.107, windowed Intel Iris Xe (Mesa ADL GT2 via ANGLE), 1256 × 688 viewport, High and Low, local Vite test mode.

## Summary

High fell below 25 FPS at The Old House, Clover Nook and Sunlit Garden. Low cleared 80 FPS at all three.
The olive jeep averaged 51.2 FPS on High and 85.7 on Low.
Use the frame samples to prioritize retests. The profiler's system estimates overlap and sometimes exceed the full GPU time.

## Findings

### F1. The Old House and Clover Nook had half-second stalls

- **Severity:** major
- **Where:** keys 8 and 7
- **Steps:** Open a fresh High profile. Travel in key order, wait 3 seconds per stop, sample 119 frame intervals, then run the budget hook once before moving on.
- **Seen:** The Old House averaged 19.8 FPS with p95 of 551.3 ms. Clover Nook averaged 21.4 FPS with p95 of 542.5 ms. Both exceeded 4.3 million triangles in the sampled frames.
- **Expected:** Stable input response. A 60 FPS target allows 16.7 ms per frame.
- **Evidence:** [High log](T1-high.log). The Old House had 31.45 ms unattributed and vegetation was the largest named estimate at 11.36 ms. Clover Nook reported 48.57 ms for ground. These are isolation tests to repeat before changing assets.

### F2. Sunlit Garden ranked third by High average FPS

- **Severity:** major
- **Where:** key 6
- **Steps:** Repeat the High sweep through key 6, then compare Low.
- **Seen:** 24.1 FPS and 49.7 ms p95 on High versus 131.3 FPS and 9.6 ms on Low.
- **Expected:** More consistent frame delivery while standing still.
- **Evidence:** 22.70 ms unattributed. Sky and weather led named deltas at 7.46 ms, followed by ground at 5.24 ms. Deodar Forest was close at 24.2 FPS with its entire 44.3 ms unattributed.

### F3. Budget deltas can mislead prioritization

- **Severity:** minor
- **Where:** Low, key 3
- **Steps:** Compare total and groups in the returned budget object.
- **Seen:** Sky and weather alone measured 10.94 ms against a 6.70 ms total.
- **Expected:** A stable attribution before selecting an optimization.
- **Evidence:** [Low log](T1-low.log). Compare repeated fixed-resolution samples with the same weather. A zero means no positive difference detected.

## Measurements

All time columns are milliseconds. GPU is the hook's full-frame median. Named columns are independent toggle deltas. Other includes the character, animals, fauna and houses. Rest is the hook's residual. Calls and triangles are a single frame immediately before profiling.

| Preset | Place | FPS | p95 | Calls | Triangles | GPU | Ground | Veg | Trees/props | Water | Sky/weather | Other | Shadows | Post | Rest |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| high | Valley of Flowers | 62.6 | 16.3 | 853 | 4,165,624 | 19.04 | 3.02 | 0 | 0 | 0 | 0 | 18.3 | 0 | 2.84 | 0 |
| high | Kosi River | 56.1 | 15.8 | 671 | 3,950,585 | 18.11 | 0 | 7.66 | 0 | 0 | 1.35 | 0.36 | 0 | 0 | 8.74 |
| high | Naini Lake | 52.9 | 25.6 | 588 | 3,419,077 | 15.44 | 0 | 3.99 | 0 | 0 | 1.64 | 0 | 0 | 0 | 9.81 |
| high | Deodar Forest | 24.2 | 36.9 | 850 | 3,817,237 | 44.3 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 44.3 |
| high | Naina Peak | 27.3 | 31.4 | 717 | 2,012,144 | 36.3 | 0 | 0 | 0 | 0 | 0 | 4.5 | 0.03 | 0.58 | 31.19 |
| high | Sunlit Garden | 24.1 | 49.7 | 575 | 4,034,240 | 42.67 | 5.24 | 2.2 | 0 | 1.13 | 7.46 | 3.03 | 0 | 0.91 | 22.7 |
| high | Clover Nook | 21.4 | 542.5 | 620 | 4,325,715 | 51.24 | 48.57 | 0 | 0 | 0 | 0 | 0 | 0.99 | 0 | 1.68 |
| high | The Old House | 19.8 | 551.3 | 458 | 4,371,560 | 49.42 | 0 | 11.36 | 0 | 4.38 | 2.23 | 0 | 0 | 0 | 31.45 |
| high | Nainital | 41.7 | 30.1 | 1683 | 3,819,608 | 23.52 | 8.44 | 0 | 1.52 | 1.53 | 0.71 | 5.93 | 7.19 | 3.75 | 0 |
| high | Sankri · Trek start | 62.6 | 19.3 | 602 | 2,272,841 | 13.89 | 5.46 | 0.6 | 1.86 | 0 | 0 | 2.99 | 5.23 | 2.97 | 0 |
| high | Jeep | 51.2 | 33.1 | 919 | 3,710,923 | — | — | — | — | — | — | — | — | — | — |
| low | Valley of Flowers | 54.4 | 17.8 | 570 | 2,149,286 | 21.97 | 3.04 | 0 | 0 | 0 | 0 | 14.76 | 0 | 0 | 4.17 |
| low | Kosi River | 54.7 | 11.2 | 428 | 2,371,683 | 24.88 | 0 | 0 | 0 | 0 | 0 | 0 | 7.36 | 0 | 17.52 |
| low | Naini Lake | 113.1 | 8.5 | 391 | 1,983,399 | 6.7 | 0 | 0 | 9.67 | 0 | 10.94 | 0 | 10.12 | 0 | 0 |
| low | Deodar Forest | 75.5 | 13.9 | 575 | 2,312,224 | 27.21 | 2.39 | 0 | 0 | 0 | 0.79 | 16.53 | 0 | 0 | 7.5 |
| low | Naina Peak | 89.0 | 12.3 | 613 | 1,747,649 | 14.16 | 0 | 0 | 0.53 | 0 | 0.22 | 0 | 1.4 | 0.94 | 11.07 |
| low | Sunlit Garden | 131.3 | 9.6 | 500 | 1,838,525 | 9.93 | 0 | 1.23 | 0 | 4.74 | 0.26 | 1.22 | 8.52 | 1.97 | 0 |
| low | Clover Nook | 99.4 | 12.0 | 547 | 1,959,310 | 7.11 | 0 | 0.06 | 0 | 9.18 | 8.34 | 7.71 | 10.46 | 9.07 | 0 |
| low | The Old House | 80.3 | 8.4 | 390 | 2,824,199 | 14.02 | 0 | 0 | 0 | 0 | 5.71 | 10.52 | 0 | 3.61 | 0 |
| low | Nainital | 80.6 | 14.3 | 1015 | 2,389,245 | 13.7 | 0 | 0 | 0.21 | 1.71 | 0 | 0.22 | 2.99 | 1.72 | 6.85 |
| low | Sankri · Trek start | 105.2 | 11.7 | 488 | 2,026,509 | 6.4 | 2.42 | 0 | 1.44 | 0 | 0.96 | 2.1 | 1.87 | 2.18 | 0 |
| low | Jeep | 85.7 | 11.0 | 511 | 2,811,130 | — | — | — | — | — | — | — | — | — | — |

## Notes

Run [t1.mjs](../tools/t1.mjs) with drive.mjs --gpu and ?test&q=high or ?test&q=low. The driver disables vsync and frame limiting. Preset auto-resolution remained enabled. FPS is the reciprocal of mean frame time. A few very long frames can raise the mean above p95.

Each 60-second road sample followed a 3-second lead-in. W/A/D tracked a point 6 m ahead with a 7 m/s target. High ended at (87.91, 453.19), Low at (74.03, 458.90). The road samples have no toggle run. The initial Low sweep reloaded during development and was excluded entirely. The replacement used port 5189 with live reload disabled. The builds were measured in a changing checkout, so these are observational comparisons.

A fresh High retest in reverse order with 8 seconds of settling and 299 intervals did not reproduce the severe p95 stalls. The Old House reached 50.9 FPS / 15.0 ms, Clover Nook 47.9 / 18.4 and Sunlit Garden 56.3 / 15.7 at 894 × 490 internal resolution. See [repeat data](T2-T4.log). Investigate travel order, adaptive resolution and transient load before treating the first sweep as a sustained limit.
