// The controller's buttons, by the names they have on a PlayStation pad (a = cross, b = circle, x = square, y = triangle), and what
// each does in the game. The phone (pad.js) and a real controller (ui/pad.js) both speak these names, so they do the same things.
// Two kinds of deed: a key of the keyboard, held as long as the button ('KeyC'), or one of DEEDS below, done by ui/pad.js.
import { FAST } from '../core/testSite.js';
export const NAMES = ['a', 'b', 'x', 'y', 'l1', 'r1', 'l2', 'r2', 'select', 'start', 'l3', 'r3', 'up', 'down', 'left', 'right'];   // (in the order browsers number them)
export const DEEDS = ['fire', 'aim', 'menu', 'ok', 'back', 'nav:up', 'nav:down', 'nav:left', 'nav:right', 'mark'];
const ALWAYS = { start: 'menu', select: 'KeyM' }, WHEEL = { ...ALWAYS, r2: 'KeyW', l2: 'KeyS', y: 'KeyF', r3: 'KeyV' };
const FOOT = { ...ALWAYS, a: 'Space', b: 'KeyC', x: 'KeyE', y: 'KeyF', r2: 'fire', l2: 'aim', l1: 'Tab', r1: 'KeyR', l3: 'ShiftLeft', r3: 'KeyV', up: 'KeyY', down: 'KeyB', left: 'KeyX', right: 'KeyQ' };
const DOM = { start: 'menu', a: 'ok', b: 'back', up: 'nav:up', down: 'nav:down', left: 'nav:left', right: 'nav:right' };
const ARROWS = { start: 'menu', b: 'Escape', a: 'Enter', up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };
export const MAP = {
  foot: FOOT, horse: FOOT,
  jeep: { ...WHEEL, a: 'Space', x: 'KeyE', b: 'KeyH', r1: 'ShiftLeft', l3: 'ShiftLeft' },
  cart: { ...WHEEL, a: 'Space', r1: 'ShiftLeft', l3: 'ShiftLeft' },
  tank: { ...WHEEL, r1: 'fire', a: 'Space', l3: 'ShiftLeft', l1: 'ShiftLeft' },
  plane: { ...ALWAYS, y: 'KeyF', r2: 'ShiftLeft', l2: 'Space', l1: 'KeyQ', r1: 'KeyE', a: 'KeyB', x: 'fire', b: 'KeyR', r3: 'KeyV' },
  sight: { ...ALWAYS, y: 'KeyB', b: 'KeyB', r2: 'ShiftLeft', l2: 'Space', l1: 'KeyQ', r1: 'KeyE', a: 'fire', x: 'aim' },
  title: DOM, menu: DOM,
  shop: { ...ARROWS, x: 'KeyR' }, bag: ARROWS,
  talk: { start: 'menu', a: 'KeyE', b: 'Escape', up: 'Digit1', left: 'Digit2', right: 'Digit3', down: 'Digit4' },
  map: { start: 'KeyM', select: 'KeyM', b: 'KeyM', a: 'mark', ...(FAST && { x: 'KeyF' }), r1: 'Equal', l1: 'Minus', up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' },
};
export const WALKS = ['foot', 'horse', 'plane', 'sight'], STEERS = ['jeep', 'cart', 'tank'];   // (the stick: both ways, or only to steer; elsewhere it is the arrows)
/** what the left stick is to the game in this mode */
export function stickFor(mode, x, y) {
  const m = Math.hypot(x, y); if (m < 0.14) return { x: 0, y: 0, run: false };
  const k = Math.min(1, (m - 0.14) / 0.8) / m; if (STEERS.includes(mode)) return { x: Math.abs(x) < 0.14 ? 0 : x * k, y: 0, run: false };
  return WALKS.includes(mode) ? { x: x * k, y: y * k, run: false } : { x: 0, y: 0, run: false };
}
/** in lists the stick is a cross: which arm of it, or null */
export const stickArm = (mode, x, y) => WALKS.includes(mode) || STEERS.includes(mode) || Math.hypot(x, y) < 0.55 ? null : Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : y > 0 ? 'up' : 'down';

// The phone's face: [button, word, place], place = right|left and px from that edge and from the bottom, and the size
const OUT = ['y', 'Get out', 'R', 236, 150, 60], CROSS = [['up', '▲', 'L', 106, 170, 66], ['down', '▼', 'L', 106, 30, 66], ['left', '◀', 'L', 36, 100, 66], ['right', '▶', 'L', 176, 100, 66]], OK = ['a', 'OK', 'R', 40, 60, 92], BACK = ['b', 'Back', 'R', 148, 40, 68];
export const FACE = {
  foot: [['r2', 'Punch', 'R', 34, 92, 88], ['l2', 'Aim', 'R', 40, 194, 60], ['a', 'Jump', 'R', 136, 34, 68], ['b', 'Crouch', 'R', 46, 18, 60], ['x', 'Use', 'R', 138, 118, 64], ['y', 'Ride', 'R', 222, 34, 60], ['l1', 'Guns', 'R', 128, 200, 56], ['r1', 'Reload', 'R', 222, 112, 56]],
  horse: [['a', 'Jump', 'R', 40, 60, 84], ['x', 'Use', 'R', 142, 40, 64], ['y', 'Get off', 'R', 134, 120, 64]],
  jeep: [['r2', 'Gas', 'R', 34, 40, 104], ['l2', 'Brake', 'R', 152, 28, 80], ['a', 'Hand brake', 'R', 148, 124, 64], ['r1', 'Boost', 'R', 44, 160, 64], ['x', 'Horn', 'R', 244, 30, 60], ['b', 'Lights', 'R', 244, 230, 52], OUT],
  cart: [['r2', 'Go', 'R', 34, 40, 104], ['l2', 'Back', 'R', 152, 28, 80], ['a', 'Whoa', 'R', 148, 124, 64], ['r1', 'Faster', 'R', 44, 160, 64], OUT],
  tank: [['r2', 'Go', 'R', 34, 40, 96], ['l2', 'Back', 'R', 146, 28, 76], ['r1', 'Fire', 'R', 40, 152, 84], ['l1', 'Boost', 'R', 142, 122, 60], OUT],
  plane: [['r2', 'Faster', 'R', 34, 110, 88], ['l2', 'Slower', 'R', 40, 26, 72], ['l1', '◀ Rudder', 'R', 226, 30, 66], ['r1', 'Rudder ▶', 'R', 136, 30, 66], ['a', 'Bomb sight', 'R', 136, 116, 70], ['x', 'Fire', 'R', 46, 214, 60], ['b', 'Bomb', 'R', 128, 200, 56], OUT],
  sight: [['a', 'Target, arm', 'R', 34, 96, 96], ['x', 'Other target', 'R', 150, 116, 66], ['r2', 'Faster', 'R', 40, 18, 62], ['l2', 'Slower', 'R', 118, 26, 62], ['b', 'Close', 'R', 236, 60, 60]],
  title: [...CROSS, OK, BACK], menu: [...CROSS, OK, BACK], bag: [...CROSS, ['a', 'Take it', 'R', 40, 60, 92], BACK],
  shop: [...CROSS, ['a', 'Buy', 'R', 40, 60, 92], BACK, ['x', 'Buy or sell', 'R', 150, 128, 68]],
  talk: [['up', '1', 'L', 40, 150, 60], ['left', '2', 'L', 116, 150, 60], ['right', '3', 'L', 40, 74, 60], ['down', '4', 'L', 116, 74, 60], ['a', 'Go on', 'R', 40, 60, 92], ['b', 'Goodbye', 'R', 148, 40, 72]],
  map: [...CROSS, ['a', 'Mark', 'R', 40, 60, 88], ...(FAST ? [['x', 'Travel', 'R', 142, 36, 68]] : []), ['r1', '+', 'R', 128, 128, 58], ['l1', '−', 'R', 200, 128, 58], ['b', 'Close', 'R', 226, 36, 64]],
};
export const MORE = [['down', 'Bag'], ['up', 'Look sharp'], ['left', 'Emotes'], ['right', 'Cover'], ['r3', 'View']];   // (small ones along the top, on foot; hold Emotes or Guns and lean)
