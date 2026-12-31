// What one can do with the things that stand about in the far villages: drink at the pump or the well, lift the telephone, post a card, read the notices, and
// ring for petrol, when a man comes out and mends what is broken under the bonnet.
import { vitals } from './combat.js';
import { getPurse, savePurse } from '../world/shops.js';
import { money, place } from '../world/names.js';
import { jeeps } from '../world/jeeps.js';
import { knock, thud } from '../audio/ambience.js';
import { bell } from '../audio/train.js';
import { HALTS } from '../world/rail.js';
import { nextHalt, dueAt } from '../world/rail.js';
import { clockNow } from '../world/railway.js';
const CALLS = ['\u201cExchange. Which number, please?\u201d\u2026 It rings and rings. Nobody is at home', '\u201cExchange. All lines to the town are busy, caller.\u201d', '\u201cIs that you, Bess? Speak up, it is a dreadful line!\u201d\u2026 Not for you, then', '\u201cAt the third stroke\u2026\u201d A voice tells you the time, very slowly', 'Somebody is talking already: two farmers, about rain'];
const NEWS = ['Saturday: the Fair, on the green. Bring a cake', 'PICTURES TONIGHT in the hall, at 7. Children half price', 'Lost: one goat, white, answers to Bess', 'Television mended here. Ask at the shop', 'Census 1971: count everyone in, also the lodger', 'Dance on Friday. The band has a new drummer'];
let calls = 0, news = 0, posted = '';
const pay = n => { const p = getPurse(); if (p.money < n) return false; p.money -= n; savePurse(); return true; };
export function villageUse(n, player, toast) {
  if (n.what === 'pump' || n.what === 'well') { thud(0.12); vitals.en = Math.min(100, vitals.en + 45); vitals.hp = Math.min(100, vitals.hp + 4); toast(n.what === 'pump' ? 'Two strokes of the handle, and it runs: cold enough to hurt your teeth' : 'You let the bucket down, and drink from your hands. It tastes of stone'); return; }
  if (n.what === 'phone') { bell(1, performance.now() / 1000); toast(CALLS[calls++ % CALLS.length], 5200); return; }
  if (n.what === 'post') { if (posted === n.V.id) { toast('You have sent one from here already. The van comes for them in the evening'); return; } if (!pay(1)) { toast('A stamp is one crown, and you have not got it'); return; } posted = n.V.id; thud(0.08); toast(`A card home, with a picture of ${place(n.V.id)} on it. The stamp was ${money(1)}`, 4200); return; }
  if (n.what === 'notices') { let best = null, bd = 1e9; HALTS.forEach((H, i) => { const d = Math.hypot(H.x - n.x, H.z - n.z); if (d < bd) { bd = d; best = i; } }); if (news++ % 3 === 1) { const q = dueAt(best, clockNow()), m = Math.max(1, Math.round(q.in / 60)); toast(`TRAINS. ${HALTS[best].name} station: the next in about ${m} ${m === 1 ? 'minute' : 'minutes'}, for ${nextHalt(q.train, clockNow() + q.in + 1).name}`, 5200); } else toast(NEWS[(news * 5) % NEWS.length], 4200); return; }
  if (n.what === 'petrol') { bell(1, performance.now() / 1000); knock?.(1, 0.1); const j = jeeps.list.filter(j => !j.charred && !j.cart && !j.tank && Math.hypot(j.pos.x - n.x, j.pos.z - n.z) < 14).sort((a, b) => (b.broken || 0) - (a.broken || 0))[0]; if (!j) { toast('A man looks out. \u201cBring it up to the pump, and I will see to it.\u201d'); return; } const c = j.broken > 0 ? 15 : 3; if (!pay(c)) { toast(`\u201c${money(c)}, that would be.\u201d You have not got it`); return; } const was = j.broken > 0; j.broken = 0; toast(was ? `He puts in a new hose, and water, and shuts the bonnet. ${money(c)}. It pulls as it did` : `He fills it up and wipes the glass. ${money(c)}`, 4200); }
}
