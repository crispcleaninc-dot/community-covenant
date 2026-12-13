import os, time, shutil, json, inspect
from gradio_client import Client, handle_file
from huggingface_hub import HfApi
sid=os.environ['SHOT']; os.makedirs('out',exist_ok=True); log=[]
P={'b1_7301':'the woman sitting on the stairs slowly lowers her head and quietly cries, her shoulders gently shaking, she wipes a tear with her hand, subtle natural movement, static camera, cinematic',
   'b2_7301':'the two children peek around the corner, the boy blinks and his worried eyes look toward the stairs, the girl leans closer, subtle natural movement, slow gentle camera push in, cinematic',
   'b4_7302':'the mother hugs the little girl closer and smiles through tears, the girl rests her head on her chest, the dog moves its head, gentle natural movement, static camera, cinematic',
   'b4_7301':'the mother laughs softly and wipes her eyes with a tissue, the toddler touches her knee, the dog wags, gentle natural movement, static camera, cinematic'}
NEG='blurry, distorted face, extra fingers, deformed hands, text, watermark, morphing, flicker, cartoon'
img=f'src/{sid}.jpg'
cands=["zerogpu-aoti/wan2-2-fp8da-aoti-faster","multimodalart/wan2-1-fast","Lightricks/ltx-video-distilled"]
try:
    for s in HfApi().list_spaces(search="wan2.2 i2v",sort="likes",limit=5): cands.append(s.id)
    for s in HfApi().list_spaces(search="image to video",sort="likes",limit=5): cands.append(s.id)
except Exception as e: log.append('list '+str(e)[:150])
seen=[]
def fill(params):
    kw={}
    for p in params:
        n=p['parameter_name'] or ''; ln=n.lower(); t=json.dumps(p.get('type',{})).lower()
        if ('image' in ln or 'filepath' in t and 'image' in json.dumps(p).lower()) and 'neg' not in ln and 'end' not in ln and 'last' not in ln: kw[n]=handle_file(img)
        elif 'neg' in ln: kw[n]=NEG
        elif 'prompt' in ln: kw[n]=P[sid]
        elif 'duration' in ln or 'seconds' in ln: kw[n]=5
        elif ln in('height',): kw[n]=832
        elif ln in('width',): kw[n]=480
        elif 'seed' in ln and 'random' not in ln: kw[n]=42
        elif 'random' in ln: kw[n]=False
    return kw
for sp in cands:
    if sp in seen: continue
    seen.append(sp)
    try:
        c=Client(sp); api=c.view_api(return_format='dict',print_info=False)
        eps=api.get('named_endpoints',{})
        log.append(f'SPACE {sp} endpoints {list(eps)}')
        ep=next((e for e in eps if any(k in e for k in ['generate','i2v','image_to_video','video'])), None)
        if not ep: continue
        kw=fill(eps[ep]['parameters'])
        if not any(isinstance(v,dict) for v in kw.values()): log.append(' no image param '+json.dumps([p['parameter_name'] for p in eps[ep]['parameters']])); continue
        log.append(f' call {ep} {list(kw)}')
        for a in range(2):
            try:
                r=c.predict(api_name=ep,**kw); log.append(' result '+str(r)[:300])
                def find(x):
                    if isinstance(x,str) and x.endswith('.mp4') and os.path.exists(x): return x
                    if isinstance(x,dict):
                        for v in x.values():
                            f=find(v)
                            if f: return f
                    if isinstance(x,(list,tuple)):
                        for v in x:
                            f=find(v)
                            if f: return f
                f=find(r)
                if f: shutil.copy(f,f'out/{sid}.mp4'); log.append(f' OK {sp}'); raise SystemExit
            except SystemExit: raise
            except Exception as e: log.append(f' try{a} {str(e)[:250]}'); time.sleep(60)
    except SystemExit: break
    except Exception as e: log.append(f'SPACE {sp} fail {str(e)[:200]}')
open(f'out/{sid}_vlog.txt','w').write('\n'.join(log)); print('\n'.join(log))
