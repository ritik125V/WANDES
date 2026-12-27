// Every line the game says aloud, as JSON, for bake.py: node scripts/voice/lines.mjs
import ch from '../../src/story/chapter1.js';
import { CROWD, FEEL, CHAI, EFFORTS, SAMPLES, AT_HOME, LANA, HIS, chapterLines, lineKey } from '../../src/audio/lines.js';
const L = [], seen = new Set(), add = (voice, mood, text, file, kind) => { if (!seen.has(file)) { seen.add(file); L.push({ voice, mood, text, file, kind }); } };
const said = (voice, mood, text, kind) => add(voice, mood, text, `voice/${voice}/${lineKey(voice, text)}.mp3`, kind);
for (const l of chapterLines(ch)) said(l.voice, l.mood, l.text, 'line');
for (const [v, S] of Object.entries(SAMPLES)) for (const [m, t] of S) said(v, m, t, 'line');
for (const [, t, m] of AT_HOME) said('wife', m, t, 'line');
for (const [, t, m] of LANA) said('wife', m, t, 'line');
for (const [t, m] of Object.values(HIS)) said('husband', m, t, 'line');
for (const [v, S] of Object.entries(EFFORTS)) for (const t of Object.values(S)) said(v, 'hard', t, 'effort');
for (const v of ['m1', 'm2', 'f1']) for (const [k, t] of Object.entries(CROWD.adult)) add(v, FEEL[k] || 'calm', t, `folk/${v}_${k}.mp3`, 'line');
for (const [k, t] of Object.entries(CROWD.child)) add('c1', 'happy', t, `folk/c1_${k}.mp3`, 'line');
for (const [k, t] of Object.entries(CHAI)) add('chai', 'warm', t, `chai/${k}.mp3`, 'line');
console.log(JSON.stringify(L));
