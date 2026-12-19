# T7: Warm performance at fixed resolution

- **Date:** 2026-12-20
- **Tester:** Codex with the project Chrome driver
- **Build:** af456c3 Trigger a Cloudflare build plus uncommitted changes at 00:27 IST. One [server](../tools/r2-server.mjs) held the same index and JavaScript source in memory for both presets and the road survey. Source SHA-256 9c31bb7faa4f98539c83f1c6caeb26a4ac8f722ccc8c03771262b0a221d3ffa1.
- **How tested:** Chrome 158.0.8127.107 in a real window, Intel Iris Xe (Mesa ADL GT2 via ANGLE), 1256 × 688 CSS viewport. High followed by Low. Fixed 1256 × 688 drawing buffer on every sample, using ?test&q=high&autoRes=false&fixedres&res=1 and the same flags with q=low. This raises Low above its default 0.85 scale.

## Summary

All four flagged places remained under 40 FPS on High in both directions after 30 seconds. First-visit loading alone cannot explain the result.
The Old House was slowest on the return pass at 26.2 FPS. Nainital also stayed under 40 on the return and fresh repeat.
Post-processing in Sunlit Garden and water in Nainital produced the strongest repeatable frame savings.

## Findings

### F1. Verified sustained slowdown on High · major

- **Where:** Keys 8, 6, 7, 4 and 9.
- **Steps:** In [the harness](../tools/r2-measure.mjs), use [the travel sweep](../tools/t7.mjs). Visit indices 0–9 then 9–0. Set noon and clear weather at arrival. Compare the first five seconds with a five-second sample after at least 30 seconds at every stop.
- **Seen:** All four flagged places improved when revisited but remained below 40. The Old House even fell from 43.8 FPS early to 26.2 warm on the reverse pass. Low exceeded 50 FPS at all four in both directions.
- **Expected:** A loading-only slowdown should clear after settling or on the second visit.
- **Evidence:** [High raw log](T7-high.log), [High rechecks followed by Low](T7-low.log) and tables below. The return pass was broadly faster on High, including several other destinations. This is a session effect as well as a location effect.

### F2. Verified gains from the post and water toggles · major

- **Where:** Sunlit Garden, Nainital and Naini Lake.
- **Steps:** After three GPU breakdowns per affected place, repeat the largest median category with normal, disabled and restored rendering in that order, three times.
- **Seen:** Disabling post in the garden saved 3.60–5.60 ms. Water saved 3.70–7.05 ms in town and 2.25–2.60 ms at the lake. These effects were positive in every repeat.
- **Expected:** If a category drives cost, hiding it should reduce actual frame time repeatedly.
- **Suggestion:** Profile the garden post passes individually and compare lake reflection quality at keys 9 and 3. The water toggle is a group test and does not isolate reflection cost.

### F3. Inconclusive attribution for three of the four flagged locations · minor

- **Where:** The Old House, Clover Nook and Deodar Forest.
- **Seen:** The GPU hook ranked sky and weather first by median, but frame-time deltas were at most 0.30 ms by median. In the forest two of three deltas were negative.
- **Expected:** A dominant cause should be repeatable beyond run-to-run variation. No single dominant system was established at these three stops.
- **Evidence:** The second table includes every location below 40 in either direction. Results are independent toggle differences and cannot be summed. At Naini Lake one water estimate reached 23.23 ms against a 22.88 ms total.

## Measurements

F / R means forward / reverse. Early and warm are average FPS. p95 is warm frame time in ms. Frame counts and positions are in the logs. Long stalls can make mean frame time exceed p95.

