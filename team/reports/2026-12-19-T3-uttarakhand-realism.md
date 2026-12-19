# T3: Ten changes for Nainital and the Sankri trek

- **Date:** 2026-12-19
- **Tester:** Codex with the project Chrome driver
- **Build:** a6e3e97 Team workflow: tester brief, task board, report template and browser driver, plus uncommitted tester files
- **How tested:** Google Chrome 158.0.8127.107, windowed Intel Iris Xe (Mesa ADL GT2 via ANGLE), 1256 × 688 viewport, High, local Vite test mode.

## Summary

The strongest place cues are the local shop names, hill construction, boats and busy overlook.
The water and market feel separated. The trek has a summit but lacks a distinctive middle stop.
Start with the skyline and lake frontage. Both affect views players see repeatedly.

## Findings

Ranked by likely player impact. S means a localized adjustment, M a new asset set or system change, L a layout or multi-system change. Reproduce with [t3.mjs](../tools/t3.mjs). At named travel keys use noon and fair weather unless stated. Each linked image records the current view.

1. **Connect Mall Road to the water · major · L.** Compare [key 3](shots/T3-lake.png) with [key 9](shots/T3-town.png). From the grass shore the commercial centre is hard to find. The Mall spawn is about 209 horizontal metres from the lake centre and 47 m above the water. Put a walkable run of businesses directly beside the lake and leave the opposite bank quieter. [District guide to Mall Road](https://nainital.nic.in/tourist-place/mall-road/).
2. **Repair the mountain silhouette · major · M.** At [key 9 at noon](shots/T3-town.png), black vertical slits and stretched pale faces cut through the distant skyline. [Dawn](shots/T3-dawn.png) shows the same shapes. Check far-range mesh joins and texture borders first. The real basin reads as overlapping wooded slopes and hillside buildings, as in the [district lake description](https://nainital.nic.in/tourist-place/naini-lake/).
3. **Give the trek a recognizable halfway stop · major · L.** Follow the first trek from [Sankri](shots/T3-village.png) to the [summit](shots/T3-summit.png). The route data has camps and a summit but no named Juda ka Talab stop. Add a forest lake, a shoreline camp and directions onward to base camp. [Uttarakhand Tourism itinerary](https://uttarakhandtourism.gov.in/treks-details/Kedarkantha%20Winter%20Trek).
4. **Change vegetation with ascent · minor · M.** At [−541, 35](shots/T3-forest.png) the trail faces a bare cut. Give the player extended passages under mixed oak and pine before opening into the [upper snowfield](shots/T3-summit.png). Vary shade and undergrowth as well as tree density. [Official winter trek guide](https://uttarakhandtourism.gov.in/sites/default/files/trek-doc/2022-02/Itinerary_KEDARKANTHA%20Trek_1.pdf).
5. **Give each road a distinct cross-section · minor · M.** Both baked roads are 7.2 m throughout. Compare the [town approach](shots/T3-shops.png) and [village bend](shots/T2-12.png). Use a pedestrian edge in town and narrower-looking shoulders, passing places and drainage cuts on the village approach. Keep paint attached to asphalt and join rails through bends. [Sankri photographs](https://himalayatrekker.com/places/sankri/) and [Mall Road](https://nainital.nic.in/tourist-place/mall-road/) are visual references. Widths are design suggestions.
6. **Make Sankri visible from the trailhead · minor · M.** [Key 0](shots/T3-village.png) faces a cliff and a plain white vehicle silhouette. Frame a cluster of stone lower floors, timber balconies and pitched roofs behind the departure point. Preserve the existing village details seen from [the reverse angle](shots/T2-02-side.png). Compare [Sankri and Saur](https://himalayatrekker.com/places/sankri/).
7. **Light the lake edge at dusk · minor · M.** [Key 3 at 19.7](shots/T3-lake-night.png) has isolated bright dots on a dark bank. Add broken strings of warm window and promenade reflections. Keep distant ridges cooler as the [Mall at dusk](shots/T3-dusk.png) warms. The [district lake guide](https://nainital.nic.in/tourist-place/naini-lake/) describes lights both along the shore and up the slopes.
8. **Give shops a street-facing rhythm · polish · S.** At [200, 456](shots/T3-shops.png) retaining walls dominate the approach despite ten named shop entries in the log. Group a few awnings, projecting signs and displays around stair landings. Mix restaurants, hotels and travel desks as on [Mall Road](https://nainital.nic.in/tourist-place/mall-road/).
9. **Make the evening stroll visible · polish · M.** Compare [noon](shots/T3-town.png) and [19:00](shots/T3-dusk.png) at key 9. Both concentrate pedestrians around the same lookout. Route more families and pairs along the waterfront in the evening. Use the [district account of summer evening strolling](https://nainital.nic.in/tourist-place/mall-road/) as a seasonal reference.
10. **Distinguish the wet market from the high trail by sound · polish · S.** At [key 9 in rain](shots/T3-rain.png), compare the weather controls with [the summit](shots/T3-summit.png). The ambience source has wind, water, rain and bells but no obvious continuous crowd layer. Try a localized low murmur and rain on metal awnings near stalls, fading into exposed wind above the trees. This is an acoustic inference from the [commercial street](https://nainital.nic.in/tourist-place/mall-road/) and [trek setting](https://uttarakhandtourism.gov.in/treks-details/Kedarkantha%20Winter%20Trek).

## Notes

[Capture log](T2-T4.log) records actual local weather and positions. Weather blends across shots. The road near the shops was still wet. Lighting and weather are sampled views, not a seasonal survey. Audio was assessed from source and scene context without listening. No geographic scale match is assumed.
