// The page's entry: the game (WebGL), or with ?webgpu the start of its WebGPU port (realism step 6), a preview
// of the valley drawn by three's WebGPURenderer. Each is its own chunk, so neither loads the other.
if (new URLSearchParams(location.search).has('webgpu')) import('./webgpu/boot.js').then(m => m.boot());
else import('./main.js');
