// The jeep's speedometer: a dial (0-80 km/h; in an aeroplane 0-320) with a needle, the speed in figures and the gear, shown while you
// drive (bottom right, above the map). Hidden on foot.
const MAX = 80, A0 = -120, A1 = 120;   // (degrees: the dial sweeps 240, from lower left round to lower right)
const ang = kmh => A0 + (A1 - A0) * Math.min(1, Math.max(0, kmh / (MAX * scale)));
const pt = (deg, r) => { const a = (deg - 90) * Math.PI / 180; return [60 + Math.cos(a) * r, 60 + Math.sin(a) * r]; };
let scale = 1; let lastA = null, el = null, needle = null, num = null, gear = null, arc = null, ammo = null, shown = false, smooth = 0;

function build() {
  el = document.createElement('div'); el.id = 'speedo'; el.className = 'glass'; el.hidden = true;
  el.setAttribute('role', 'img'); el.setAttribute('aria-label', 'Speed');
  let ticks = '';
  for (let k = 0; k <= MAX; k += 10) {
    const major = k % 20 === 0, [x1, y1] = pt(ang(k), major ? 41 : 44), [x2, y2] = pt(ang(k), 49);
    ticks += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="rgba(255,255,255,${major ? 0.85 : 0.4})" stroke-width="${major ? 2 : 1.2}"/>`;
    if (major) { const [tx, ty] = pt(ang(k), 33); ticks += `<text x="${tx.toFixed(1)}" y="${(ty + 3).toFixed(1)}">${k}</text>`; }
  }
  const [sx, sy] = pt(A0, 49), [ex, ey] = pt(A1, 49);
  el.innerHTML = `<svg viewBox="0 0 120 120" aria-hidden="true">
    <path d="M${sx} ${sy} A49 49 0 1 1 ${ex} ${ey}" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="5"/>
    <path class="sp-arc" fill="none" stroke="#ffb347" stroke-width="5" stroke-linecap="round"/>
    ${ticks}
    <g class="sp-needle"><line x1="60" y1="66" x2="60" y2="20" stroke="#ff6a3d" stroke-width="2.6" stroke-linecap="round"/></g>
    <circle cx="60" cy="60" r="5" fill="#1a1e22" stroke="#ff6a3d" stroke-width="2"/>
  </svg><div class="sp-read"><b>0</b><small>km/h</small><i>N</i></div><em class="sp-ammo" hidden></em>`;
  needle = el.querySelector('.sp-needle'); num = el.querySelector('b'); gear = el.querySelector('i'); ammo = el.querySelector('.sp-ammo'); arc = el.querySelector('.sp-arc');
  document.getElementById('corner').prepend(el);
}
// each frame: j is the jeep you drive (null on foot); gears as the engine counts them
export function updateSpeedo(j, gears) {
  if (!el) build();
  const on = !!j; if (on !== shown) { shown = on; el.hidden = !on; }
  if (!on) { smooth = 0; lastA = null; return; }
  const rt = j.plane && j.K.guns ? `${Math.floor(j.rounds ?? j.K.guns.holds)} rounds` : ''; if (ammo.textContent !== rt) { ammo.textContent = rt; ammo.hidden = !rt; }
  const sc = j.plane ? Math.max(3, Math.ceil(j.K.top * 3.6 * 1.3 / MAX)) : j.car ? 2 : 1; if (sc !== scale) { scale = sc; lastA = null; el.querySelectorAll('text').forEach((t, i) => { t.textContent = i * 20 * sc; }); }
  const kmh = Math.abs(j.speed) * 3.6; smooth += (kmh - smooth) * 0.25;
  // (the dial is written only when its reading moves a visible step: each write makes the browser restyle it; T7)
  let g = 0; if (j.car) gears = [0, 13, 23.9, 33.9, 99]; const sp = Math.abs(j.speed); while (g < 3 && sp > gears[g + 1]) g++;
  const gt = j.tank ? `${j.shells ?? 24} shells \u00b7 ${Math.ceil(j.hull ?? 100)}%` : j.plane ? `${Math.round(j.alt)} m \u00b7 ${j.K.great ? j.bombs ? j.bombs > 1 ? j.bombs + ' nuclear bombs' : '1 nuclear bomb' : 'no bombs' : !j.K.rack ? '' : (j.bombs ?? 0) + ' bombs'}` : j.speed < -0.2 ? 'R' : sp < 0.3 ? 'N' : String(g + 1), nt = String(Math.round(smooth));
  if (gear.textContent !== gt) gear.textContent = gt;
  if (num.textContent !== nt) num.textContent = nt;
  const a2 = Math.round(ang(smooth) * 2); if (a2 === lastA) return; lastA = a2;
  needle.setAttribute('transform', `rotate(${ang(smooth).toFixed(1)} 60 60)`);
  const [sx, sy] = pt(A0, 49), [ex, ey] = pt(ang(smooth), 49);
  arc.setAttribute('d', smooth < 0.5 ? '' : `M${sx.toFixed(1)} ${sy.toFixed(1)} A49 49 0 ${ang(smooth) - A0 > 180 ? 1 : 0} 1 ${ex.toFixed(1)} ${ey.toFixed(1)}`);
}
