# T8: Asphalt edges and paint on both roads

- **Date:** 2026-12-20
- **Tester:** Codex with the project Chrome driver
- **Build:** af456c3 Trigger a Cloudflare build plus uncommitted changes at 00:27 IST. One [server](../tools/r2-server.mjs) held the same index and JavaScript source in memory for both presets and the road survey. Source SHA-256 9c31bb7faa4f98539c83f1c6caeb26a4ac8f722ccc8c03771262b0a221d3ffa1.
- **How tested:** Chrome 158.0.8127.107 in a real window, Intel Iris Xe (Mesa ADL GT2 via ANGLE), 1256 × 688 CSS viewport. High with default adaptive resolution. Screenshots use a steep third-person angle in clear weather at noon. The 171 overview captures are half-size PNGs. There are 48 additional full-size details.

## Summary

Paint crosses grass near the Sankri hairpin and along Nainital shop approaches. Start with the first three locations below.
The road mask drops below the shader’s asphalt threshold in four 10 m intervals, including two adjoining intervals on one bend.
On steep cuts the computed paint height also diverges sharply from the ground. The biggest offsets are geometry estimates, not a measurement of unsupported air.

## Findings

**Reproduction for every row.** Use [t8.mjs](../tools/t8.mjs) with the project driver. From the indicated road distance, face increasing distance and look down. X,Z identify the affected edge, not the player. Each detail tag has the player centre x,z and camera heading in [T8.log](T8.log). Expect the stripe to stay on grey asphalt, follow the surface and leave a consistent margin.

| Priority | Location and edge x, z | Seen and measured | Shot |
|---|---|---|---|
| Major | Sankri 420–440 m, −266.22, 295.03 | Stripe follows a green strip between asphalt and railing. Minimum mask 0.197. At −266.30, 295.98 it is still only 0.237. | [Bend](shots/T8-S-420-min.png) · [Next interval](shots/T8-S-430.png) |
| Major | Nainital 800–810 m, 185.39, 518.42 | White edge line sits in grass next to the paving. Minimum 0.2498. | [Approach](shots/T8-N-800-min.png) |
| Minor | Nainital 750–760 m, 231.92, 514.31 | Stripe meets the grassy edge by the pole and tree. Minimum 0.2478. | [Frontage](shots/T8-N-750-min.png) |
| Minor | Sankri 240–250 m, −205.95, 371.98 | Grass intrudes into the painted shoulder. Mask 0.27. Edge distance varies by 1.43 m on this side. | [Verge](shots/T8-S-240-min.png) |
| Minor | Nainital 320–330 m, 33.18, 409.12 | The asphalt boundary bows toward and away from the stripe. Half-strength edge varies by 1.55 m over the interval. | [Verge](shots/T8-N-320-span.png) |
| Minor | Sankri 160–170 m, −128.74, 350.78 | Narrow green strip runs inside the rail. Edge range 1.43 m. | [Green strip](shots/T8-S-160-span.png) |
| Minor | Sankri 360–370 m, −268.92, 284.38 | Interrupted stripe beside the wall. Predicted line centre reaches 0.12 m below terrain. | [Cut](shots/T8-S-360-sink.png) |
| Minor | Nainital 50–60 m, −80.35, 268.21 | Broken edge stripe beside parapet. Predicted minimum −0.12 m. | [Parapet](shots/T8-N-50-sink.png) |

### Inferred height problems at overlapping road cuts

These need a side view or mesh raycast before assigning a visible gap height. At [Sankri 400 m](shots/T8-S-400-max.png), −279.96, 274.02, the reconstructed strip is 2.94 m above bilinear ground. The adjacent switchback also comes close at [370 m](shots/T8-S-370-max.png). At [Nainital 110 m](shots/T8-N-110-max.png), −113.08, 315.97, the offset is 1.78 m. At [Sankri 680 m](shots/T8-S-680-max.png), −346.52, 201.05, it is 2.61 m. Compare the earlier [reverse shop view](shots/T6-T2-02-side.png). Masonry and road cuts can occupy the intervening space.

**Suggestion** Derive the edge mask and painted strip from the same road cross-section. Keep noise outside the stripe, then conform the paint to the rendered ground at shorter intervals. At hairpins, distinguish the two road elevations before projecting onto terrain.

## Measurements

[Every interval, both sides, with coordinates and screenshots](T8-intervals.md). Distances use cumulative horizontal length from the common junction. Sampling runs every 0.25 m within each 10 m interval and includes both endpoints. Counts below are unique intervals with a flag on either side. Categories overlap.

| Road | Length | Intervals | Mask below 0.375 | Below 0.25 | Height above 0.14 m | Below −0.015 m |
|---|---:|---:|---:|---:|---:|---:|
| Nainital | 1,013.70 m | 102 | 52 | 2 | 52 | 77 |
| Sankri | 686.64 m | 69 | 27 | 2 | 46 | 58 |

## Notes

The survey interpolates the live 2 m road mask as in groundBake.js. The shader uses smoothstep(0.25, 0.50, mask), so 0.375 is half strength. Paint centres follow the 3.3 m offsets and skipped sections in town.js. Heights compare interpolated paint vertices with hAt. Edge width is searched in 0.025 m increments to 6 m. Adjacent roads can merge into one mask. Flags are screening results, not a count of distinct visible bugs. [Index generator](../tools/t8-index.py).
