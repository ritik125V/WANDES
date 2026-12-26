# A small set of one voice in nine deliveries, to compare speech models by ear before any line of the game is replaced.
#   qwen     Qwen3-TTS-12Hz-1.7B-VoiceDesign (Apache-2.0): the voice and the delivery are asked for in words; no recording of
#            anybody is used
#   chatter  Chatterbox-Turbo (MIT): follows a reference voice; the reference here is the made voice of the first model
#   kokoro   Kokoro-82M (Apache-2.0): what the game has now
#   python compare.py <model> <outdir>     (QWEN, CHATTER: folders of models already fetched; chatter wants <outdir>/ref-woman.wav and ref-man.wav, over 5 s)
import sys, os, json, time
WHO = {
 'woman': 'A woman of about thirty-five with a warm, slightly low, natural voice and a soft British countryside accent. A film actress in a quiet, realistic drama: close to the microphone, never theatrical, never like an announcer.',
 'man': 'A man of about forty with a warm, a little worn baritone and a soft British countryside accent. A film actor in a quiet, realistic drama: close to the microphone, never theatrical, never like an announcer.',
}
SET = [
 ('happiness', 'You remembered! Oh, you did remember. Come here, you.', 'Delighted, surprised into laughing, smiling as she speaks, quick and bright.'),
 ('sadness', 'I kept your place at the table. Every night, I kept it.', 'Very sad, slow, holding back tears, the voice dropping at the end.'),
 ('anger', 'No. You do not get to stand there and tell me it was nothing.', 'Angry, tense and controlled, hard consonants, rising.'),
 ('fear', 'Did you hear that? Please, don\'t go out there. Stay with me.', 'Frightened, short of breath, unsteady, hurried.'),
 ('affection', 'There you are, my love. I was beginning to think the hill had kept you.', 'Tender, fond, unhurried, a smile in the voice.'),
 ('grief', 'She was six. She was only six, and I wasn\'t there.', 'Broken with grief, the voice cracking, long pauses, nearly weeping.'),
 ('casual', 'Mind the step, it\'s come loose again. Do you want tea, or are you off out?', 'Everyday chat, relaxed, a little distracted, light.'),
 ('whisper', 'Quiet now. If we keep still, it might come right up to the fence.', 'Whispering, breathy, very quiet, close, excited but hushed.'),
 ('urgency', 'Get the rope, now! The bridge is going, we have to move!', 'Urgent, loud, shouting over the wind, fast.'),
]
def main():
    model, out = sys.argv[1], sys.argv[2]; os.makedirs(out, exist_ok=True); import soundfile as sf; log = {}
    todo = [(w, *s) for w in WHO for s in SET]; only = os.environ.get('ONLY')
    if only: todo = [t for t in todo if t[1] in only.split(',')]
    todo = [t for t in todo if not os.path.exists(f'{out}/{model}-{t[0]}-{t[1]}.wav')]
    if not todo: return
    if model == 'kokoro':   # the game's own blends for the mother and the father, and the mood each line would be given there (bake.py)
        import numpy as np; from kokoro_onnx import Kokoro; src = os.environ['KOKORO']; k = Kokoro(src + '/kokoro-v1.0.onnx', src + '/voices-v1.0.bin')
        MIX = {'man': (dict(bm_lewis=.5, bm_george=.3, am_onyx=.2), .88), 'woman': (dict(af_heart=.55, bf_emma=.45), .93)}; PACE = {'happiness': 1.06, 'sadness': .88, 'grief': .88, 'anger': .95, 'fear': 1.08, 'urgency': 1.08, 'affection': .97}
        def say(w, n, text, how): return k.create(text, voice=sum(k.get_voice_style(v) * q for v, q in MIX[w][0].items()), speed=MIX[w][1] * PACE.get(n, 1), lang='en-gb')
    else: import torch; torch.set_num_threads(int(os.environ.get('THREADS', 8))); torch.manual_seed(7)
    if model == 'qwen':
        from qwen_tts import Qwen3TTSModel
        m = Qwen3TTSModel.from_pretrained(os.environ.get('QWEN', 'Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign'), device_map='cpu', dtype=torch.float32)
        def say(w, n, text, how): wavs, sr = m.generate_voice_design(text=text, language='English', instruct=WHO[w] + ' ' + (how if w == 'woman' else how.replace(' she ', ' he '))); return wavs[0], sr
    elif model == 'chatter':
        from chatterbox.tts_turbo import ChatterboxTurboTTS
        m = ChatterboxTurboTTS.from_local(os.environ['CHATTER'], 'cpu') if os.environ.get('CHATTER') else ChatterboxTurboTTS.from_pretrained(device='cpu'); TAG = {'happiness': '[laugh] ', 'sadness': '[sigh] ', 'grief': '[sniff] ', 'fear': '[gasp] '}
        def say(w, n, text, how): return m.generate(TAG.get(n, '') + text, audio_prompt_path=f'{out}/ref-{w}.wav').squeeze(0).cpu().numpy(), m.sr
    for w, n, text, how in todo:
        t = time.time(); a, sr = say(w, n, text, how); f = f'{out}/{model}-{w}-{n}.wav'; sf.write(f, a, sr); log[f'{w}-{n}'] = [round(len(a) / sr, 2), round(time.time() - t, 1)]; print(w, n, *log[f'{w}-{n}'], flush=True)
main()
