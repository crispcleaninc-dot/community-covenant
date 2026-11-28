"""Continuous Wisdom Reels video (Nov 26 2026) for YouTube (long video, playlist, or a looping live stream).
Each reel: a 1920x1080 plum-and-gold card that slides up into place like the app, then the recorded voice reads it.
Founder-voice reels use assets/reels-founder/<n>.mp3 when present; others use the natural recorded voice assets/reels/<n>.mp3.
No music is added (keeps the stream free of copyright claims).
Usage: python3 tools/make_reels_video.py OUTDIR [first] [last]"""
import json, os, sys, subprocess, textwrap
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.join(os.path.dirname(__file__), '..')
OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
D = json.load(open(os.path.join(os.path.dirname(__file__), 'share_data.json')))
GF = '/usr/share/fonts/truetype/google-fonts/'
SER, SERI, SANS = GF + 'Lora-Variable.ttf', GF + 'Lora-Italic-Variable.ttf', GF + 'Poppins-Bold.ttf'
PLUM, PLUM2, GOLD, CREAM, LAV = (34, 25, 54), (66, 46, 94), (241, 217, 153), (246, 239, 226), (222, 210, 238)
W, H, FPS = 1920, 1080, 30

def F(p, s): return ImageFont.truetype(p, s)
def wrap(d, text, path, size, width, max_lines, min_size=26):
    while size >= min_size:
        f = F(path, size); words = text.split(); lines, cur = [], ''
        for w in words:
            t = (cur + ' ' + w).strip()
            if d.textlength(t, font=f) <= width: cur = t
            else: lines.append(cur); cur = w
        if cur: lines.append(cur)
        if len(lines) <= max_lines: return f, lines
        size -= 2
    return f, lines[:max_lines]

BG = Image.new('RGB', (W, H)); _d = ImageDraw.Draw(BG)
for y in range(H):
    t = y / H; _d.line([(0, y), (W, y)], fill=tuple(int(PLUM2[k] * (1 - t) + PLUM[k] * t) for k in range(3)))

def card(r):
    im = BG.copy(); d = ImageDraw.Draw(im); x0, wd = 150, W - 300
    d.text((x0, 92), ('WISDOM REELS' + ('  ·  ' + r['topic'].upper() if r['topic'] else '')), font=F(SANS, 30), fill=GOLD)
    d.line([(x0, 140), (x0 + 220, 140)], fill=GOLD, width=4)
    y = 175
    f, ls = wrap(d, r['hook'], SER, 84, wd, 2)
    for l in ls: d.text((x0, y), l, font=f, fill=CREAM); y += int(f.size * 1.18)
    y += 10; f, ls = wrap(d, r['thought'], SANS, 34, wd, 3)
    for l in ls: d.text((x0, y), l, font=f, fill=LAV); y += int(f.size * 1.4)
    y += 22; f, ls = wrap(d, '“' + r['verse'] + '”', SERI, 44, wd, 5)
    for l in ls: d.text((x0, y), l, font=f, fill=CREAM); y += int(f.size * 1.32)
    d.text((x0, y + 8), r['ref'] + ' (KJV)', font=F(SANS, 30), fill=GOLD); y += 70
    f, ls = wrap(d, 'THINK ON THIS  ·  ' + r['think'], SANS, 30, wd, 2)
    for l in ls: d.text((x0, y), l, font=f, fill=GOLD); y += int(f.size * 1.4)
    if r.get('founder'): d.text((x0, H - 150), 'Read by the founder', font=F(SANS, 28), fill=GOLD)
    d.text((x0, H - 100), 'Community Covenant  ·  covenant.crispusmundo.com', font=F(SANS, 26), fill=(205, 192, 225))
    return im

def dur(p):
    return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p]).decode().strip())

def seg(prev_im, im, audio, out):
    tmp = out + '.tmp.mp4'; fr = os.path.join(OUT, 'f'); os.makedirs(fr, exist_ok=True)
    n = 15  # 0.5 s slide up, like swiping to the next reel
    for k in range(n):
        t = (k + 1) / n; e = 1 - (1 - t) ** 3; off = int(H * e)
        f = Image.new('RGB', (W, H)); f.paste(prev_im, (0, -off)); f.paste(im, (0, H - off))
        f.save(os.path.join(fr, '%03d.jpg' % k), quality=92)
    im.save(os.path.join(fr, 'hold.jpg'), quality=92)
    a = dur(audio); hold = a + 1.4
    cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS), '-i', os.path.join(fr, '%03d.jpg'),
           '-framerate', str(FPS), '-loop', '1', '-t', '%.3f' % hold, '-i', os.path.join(fr, 'hold.jpg'),
           '-i', audio,
           '-filter_complex', '[0:v][1:v]concat=n=2:v=1[v];[2:a]aresample=44100,aformat=channel_layouts=stereo,adelay=600|600,apad=whole_dur=%.3f[a]' % (hold + 0.5),
           '-map', '[v]', '-map', '[a]', '-t', '%.3f' % (hold + 0.5), '-c:v', 'libx264', '-preset', 'veryfast', '-tune', 'stillimage', '-crf', '20',
           '-pix_fmt', 'yuv420p', '-r', str(FPS), '-g', str(FPS * 4), '-c:a', 'aac', '-b:a', '128k', '-ar', '44100', tmp]
    subprocess.run(cmd, check=True); os.replace(tmp, out)

reels = D['reels']; a0 = int(sys.argv[2]) if len(sys.argv) > 2 else 0; a1 = int(sys.argv[3]) if len(sys.argv) > 3 else len(reels) - 1
prev = BG.copy(); listf = []
for r in reels[a0:a1 + 1]:
    i = r['i']; fa = os.path.join(ROOT, 'assets', 'reels-founder', '%d.mp3' % i); na = os.path.join(ROOT, 'assets', 'reels', '%d.mp3' % i)
    audio = fa if (r.get('founder') and os.path.exists(fa)) else (na if os.path.exists(na) else None)
    if not audio: continue
    im = card(r); out = os.path.join(OUT, 'r%03d.mp4' % i)
    if not os.path.exists(out): seg(prev, im, audio, out)
    listf.append(out); prev = im; print('done', i, flush=True)
open(os.path.join(OUT, 'list.txt'), 'w').write(''.join("file '%s'\n" % os.path.abspath(p) for p in listf))
