# T6: Round 1 regression results

- **Date:** 2026-12-20
- **Tester:** Codex, project Chrome driver
- **Build:** af456c3 Trigger a Cloudflare build plus uncommitted Round 2 changes. [Test server](../tools/r2-server.mjs) held index.html and src JS in memory, SHA-256 dff54bb22764d1e3859dbd60bd8822a931be492efb454dfdfddab0c217f59171.
- **How tested:** Windowed Chrome 158.0.8127.107, Intel Iris Xe via Mesa ANGLE, 1256 × 688 CSS viewport, High. Multiplayer used two Low profiles at scale 0.65, 1152 × 720 and 820 × 600 requested windows. Earlier movement and skyline images replay af456c3 via [the comparison server](../tools/t6-before-server.mjs). Road and map originals are from Round 1.

## Summary

Bench travel and high-speed dismounts are fixed. The nearby-player rings now show on both maps.
The suspended guest exits correctly but receives the wrong explanation. Blocked running still reports walking speed.
Continuous rails and masonry resolve most road defects. The reverse view at Sankri still shows a broken pavement edge.

## Findings

### F1. T5 F1 — partly fixed, misleading disconnect notice · major

Host at (−40, 240), guest at (−46, 240). Run [t6-net.mjs](../tools/t6-net.mjs). After joining, queue guest animation callbacks for 20 seconds while timers and WebRTC continue. Measured 20,000.5 ms. Guest frame counter stayed at 2997 while the host advanced from 4619 to 7025. Both counts went from one friend to zero and stayed zero after resume. Host remained host and guest went off, as expected.

Guest toast said “The room was closed by its host” although the room was open. It expired before frames resumed. Tell the returning guest they timed out and can rejoin. [Before suspension](shots/T6-net-paused.png) · [Timeout](shots/T6-net-timeout.png) · [Resumed](shots/T6-net-resumed.png) · [State log](T6-network.log). The original uncontrolled split is in [T5 repeat](T5-repeat.log), seat versus driving. There was no original controlled-suspension screenshot.

### F2. T4 F3 — partly fixed, blocked speed remains high · minor

Start (−549.108, −48.516), face (−545.16, −48.516), sprint 150 ticks at 60 Hz. Speed fell from 5.00 to 1.327 m/s. A separate 180-tick check on Low recorded only 0.00083 m between ticks 90 and 150 while speed held near 1.33. Expect near-zero speed under sustained contact. Consider separating desired velocity from actual animation speed. [Before](shots/T6-before-rock.png) · [After](shots/T6-rock.png) · [Position samples](T6-network.log).

### F3. T4 F1 — fixed, both seated and pending travel

At The Mall (167.45, 507.31), press E then travel to key 3 after 1100 ms or 60 ms. Wait 900 ms and walk ten ticks. Both attempts remained at (84.08, 272.03) with no seat, instead of returning to the bench. Seated [Before](shots/T6-before-travel-1100.png) · [After](shots/T6-travel-1100.png). Pending [Before](shots/T6-before-travel-60.png) · [After](shots/T6-travel-60.png).

### F4. T4 F2 — fixed, gallop exit refused

Calm the horse near (328.43, −60.14), mount, Shift+W 3 s then add D for 0.5 s and press E. The old run dismounted at 9.575 m/s. The new run remained mounted at 9.58 m/s at (309.14, −64.03), as expected. [Before](shots/T6-before-dismount.png) · [After](shots/T6-dismount.png) · [Before data](T6-before.log) · [After data](T6-moves.log).

### F5. T5 F2 — fixed, markers identifiable at 6 m

At the F1 coordinates inspect both maps. A blue ring now remains visible around the white arrow, including at default world zoom. Corner [Before](shots/T5-near.png) · [After](shots/T6-net-near.png). Full [Before](shots/T5-map.png) · [After](shots/T6-net-map.png).

### F6. T3 skyline — fixed in the tested views

Use the default look at keys 9 and 3, fair weather, pitch 0.18 and distance 6. The black slits and abrupt columns above the Mall have disappeared. The lake view shows nearer hills without the same fault. No claim about every camera angle.

