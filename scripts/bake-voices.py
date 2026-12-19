#!/usr/bin/env python3
"""The people's voices: short Hindi lines (greetings, anger in a fight, pain, a call for help) spoken by Piper TTS
and written to public/assets/audio/folk/<voice>_<key>.mp3.

    python3 -m venv .piper && .piper/bin/pip install piper-tts
    .piper/bin/python scripts/bake-voices.py <folder with hi_IN-{rohan,pratham,priyamvada}-medium.onnx[.json]>

Voices (all from https://huggingface.co/rhasspy/piper-voices, non-commercial licences, see CREDITS.txt):
m1 = rohan, m2 = pratham (men), f1 = priyamvada (women), c1 = priyamvada pitched up (children).
"""
import os, subprocess, sys, tempfile, wave

from piper import PiperVoice, SynthesisConfig

SRC = sys.argv[1] if len(sys.argv) > 1 else '.'
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'assets', 'audio', 'folk')

# key -> text (men, women); a line marked None is not said by that voice
GREET = {
    'namaste': ('नमस्ते जी!', 'नमस्ते जी!'), 'namaste2': ('नमस्ते!', 'नमस्ते!'), 'ramram': ('राम राम जी!', 'राम राम जी!'),
    'jai': ('जय भोलेनाथ!', 'जय भोलेनाथ!'), 'hello': ('हेलो!', 'हेलो!'), 'morning': ('गुड मॉर्निंग!', 'गुड मॉर्निंग!'),
    'evening': ('गुड ईवनिंग!', 'गुड ईवनिंग!'), 'upwego': ('चलो, ऊपर चलें!', 'चलो, ऊपर चलें!'), 'almost': ('बस, पहुँच गए!', 'बस, पहुँच गए!'),
    'keepgoing': ('चलते रहो, ऊपर बहुत सुंदर है!', 'चलते रहो, ऊपर बहुत सुंदर है!'),
}
ANGRY = {   # hit: they turn on you
    'oye': ('ओए! क्या कर रहा है?', 'ओए! क्या कर रहे हो?'), 'pagal': ('अरे! पागल है क्या?', 'पागल हो क्या?'),
    'ruk': ('रुक जा! अभी बताता हूँ!', 'रुको! अभी बताती हूँ!'), 'maarega': ('मारेगा मुझे? रुक!', 'हाथ उठाया? रुको!'),
    'chal': ('चल आ जा!', 'आओ ज़रा!'), 'badtameez': ('बदतमीज़!', 'बदतमीज़ी मत करो!'),
}
FIGHT = {   # while fighting
    'le': ('ये ले!', 'ये लो!'), 'aur': ('और चाहिए?', 'और चाहिए?'), 'bhaag': ('भाग कहाँ रहा है?', 'भाग कहाँ रहे हो?'),
}
PAIN = {'aah': ('आह!', 'आह!'), 'uff': ('उफ़!', 'उफ़!'), 'hay': ('हाय!', 'हाय!'), 'arre': ('अरे!', 'अरे!')}
OTHER = {
    'bachao': ('बचाओ! बचाओ!', 'बचाओ! कोई बचाओ!'),          # running away
    'jaa': ('जा, दोबारा मत आना!', 'जाओ, दोबारा मत आना!'),     # you left: the fight is over
    'kamar': ('हाय, मेरी कमर!', 'हाय, मेरी कमर!'),            # getting up after being knocked down
    'dekh': ('अरे! देख के चला!', 'अरे! देख के चलाओ!'),       # a jeep came too close
    'andha': ('अंधा है क्या?', 'अंधे हो क्या?'),
}
CHILD = {'mummy': 'मम्मी! मम्मी!', 'bachao': 'बचाओ!', 'hello': 'हेलो! हेलो!', 'bye': 'बाय बाय!', 'namaste2': 'नमस्ते!', 'hi': 'हाय!', 'aah': 'आह!'}


def synth(model, text, path, pitch=1.0, length=1.0):
    voice = PiperVoice.load(model)
    cfg = SynthesisConfig(length_scale=length, noise_scale=0.6, noise_w_scale=0.7)
    with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as f: wav = f.name
    with wave.open(wav, 'wb') as w: voice.synthesize_wav(text, w, syn_config=cfg)
    rate = voice.config.sample_rate
    af = f'asetrate={int(rate * pitch)},aresample=44100,atempo={1 / pitch:.4f},' if pitch != 1 else 'aresample=44100,'
    af += 'silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,loudnorm=I=-16:TP=-1.5'
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-af', af, '-ac', '1', '-b:a', '64k', path], check=True)
    os.unlink(wav)


def main():
    os.makedirs(OUT, exist_ok=True)
    model = lambda v: os.path.join(SRC, f'hi_IN-{v}-medium.onnx')
    n = 0
    for table in (GREET, ANGRY, FIGHT, PAIN, OTHER):
        for key, (m, f) in table.items():
            # angry and pained lines a little quicker (length < 1), greetings as spoken
            ln = 0.85 if table in (ANGRY, FIGHT, PAIN, OTHER) else 1.0
            for vid, src, text in (('m1', 'rohan', m), ('m2', 'pratham', m), ('f1', 'priyamvada', f)):
                if text: synth(model(src), text, os.path.join(OUT, f'{vid}_{key}.mp3'), length=ln); n += 1
    for key, text in CHILD.items():
        synth(model('priyamvada'), text, os.path.join(OUT, f'c1_{key}.mp3'), pitch=1.28, length=0.9); n += 1
    with open(os.path.join(OUT, 'CREDITS.txt'), 'w') as f:
        f.write('Hindi voice lines generated with Piper TTS (https://github.com/OHF-Voice/piper1-gpl).\n'
                'm1: voice hi_IN-rohan-medium (IIT Madras IndicTTS Hindi dataset; non-commercial use only).\n'
                'm2: hi_IN-pratham-medium, f1 and c1: hi_IN-priyamvada-medium (AI4Bharat dataset, CC BY-NC-SA 4.0;\n'
                'c1 is pitched up). These lines are shared under CC BY-NC-SA 4.0. Not for commercial use.\n')
    print(n, 'lines in', os.path.normpath(OUT))


main()
