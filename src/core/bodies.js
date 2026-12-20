// Bodies the wanderer cannot walk through (people, horses): each source calls back fn(x, z, r) for every body near
// (px, pz). player.js pushes the wanderer out of them in its own collision step, every frame (T16 F5: centres passed
// within a centimetre of a standing villager and of a horse).
export const bodySources = [];
