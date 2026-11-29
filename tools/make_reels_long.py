"""93-minute Wisdom Reels video, full-motion version (Nov 29 2026). 1920x1080, 30fps.
Every reel: real moving people (3 AI-made motion clips, IMG/<i>_v0..2.mp4, slowed and crossfaded), the reel's hook as a title,
captions timed to the voice (the founder's voice where recorded), the KJV reference called out, a topic label, and the
"Dramatization · AI-made images and voice" label. One film-score bed runs under the whole video, ducked under the voice.
Usage: python3 tools/make_reels_long.py IMGDIR OUTDIR [music_dir]   (re-runs skip finished segments)"""
import json, os, sys, subprocess
from PIL import Image, ImageDraw, ImageFont, ImageFilter
ROOT = os.path.join(os.path.dirname(__file__), '..')
IMG, OUT = sys.argv[1:3]; MUS = sys.argv[3] if len(sys.argv) > 3 else '/home/claude/mus'
os.makedirs(OUT, exist_ok=True)
D = json.load(open(os.path.join(os.path.dirname(__file__), 'share_data.json')))
GF = os.environ.get('GF', '/usr/share/fonts/truetype/google-fonts/')
SER, SERI, SANS, SANSL = GF + 'Lora-Variable.ttf', GF + 'Lora-Italic-Variable.ttf', GF + 'Poppins-Bold.ttf', GF + 'Poppins-Light.ttf'
GOLD, CREAM = (241, 217, 153), (250, 245, 235)
W, H, FPS = 1920, 1080, 30
def F(p, s): return ImageFont.truetype(p, s)
def dur(p): return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p]).decode().strip())
def run(c): subprocess.run(c, check=True)
def wrapf(d, text, f, width):
    lines, cur = [], ''
    for w in text.split():
        t = (cur + ' ' + w).strip()
        if d.textlength(t, font=f) <= width: cur = t
        else: lines.append(cur); cur = w
    if cur: lines.append(cur)
    return lines
def text_png(path, spec, y, shade=True, align='c', x0=0):
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im); drawn = []
    for text, fp, size, col, gap in spec:
        f = F(fp, size)
        for l in wrapf(d, text, f, W - 420):
            w = d.textlength(l, font=f); drawn.append((l, f, col, (W - w) / 2 if align == 'c' else x0, y)); y += int(size * gap)
    if shade == 'box' and drawn:
        a = min(x for *_, x, _ in drawn) - 34; b = max(x + d.textlength(l, font=f) for l, f, _, x, _ in drawn) + 34
        t0 = drawn[0][4] - 20; t1 = drawn[-1][4] + int(drawn[-1][1].size * 1.32) + 12
        bx = Image.new('RGBA', (W, H), (0, 0, 0, 0)); ImageDraw.Draw(bx).rounded_rectangle([a, t0, b, t1], radius=26, fill=(18, 10, 32, 175))
        im = Image.alpha_composite(im, bx)
    if shade and drawn:
        sh = Image.new('RGBA', (W, H), (0, 0, 0, 0)); sd = ImageDraw.Draw(sh)
        for l, f, col, x, yy in drawn: sd.text((x, yy), l, font=f, fill=(0, 0, 0, 230))
        sh = sh.filter(ImageFilter.GaussianBlur(9)); im = Image.alpha_composite(Image.alpha_composite(im, sh), sh)
    d = ImageDraw.Draw(im)
    for l, f, col, x, yy in drawn: d.text((x, yy), l, font=f, fill=col + (255,), stroke_width=2, stroke_fill=(0, 0, 0, 200))
    im.save(path)
def spoken(r):
    r = {k: (v.replace('LORD', 'Lord') if isinstance(v, str) else v) for k, v in r.items()}
    return [('hook', r['hook']), ('thought', r['thought']), ('verse', r['verse']), ('ref', r['ref']), ('think', 'Think on this. ' + r['think'])]
