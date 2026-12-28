// How a character moves, gestures, feels and sounds, as data: no code here, nothing about a face or a costume. One body can
// wear any profile and one profile any body (cast.js says who has which). behaviour.js lays it over the clips; player.js and
// people.js take the few numbers that belong to walking; voice.js takes `voice`.
// PROTOTYPES. The final characters are being designed elsewhere: change the numbers here, no engine code needs touching.
//
// Angles in radians, lengths in metres on an adult (scaled to the body), times in seconds.
//   move     walk/run: speeds for the player, m/s; cadence: steps quicker (>1) or slower for the same ground; brake/turn: how
//            hard he stops and turns; style: a second walking clip mixed into the first, and how much of it
//   posture  added to every pose: chest (+ back, - bowed), neck (+ chin down), shoulders (+ up), open (+ drawn back),
//            arms (+ held away from the body), elbow (+ more bent), sink (knees a little soft)
//   gait     arms: more (+) or less (-) arm swing; twist: shoulders against hips; sway: the hips over the standing foot;
//            roll: they tip; width: how far apart the feet come down (1: as in the clip); bounce; nod
//   idle     shift: [how far the weight goes over, every .. to .. seconds]; breath: [how deep, a minute]; look: how often
//            the head wanders; fidget: gestures done now and then when nothing is happening
//   gestures what the hands say in talk, by mood ('any' always); from gestures.js
//   mood     how much of each feeling shows (1: as written in moods.js)
//   clips    the everyday clips replaced: { idle: 'idle2' } (names as in clipsFor), or from a file of its own (INTEGRATION)
//   combat   false: cannot be aimed at, hit or hurt by anything
export const PROFILES = {
  husband: {
    g: 'm', label: 'Husband',
    move: { walk: 1.42, run: 4.9, cadence: 0.93, brake: 0.88, turn: 0.86, style: ['walkHeavy', 0.22] },
    posture: { chest: 0.045, neck: -0.02, shoulders: -0.035, open: 0.06, arms: 0.075, elbow: 0.06, sink: 0.004 },
    gait: { arms: 0.1, twist: 0.05, sway: 0.006, roll: 0.012, width: 1.14, bounce: 0.004, nod: 0.012 },
    idle: { shift: [0.03, 7, 14], breath: [0.013, 13], look: 0.6, fidget: ['rollShoulders', 'thumbInBelt', 'rubJaw', 'foldArms', 'shadeEyes'], every: [10, 22] },
    gestures: { any: ['openPalm', 'smallPoint', 'thumbInBelt'], warm: ['handToHeart', 'openPalm'], sad: ['rubJaw', 'handToHeart'], hard: ['chop', 'smallPoint'], afraid: ['stay'] },
    mood: 0.75, face: 0.75, react: 0.6,
    voice: { id: 'husband', breath: 0.82, effort: ['hah', 'heave', 'grunt'], pain: ['ugh', 'agh', 'grit'] },
  },
  wife: {
    g: 'f', label: 'Wife',
    move: { walk: 1.32, run: 4.4, cadence: 1.04, brake: 1, turn: 1.05, style: null },
    posture: { chest: 0.03, neck: -0.035, shoulders: -0.045, open: 0.03, arms: 0.085, elbow: 0.24, sink: 0 },   // (arms: clear of the skirt)
    gait: { arms: -0.05, twist: 0.035, sway: 0.016, roll: 0.035, width: 0.72, bounce: 0.003, nod: 0.01 },
    idle: { shift: [0.026, 5, 10], breath: [0.009, 15], look: 0.8, fidget: ['tuckHair', 'claspHands', 'smoothSleeve', 'playBraid', 'handOnHip'], every: [8, 17] },
    gestures: { any: ['softPalm', 'claspHands', 'tiltHead'], warm: ['handToHeart', 'softPalm', 'tiltHead'], sad: ['handToMouth', 'holdSelf', 'handToHeart'], hard: ['softPalm', 'holdSelf'], afraid: ['handToMouth', 'holdSelf'] },
    mood: 1, face: 1.1, react: 0.9,
    voice: { id: 'wife', breath: 1.12, effort: ['hah', 'heave'], pain: ['ah', 'oh'] },
  },
  daughter: {
    g: 'f', label: 'Daughter', child: true, combat: false,
    move: { walk: 1.15, run: 3.1, cadence: 1.08, brake: 1, turn: 1.3, style: null },
    posture: { chest: 0.03, neck: -0.045, shoulders: 0.02, open: 0, arms: 0.06, elbow: 0.12, sink: 0 },
    gait: { arms: 0.16, twist: 0.09, sway: 0.01, roll: 0.02, width: 0.95, bounce: 0.022, nod: 0.035 },
    idle: { shift: [0.03, 1.8, 4.5], breath: [0.01, 21], look: 1.6, fidget: ['swingArms', 'rockHeels', 'lookUp', 'handsBehind'], every: [4, 9] },
    gestures: { any: ['smallPoint', 'swingArms', 'lookUp'], warm: ['swingArms', 'lookUp', 'softPalm'], sad: ['handsBehind', 'rubEye'], hard: ['handsBehind'], afraid: ['handToMouth', 'holdSelf'] },
    mood: 1.15, face: 1.2, react: 1,
    voice: { id: 'daughter', breath: 1.35, effort: ['hah'], pain: [] },
  },
  // someone in the story with no manner of their own yet: stands, breathes and feels, no more
  neutral: {
    g: 'm', label: 'Neutral',
    move: { walk: 1.4, run: 4.8, cadence: 1, brake: 1, turn: 1, style: null },
    posture: {}, gait: { arms: 0, twist: 0, sway: 0.006, roll: 0.01, width: 1, bounce: 0, nod: 0 },
    idle: { shift: [0.024, 6, 12], breath: [0.01, 14], look: 0.7, fidget: ['rollShoulders', 'thumbInBelt', 'shadeEyes', 'handOnHip'], every: [14, 28] },
    gestures: { any: ['openPalm', 'smallPoint'], sad: ['handToHeart', 'rubJaw'], hard: ['chop'] },
    mood: 0.8, face: 1, react: 0.7,
    voice: { id: 'neutral', breath: 1, effort: [], pain: [] },
  },
};
export const profileOf = p => typeof p === 'string' ? PROFILES[p] || null : p || null;
// neither aimed at, hit nor hurt: a child, whoever the story has placed, and anyone whose profile says so
export const untouchable = m => !!m && (m.role === 'child' || !!m.cast || profileOf(m.profile)?.combat === false);
