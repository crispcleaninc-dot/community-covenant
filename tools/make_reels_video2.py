"""Continuous Wisdom Reels video, v2 (Nov 28 2026) - built to the quality-over-quantity standard.
Each reel: the same photo the app shows for that reel's photo set, slowly moving (push in / drift), a dark gradient
so the words read clearly, the reel's words laid out like the app, the recorded voice (the founder's voice where
recorded), soft fade between reels, and an approved film-score bed under the whole video, ducked under the voice.
Usage: python3 tools/make_reels_video2.py PHOTO_DIR P.json OUTDIR"""
import json, os, sys, subprocess
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = os.path.join(os.path.dirname(__file__), '..')
PH, PJ, OUT = sys.argv[1:4]; os.makedirs(OUT, exist_ok=True)
P = json.load(open(PJ)); D = json.load(open(os.path.join(os.path.dirname(__file__), 'share_data.json')))
GF = '/usr/share/fonts/truetype/google-fonts/'
SER, SERI, SANS = GF + 'Lora-Variable.ttf', GF + 'Lora-Italic-Variable.ttf', GF + 'Poppins-Bold.ttf'
GOLD, CREAM, LAV = (241, 217, 153), (250, 245, 235), (226, 216, 240)
W, H, FPS = 1920, 1080, 30
def F(p, s): return ImageFont.truetype(p, s)
def dur(p): return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p]).decode().strip())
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

# left-to-right dark gradient so text on the left always reads
GRAD = Image.new('RGBA', (W, H), (0, 0, 0, 0)); gd = ImageDraw.Draw(GRAD)
for x in range(W):
    a = int(225 * max(0.0, 1 - x / (W * 0.78)) ** 1.15); gd.line([(x, 0), (x, H)], fill=(20, 12, 36, a))

def text_layer(r):
    im = GRAD.copy(); d = ImageDraw.Draw(im); x0, wd = 120, 1050
    sh = Image.new('RGBA', (W, H), (0, 0, 0, 0)); sd = ImageDraw.Draw(sh); items = []
    items.append((x0, 92, ('WISDOM REELS' + ('  ·  ' + r['topic'].upper() if r['topic'] else '')), F(SANS, 30), GOLD))
    y = 170
    f, ls = wrap(d, r['hook'], SER, 78, wd, 2)
    for l in ls: items.append((x0, y, l, f, CREAM)); y += int(f.size * 1.18)
    y += 8; f, ls = wrap(d, r['thought'], SANS, 32, wd, 3)
    for l in ls: items.append((x0, y, l, f, LAV)); y += int(f.size * 1.45)
    y += 20; f, ls = wrap(d, '“' + r['verse'] + '”', SERI, 40, wd, 6)
    for l in ls: items.append((x0, y, l, f, CREAM)); y += int(f.size * 1.32)
    items.append((x0, y + 6, r['ref'] + ' (KJV)', F(SANS, 30), GOLD)); y += 64
    f, ls = wrap(d, 'THINK ON THIS  ·  ' + r['think'], SANS, 30, wd, 2)
    for l in ls: items.append((x0, y, l, f, GOLD)); y += int(f.size * 1.4)
    if r.get('founder'): items.append((x0, H - 140, 'Read by the founder', F(SANS, 26), GOLD))
    items.append((x0, H - 96, 'Community Covenant  ·  covenant.crispusmundo.com', F(SANS, 26), (215, 205, 232)))
    items.append((W - 560, H - 60, 'Photos: Unsplash · Voices: AI-made', F(SANS, 20), (200, 190, 220)))
    for x, yy, t, f, c in items: sd.text((x, yy), t, font=f, fill=(0, 0, 0, 200))
    sh = sh.filter(ImageFilter.GaussianBlur(6)); im = Image.alpha_composite(im, sh); d = ImageDraw.Draw(im)
    for x, yy, t, f, c in items: d.text((x, yy), t, font=f, fill=c + (255,))
    return im

def photo_for(r, n):
    a = P.get(r['set']) or P['creation']; pid = a[(r['i'] + n) % len(a)]
    p = os.path.join(PH, pid + '.jpg')
    return p if os.path.exists(p) else None

R = json.load(open(os.path.join(os.path.dirname(__file__), 'share_data.json')))['reels']
setmap = {}
try:
    src = open(os.path.join(ROOT, 'app', 'index.html')).read()
    # photo set per reel = R[i][0]; read it from the same data the share pages use
    import re
except Exception: pass
SETS = json.load(open(os.path.join(os.path.dirname(__file__), 'reel_sets.json')))
listf = []
for n, r in enumerate(R):
    i = r['i']; r['set'] = SETS[i]
    fa = os.path.join(ROOT, 'assets', 'reels-founder', '%d.mp3' % i); na = os.path.join(ROOT, 'assets', 'reels', '%d.mp3' % i)
    audio = fa if (r.get('founder') and os.path.exists(fa)) else (na if os.path.exists(na) else None)
    ph = photo_for(r, n)
    if not audio or not ph: continue
    out = os.path.join(OUT, 'r%03d.mp4' % i); listf.append(out)
    if os.path.exists(out): continue
    wdir = os.path.join(OUT, 'w'); os.makedirs(wdir, exist_ok=True)
    text_layer(r).save(os.path.join(wdir, 't.png'))
    hold = dur(audio) + 1.6; fr = int(hold * FPS)
    move = ["z='min(1.0+0.10*on/%d,1.10)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'" % fr,
            "z='1.10':x='(iw-iw/zoom)*(1-on/%d)':y='ih/2-(ih/zoom/2)'" % fr,
            "z='max(1.10-0.10*on/%d,1.0)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'" % fr][n % 3]
    tmp = out + '.tmp.mp4'
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-loop', '1', '-i', ph, '-loop', '1', '-framerate', str(FPS), '-t', '%.3f' % hold, '-i', os.path.join(wdir, 't.png'), '-i', audio,
        '-filter_complex', "[0:v]scale=3840:2160:force_original_aspect_ratio=increase,crop=3840:2160,zoompan=%s:d=%d:s=%dx%d:fps=%d,eq=contrast=1.03:saturation=1.05[b];[b][1:v]overlay=0:0,fade=t=in:st=0:d=0.5,fade=t=out:st=%.3f:d=0.4,format=yuv420p[v];[2:a]aresample=48000,aformat=channel_layouts=stereo,adelay=700|700,apad=whole_dur=%.3f[a]" % (move, fr, W, H, FPS, hold - 0.4, hold),
        '-map', '[v]', '-map', '[a]', '-t', '%.3f' % hold, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-r', str(FPS), '-g', str(FPS * 4), '-c:a', 'aac', '-b:a', '128k', '-ar', '48000', tmp], check=True)
    os.replace(tmp, out); print('done', i, flush=True)
open(os.path.join(OUT, 'list.txt'), 'w').write(''.join("file '%s'\n" % os.path.abspath(p) for p in listf))
print('segments', len(listf))
