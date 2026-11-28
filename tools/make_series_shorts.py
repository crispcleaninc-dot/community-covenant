"""Vertical (1080x1920) series videos for Faith & Findings Forum / Reels / Shorts (Nov 28 2026).
One video per reel of a Wisdom Reels topic, read in the founder's voice (assets/reels-founder/<n>.mp3),
with a part label, the card, and a closing card that credits the source message and points to the app.
No outside video or music is used. Usage: python3 tools/make_series_shorts.py "Windows of Grace" OUTDIR "Credit line" """
import json, os, sys, subprocess
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.join(os.path.dirname(__file__), '..')
TOPIC, OUT, CREDIT = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(OUT, exist_ok=True)
D = json.load(open(os.path.join(os.path.dirname(__file__), 'share_data.json')))
GF = '/usr/share/fonts/truetype/google-fonts/'
SER, SERI, SANS = GF + 'Lora-Variable.ttf', GF + 'Lora-Italic-Variable.ttf', GF + 'Poppins-Bold.ttf'
PLUM, PLUM2, GOLD, CREAM, LAV = (34, 25, 54), (66, 46, 94), (241, 217, 153), (246, 239, 226), (222, 210, 238)
W, H, FPS = 1080, 1920, 30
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
def bg():
    im = Image.new('RGB', (W, H)); d = ImageDraw.Draw(im)
    for y in range(H):
        t = y / H; d.line([(0, y), (W, y)], fill=tuple(int(PLUM2[k] * (1 - t) + PLUM[k] * t) for k in range(3)))
    return im
def block(d, y, text, path, size, color, width, lines, gap=1.25):
    f, ls = wrap(d, text, path, size, width, lines)
    for l in ls: d.text((90, y), l, font=f, fill=color); y += int(f.size * gap)
    return y
def card(r, n, tot):
    im = bg(); d = ImageDraw.Draw(im); wd = W - 180
    d.text((90, 170), (TOPIC.upper() + '  ·  PART %d OF %d' % (n, tot)), font=F(SANS, 34), fill=GOLD)
    d.line([(90, 222), (330, 222)], fill=GOLD, width=5)
    y = block(d, 270, r['hook'], SER, 92, CREAM, wd, 3, 1.15) + 20
    y = block(d, y, r['thought'], SANS, 40, LAV, wd, 6, 1.4) + 40
    y = block(d, y, '“' + r['verse'] + '”', SERI, 50, CREAM, wd, 7, 1.3)
    d.text((90, y + 14), r['ref'] + ' (KJV)', font=F(SANS, 36), fill=GOLD); y += 110
    block(d, y, 'THINK ON THIS  ·  ' + r['think'], SANS, 36, GOLD, wd, 3, 1.4)
    d.text((90, H - 230), 'Read by the founder', font=F(SANS, 32), fill=GOLD)
    d.text((90, H - 170), 'Community Covenant  ·  covenant.crispusmundo.com', font=F(SANS, 30), fill=(205, 192, 225))
    return im
def endcard():
    im = bg(); d = ImageDraw.Draw(im); wd = W - 180
    y = block(d, 640, 'Watch the full message', SER, 80, CREAM, wd, 2, 1.15) + 20
    y = block(d, y, CREDIT, SANS, 42, GOLD, wd, 4, 1.4) + 60
    block(d, y, 'More Wisdom Reels in the Community Covenant app: covenant.crispusmundo.com', SANS, 38, LAV, wd, 4, 1.4)
    return im
def dur(p): return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p]).decode().strip())
reels = [r for r in D['reels'] if r['topic'] == TOPIC]
endcard().save(os.path.join(OUT, 'end.jpg'), quality=92)
for n, r in enumerate(reels, 1):
    a = os.path.join(ROOT, 'assets', 'reels-founder', '%d.mp3' % r['i'])
    if not os.path.exists(a): print('missing voice', r['i']); continue
    c = os.path.join(OUT, 'c%d.jpg' % n); card(r, n, len(reels)).save(c, quality=92)
    hold = dur(a) + 1.5; out = os.path.join(OUT, '%s_part%d.mp4' % (TOPIC.lower().replace(' ', '_'), n)); tmp = out + '.tmp.mp4'
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error',
        '-framerate', str(FPS), '-loop', '1', '-t', '%.3f' % hold, '-i', c,
        '-framerate', str(FPS), '-loop', '1', '-t', '4', '-i', os.path.join(OUT, 'end.jpg'),
        '-i', a,
        '-filter_complex', '[0:v]fade=t=in:st=0:d=0.4[a0];[1:v]fade=t=in:st=0:d=0.4[b0];[a0][b0]concat=n=2:v=1[v];[2:a]aresample=44100,aformat=channel_layouts=stereo,adelay=500|500,apad=whole_dur=%.3f[a]' % (hold + 4),
        '-map', '[v]', '-map', '[a]', '-t', '%.3f' % (hold + 4), '-c:v', 'libx264', '-preset', 'veryfast', '-tune', 'stillimage', '-crf', '20',
        '-pix_fmt', 'yuv420p', '-r', str(FPS), '-c:a', 'aac', '-b:a', '128k', tmp], check=True)
    os.replace(tmp, out); print('done', out, flush=True)
