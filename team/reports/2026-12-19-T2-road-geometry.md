# T2: Road edges, gaps and collision mismatches

- **Date:** 2026-12-19
- **Tester:** Codex with the project Chrome driver
- **Build:** a6e3e97 Team workflow: tester brief, task board, report template and browser driver, plus uncommitted tester files
- **How tested:** Google Chrome 158.0.8127.107, windowed Intel Iris Xe (Mesa ADL GT2 via ANGLE), 1256 × 688 viewport, High, local Vite test mode.

## Summary

The 17 locations below represent three recurring construction problems. Prioritize the exposed cuts and disconnected barriers.
The largest measured beam spacing is 2.94 m for 2.04 m pieces. Direct jeep impact tests stopped at all 13 tested barrier centres.
The player can also hit boxes where no retaining wall was drawn.

## Findings

For every row, run [t2.mjs](../tools/t2.mjs) with the driver on High. The matching tag in [the log](T2-T4.log) gives the exact player start, end and normal. Alternatively teleport to the logged start facing the listed x,z at noon and hold W for 2.5 seconds. For the reverse angle move 4 m out along the normal. Enable __wl.colliders(true) for wire views.

| Rank | Severity | Road | x, z (m) | Seen and measured | Evidence |
|---|---|---|---|---|---|
| 1 | major | Sankri Road | -346.41, 200.82 | Sankri rail and concrete block cross the shop frontage with daylight below the block. 2.57 m grade offset. | [View](shots/T2-02.png) [Reverse](shots/T2-02-side.png) |
| 2 | major | Sankri Road | -280.28, 272.62 | The white line spans a sawtooth cut with exposed stone behind it. 2.28 m grade offset. | [View](shots/T2-04.png) [Reverse](shots/T2-04-side.png) |
| 3 | major | Sankri Road | -111.13, 313.08 | A continuous bright slit runs below the black and white parapet. 3.19 m grade offset. | [View](shots/T2-01.png) [Reverse](shots/T2-01-side.png) |
| 4 | major | Sankri Road | -100.13, 296.05 | Parapet blocks bridge exposed triangular sections of masonry. 2.53 m grade offset. | [View](shots/T2-03.png) [Reverse](shots/T2-03-side.png) |
| 5 | minor | Nainital Road | 208.21, 512.09 | The outside bend has a break between successive steel sections. 2.94 m spacing. | [View](shots/T2-10.png)  |
| 6 | minor | Sankri Road | -285.76, 260.03 | An open joint interrupts the rail above the wooded drop. 2.87 m spacing. | [View](shots/T2-11.png)  |
| 7 | minor | Sankri Road | -265.95, 294.83 | Separated beam ends step vertically across the bend. 2.86 m spacing. | [View](shots/T2-12.png)  |
| 8 | minor | Nainital Road | -76.92, 351.07 | An isolated section leaves the verge visibly open on both ends. 2.83 m spacing. | [View](shots/T2-13.png)  |
| 9 | minor | Nainital Road | 219.21, 449.94 | The lakeside bend has disconnected beam ends below a house. 2.67 m spacing. | [View](shots/T2-16.png)  |
| 10 | minor | Sankri Road | -282.24, 345.87 | A beam ends short of its neighbour above a sharp change in bank height. 1.53 m grade offset. | [View](shots/T2-05.png) [Reverse](shots/T2-05-side.png) |
| 11 | polish | Sankri Road | -307.12, 294.63 | Compressed posts put successive beam ends through each other. 1.27 m spacing. | [View](shots/T2-14.png)  |
| 12 | polish | Nainital Road | -50.73, 386.32 | Stepped overlapping beams form a second lip above the lower strip. 1.28 m spacing. | [View](shots/T2-15.png)  |
| 13 | polish | Nainital Road | -112.31, 334.89 | The beam doubles back across the neighbouring section. 1.40 m spacing. | [View](shots/T2-17.png)  |
| 14 | polish | Sankri Road | -236.75, 328.24 | Misaligned rail ends overlap in height and length. 1.40 m spacing. | [View](shots/T2-18.png)  |
| 15 | polish | Nainital Road | 280.17, 498.14 | Two invisible wall boxes at the end of the stone wall. Stopped 0.55 m from box centre. | [View](shots/T2-19.png) [Wire](shots/T2-19-wire.png) |
| 16 | polish | Nainital Road | 191.92, 527.89 | Two invisible wall boxes extend across the bare cut. Stopped 0.55 m from box centre. | [View](shots/T2-20.png) [Wire](shots/T2-20-wire.png) |
| 17 | polish | Nainital Road | -77.70, 260.14 | Two wall colliders remain at the pole on an unmeshed bank. Stopped 0.55 m from box centre. | [View](shots/T2-22.png) [Wire](shots/T2-22-wire.png) |

**Expected** Road markings should sit on pavement, parapets should have visible support, beams should join along curves, and collision surfaces should follow the visible wall.

**Suggestion** Share edge vertices between successive segments and fit the retaining face to the terrain. Build short wall runs and their colliders together. In src/world/town.js, roadside creates boxes immediately but only draws runs longer than two samples.

## Measurements

[t2-scan.mjs](../tools/t2-scan.mjs) sampled 509 Nainital and 346 Sankri road points and compared the edge positions with live collider centres. Grade offset is road height minus bilinear terrain height at the barrier centre. It includes any supporting masonry. Beam spacing is centre to centre, not clear air width. Collision wires show the boxes regardless of occlusion.

## Notes

These are separate repair sites. The bank itself may also limit movement at short wall runs. No confirmed flicker from still images. Town, lake and trek walking probes plus both jeeps are logged in T4. No continuous end-to-end trek traversal.