ENC = ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-r', str(FPS), '-g', str(FPS * 4)]
reels = [r for r in D['reels'] if r['i'] < 266]
if os.environ.get('SHARD'):  # SHARD=k/N renders every Nth reel (for parallel runners)
    k_, n_ = map(int, os.environ['SHARD'].split('/')); reels = [r for r in reels if r['i'] % n_ == k_]
segs = []
for n, r in enumerate(reels):
    i = r['i']; out = os.path.join(OUT, 's%03d.mp4' % i)
    fa = os.path.join(ROOT, 'assets', 'reels-founder', '%d.mp3' % i); na = os.path.join(ROOT, 'assets', 'reels', '%d.mp3' % i)
    a = fa if (r.get('founder') and os.path.exists(fa)) else (na if os.path.exists(na) else None)
    vids = [os.path.join(IMG, '%d_v%d.mp4' % (i, k)) for k in range(3)]; vids = [v for v in vids if os.path.exists(v)]
    if not a or len(vids) < 2: print('skip', i, 'voice' if not a else 'clips %d' % len(vids)); continue
    segs.append(out)
    if os.path.exists(out): continue
    wd = os.path.join(OUT, 'w%d' % i); os.makedirs(wd, exist_ok=True)
    vw = os.path.join(wd, 'v.wav')
    run(['ffmpeg', '-y', '-v', 'error', '-i', a, '-af', 'silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,highpass=f=70,loudnorm=I=-16:TP=-1.5', '-ar', '48000', '-ac', '2', vw])
    vd = dur(vw); V0 = 1.0; body = V0 + vd + 1.0; XF = 0.6
    raw = sum(dur(v) for v in vids); slow = max(1.0, min(1.6, (body + (len(vids) - 1) * XF) / raw)); clips = []
    for k, v in enumerate(vids):
        c = os.path.join(wd, 'c%d.mp4' % k)
        run(['ffmpeg', '-y', '-v', 'error', '-i', v, '-vf', "setpts=PTS*%.3f,minterpolate=fps=%d:mi_mode=blend,scale=%d:%d:force_original_aspect_ratio=increase:flags=lanczos,crop=%d:%d,unsharp=5:5:0.6,eq=contrast=1.04:saturation=1.06,vignette=PI/5,setsar=1" % (slow, FPS, W, H, W, H), '-an', *ENC, c])
        clips.append((c, dur(v) * slow))
    tot = sum(d for _, d in clips) - (len(clips) - 1) * XF; k = 0
    while tot < body + 0.3:
        src, dd = clips[k % len(vids)]; rv = os.path.join(wd, 'r%d.mp4' % k)
        run(['ffmpeg', '-y', '-v', 'error', '-i', src, '-vf', 'reverse', '-an', *ENC, rv]); clips.append((rv, dd)); tot += dd - XF; k += 1
    bg = os.path.join(wd, 'bg.mp4'); ins = sum([['-i', c] for c, _ in clips], []); fc = ''; last = '0:v'; off = 0.0
    for k in range(1, len(clips)):
        off += clips[k - 1][1] - XF; fc += '[%s][%d:v]xfade=transition=fade:duration=%.2f:offset=%.3f[y%d];' % (last, k, XF, off, k); last = 'y%d' % k
    run(['ffmpeg', '-y', '-v', 'error', *ins, '-filter_complex', fc + '[%s]format=yuv420p,setsar=1[v]' % last, '-map', '[v]', *ENC, bg])
    ov = []
    text_png(os.path.join(wd, 'lab.png'), [('WISDOM REELS  ·  ' + (r['topic'] or '').upper(), SANS, 30, GOLD, 1.3), ('Dramatization · AI-made images and voice', SANSL, 22, CREAM, 1.3)], 54, align='l', x0=70)
    ov.append(('lab.png', 0, body))
    text_png(os.path.join(wd, 'hook.png'), [(r['hook'], SER, 92, CREAM, 1.15)], 380)
    parts = spoken(r); chars = sum(len(t) for _, t in parts); t = V0; cap = 0
    for kind, txt in parts:
        pd = vd * len(txt) / chars
        if kind == 'hook': ov.append(('hook.png', 0.2, t + pd + 0.2)); t += pd; continue
        if kind == 'ref':
            text_png(os.path.join(wd, 'ref.png'), [(r['ref'] + ' (KJV)', SANS, 50, GOLD, 1.3)], 700, shade='box'); ov.append(('ref.png', t - 0.2, t + pd + 1.2)); t += pd; continue
        words = txt.split(); per = 8 if kind != 'verse' else 9
        groups = [' '.join(words[k:k + per]) for k in range(0, len(words), per)]; gl = sum(len(g) for g in groups)
        for g in groups:
            gd = pd * len(g) / gl; cap += 1; name = 'c%d.png' % cap
            spec = [(('“' + g + '”') if (kind == 'verse' and g is groups[0]) else g, SERI if kind == 'verse' else SANS, 58 if kind == 'verse' else 62, GOLD if kind in ('verse', 'think') else CREAM, 1.22)]
            text_png(os.path.join(wd, name), spec, 860, shade='box'); ov.append((name, t, t + gd)); t += gd
    ins = ['-i', bg]
    for name, _, _ in ov: ins += ['-loop', '1', '-framerate', str(FPS), '-t', '%.3f' % body, '-i', os.path.join(wd, name)]
    ins += ['-i', vw]
    fc = '[0:v]trim=duration=%.3f,setpts=PTS-STARTPTS,fps=%d,setsar=1,fade=t=in:st=0:d=0.4,fade=t=out:st=%.3f:d=0.4[b0];' % (body, FPS, body - 0.4); last = 'b0'
    for k, (name, s0, s1) in enumerate(ov):
        fc += "[%d:v]format=rgba,fade=t=in:st=%.2f:d=0.25:alpha=1,fade=t=out:st=%.2f:d=0.25:alpha=1[o%d];[%s][o%d]overlay=0:0:enable='between(t,%.3f,%.3f)'[x%d];" % (k + 1, max(0, s0), max(0, s1 - 0.25), k, last, k, max(0, s0), s1, k); last = 'x%d' % k
    ai = len(ov) + 1
    fc += '[%s]format=yuv420p[v];[%d:a]adelay=%d|%d,apad=whole_dur=%.3f[a]' % (last, ai, int(V0 * 1000), int(V0 * 1000), body)
    tmp = out + '.tmp.mp4'
    run(['ffmpeg', '-y', '-v', 'error', *ins, '-filter_complex', fc, '-map', '[v]', '-map', '[a]', '-t', '%.3f' % body, *ENC, '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-ac', '2', tmp])
    os.replace(tmp, out); subprocess.run(['rm', '-rf', wd]); print('done', i, '%.1fs' % body, flush=True)
