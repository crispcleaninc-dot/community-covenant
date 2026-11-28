"""Cinematic vertical series videos (Nov 28 2026), built to the quality-over-quantity standard.
Per reel: photorealistic pictures with slow camera moves and crossfades, a hook title, the founder's voice,
word-group captions timed to her voice, the KJV verse called out, a film-score bed ducked under the voice,
the AI-dramatization label, and a closing card that credits the source message and points to the app.
Usage: python3 tools/make_series_cine.py "<Topic>" IMGDIR OUTDIR "<credit line>" [music_dir]"""
import json, os, sys, subprocess, re, textwrap
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = os.path.join(os.path.dirname(__file__), '..')
TOPIC, IMG, OUT, CREDIT = sys.argv[1:5]
MUS = sys.argv[5] if len(sys.argv) > 5 else '/home/claude/mus'
os.makedirs(OUT, exist_ok=True)
D = json.load(open(os.path.join(os.path.dirname(__file__), 'share_data.json')))
GF = '/usr/share/fonts/truetype/google-fonts/'
SER, SERI, SANS, SANSL = GF + 'Lora-Variable.ttf', GF + 'Lora-Italic-Variable.ttf', GF + 'Poppins-Bold.ttf', GF + 'Poppins-Light.ttf'
GOLD, CREAM = (241, 217, 153), (250, 245, 235)
W, H, FPS = 1080, 1920, 30
def F(p, s): return ImageFont.truetype(p, s)
def dur(p): return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p]).decode().strip())
def run(c): subprocess.run(c, check=True)

def wrapf(d, text, f, width):
    words, lines, cur = text.split(), [], ''
    for w in words:
        t = (cur + ' ' + w).strip()
        if d.textlength(t, font=f) <= width: cur = t
        else: lines.append(cur); cur = w
    if cur: lines.append(cur)
    return lines

def text_png(path, lines_spec, box_y, shade=True):
    """lines_spec: list of (text, fontpath, size, color, gap). Draws centered text with soft shadow on a transparent 1080x1920."""
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im); y = box_y; drawn = []
    for text, fp, size, col, gap in lines_spec:
        f = F(fp, size)
        for l in wrapf(d, text, f, W - 150):
            w = d.textlength(l, font=f); drawn.append((l, f, col, (W - w) / 2, y)); y += int(size * gap)
    if shade == 'box' and drawn:
        x0 = min(x for _, _, _, x, _ in drawn) - 34; x1 = max(x + d.textlength(l, font=f) for l, f, _, x, _ in drawn) + 34
        y0 = drawn[0][4] - 22; y1 = drawn[-1][4] + int(drawn[-1][1].size * 1.32) + 14
        bx = Image.new('RGBA', (W, H), (0, 0, 0, 0)); ImageDraw.Draw(bx).rounded_rectangle([x0, y0, x1, y1], radius=28, fill=(18, 10, 32, 175))
        im = Image.alpha_composite(im, bx); d = ImageDraw.Draw(im)
    if shade and drawn:
        sh = Image.new('RGBA', (W, H), (0, 0, 0, 0)); sd = ImageDraw.Draw(sh)
        for l, f, col, x, yy in drawn: sd.text((x, yy), l, font=f, fill=(0, 0, 0, 230))
        sh = sh.filter(ImageFilter.GaussianBlur(9)); im = Image.alpha_composite(im, sh); im = Image.alpha_composite(im, sh)
        d = ImageDraw.Draw(im)
    for l, f, col, x, yy in drawn:
        d.text((x, yy), l, font=f, fill=col + (255,), stroke_width=2, stroke_fill=(0, 0, 0, 200))
    im.save(path)

def spoken(r):
    r = {k: (v.replace('LORD', 'Lord') if isinstance(v, str) else v) for k, v in r.items()}  # her rule: Lord, not LORD
    return [('hook', r['hook']), ('thought', r['thought']), ('verse', r['verse']), ('ref', r['ref'].replace(':', ', verse ', 1)), ('think', 'Think on this. ' + r['think'])]

