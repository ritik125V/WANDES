# T4: Travel, movement and vehicle tests

- **Date:** 2026-12-19
- **Tester:** Codex with the project Chrome driver
- **Build:** a6e3e97 Team workflow: tester brief, task board, report template and browser driver, plus uncommitted tester files
- **How tested:** Google Chrome 158.0.8127.107, windowed Intel Iris Xe (Mesa ADL GT2 via ANGLE), 1256 × 688 viewport, High, local Vite test mode. The fresh vehicle and horse pass used af456c3 Trigger a Cloudflare build, with no tracked game differences from a6e3e97. Movement probes stepped updatePlayer at 1/60 s. Visibility, taming and doors ran in real frames.

## Summary

Fast travel while seated leaves the original bench attached to the player. Standing returns the player across the map.
A galloping horse lets the player dismount instantly. Both jeeps correctly rejected a moving exit.
The collision probes also show running speed while blocked against rocks.

## Findings

### F1. Standing reverses fast travel

- **Severity:** major
- **Where:** The Mall bench (167.45, 507.31) to Naini Lake (84, 272).
- **Steps:** Press E by the bench and wait for the seated view. Press 3, then W or E.
- **Seen:** The lake loads with the seat still active. Ten W ticks put the player back at (167.33, 506.57), about 249 m away.
- **Expected:** Clear the seat when travelling and stand at the destination. Cancel pending sit transitions as well.
- **Evidence:** [Lake with seat prompt](shots/T4-travel.png), [seatTravel, sitKey, digit and return](T2-T4.log). Both direct seating and the delayed E interaction retained the seat.

### F2. E dismounts at a gallop

- **Severity:** major
- **Where:** Wild horse near (328.43, −60.14), ending near (309.28, −59.83).
- **Steps:** Approach the visible horse, interact and stand still until trusted. Mount, hold Shift+W for 3 s and add D for 0.5 s. Press E.
- **Seen:** Speed dropped from 9.55 m/s to zero immediately. The rider appeared 1.2 m sideways at (308.53, −58.90).
- **Expected:** Slow to a safe dismount pace and check the landing space. The prompt already hides above 0.6 m/s.
- **Evidence:** [Mounted](shots/T4-horse.png), [fresh run](T4-retest.log), mount and ride entries. Horse coordinates vary as it roams.

### F3. Sprint speed stays high when blocked

- **Severity:** minor
- **Where:** (−549.11, −48.52), looking east at the boulder centred on (−545.16, −48.52).
- **Steps:** Hold Shift+W for 2.5 s.
- **Seen:** Only 2.27 m of progress with a final reported speed of 5 m/s. The centre distance of 1.68 m matches the rock radius plus the player radius. A second boulder at (−773.38, −252.77) produced the same speed reading.
- **Expected:** Keep input intent separate from actual motion when driving footfalls and animation.
- **Evidence:** [rock samples 2 and 3](T2-T4.log). The first sample is outside the world limit and excluded. The speed field alone does not prove visible foot sliding.

## Measurements

| Check | Observed |
|---|---|
| Junction (−40, 240), 2 s west | W covered 2.53 m, Shift+W 9.04 m. Space rose 1.04 m by 0.3 s and landed back at y 5.74. |
| Lake centre (170, 300) | Swimming at 0.63 / 2.25 m/s. Space left y at 0.15. |
| Kedarkantha (−360, 216) | Running uphill gained 2.71 m in 2 s. Also walked and ran Snow View, both town spawns and the lake bank. |
| 23 stair runs | 17 reached within 0.10 m of the landing in 3 s. Six longer flights need more time before judging them. |
| Old House (−411.27, −56.97) | Closed door stopped approach. Interact opened it and W advanced 1.83 m into the [interior](shots/T4-house.png). |
| Olive (−90.67, 288.58) and white (−327.57, 237.65) | E entered both. Shift+W+Space for 1.5 s reached 3.68 / 4.52 m/s. E kept both drivers seated. S reduced speed, A/D reversed steering sign, E exited at rest. |
| Hill bends and barriers | Six tangent launches per road. All 13 perpendicular barrier tests stopped within 1.73–1.78 m of their starting centreline. 28 verge exit fixtures tested at ±2.1 m offsets. |
| East from (82, 300) | Olive stopped at x 94.06 near the water. White stopped earlier at 91.29 with the olive still ahead, so the white result is confounded. |

## Notes

Reproduce with [movement](../tools/t4.mjs), [fixtures](../tools/t4-extra.mjs) and [fresh retest](../tools/t4-retest.mjs). The first mixed run had a pending bench action, so use the isolated retest for both jeep entries and taming. Fixture launches placed vehicles at specified points and zeroed speed before exit. The horn input was exercised without listening. The 60-second steered drive is in T1. No continuous traversal of every hairpin.
