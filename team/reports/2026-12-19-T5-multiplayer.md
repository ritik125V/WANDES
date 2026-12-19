# T5: Play together with two Chrome profiles

- **Date:** 2026-12-19
- **Tester:** Codex with [t5.mjs](../tools/t5.mjs)
- **Build:** a6e3e97 Team workflow: tester brief, task board, report template and browser driver through af456c3 Trigger a Cloudflare build, plus tester files. No tracked game diff between these revisions.
- **How tested:** Windowed Chrome 158.0.8127.107, two temporary profiles on one Intel Iris Xe via Mesa ANGLE. Low preset. Host 1128 × 608, guest 802 × 493, local Vite port 5189 and actual PeerJS room service.

## Summary

Room creation, joining, wrong-code rejection, the eight-player cap and both leave paths worked.
One run lost the guest on the host during a long stall while the guest still showed the host.
Nearby movement took a median 282.5 ms from releasing run to seeing remote speed drop below 2.5 m/s.

## Findings

### F1. Host and guest can disagree about room membership

- **Severity:** major
- **Where:** Olive jeep near (−91.81, 287.77).
- **Steps:** Join with a second profile. Host takes the jeep while the guest observes. Reproduce the stress condition by suspending guest frame updates for over 12 seconds while leaving the connection open, then resume and compare net.state and net.remotes.size. This controlled suspension is a proposed confirmation test.
- **Seen:** In the second run both profiles initially saw one remote. During a long system stall the host count fell to zero before guest leave. The guest stayed in guest state with one stationary remote while the host drove. This happened in one of two runs.
- **Expected:** Both sides reconnect or show that the guest has disconnected.
- **Evidence:** Compare seat and driving in [the repeat log](T5-repeat.log). src/net/multiplayer.js drops a quiet remote after 12 s. The log does not establish the exact cause. The successful [first drive](shots/T5-drive.png) is a control.
- **Suggestion:** Record last packet age and disconnect reason on both peers. Check for an explicit guest notification or rejoin after timeout.

### F2. Nearby markers overlap on both maps

- **Severity:** minor
- **Where:** (−40, 240) and (−46, 240), facing one another.
- **Steps:** With both players still, inspect the corner map and open M at default zoom.
- **Seen:** The guest is visible in world space but the two arrows are hard to distinguish. At full-map scale 6 m is only about 1.5 pixels. The local arrow is drawn last.
- **Expected:** Both players remain identifiable when close together.
- **Evidence:** [Corner view](shots/T5-near.png), [full map](shots/T5-map.png), src/ui/hud.js friendIcons and arrow calls. This verifies overlap at this distance. Isolated arrows at wider separation were not visually verified.
- **Suggestion:** Offset overlapping friends or add a coloured rim and separate name label.

### F3. Stops trail local input by roughly a quarter second

- **Severity:** minor
- **Where:** Same junction, guest running east.
- **Steps:** Hold Shift+W for 0.9 s, release W and time the host's first rendered remote speed below 2.5 m/s using Date.now on the same machine.
- **Seen:** 250, 272, 458, 291 ms in run one and 274, 295, 262, 305 ms in run two. Median 282.5 ms.
- **Expected:** A friend stopping near a vehicle should settle promptly and consistently.
- **Evidence:** [First log](T5.log) and [repeat](T5-repeat.log). Includes player deceleration, frame scheduling, transport and interpolation. This is not network ping.

## Measurements

| Check | Result |
|---|---|
| Near one another, rain at 17:00, 179 frame intervals per profile | First host 57.3 FPS / 25.1 ms p95, guest 121.5 / 10.6. Repeat host 36.4 / 63.4, guest 62.4 / 20.6. Shared GPU and changing system load limit comparison. |
| Room and wrong code | Generated room accepted its guest. 000000 returned “No room with that code”. |
| Looks and movement | Guest red top and cap appeared on [host](shots/T5-near.png), green host on [guest](shots/T5-guest.png). Both name sprites visible in state. Walk weight 0.993 at 1.39 m/s, run weight 0.980 at 4.93 m/s. |
| Time and weather | Both reported 17 and rain 4.5 s after host change. Guest blend can lag the target. |
| Shared jeep | [Occupied seat](shots/T5-seat.png) refused guest entry. First drive showed seated host moving at 2.79 m/s on guest. |
| Full room | Seven [minimal PeerJS clients](../tools/t5-capacity.mjs) received welcome. The ninth player in a real game window received “That room is full (8 players)”. |
| Disconnects | Guest leave cleared both rosters. Closing the rejoined guest browser without leaving showed zero remotes on the host at 13.5 s. Fresh guest joined, then host leave put both profiles off with zero remotes. |

## Notes

Run node team/tools/t5.mjs with the game on port 5189. The harness uses the room hooks rather than clicking menu controls. Capacity tests measure admission only. The first run lost the local server before capacity testing. Use the repeat log for capacity and shutdown. The repeat had substantial system load. No cross-machine or long-distance networking was tested.
