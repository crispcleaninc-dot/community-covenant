"""Motion test cut: When Mommy Cried (English) with AI image-to-video clips.
Usage: python3 render_motion.py <wav_dir> <clip_dir> <out.mp4>
Scenes group the lines; each scene's clip is stretched (slow-mo / ping-pong) to fit the voice.
Captions are small subtitle-style chunks instead of big boxes."""
import json, os, sys, subprocess, re
from PIL import Image, ImageDraw, ImageFont
W, H = 1080, 1920
WAV, CLIP, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
L = json.load(open('/home/claude/mih/gen/lines.json'))['en']['b']
FB = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
TMP = '/home/claude/mih/tmp/motion'; os.makedirs(TMP, exist_ok=True)
# scene: (clip, [line indexes], extra filter for variety)
SCENES = [('b1_7301', [0], ''),
          ('b2_7301', [1, 2], ''),
          ('b1_7301', [3], 'crop=iw*0.8:ih*0.8:iw*0.1:ih*0.06,'),
          ('b4_7301', [4, 5, 6], '')]
GAP = 0.35

def dur(f):
    return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]))

def chunks(text):
    parts = re.split(r'(?<=[.?!,])\s+', text.strip()); out = []
    for p in parts:
        w = p.split()
        while len(w) > 8:
            out.append(' '.join(w[:7])); w = w[7:]
        if w: out.append(' '.join(w))
    return out

def cap_png(text, path, cta=False):
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    f = ImageFont.truetype(FB, 54); words = text.split(); lines = []; cur = ''
    for w in words:
        t = (cur + ' ' + w).strip()
        if d.textlength(t, font=f) <= W - 160: cur = t
        else: lines.append(cur); cur = w
    lines.append(cur)
    y = 1400 - len(lines) * 38
    for l in lines:
        x = (W - d.textlength(l, font=f)) / 2
        d.text((x, y), l, font=f, fill='white', stroke_width=5, stroke_fill=(0, 0, 0, 230)); y += 76
    fm = ImageFont.truetype(FB, 26); m = 'MOMMY IS HUMAN TOO'
    d.text(((W - d.textlength(m, font=fm)) / 2, 70), m, font=fm, fill=(240, 190, 80, 220), stroke_width=2, stroke_fill=(0, 0, 0, 160))
    if cta:
        fp = ImageFont.truetype(FB, 40); c = 'Books & app · Subscribe'; tw = d.textlength(c, font=fp)
        d.rounded_rectangle(((W - tw) / 2 - 40, 1640, (W + tw) / 2 + 40, 1730), radius=45, fill=(220, 30, 40, 235))
        d.text(((W - tw) / 2, 1655), c, font=fp, fill='white')
    im.save(path)

def hook_png(path):
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    f = ImageFont.truetype(FB, 72); t = 'Is it my fault, Mommy?'
    d.text(((W - d.textlength(t, font=f)) / 2, 300), t, font=f, fill='white', stroke_width=6, stroke_fill=(0, 0, 0, 230))
    im.save(path)

segs = []; n = 0
hook_png(f'{TMP}/hook.png')
for si, (clip, idx, extra) in enumerate(SCENES):
    # audio for the scene
    alist = f'{TMP}/a{si}.txt'; caps = []; t = 0.0
    with open(alist, 'w') as fa:
        for i in idx:
            wv = f'{WAV}/en_b_l{i}.wav'; dd = dur(wv)
            fa.write(f"file '{wv}'\n")
            cs = chunks(L[i][1]); tot = sum(len(c) for c in cs); ct = t
            for c in cs:
                cd = dd * len(c) / tot; caps.append((c, ct, ct + cd, i == len(L) - 1)); ct += cd
            t += dd
            sil = f'{TMP}/sil.wav'
            if not os.path.exists(sil):
                subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'lavfi', '-i', 'anullsrc=r=24000:cl=mono', '-t', str(GAP), sil], check=True)
            fa.write(f"file '{sil}'\n"); t += GAP
    sd = t
    aud = f'{TMP}/a{si}.wav'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', alist, '-ar', '44100', '-ac', '2', aud], check=True)
    # video: stretch clip to sd
    cl = f'{CLIP}/{clip}.mp4'; cd = dur(cl) - 0.1
    if sd <= cd * 1.6:
        vf = f"setpts={sd / cd:.4f}*PTS"; inp = ['-i', cl]
    else:  # ping-pong then slow
        pp = f'{TMP}/pp_{clip}.mp4'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', cl, '-filter_complex', '[0:v]split[a][b];[b]reverse[r];[a][r]concat=n=2:v=1:a=0', '-an', '-c:v', 'libx264', '-crf', '14', '-preset', 'veryfast', pp], check=True)
        vf = f"setpts={sd / (2 * cd):.4f}*PTS"; inp = ['-i', pp]
    # captions
    pngs = []; ov = ''; last = '[v0]'
    for k, (c, a, b, cta) in enumerate(caps):
        p = f'{TMP}/c{si}_{k}.png'; cap_png(c, p, cta); pngs += ['-i', p]
        ov += f"{last}[{k + 2}:v]overlay=0:0:enable='between(t,{a:.2f},{b:.2f})'[v{k + 1}];"; last = f'[v{k + 1}]'
    if si == 0:
        pngs += ['-i', f'{TMP}/hook.png']
        ov += f"{last}[{len(caps) + 2}:v]overlay=0:0:enable='lt(t,2.2)'[vh];"; last = '[vh]'
    fc = (f"[0:v]{vf},{extra}scale=-2:{H}:flags=lanczos,crop={W}:{H},unsharp=5:5:0.6,"
          f"eq=saturation=1.05:contrast=1.03,fps=30,trim=duration={sd:.2f},setpts=PTS-STARTPTS[v0];" + ov +
          f"{last}fade=t=in:st=0:d=0.25,format=yuv420p[vo]")
    o = f'{TMP}/s{si}.mp4'
    subprocess.run(['ffmpeg', '-v', 'error', '-y'] + inp + ['-i', aud] + pngs + ['-filter_complex', fc, '-map', '[vo]', '-map', '1:a',
                    '-t', f'{sd:.2f}', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '19', '-c:a', 'aac', '-b:a', '160k', o], check=True)
    segs.append(o); print('scene', si, round(sd, 2))
open(f'{TMP}/l.txt', 'w').write(''.join(f"file '{s}'\n" for s in segs))
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', f'{TMP}/l.txt', '-c', 'copy', '-movflags', '+faststart', OUT], check=True)
print('ok', OUT)
