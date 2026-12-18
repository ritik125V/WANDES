// The 16 plant variants: sprite tiles in the atlas (tools/atlas.js) and 3D near plants (scripts/bake-plants.mjs).
// Order = tile index used by src/world/vegetation.js and src/world/plants3d.js.
export const PLANT_MODELS = ['grass_medium_01', 'grass_medium_02', 'dandelion_01', 'celandine_01', 'flower_ursinia', 'periwinkle_plant', 'shrub_sorrel_01', 'fern_02'];
// [model, node name parts to use, spread (m), yaw, recolour hue | 'white' | null]  -- order = tile index (see src/world/vegetation.js)
export const TILES = [
  ['grass_medium_01', ['tall_a', 'tall_b', 'tall_c', 'mid_b'], 0.22, 0, null],
  ['grass_medium_01', ['mid_a', 'mid_c', 'small_a', 'small_b', 'tall_a'], 0.25, 1.1, null],
  ['grass_medium_02', ['_a', '_b', '_c'], 0.16, 0, null],
  ['grass_medium_02', ['_c', '_d', '_e', '_a'], 0.2, 2.0, null],
  ['dandelion_01', ['_a_', '_b_', '_c_'], 0.13, 0, null],
  ['celandine_01', ['_a_', '_c_', '_e_'], 0.12, 0, null],
  ['flower_ursinia', ['_a_', '_b_', '_c_'], 0.12, 0, null],
  ['flower_ursinia', ['_d_', '_e_', '_a_'], 0.12, 0.4, 0.04],          // orange-red (the gazania scans are mostly dark leaves)
  ['periwinkle_plant', ['_01_', '_02_', '_03_'], 0.12, 0, null],
  ['shrub_sorrel_01', ['_a', '_c', '_e', '_g', '_i'], 0.1, 0, null],
  ['fern_02', ['_b'], 0, 0.6, null],
  ['flower_ursinia', ['_c_', '_d_', '_e_'], 0.12, 0.8, 0.92],
  ['flower_ursinia', ['_b_', '_d_', '_a_'], 0.12, 2.1, 'white'],
  ['periwinkle_plant', ['_02_', '_04_', '_06_'], 0.12, 0.7, 0.93],    // pink
  ['periwinkle_plant', ['_04_', '_05_', '_06_'], 0.12, 1.9, 0.76],
  ['celandine_01', ['_b_', '_d_', '_c_'], 0.12, 2.4, 'white'],
];
