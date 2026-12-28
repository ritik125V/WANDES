// The emotes (motion capture in emotes.glb and moves.glb, named em...; one without its motion is not shown): label, icon, and how each plays:
// once; hold (stays on its last pose, or the pose at holdAt seconds, till you move); loop (repeats till you move)
export const EMOTES = [
  { id: 'emWave', label: 'Wave', icon: '👋' },
  { id: 'emBow', label: 'Bow', icon: '🙇' },
  { id: 'emNamaste', label: 'Give thanks', icon: '🙏', hold: true, holdAt: 2.6 },
  { id: 'emClap', label: 'Clap', icon: '👏' },
  { id: 'emCheer', label: 'Cheer', icon: '🙌' },
  { id: 'emLaugh', label: 'Laugh', icon: '😂' },
  { id: 'emKiss', label: 'Blow a kiss', icon: '😘' },
  { id: 'emYes', label: 'Nod, yes', icon: '👍' },
  { id: 'emNo', label: 'Shake your head', icon: '👎' },
  { id: 'emShrug', label: 'Shrug', icon: '🤷' },
  { id: 'emThink', label: 'Think it over', icon: '🤔' },
  { id: 'emStretch', label: 'Stretch', icon: '🙆' },
  { id: 'emSalute', label: 'Salute', icon: '🫡' },
  { id: 'emDance', label: 'Dance', icon: '💃', loop: true },
  { id: 'emDanceCool', label: 'Dance, easy', icon: '🕺', loop: true },
  { id: 'emDanceSilly', label: 'Dance, silly', icon: '🤪', loop: true },
  { id: 'emPropose', label: 'Propose', icon: '💍', hold: true, holdAt: 2.5 },
  { id: 'emSit', label: 'Sit down', icon: '🧘', loop: true },
];
