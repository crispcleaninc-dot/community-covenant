import os, json, traceback, time
k = os.environ['K']
items = json.load(open('ep/lines.json'))[k]
REF_T = "I know that room. I sat in it at seventeen. Nobody asked me what happened, not the police, not the prosecutor, not even the lawyer I paid."
os.makedirs('out', exist_ok=True)
from f5_tts.api import F5TTS
tts = F5TTS(model='F5TTS_v1_Base'); sp = 0.88
for sid, text, slow in items:
    t0 = time.time()
    try:
        tts.infer(ref_file='ep/her.wav', ref_text=REF_T, gen_text=text, speed=(sp * 0.93 if slow else sp),
                  nfe_step=48, cfg_strength=2.2, seed=1234, remove_silence=False, file_wave=f'out/en_b_{sid}.wav')
        print(sid, 'ok', round(time.time() - t0), flush=True)
    except Exception:
        print(sid, 'FAIL', traceback.format_exc()[-1500:], flush=True)