| Destination | High early F / R | High warm F / R | High p95 F / R | Low early F / R | Low warm F / R | Low p95 F / R |
|---|---|---|---|---|---|---|
| Valley of Flowers | 31.1 / 37.3 | 23.7 / 40.4 | 475.8 / 34.8 | 106.8 / 84.8 | 106.7 / 93.6 | 8.3 / 10.5 |
| Kosi River | 21.4 / 37.9 | 22.9 / 40.2 | 479.6 / 33.8 | 82.0 / 70.7 | 78.4 / 68.1 | 7.7 / 15.6 |
| Naini Lake | 24.3 / 37.8 | 28.2 / 44.6 | 21.9 / 36.0 | 84.4 / 82.0 | 67.0 / 79.7 | 8.4 / 19.1 |
| Deodar Forest | 22.5 / 39.2 | 19.2 / 39.2 | 511.1 / 28.3 | 58.1 / 85.9 | 77.0 / 68.1 | 9.3 / 22.6 |
| Naina Peak | 28.8 / 42.5 | 36.1 / 42.3 | 36.5 / 31.5 | 129.0 / 96.2 | 132.5 / 88.2 | 8.3 / 18.6 |
| Sunlit Garden | 22.1 / 36.7 | 20.9 / 34.5 | 66.8 / 37.0 | 102.2 / 96.4 | 99.1 / 86.2 | 8.4 / 15.8 |
| Clover Nook | 18.0 / 32.0 | 19.1 / 34.6 | 65.9 / 31.6 | 89.8 / 70.3 | 90.3 / 76.3 | 8.9 / 21.7 |
| The Old House | 22.5 / 43.8 | 21.4 / 26.2 | 82.7 / 57.7 | 75.9 / 70.2 | 58.5 / 52.9 | 9.1 / 18.0 |
| Nainital | — / 26.3 | 37.5* / 32.1 | 31.6* / 52.9 | 47.2 / 70.7 | 48.7 / 66.0 | 59.1 / 19.5 |
| Sankri · Trek start | 34.8 / 46.9 | 49.1 / 44.3 | 26.8 / 32.0 | 102.4 / 112.0 | 107.0 / 114.2 | 10.8 / 9.9 |

*The original forward Nainital sample had one 150,164 ms interval after a 164 s warm-up. It is excluded. The starred replacement repeats Old House → Nainital in fresh High Chrome on the same source, waiting 30 seconds at each stop and measuring 150 intervals. No comparable early number was recorded. The stall's cause is unknown.*

### Cost isolation

Each row uses three complete __wl.budget() sweeps at fixed resolution on High. For each row the highest median named group was then checked against delivered frames in [a fresh High session](../tools/t7-recheck.mjs). Each state discarded eight frames then measured 35 intervals. Delta is the average of the surrounding enabled medians minus the disabled median. Positive means faster with the system disabled. “Other” groups fauna, character, animals and houses.

| Destination | Largest median GPU delta | GPU trials (ms) | Frame delta trials (ms) | Median frame delta (ms) |
|---|---|---|---|---|
| Valley of Flowers | water | 0.86 / 5.09 / 1.63 | -0.15 / -0.45 / 2.45 | -0.15 |
| Kosi River | other | 0 / 6.85 / 1.92 | 3.20 / 1.95 / 1.55 | 1.95 |
| Naini Lake | water | 22.04 / 4.31 / 23.23 | 2.45 / 2.60 / 2.25 | 2.45 |
| Deodar Forest | sky & weather | 0 / 6.74 / 4.46 | -0.15 / 1.10 / -1.50 | -0.15 |
| Naina Peak | ground | 6.96 / 3.98 / 5.23 | 1.90 / 1.75 / 2.55 | 1.9 |
| Sunlit Garden | post | 4.41 / 0 / 7.12 | 5.25 / 5.60 / 3.60 | 5.25 |
| Clover Nook | sky & weather | 0 / 2.49 / 5.31 | 0.10 / 0.80 / 0.30 | 0.3 |
| The Old House | sky & weather | 8.68 / 7.89 / 0 | -0.35 / 0.30 / 0.85 | 0.3 |
| Nainital | water | 13.15 / 5.49 / 4.24 | 5.10 / 7.05 / 3.70 | 5.1 |


## Notes

All 40 travel windows came from one pinned server, plus the stated replacement. An earlier server interruption before this run was excluded. The supplementary High rows appear before the Low metadata in the Low file. The project driver disables vsync and frame limits. No isolation of system-wide load or thermal state was possible. Compare results on this GPU only. [Table generator](../tools/t7-summary.py).
