#!/usr/bin/env python3
"""The voices of the game, all English: every line in src/audio/lines.js and the story's chapters, spoken by Kokoro-82M
(weights Apache-2.0: commercial use allowed) and written to public/assets/audio/{voice,folk,chai}. PROTOTYPES, to be
replaced by the final voices; see team/CHARACTERS.md. Only what is missing is made; --all makes everything again.

    python3 -m venv ~/.cache/wanderlust-tts/v && ~/.cache/wanderlust-tts/v/bin/pip install kokoro-onnx soundfile
    (kokoro-v1.0.onnx and voices-v1.0.bin beside it, from github.com/thewh1teagle/kokoro-onnx releases)
    ~/.cache/wanderlust-tts/v/bin/python scripts/voice/bake.py ~/.cache/wanderlust-tts [--all]

No voice is an imitation of a person: each is a blend of the model's own stock voices, named below.
"""
import json, os, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
import onnxruntime as ort
import soundfile as sf
from kokoro_onnx import Kokoro

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..', '..'); OUT = os.path.join(ROOT, 'public', 'assets', 'audio')
SRC = sys.argv[1]; ALL = '--all' in sys.argv
# the blend, the pace, and how far the whole voice is shifted (pitch and size of the throat together)
VOICES = {
    'husband': (dict(bm_lewis=.5, bm_george=.3, am_onyx=.2), .88, .97),
    'wife': (dict(af_heart=.55, bf_emma=.45), .93, 1.02),
    'daughter': (dict(bf_lily=.5, af_sky=.5), .95, 1.32),
    'uncle': (dict(bm_fable=.6, bm_daniel=.4), .86, .92),
    'suraj': (dict(hm_omega=.6, am_michael=.4), .97, 1.0),
    'm1': (dict(hm_omega=1), 1, .97), 'm2': (dict(hm_psi=1), 1, 1.02), 'f1': (dict(hf_alpha=1), 1, 1), 'c1': (dict(hf_beta=.5, af_sky=.5), 1, 1.33),
    'chai': (dict(hm_psi=.6, bm_fable=.4), .92, .9),
}
# a feeling: the pace, the pitch, how loud
MOODS = {'calm': (1, 1, 0), 'warm': (.97, 1.01, 0), 'smile': (.99, 1.02, 0), 'happy': (1.06, 1.05, 1), 'sad': (.88, .965, -2.5), 'distressed': (1.04, 1.05, 1), 'afraid': (1.08, 1.04, -1), 'hard': (.95, .975, 1.5),
         'laugh': (1.04, 1.05, 1), 'sleepy': (.85, .98, -4), 'scream': (1.1, 1.08, 2), 'pain': (1.05, 1.04, 1), 'fury': (1.05, 1.02, 2), 'threat': (.88, .95, -1)}


def main():
    lines = json.loads(subprocess.check_output(['node', os.path.join(HERE, 'lines.mjs')]))
    acted = json.load(open(os.path.join(HERE, 'acted.json'))) if os.path.exists(os.path.join(HERE, 'acted.json')) else {}   # (said with feeling by act.py: left alone)
    todo = [l for l in lines if ALL and l['file'] not in acted or not os.path.exists(os.path.join(OUT, l['file']))]
    bank = os.path.join(SRC, 'voices-v1.0.bin'); so = ort.SessionOptions(); so.intra_op_num_threads = 3
    k = Kokoro.from_session(ort.InferenceSession(os.path.join(SRC, 'kokoro-v1.0.onnx'), so), bank)
    style = {v: sum(k.get_voice_style(n) * w for n, w in mix.items()) for v, (mix, _, _) in VOICES.items()}

    def one(l):
        _, pace, shift = VOICES[l['voice']]; mp, mt, db = MOODS[l['mood']]; shift *= mt; path = os.path.join(OUT, l['file']); os.makedirs(os.path.dirname(path), exist_ok=True)
        x, sr = k.create(l['text'], voice=style[l['voice']], speed=pace * mp, lang='en-gb')
        with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as f: wav = f.name
        sf.write(wav, x, sr); trim = 'silenceremove=start_periods=1:start_threshold=-48dB'
        af = f'asetrate={round(sr * shift)},aresample=44100,atempo={1 / shift:.4f},highpass=f=60,{trim},areverse,{trim},areverse,volume={db}dB,alimiter=limit=0.8,apad=pad_dur=0.06'
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-af', af, '-ac', '1', '-b:a', '64k', path], check=True); os.unlink(wav)
    with ThreadPoolExecutor(4) as ex: list(ex.map(one, todo))

    # the index of the characters' voices: how long each line is; and nothing left over from words since changed
    index = {}; keep = {l['file'] for l in lines}
    for l in lines:
        if l['file'].startswith('voice/'):
            d = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', os.path.join(OUT, l['file'])])); index.setdefault(l['voice'], {})[os.path.basename(l['file'])[:-4]] = round(d, 2)
    json.dump(index, open(os.path.join(OUT, 'voice', 'index.json'), 'w'), separators=(',', ':'), sort_keys=True)
    old = [os.path.join(d, f)[len(OUT) + 1:] for t in ('voice', 'folk', 'chai') for d, _, fs in os.walk(os.path.join(OUT, t)) for f in fs if f.endswith('.mp3')]
    stale = [f for f in old if f not in keep]; print(f'{len(todo)} lines made, {len(lines)} in all; {len(stale)} files no line asks for'); [print('  ', f) for f in stale if '--list' in sys.argv]


if __name__ == '__main__': main()
