// What the hands and the head say. A gesture is a place for a hand, in the body's own space: [out from the middle (toward that
// hand's own side), up from the shoulder, forward], in arm's lengths, with the way the fingers point and the palm faces in the
// same terms. It is reached by the same two-bone solver as a rein or a door, so it fits any body with the skeleton.
//   T: seconds, in and out included; both: the other hand too (or its own place); sway: a small beat with the words
//   only: always that hand ('L': her braid hangs on the left)
//   quiet: covers the mouth, so not while speaking
//   pose: added to the posture meanwhile (as in moods.js)
export const GESTURES = {
  openPalm: { T: 1.9, hand: [0.34, -0.5, 0.52], fingers: [0.2, 0.15, 1], palm: [-0.35, 1, 0.1], beat: 0.03 },
  softPalm: { T: 2.2, hand: [0.2, -0.46, 0.44], fingers: [0.05, 0.3, 1], palm: [-0.5, 0.9, 0], beat: 0.02, pose: { tilt: 0.05 } },
  smallPoint: { T: 1.6, hand: [0.3, -0.36, 0.6], fingers: [0.1, 0.05, 1], palm: [-0.6, -0.8, 0], beat: 0.02 },
  chop: { T: 1.3, hand: [0.24, -0.42, 0.56], fingers: [0, 0.2, 1], palm: [-1, 0, 0], beat: 0.07, pose: { neck: 0.05 } },
  stay: { T: 2, hand: [0.3, -0.2, 0.62], fingers: [0, 1, 0.15], palm: [0, -0.1, 1] },
  handToHeart: { T: 2.8, hand: [-0.02, -0.22, 0.25], fingers: [-1, 0.25, 0], palm: [0, 0, -1], pose: { neck: 0.06 } },
  handToMouth: { quiet: true, T: 3, hand: [0.05, 0.13, 0.26], fingers: [-0.45, 1, 0], palm: [-0.1, 0, -1], pose: { neck: 0.08, chest: -0.03 } },
  rubJaw: { quiet: true, T: 2.6, hand: [0.1, 0.08, 0.24], fingers: [-0.5, 1, 0], palm: [-0.4, 0, -1], beat: 0.015, pose: { neck: 0.07 } },
  rubEye: { quiet: true, T: 2.4, hand: [0.1, 0.27, 0.22], fingers: [-0.7, 0.7, 0], palm: [-0.2, 0, -1], beat: 0.02, pose: { neck: 0.14 } },
  tuckHair: { T: 2.2, hand: [0.17, 0.27, 0.13], fingers: [-0.1, 0.7, -0.7], palm: [-1, 0, 0.1], pose: { tilt: -0.07, neck: 0.04 } },
  thumbInBelt: { T: 6, hand: [0.26, -0.78, 0.2], fingers: [-0.5, -0.85, 0], palm: [-0.2, 0, -1] },
  claspHands: { T: 5, hand: [0.05, -0.6, 0.38], fingers: [-0.8, -0.55, 0.15], palm: [0, 0.1, -1], both: [0.07, -0.57, 0.35] },
  handsBehind: { T: 4.5, hand: [0.06, -0.78, -0.24], fingers: [-0.8, -0.6, 0], palm: [0, 0, -1], both: [0.09, -0.75, -0.2], pose: { chest: 0.03 } },
  holdSelf: { T: 5, hand: [-0.2, -0.4, 0.26], fingers: [-1, 0.2, -0.1], palm: [-0.1, 0, -1], both: [-0.12, -0.52, 0.22], pose: { shoulders: 0.05, chest: -0.03 } },
  smoothSleeve: { T: 2.4, hand: [-0.1, -0.56, 0.3], fingers: [-0.9, -0.4, 0], palm: [0, -0.4, -1], beat: 0.03, pose: { neck: 0.12 } },
  playBraid: { only: 'L', T: 4.2, hand: [0.17, -0.36, 0.31], fingers: [-0.6, 0.75, -0.1], palm: [-0.2, 0, -1], beat: 0.022, pose: { tilt: 0.06, neck: 0.09 } },
  handOnHip: { T: 5.5, hand: [0.31, -0.7, 0.05], fingers: [-0.55, -0.6, 0.5], palm: [-1, 0, -0.1], pose: { tilt: -0.03 } },
  shadeEyes: { quiet: true, T: 3.6, hand: [0.13, 0.56, 0.17], fingers: [-1, 0.12, 0.15], palm: [0, -1, -0.1], pose: { neck: -0.05 } },
  foldArms: { T: 7, hand: [-0.13, -0.42, 0.32], fingers: [-1, 0.1, -0.1], palm: [0, -0.2, -1], both: [-0.07, -0.37, 0.27], pose: { chest: 0.02 } },
  // (no hands in these)
  tiltHead: { T: 2.4, pose: { tilt: 0.12, neck: 0.03 } },
  lookUp: { T: 2.2, pose: { neck: -0.2, chest: 0.04 } },
  rollShoulders: { T: 2, pose: { shoulders: 0.09, open: 0.12, chest: 0.05 } },
  rockHeels: { T: 2.4, pose: { rock: 1 } },
  swingArms: { T: 2.6, pose: { swing: 1 } },
};
