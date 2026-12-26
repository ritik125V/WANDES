// Feelings: what each does to the body, to the breath and to the face. Added on top of the profile's own posture and eased
// into over about half a second. `face` are shapes every head has (face.js); `rich` the ones only the close-up heads have.
export const MOODS = {
  calm: { face: {} },
  warm: { chest: 0.015, neck: 0.03, tilt: 0.05, face: { smile: 0.5, brows: 0.15, squint: 0.12 } },
  happy: { chest: 0.05, neck: -0.04, shoulders: 0.02, pace: 1.25, face: { smile: 0.85, brows: 0.3, squint: 0.2 } },
  sad: { chest: -0.075, neck: 0.15, shoulders: -0.03, open: -0.07, arms: -0.03, pace: 0.8, deep: 1.25, face: { brows: 0.6, frown: 0.22, squint: 0.28 }, rich: { sad: 0.8, gazeD: 0.35, brows: 0.2, frown: 0 } },
  distressed: { chest: -0.12, neck: 0.2, shoulders: 0.09, open: -0.1, arms: -0.05, elbow: 0.15, pace: 2.1, deep: 1.7, shake: 1, face: { brows: 0.85, frown: 0.3, squint: 0.45, open: 0.14 }, rich: { sad: 1, squint: 0.4 } },
  afraid: { chest: -0.05, neck: -0.05, shoulders: 0.13, open: -0.1, arms: -0.05, elbow: 0.3, sink: 0.015, pace: 1.9, deep: 0.8, shake: 0.5, face: { brows: 0.9, open: 0.2 }, rich: { wide: 0.9, sad: 0.35 } },
  hard: { chest: 0.035, neck: 0.05, shoulders: 0.03, open: 0.03, arms: 0.03, pace: 1.15, deep: 1.15, face: { frown: 0.75, squint: 0.2 }, rich: { angry: 0.65, frown: 0.25 } },
  tired: { chest: -0.05, neck: 0.09, shoulders: -0.05, open: -0.03, pace: 1.35, deep: 1.6, face: { open: 0.1, squint: 0.25 } },
};
MOODS.smile = MOODS.warm; MOODS.angry = MOODS.hard;   // (the first chapter's own words)
export const moodOf = n => MOODS[n] || MOODS.calm;
/** the face for a feeling, on a head with (rich) or without the close-up shapes; k: how much of it shows */
export function faceOf(name, rich, k = 1, out = {}) {
  const M = moodOf(name); for (const s in M.face) out[s] = Math.min(1, M.face[s] * k);
  if (rich && M.rich) for (const s in M.rich) out[s] = Math.min(1, M.rich[s] * k);
  return out;
}
// sudden things: over in a second or so. [how long, and the pose at its height]
export const REACTIONS = {
  startle: { T: 0.9, chest: 0.1, neck: -0.08, shoulders: 0.16, elbow: 0.5, sink: 0.03, face: { brows: 1, open: 0.35 } },
  flinch: { T: 0.7, chest: -0.12, neck: 0.18, shoulders: 0.14, elbow: 0.4, face: { squint: 0.9, frown: 0.5 } },
  sigh: { T: 2.4, chest: 0.05, neck: 0.06, shoulders: 0.07, face: { squint: 0.3 } },
  nod: { T: 0.8, neck: 0.16, face: {} },
  shakeHead: { T: 1.1, turn: 0.28, face: { frown: 0.2 } },
  laugh: { T: 1.6, chest: 0.05, neck: -0.12, shoulders: 0.05, shake: 1, face: { smile: 1, open: 0.35, squint: 0.5 } },
};
