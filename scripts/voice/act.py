#!/usr/bin/env python3
"""The lines that need feeling, acted: what bake.py (Kokoro) can only say, these models can cry, plead, laugh or threaten.
    crowd   the townspeople when things turn ugly: Qwen3-TTS-12Hz-1.7B-VoiceDesign (Apache-2.0). The voice and the delivery are asked for in words.
    leads   Lana and the husband: Chatterbox-Turbo (MIT), which follows a reference voice; the reference is a made voice of the first model
            (team/voice-compare/qwen-*.mp3), so nobody is imitated, and it stays the same from line to line.
On the processor, a line at a time (some seconds to a minute each); only what is not yet acted is made (acted.json keeps the list).
    ~/.cache/wanderlust-tts/qwen/bin/python    scripts/voice/act.py crowd [part/parts]
    ~/.cache/wanderlust-tts/chatter/bin/python scripts/voice/act.py leads [part/parts]
A line that came out slurred: take it out of acted.json, and run this again with another SEED=.
Then bake.py once more: it leaves these alone, and writes the index of lengths."""
import json, os, subprocess, sys, tempfile, time, glob, fcntl
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..', '..'); OUT = os.path.join(ROOT, 'public', 'assets', 'audio'); DONE = os.path.join(HERE, 'acted.json')
HUB = os.path.expanduser('~/.cache/wanderlust-tts/hf/hub'); os.environ.setdefault('HF_HUB_OFFLINE', '1')
WHO = {
    'm1': 'A man of about thirty from a small hill town, plain, natural, slightly rough voice, soft British countryside accent.',
    'm2': 'A man of about fifty-five from a small hill town, deep, weathered voice, soft British countryside accent.',
    'f1': 'A woman of about thirty-five from a small hill town, clear, natural voice, soft British countryside accent.',
}
HOW = {
    'scream': 'Screaming in terror, at the top of the voice, breathless, running for their life. Raw and real, never read aloud.', 'pain': 'Crying out in sudden sharp pain, through clenched teeth, gasping. Raw and real.',
    'afraid': 'Terrified, begging, voice shaking, short of breath, almost crying.', 'distressed': 'Desperate and shocked, voice breaking, urgent, loud.', 'sad': 'Shocked and hushed, close to tears, slow.',
    'curt': 'Annoyed and dismissive, flat and quick, already walking off, natural, never read aloud.',
    'hard': 'Angry and shouting, offended, sharp, loud.', 'fury': 'Shaking with rage and grief, shouting, voice cracking, full of hatred.', 'threat': 'Very quiet, slow and cold, a dangerous person giving a last warning, menacing.',
}
TAG = {'happy': '[chuckle] ', 'sad': '[sigh] ', 'afraid': '[gasp] ', 'laugh': '[laugh] ', 'sleepy': '[sigh] '}   # (Chatterbox-Turbo's own marks)
REF = {'wife': ['affection', 'casual'], 'husband': ['affection', 'casual']}


def finish(x, sr, path, db=0):
    os.makedirs(os.path.dirname(path), exist_ok=True); import soundfile as sf
    with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as f: wav = f.name
    sf.write(wav, x, sr); trim = 'silenceremove=start_periods=1:start_threshold=-45dB'
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-af', f'aresample=44100,highpass=f=70,{trim},areverse,{trim},areverse,loudnorm=I={-17 + db}:TP=-1.5:LRA=9,aresample=44100,apad=pad_dur=0.06', '-ac', '1', '-b:a', '64k', path], check=True); os.unlink(wav)


def note(file, engine):
    with open(DONE, 'a+') as f:
        fcntl.flock(f, fcntl.LOCK_EX); f.seek(0); s = f.read(); d = json.loads(s) if s.strip() else {}; d[file] = engine; f.seek(0); f.truncate(); json.dump(d, f, indent=0, sort_keys=True)


def main():
    what = sys.argv[1]; k, n = map(int, (sys.argv[2] if len(sys.argv) > 2 else '1/1').split('/')); done = json.load(open(DONE)) if os.path.exists(DONE) else {}
    lines = json.loads(subprocess.check_output(['node', os.path.join(HERE, 'lines.mjs')]))
    todo = [l for l in lines if l['file'] not in done and ((l['voice'] in WHO and l['mood'] in HOW) if what == 'crowd' else l['voice'] in REF and l.get('kind') != 'effort')][k - 1::n]
    print(len(todo), 'to make', flush=True)
    if not todo: return
    import torch, numpy as np; torch.set_num_threads(int(os.environ.get('THREADS', 5)))
    if what == 'crowd':
        from qwen_tts import Qwen3TTSModel
        m = Qwen3TTSModel.from_pretrained(glob.glob(HUB + '/models--Qwen--*/snapshots/*')[0], device_map='cpu', dtype=torch.float32)
        def say(l): w, sr = m.generate_voice_design(text=l['text'], language='English', instruct=WHO[l['voice']] + ' ' + HOW[l['mood']], max_new_tokens=110); return np.asarray(w[0]), sr
    else:
        from chatterbox.tts_turbo import ChatterboxTurboTTS
        m = ChatterboxTurboTTS.from_local(glob.glob(HUB + '/models--ResembleAI--*/snapshots/*')[0], 'cpu'); refs = {}
        for v, moods in REF.items():
            refs[v] = os.path.join(tempfile.gettempdir(), f'wl-ref-{v}-{os.getpid()}.wav'); src = [os.path.join(ROOT, 'team', 'voice-compare', f"qwen-{'woman' if v == 'wife' else 'man'}-{q}.mp3") for q in moods]
            subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', *sum([['-i', s] for s in src], []), '-filter_complex', f'concat=n={len(src)}:v=0:a=1', '-ar', '24000', '-ac', '1', refs[v]], check=True)
        def say(l): return m.generate(TAG.get(l['mood'], '') + l['text'], audio_prompt_path=refs[l['voice']]).squeeze(0).cpu().numpy(), m.sr
    for l in todo:
        t = time.time(); most = 1.6 + 0.115 * len(l['text'])
        for seed in range(4):   # (one that rambles on, or says nothing, is asked again)
            torch.manual_seed(7 + int(os.environ.get('SEED', 0)) + seed * 31 + len(l['text'])); x, sr = say(l); d = len(x) / sr
            if 0.25 < d < most and float(np.abs(x).max()) > 0.03: break
        finish(x, sr, os.path.join(OUT, l['file']), {'scream': 2, 'fury': 1, 'pain': 1, 'sad': -3, 'threat': -1, 'sleepy': -3, 'whisper': -4}.get(l['mood'], 0)); note(l['file'], what)
        print(l['voice'], l['mood'], l['text'][:40], round(d, 1), 's in', round(time.time() - t), 's, try', seed + 1, flush=True)


if __name__ == '__main__': main()
