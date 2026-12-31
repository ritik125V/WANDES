// The view distance setting (Settings > Graphics > View distance): how far things stay drawn in full detail, as a
// multiple of the normal distances, and how thin the haze is. Set once at load (main.js), read where things are
// built and culled.
// `small`: the same for people, jeeps, houses' parts and what stands about: past one and a half times they are a few dots,
// and in the town, on Cinematic, they kept the processor busy longer than the graphics chip.
export const VIEW = { k: 1, fog: 1, get small() { return Math.min(this.k, 1.5); } };
export const VIEW_STEPS = [{ k: 0.7, fog: 1.15 }, { k: 1, fog: 1 }, { k: 1.5, fog: 0.75 }, { k: 2.2, fog: 0.55 }, { k: 2.8, fog: 0.45 }];   // (4: Cinematic)

// the quality governor's hand on the processor's load (main.js, CPU_LADDER): how near small details, whole models and
// bodies are drawn (far), and how many people (crowd). 1: as the settings say
export const LOAD = { far: 1, crowd: 1 };