reels = [r for r in D['reels'] if r['topic'] == TOPIC]; TOT = len(reels)
cues = sorted([os.path.join(MUS, d, 'out', f) for d in os.listdir(MUS) for f in os.listdir(os.path.join(MUS, d, 'out')) if f.endswith('.wav')]) if os.path.isdir(MUS) else []
ONLY = [int(x) for x in os.environ.get('ONLY', '').split(',') if x]  # optional: re-render only these parts
for n, r in enumerate(reels, 1):
    if ONLY and n not in ONLY: continue
    i = r['i']; a = os.path.join(ROOT, 'assets', 'reels-founder', '%d.mp3' % i)
    pics = [os.path.join(IMG, '%d_%d.webp' % (i, k)) for k in (0, 1)]
    pics = [p for p in pics if os.path.exists(p)]
    if not os.path.exists(a) or not pics: print('skip', i, 'voice' if not os.path.exists(a) else 'pictures'); continue
    wd = os.path.join(OUT, 'w%d' % i); os.makedirs(wd, exist_ok=True)
    # voice: trimmed and leveled
    vw = os.path.join(wd, 'v.wav')
    run(['ffmpeg', '-y', '-v', 'error', '-i', a, '-af', 'silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,highpass=f=70,loudnorm=I=-16:TP=-1.5', '-ar', '48000', '-ac', '1', vw])
    vd = dur(vw); V0 = 1.6; body = V0 + vd + 0.8; END = 5.0; total = body + END
    # background: FULL MOTION when moving clips exist (IMG/<i>_v0..5.mp4); otherwise moving opener + slow-moving pictures
    clips = []
    vids = [os.path.join(IMG, '%d_v%d.mp4' % (i, k)) for k in range(6)]; vids = [v for v in vids if os.path.exists(v)]
    if len(vids) >= 3:
        raw = sum(dur(v) for v in vids); need = body + (len(vids) - 1) * 0.6
        slow = max(1.0, min(1.6, need / raw))
        for k, v in enumerate(vids):
            out = os.path.join(wd, 'v%d.mp4' % k); dd = dur(v) * slow
            run(['ffmpeg', '-y', '-v', 'error', '-i', v, '-vf', "setpts=PTS*%.3f,minterpolate=fps=%d:mi_mode=blend,scale=%d:%d:force_original_aspect_ratio=increase:flags=lanczos,crop=%d:%d,unsharp=5:5:0.6,eq=contrast=1.04:saturation=1.06,vignette=PI/5,setsar=1" % (slow, FPS, W, H, W, H),
                 '-an', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', out])
            clips.append((out, dd))
        tot = sum(d for _, d in clips) - (len(clips) - 1) * 0.6
        k = 0
        while tot < body + 0.5:  # loop clips (reversed for a natural back-and-forth) until the voice is covered
            src, dd = clips[k % len(vids)]; rv = os.path.join(wd, 'r%d.mp4' % k)
            run(['ffmpeg', '-y', '-v', 'error', '-i', src, '-vf', 'reverse', '-an', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', rv])
            clips.append((rv, dd)); tot += dd - 0.6; k += 1
        XF = 0.6
    else:
      XF = 1.0
      mv = os.path.join(IMG, '%d_m.mp4' % i); md = 0.0
      if os.path.exists(mv):
        md = min(5.2, body * 0.3); out = os.path.join(wd, 'mv.mp4')
        try:
            run(['ffmpeg', '-y', '-v', 'error', '-i', mv, '-vf', "setpts=PTS*%.3f,minterpolate=fps=%d:mi_mode=blend,scale=%d:%d:force_original_aspect_ratio=increase:flags=lanczos,crop=%d:%d,unsharp=5:5:0.6,eq=contrast=1.04:saturation=1.06,vignette=PI/5,setsar=1" % (md / max(0.5, dur(mv)), FPS, W, H, W, H),
                 '-t', '%.3f' % md, '-an', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', out])
            clips.append((out, md))
        except Exception: md = 0.0
      rest = body - md + (1 if md else 0); each = (rest + (len(pics) - 1)) / len(pics)
      for k, p in enumerate(pics):
        dd = each
        src = os.path.join(wd, 'p%d.png' % k); Image.open(p).convert('RGB').resize((W, H), Image.LANCZOS).save(src)
        fr = int(dd * FPS)
        z = "min(1.0+0.12*on/%d,1.12)" % fr if k == 0 else "max(1.12-0.12*on/%d,1.0)" % fr
        x = "iw/2-(iw/zoom/2)" if k == 0 else "(iw-iw/zoom)*on/%d" % fr
        out = os.path.join(wd, 'bg%d.mp4' % k)
        run(['ffmpeg', '-y', '-v', 'error', '-loop', '1', '-i', src, '-vf',
             "scale=2160:3840,zoompan=z='%s':x='%s':y='ih/2-(ih/zoom/2)':d=%d:s=%dx%d:fps=%d,eq=contrast=1.04:saturation=1.06,vignette=PI/5,setsar=1" % (z, x, fr, W, H, FPS),
             '-t', '%.3f' % dd, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', out])
        clips.append((out, dd))
    bg = os.path.join(wd, 'bg.mp4')
    if len(clips) > 1:
        ins0 = sum([['-i', c] for c, _ in clips], []); fc0 = ''; last0 = '0:v'; off = 0.0
        for k in range(1, len(clips)):
            off += clips[k - 1][1] - XF
            fc0 += '[%s][%d:v]xfade=transition=fade:duration=%.2f:offset=%.3f[y%d];' % (last0, k, XF, off, k); last0 = 'y%d' % k
        run(['ffmpeg', '-y', '-v', 'error', *ins0, '-filter_complex', fc0 + '[%s]format=yuv420p,setsar=1[v]' % last0, '-map', '[v]', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', bg])
    else: os.replace(clips[0][0], bg)
    # overlays: top label, hook title, timed captions, verse reference, end card
    ov = []
    text_png(os.path.join(wd, 'lab.png'), [(TOPIC.upper() + '  ·  PART %d OF %d' % (n, TOT), SANS, 34, GOLD, 1.3), ('Dramatization · AI-made images and voice', SANSL, 24, CREAM, 1.3)], 120)
    ov.append(('lab.png', 0, body))
    text_png(os.path.join(wd, 'hook.png'), [(r['hook'], SER, 96, CREAM, 1.15)], 760)
    parts = spoken(r); chars = sum(len(t) for _, t in parts); t = V0; cap = 0
    for kind, txt in parts:
        pd = vd * len(txt) / chars
        if kind == 'hook':
            ov.append(('hook.png', 0.25, t + pd + 0.2)); t += pd; continue
        if kind == 'ref':
            text_png(os.path.join(wd, 'ref.png'), [(r['ref'] + ' (KJV)', SANS, 52, GOLD, 1.3)], 1160, shade='box')
            ov.append(('ref.png', t - 0.2, t + pd + 1.2)); t += pd; continue
        words = txt.split(); per = 6 if kind != 'verse' else 7
        groups = [' '.join(words[k:k + per]) for k in range(0, len(words), per)]
        gl = sum(len(g) for g in groups)
        for g in groups:
            gd = pd * len(g) / gl; cap += 1; name = 'c%d.png' % cap
            if kind == 'verse': spec = [('“' + g + '”' if g is groups[0] else g, SERI, 60, GOLD, 1.25)]
            elif kind == 'think': spec = [(g, SANS, 64, GOLD, 1.22)]
            else: spec = [(g, SANS, 72, CREAM, 1.2)]
            text_png(os.path.join(wd, name), spec, 1320, shade='box'); ov.append((name, t, t + gd)); t += gd
    # end card (full frame)
    pe = os.path.join(wd, 'p%d.png' % (len(pics) - 1))
    if not os.path.exists(pe): Image.open(pics[-1]).convert('RGB').resize((W, H), Image.LANCZOS).save(pe)
    e = Image.open(pe).convert('RGB').filter(ImageFilter.GaussianBlur(18))
    e = Image.blend(e, Image.new('RGB', (W, H), (30, 22, 48)), 0.55); e.save(os.path.join(wd, 'endbg.png'))
    text_png(os.path.join(wd, 'end.png'), [('Watch the full message', SER, 78, CREAM, 1.2), (CREDIT, SANS, 42, GOLD, 1.45), (' ', SANS, 30, CREAM, 1.0),
              ('More Wisdom Reels in the Community Covenant app', SANS, 40, CREAM, 1.35), ('covenant.crispusmundo.com', SANS, 46, GOLD, 1.4), (' ', SANS, 30, CREAM, 1.0),
              (('Follow for Part %d' % (n + 1)) if n < TOT else 'Follow for the next series', SANS, 44, CREAM, 1.3)], 640, shade=False)
    # music bed (rotating cue), ducked under the voice
    mus = os.path.join(wd, 'mus.wav')
    if cues:
        run(['ffmpeg', '-y', '-v', 'error', '-stream_loop', '-1', '-i', cues[(n - 1) % len(cues)], '-t', '%.3f' % total,
             '-af', 'aresample=48000,aformat=channel_layouts=mono,afade=t=in:d=1.5,afade=t=out:st=%.3f:d=2.5' % (total - 2.5), mus])
    else:
        run(['ffmpeg', '-y', '-v', 'error', '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=mono', '-t', '%.3f' % total, mus])
    mix = os.path.join(wd, 'mix.wav')
    run(['ffmpeg', '-y', '-v', 'error', '-i', vw, '-i', mus, '-filter_complex',
         '[0:a]adelay=%d,apad=whole_dur=%.3f,asplit=2[v1][v2];[1:a]volume=0.55[m];[m][v1]sidechaincompress=threshold=0.02:ratio=8:attack=20:release=400[md];[md][v2]amix=inputs=2:duration=longest:normalize=0,alimiter=limit=0.95[a]' % (int(V0 * 1000), total),
         '-map', '[a]', '-ar', '48000', '-ac', '2', mix])
    # compose
    ins = ['-i', bg, '-loop', '1', '-t', '%.3f' % END, '-i', os.path.join(wd, 'endbg.png')]
    for name, _, _ in ov: ins += ['-loop', '1', '-framerate', str(FPS), '-t', '%.3f' % body, '-i', os.path.join(wd, name)]
    ins += ['-i', os.path.join(wd, 'end.png'), '-i', mix]
    fc = '[0:v]trim=duration=%.3f,setpts=PTS-STARTPTS,fps=%d,setsar=1[b0];[1:v]fps=%d,format=yuv420p,setsar=1[e0];' % (body, FPS, FPS)
    last = 'b0'
    for k, (name, s0, s1) in enumerate(ov):
        fc += '[%d:v]format=rgba,fade=t=in:st=%.2f:d=0.25:alpha=1,fade=t=out:st=%.2f:d=0.25:alpha=1[o%d];[%s][o%d]overlay=0:0:enable=\'between(t,%.3f,%.3f)\'[x%d];' % (
            k + 2, max(0, s0), max(0, s1 - 0.25), k, last, k, max(0, s0), s1, k)
        last = 'x%d' % k
    ei = len(ov) + 2
    fc += '[e0][%d:v]overlay=0:0[e1];[%s][e1]concat=n=2:v=1[v]' % (ei, last)
    out = os.path.join(OUT, '%s_part%d.mp4' % (TOPIC.lower().replace(' ', '_'), n)); tmp = out + '.tmp.mp4'
    run(['ffmpeg', '-y', '-v', 'warning', *ins, '-filter_complex', fc, '-map', '[v]', '-map', '%d:a' % (ei + 1),
         '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', '-r', str(FPS), '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart', tmp])
    os.replace(tmp, out); print('done', out, '%.1fs' % total, flush=True)
