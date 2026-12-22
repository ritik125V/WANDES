// The view distance setting (Settings > Graphics > View distance): how far things stay drawn in full detail, as a
// multiple of the normal distances, and how thin the haze is. Set once at load (main.js), read where things are
// built and culled.
export const VIEW = { k: 1, fog: 1 };
export const VIEW_STEPS = [{ k: 0.7, fog: 1.15 }, { k: 1, fog: 1 }, { k: 1.5, fog: 0.75 }, { k: 2.2, fog: 0.55 }, { k: 2.8, fog: 0.45 }];   // (4: Cinematic)
