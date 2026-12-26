// The emotes (motion capture in moves.glb, named em...): label, icon, and how each plays:
// once; hold (stays on its last pose, or the pose at holdAt seconds, till you move); loop (repeats till you move)
export const EMOTES = [
  { id: 'emWave', label: 'Wave', icon: '👋' },
  { id: 'emBow', label: 'Bow', icon: '🙇' },
  { id: 'emNamaste', label: 'Give thanks', icon: '🙏', hold: true, holdAt: 2.6 },
  { id: 'emClap', label: 'Clap', icon: '👏' },
  { id: 'emCheer', label: 'Cheer', icon: '🙌' },
  { id: 'emLaugh', label: 'Laugh', icon: '😂' },
  { id: 'emKiss', label: 'Blow a kiss', icon: '😘' },
  { id: 'emSalute', label: 'Salute', icon: '🫡' },
  { id: 'emDance', label: 'Dance', icon: '💃', loop: true },
  { id: 'emPropose', label: 'Propose', icon: '💍', hold: true, holdAt: 2.5 },
  { id: 'emSit', label: 'Sit down', icon: '🧘', loop: true },
];
