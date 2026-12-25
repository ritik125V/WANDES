// The two leads' extra face shapes (after the eight that everyone has, peopleData.js FACE): for speech and for feeling in
// close-up scenes. Names on the right are the Rocketbox heads' own shapes, mixed down by scripts/leads.
export const LEAD_FACE = {
  close: { AA_VI_01_PP: 1 }, teeth: { AA_VI_02_FF: 1 }, tongue: { AA_VI_03_TH: 1 }, ess: { AA_VI_07_SS: 1 }, oh: { AA_VI_13_O: 1 },
  sad: { AK_03_BrowInnerUp: 0.9, AK_30_MouthFrownLeft: 0.7, AK_31_MouthFrownRight: 0.7, AK_19_EyeSquintLeft: 0.2, AK_20_EyeSquintRight: 0.2 },
  angry: { AK_01_BrowDownLeft: 1, AK_02_BrowDownRight: 1, AK_50_NoseSneerLeft: 0.6, AK_51_NoseSneerRight: 0.6, AK_36_MouthPressLeft: 0.6, AK_37_MouthPressRight: 0.6 },
  // where the eyes look: to the figure's left and right, up and down
  gazeL: { AK_15_EyeLookOutLeft: 1, AK_14_EyeLookInRight: 1 }, gazeR: { AK_16_EyeLookOutRight: 1, AK_13_EyeLookInLeft: 1 },
  gazeU: { AK_17_EyeLookUpLeft: 1, AK_18_EyeLookUpRight: 1 }, gazeD: { AK_11_EyeLookDownLeft: 1, AK_12_EyeLookDownRight: 1 },
  wide: { AK_21_EyeWideLeft: 1, AK_22_EyeWideRight: 1 },
};

// What each lead is made of, for the game: the file, where bare skin lies on the body's picture, and what swings.
//   a chain hangs from its first bone and swings about it; stiff: how soon it returns to where the body carries it (per
//   second), drag: how fast it calms, hit: the parts of the body it may not enter, pad: how thick it is itself
const COAT = i => ({ bones: [`coat${i}_0`, `coat${i}_1`, `coat${i}_2`], stiff: 7, drag: 5, hit: 'legs', pad: 0.042, ring: 1 });
const HAIR = n => ({ bones: [`hair${n}_0`, `hair${n}_1`, `hair${n}_2`], stiff: 9, drag: 6, hit: 'neck', pad: 0.012 });
export const LEADS = {
  hero: { name: 'The traveller', g: 'm', file: 'hero.glb', bare: [[0, 0.83, 0.205, 1], [0.795, 0.83, 1, 1]], legs: [0.088, 0.072],
    chains: [...[0, 1, 2, 3, 4, 5, 6, 7].map(COAT), ...['L', 'R', 'B'].map(HAIR), { bones: ['satchel'], tip: [0, -0.24, 0], stiff: 22, drag: 7, hit: 'legs', pad: 0.05 }, { bones: ['holster'], tip: [0, -0.2, 0], stiff: 30, drag: 9, hit: 'legs', pad: 0.03 }] },
  wife: { name: 'His wife', g: 'f', file: 'wife.glb', bare: [[0, 0, 0.19, 0.245], [0.81, 0, 1, 0.245]], legs: [0.085, 0.066],
    chains: [...[0, 1, 2, 3, 4, 5, 6, 7].map(i => ({ bones: [0, 1, 2, 3].map(k => `skirt${i}_${k}`), stiff: 6, drag: 5, hit: 'legs', pad: 0.045, ring: 1 })),
      ...['L', 'R', 'B'].map(n => ({ bones: [0, 1, 2].map(k => `shawl${n}_${k}`), stiff: 10, drag: 6, hit: 'trunk', pad: 0.02 })), { bones: ['braid_0', 'braid_1', 'braid_2', 'braid_3'], stiff: 14, drag: 7, hit: 'trunk', pad: 0.03 }] },
};