lst = os.path.join(OUT, 'list.txt'); open(lst, 'w').write(''.join("file '%s'\n" % os.path.abspath(p) for p in segs))
print('segments', len(segs))
if len(sys.argv) > 4 and sys.argv[4] == 'final':
    cat = os.path.join(OUT, 'cat.mp4'); run(['ffmpeg', '-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', lst, '-c', 'copy', cat]); T = dur(cat)
    cues = sorted([os.path.join(MUS, d, 'out', f) for d in os.listdir(MUS) for f in os.listdir(os.path.join(MUS, d, 'out')) if f.endswith('.wav')])
    cl = os.path.join(OUT, 'cues.txt'); open(cl, 'w').write(''.join("file '%s'\n" % c for c in cues))
    fin = os.path.join(OUT, 'wisdom-reels-full-motion.mp4')
    run(['ffmpeg', '-y', '-v', 'error', '-i', cat, '-stream_loop', '-1', '-f', 'concat', '-safe', '0', '-i', cl, '-filter_complex',
         '[0:a]asplit=2[v1][v2];[1:a]aresample=48000,aformat=channel_layouts=stereo,atrim=duration=%.3f,volume=0.5,afade=t=out:st=%.3f:d=4[m];[m][v1]sidechaincompress=threshold=0.02:ratio=8:attack=20:release=400[md];[v2][md]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95[a]' % (T, T - 4),
         '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', fin])
    print('final', fin, '%.1f min' % (T / 60))