| Key | 06:24 | Noon | 19:00 |
|---|---|---|---|
| 9 | [Before](shots/T6-before-key9-6.4.png) · [After](shots/T6-key9-6.4.png) | [Before](shots/T6-before-key9-12.png) · [After](shots/T6-key9-12.png) | [Before](shots/T6-before-key9-19.png) · [After](shots/T6-key9-19.png) |
| 3 | [Before](shots/T6-before-key3-6.4.png) · [After](shots/T6-key3-6.4.png) | [Before](shots/T6-before-key3-12.png) · [After](shots/T6-key3-12.png) | [Before](shots/T6-before-key3-19.png) · [After](shots/T6-key3-19.png) |

### F7. T2 — road results by original screenshot number

Run [t6.mjs](../tools/t6.mjs) to reuse all 27 camera positions. Face the listed point from 3.5 m inward, walk 150 ticks, then compare the reverse angle or wire overlay. Expect supported edges, continuous joints within each run and collision only at visible walls. The old scanner's candidate metrics describe the original layout. The new verdicts use the rendered images and live boxes in [T6.log](T6.log).

| Site | x, z | Status and observation | Comparison |
|---|---|---|---|
| T2-01 | -111.13, 313.08 | Fixed. Masonry closes the bright gap. | [Before](shots/T2-01.png) · [After](shots/T6-T2-01.png) [Before](shots/T2-01-side.png) · [After](shots/T6-T2-01-side.png) |
| T2-02 | -346.41, 200.82 | Partly fixed. More shop frontage exposed, but the end post and paint still hang over the jagged cut. | [Before](shots/T2-02.png) · [After](shots/T6-T2-02.png) [Before](shots/T2-02-side.png) · [After](shots/T6-T2-02-side.png) |
| T2-03 | -100.13, 296.05 | Fixed. Masonry closes the bright gap. | [Before](shots/T2-03.png) · [After](shots/T6-T2-03.png) [Before](shots/T2-03-side.png) · [After](shots/T6-T2-03-side.png) |
| T2-04 | -280.28, 272.62 | Partly fixed. Masonry fills the barrier run. Sharp ground teeth and detached paint remain below. | [Before](shots/T2-04.png) · [After](shots/T6-T2-04.png) [Before](shots/T2-04-side.png) · [After](shots/T6-T2-04-side.png) |
| T2-05 | -282.24, 345.87 | Fixed. The beam now joins its neighbour. | [Before](shots/T2-05.png) · [After](shots/T6-T2-05.png) [Before](shots/T2-05-side.png) · [After](shots/T6-T2-05-side.png) |
| T2-06 | 131.96, 557.06 | Fixed at the checked joint. Surface variation remains separate. | [Before](shots/T2-06.png) · [After](shots/T6-T2-06.png) [Before](shots/T2-06-side.png) · [After](shots/T6-T2-06-side.png) |
| T2-07 | -117.78, 323.07 | Fixed at the checked joint. Surface variation remains separate. | [Before](shots/T2-07.png) · [After](shots/T6-T2-07.png) [Before](shots/T2-07-side.png) · [After](shots/T6-T2-07-side.png) |
| T2-08 | 221.80, 591.14 | Fixed at the checked joint. Surface variation remains separate. | [Before](shots/T2-08.png) · [After](shots/T6-T2-08.png) [Before](shots/T2-08-side.png) · [After](shots/T6-T2-08-side.png) |
| T2-09 | -59.49, 239.55 | Fixed at the checked joint. Surface variation remains separate. | [Before](shots/T2-09.png) · [After](shots/T6-T2-09.png) [Before](shots/T2-09-side.png) · [After](shots/T6-T2-09-side.png) |
| T2-10 | 208.21, 512.09 | Fixed. No repeated offset joint or double beam. | [Before](shots/T2-10.png) · [After](shots/T6-T2-10.png)  |
| T2-11 | -285.76, 260.03 | Fixed. No repeated offset joint or double beam. | [Before](shots/T2-11.png) · [After](shots/T6-T2-11.png)  |
| T2-12 | -265.95, 294.83 | Fixed. No repeated offset joint or double beam. | [Before](shots/T2-12.png) · [After](shots/T6-T2-12.png)  |
| T2-13 | -76.92, 351.07 | Fixed. No repeated offset joint or double beam. | [Before](shots/T2-13.png) · [After](shots/T6-T2-13.png)  |
| T2-14 | -307.12, 294.63 | Fixed. No repeated offset joint or double beam. | [Before](shots/T2-14.png) · [After](shots/T6-T2-14.png)  |
| T2-15 | -50.73, 386.32 | Fixed. No repeated offset joint or double beam. | [Before](shots/T2-15.png) · [After](shots/T6-T2-15.png)  |
| T2-16 | 219.21, 449.94 | Fixed. No repeated offset joint or double beam. | [Before](shots/T2-16.png) · [After](shots/T6-T2-16.png)  |
| T2-17 | -112.31, 334.89 | Fixed. No repeated offset joint or double beam. | [Before](shots/T2-17.png) · [After](shots/T6-T2-17.png)  |
| T2-18 | -236.75, 328.24 | Fixed. No repeated offset joint or double beam. | [Before](shots/T2-18.png) · [After](shots/T6-T2-18.png)  |
| T2-19 | 280.17, 498.14 | Fixed. Nearest box now 6.00 m away. | [Before](shots/T2-19.png) · [After](shots/T6-T2-19.png) [Before](shots/T2-19-wire.png) · [After](shots/T6-T2-19-wire.png) |
| T2-20 | 191.92, 527.89 | Fixed. The short collider now has a visible stone face. | [Before](shots/T2-20.png) · [After](shots/T6-T2-20.png) [Before](shots/T2-20-wire.png) · [After](shots/T6-T2-20-wire.png) |
| T2-21 | 210.02, 603.65 | Fixed. The short collider now has a visible stone face. | [Before](shots/T2-21.png) · [After](shots/T6-T2-21.png) [Before](shots/T2-21-wire.png) · [After](shots/T6-T2-21-wire.png) |
| T2-22 | -77.70, 260.14 | Fixed. The short collider now has a visible stone face. | [Before](shots/T2-22.png) · [After](shots/T6-T2-22.png) [Before](shots/T2-22-wire.png) · [After](shots/T6-T2-22-wire.png) |
| T2-23 | 41.21, 453.15 | Fixed. The short collider now has a visible stone face. | [Before](shots/T2-23.png) · [After](shots/T6-T2-23.png) [Before](shots/T2-23-wire.png) · [After](shots/T6-T2-23-wire.png) |
| T2-24 | 135.55, 456.46 | Fixed. The short collider now has a visible stone face. | [Before](shots/T2-24.png) · [After](shots/T6-T2-24.png) [Before](shots/T2-24-wire.png) · [After](shots/T6-T2-24-wire.png) |
| T2-25 | -339.45, 229.90 | Fixed. Nearest box now 6.27 m away. | [Before](shots/T2-25.png) · [After](shots/T6-T2-25.png) [Before](shots/T2-25-wire.png) · [After](shots/T6-T2-25-wire.png) |
| T2-26 | -277.20, 330.63 | Fixed. The short collider now has a visible stone face. | [Before](shots/T2-26.png) · [After](shots/T6-T2-26.png) [Before](shots/T2-26-wire.png) · [After](shots/T6-T2-26-wire.png) |
| T2-27 | -362.28, 193.12 | Fixed. The short collider now has a visible stone face. | [Before](shots/T2-27.png) · [After](shots/T6-T2-27.png) [Before](shots/T2-27-wire.png) · [After](shots/T6-T2-27-wire.png) |

## Notes

[Original scan](T2-T4.log) and [skyline replay](T6-motion.log). The first combined session stopped after the road and skyline captures. The movement and network tests were run separately. T2-06 to 09 and several short-wall sites were extra scan candidates, not independent original report findings. T8 measures the pavement separately.
