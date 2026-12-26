# Characters: how they work, and how to put in the final ones

Three leads (husband, wife, daughter) and anyone else in the story. What stands in the game now is a **prototype**: existing
bodies, made-up numbers for how each moves, computer-made voices. All of it is meant to be replaced, by changing data and files.

## Where things are

| File | What it holds | Change it to |
|---|---|---|
| `src/characters/cast.js` | who plays whom: body, clips, profile | put in a finished character |
| `src/characters/profiles.js` | how each moves, stands, idles, gestures, sounds | tune a character |
| `src/characters/moods.js` | feelings (body, breath, face) and sudden reactions | add or tune a feeling |
| `src/characters/gestures.js` | gestures: a place for the hand, which way the palm faces | add a gesture |
| `src/characters/behaviour.js` | the engine: lays all that over the clips | (nothing) |
| `src/audio/lines.js` | the words said outside the story | add a line |
| `src/audio/voice.js` | plays a line, gives its loudness to the mouth | (nothing) |
| `src/characters/family.js` | a test stage with the three together; not part of the game | |

There is one player controller and one skeleton (`Bip01`). A profile is a layer on top: walking speed, distance and collisions stay
in `player.js`. With no profile (any wanderer made in the wardrobe) the player moves exactly as before.

Order in each frame: clips, then the profile's layer, then feet on the ground and hands on things. So a hand still holds the reins,
and a foot still stays where it is planted.

## Putting in a finished character

**1. The file.** One `.glb`, metres, Y up, facing +Z, standing at the origin.
- Skeleton: the Rocketbox/Biped names (`Bip01`, `Bip01 Pelvis`, `Bip01 L UpperArm`...). Spaces or underscores both work. Extra bones
  for hair and cloth are welcome. Keep the bones' rest directions as in `public/assets/people/leads/hero.glb`: take that file into
  Blender as the rig to bind to. Another rig (Mixamo, Rigify, MetaHuman) has to be retargeted first.
- Face: shapes in this order: `blink, smile, open, ooh, ee, brows, frown, squint`, then for close-ups `close, teeth, tongue, ess, oh,
  sad, angry, gazeL, gazeR, gazeU, gazeD, wide`. They are read by place, not by name. Eight is enough to live, twenty for scenes.
- Material names end in `_head`, `_opacity` (hair), `_gear`, or anything else (body). Four materials, pictures up to 2048.
- Levels of detail: `node scripts/people/lods.mjs` for a townsperson's body, or index ranges in the mesh's `lods` extra, as the leads have.

**2. Check it:** `node scripts/characters/check.mjs my-husband.glb` says what is missing.

**3. Register it.** Copy it to `public/assets/people/leads/`, add an entry to `LEADS` in `src/player/leadData.js` (file, sex, which
bones swing), and name it in `cast.js`:

```js
husband: { profile: 'husband', body: { lead: 'myHusband' }, clips: null, story: true },
```

The player, the story, the camera, the face and the wardrobe follow. Exactly one entry has `story: true`: the man who is played.

## Putting in animations

Export in place (the hips do not travel; the game moves the body), 30 a second, no scale keys, one `.glb` with named clips in
`public/assets/people/anim/`. Then:

```js
clips: { file: 'husband.glb', map: { idle: 'Husband_Idle', walk: 'Husband_Walk', run: 'Husband_Run', talk: 'Husband_Talk' } },
```

Names that can be replaced: `idle idle2 look walk walkSlow run sprint walkStart walkStop runStart runStop walkHill walkHurt turnL90
turnR90 turnL180 turnR180 talk talk2 wave sit`, and the moves (`climb vault jumpRun land`...). What is left out stays the game's own.
Step length is measured from the clip, so the feet do not slide; walks and runs are closed into loops by themselves.
With captured animation that already has the character in it, turn the profile's `posture` and `gait` down toward 0, or it is done twice.

## Tuning a profile

Edit `profiles.js` with the dev server running. Lengths are for an adult and are scaled to the body, so a child's profile reads the
same way. The comments at the top of the file say what each number does. To see it: `/?test`, then in the console

```js
const F = await (await __wl.family()).stage(__wl)     // the three together
F.feel('wife', 'sad'); F.gesture('husband', 'openPalm', 'R'); F.react('daughter', 'startle'); F.say('wife', 'happy'); F.following = true
```

## In a chapter of the story

```js
people: { sudha: { name: 'Sudha', role: 'wife', voice: 'wife' },               // role: from cast.js
          suraj: { name: 'Suraj', body: 'Male_Adult_18', profile: 'neutral', voice: 'suraj' } },
...     { who: 'sudha', text: 'You didn’t sleep.', mood: 'sad' }                // mood: from moods.js
```

`mood` sets body, breath and face, and picks the gesture. `(words in brackets)` are shown and not spoken.

## Voices

Recordings are at `public/assets/audio/voice/<voice>/<key>.mp3`, the key made from the voice and the words. **When a line changes, its old
recording is no longer used, and `npm test` fails until it is recorded again.**

- Prototypes: `python scripts/voice/bake.py <folder with Kokoro>` makes only what is missing (setup at the top of the file).
- An actor: `node scripts/voice/lines.mjs` prints every line with its file name, voice and feeling, which can serve as the recording
  script. Save each take over the file (mono MP3, peaks near -3 dB), then run `bake.py` once more to rewrite the lengths in `index.json`.
- A line with no recording is silent; the words are on the screen and the mouth still moves.

- To choose from: `team/voice-compare/index.html`, three models in nine moods. Nothing in the game uses them yet.

Before using any other voice or service, check that its licence allows commercial use, and do not copy a real person's voice.

## Rules the code keeps

- **Story Mode has one playable person.** In the story `setLook` and `setCharacter` are refused, the Character tab is hidden, and the look is never
  stored. Free Roam and rooms with friends keep the wardrobe.
- **Each mode saves on its own:** place, story, health, purse. What is done in one does not reach the other.
- **`combat: false`** in a profile (the daughter), any child, and anyone the story has placed: not aimed at, not hit, not hurt, not drawn into a
  fight, not knocked down by a jeep. One function decides: `untouchable()` in `profiles.js`. New weapons must ask it too.
- **English only**, spoken and written. A unit test looks for the old Hindi words.

## What it costs, and how it is kept low

Full layer within 12 m, no hands and feet solvers to 26 m, posture only to 55 m, nothing beyond (all of it at 0.6 of that on Low and Lowest). Out of view: posture only. Faces: every frame
to 6 m, every second to 10 m, every fourth to 14 m, still beyond. Hair and cloth: `sway.js`, simple on Low and Lowest.
Figures: `team/reports/CHARACTERS.md`; measured by `team/tools/characters-perf.mjs`.
