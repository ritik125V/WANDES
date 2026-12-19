// Who lives in (and walks through) the hill country: the Rocketbox avatars used for the people, the
// hikers and the player's own character, and the shared animation clips. Read by scripts/fetch-people.mjs
// (which converts them) and by the game.
// role: 'hiker' (gear goes on), 'town', 'village', 'porter', 'child'. player: offered in the character chooser.
export const PEOPLE = [
  // hikers, in jackets and hoodies (a backpack, a cap and a pole are added in the game)
  { id: 'Male_Adult_04', group: 'Adults', g: 'm', role: 'hiker', player: 'Kabir' },
  { id: 'Male_Adult_17', group: 'Adults', g: 'm', role: 'hiker', player: 'Aarav' },
  { id: 'Male_Adult_10', group: 'Adults', g: 'm', role: 'hiker', player: 'Rohan' },
  { id: 'Male_Adult_20', group: 'Adults', g: 'm', role: 'hiker' },
  { id: 'Female_Adult_04', group: 'Adults', g: 'f', role: 'hiker', player: 'Meera' },
  { id: 'Female_Adult_12', group: 'Adults', g: 'f', role: 'hiker', player: 'Isha' },
  { id: 'Female_Adult_07', group: 'Adults', g: 'f', role: 'hiker', player: 'Ananya' },
  // the towns and the village
  { id: 'Male_Adult_03', group: 'Adults', g: 'm', role: 'town' },
  { id: 'Male_Adult_07', group: 'Adults', g: 'm', role: 'town' },
  { id: 'Male_Adult_14', group: 'Adults', g: 'm', role: 'town' },
  { id: 'Male_Adult_18', group: 'Adults', g: 'm', role: 'town' },
  { id: 'Male_Adult_15', group: 'Adults', g: 'm', role: 'village' },
  { id: 'Wood_Male_01', group: 'Professions', g: 'm', role: 'porter' },
  { id: 'Female_Adult_09', group: 'Adults', g: 'f', role: 'town' },
  { id: 'Female_Adult_11', group: 'Adults', g: 'f', role: 'village' },
  { id: 'Female_Adult_14', group: 'Adults', g: 'f', role: 'town' },
  { id: 'Female_Adult_15', group: 'Adults', g: 'f', role: 'town' },
  { id: 'Female_Child_02', group: 'Children', g: 'f', role: 'child' },
  { id: 'Male_Child_01', group: 'Children', g: 'm', role: 'child' },
];
// the clips: name in the game, gender, file and folder in the Rocketbox repo (root motion is removed)
const S = 'all_animations_max_motextr_static', XY = 'all_animations_max_motextr_xy', XYZ = 'all_animations_max_motextr_xyz';
export const CLIPS = [
  ...[['walk', 'walk_neutral_01', XY], ['walkSlow', 'walk_slow_01', XY], ['run', 'run_neutral_01', XY], ['idle', 'idle_neutral_01', S], ['idle2', 'idle_neutral_02', S],
    ['look', 'idle_look_around_01', S], ['talk', 'gestic_talk_neutral_01', S], ['talk2', 'gestic_talk_neutral_02', S], ['wave', 'wave_01', S], ['sit', 'sit_chair_idle_neutral_01', S]]
    .flatMap(([name, f, dir]) => ['m', 'f'].map(g => ({ name: g + '_' + name, file: `${g}_${f}.max.fbx`, dir }))),
  { name: 'm_phone', file: 'm_cell_phone_talk_01.max.fbx', dir: S }, { name: 'f_phone', file: 'f_cell_phone_talk_01.max.fbx', dir: XYZ },
  // moving like a person: setting off into a run and pulling up, easing between walk and run, turning on the spot,
  // limping along when hurt, standing angry
  ...[['runStart', 'run_start', XY], ['runStop', 'run_stop', XY], ['walkToRun', 'walk_to_run', XY], ['runToWalk', 'run_to_walk', XY],
    ['turnL90', 'turn_left_90', XYZ], ['turnR90', 'turn_right_90', XYZ], ['turnL180', 'turn_left_180', XYZ], ['turnR180', 'turn_right_180', XYZ],
    ['runHurt', 'run_injured', XY], ['idleAngry', 'idle_angry_01', S]]
    .flatMap(([name, f, dir]) => ['m', 'f'].map(g => ({ name: g + '_' + name, file: `${g}_${f}.max.fbx`, dir }))),
];
