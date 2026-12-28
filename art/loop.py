# Cuts a song into a seamless loop:  python art/loop.py song.wav lib/music/run.mp3 [shortest loop in seconds]
# It looks for two moments that sound alike and lie a whole number of beats apart, then blends the seam.
# The file gets MARGIN extra seconds on both sides, because MP3 adds a little silence there. sound.js skips them.
import subprocess, sys, tempfile, os
import numpy as np
from scipy.io import wavfile
from scipy.signal import stft
MARGIN, LEVEL = 0.25, 0.13
src, dst, shortest = sys.argv[1], sys.argv[2], float(sys.argv[3]) if len(sys.argv) > 3 else 40
pcm = os.path.join(tempfile.mkdtemp(), 'a.wav')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', pcm], check=True)
sr, x = wavfile.read(pcm); x = x / 32768
mono, hop = x.mean(1), 441 # frames of 10 ms
_, _, Z = stft(mono, sr, nperseg=4096, noverlap=4096 - hop, boundary=None, padded=False)
freq = np.fft.rfftfreq(4096, 1 / sr); edges = np.geomspace(60, 9000, 49)
bands = np.stack([np.log1p(200 * np.abs(Z[(freq >= a) & (freq < max(b, a + 11))]).mean(0)) for a, b in zip(edges[:-1], edges[1:])])
onset = np.maximum(np.diff(bands, axis=1), 0).sum(0); onset = onset - onset.mean()
ac = np.correlate(onset, onset, 'full')[len(onset) - 1:]
lags = np.arange(27, 100) # 60 to 220 beats per minute
beat = lags[np.argmax(ac[lags] * np.exp(-0.5 * (np.log2(lags / 48) / 0.6) ** 2))]
long = beat * 32; near = np.arange(long - 60, min(long + 60, len(ac))); beat = near[np.argmax(ac[near])] / 32 # more exact over 32 beats
F = bands - bands.mean(1, keepdims=True); F /= np.linalg.norm(F, axis=0) + 1e-9
n, W = F.shape[1], 200 # compare 2 seconds before and after the seam
loud = np.array([np.sqrt((mono[i * hop:(i + 100) * hop] ** 2).mean()) for i in range(0, n, 10)])
last = n - 400 - W # stay away from the ending
found = []
for beats in range(int(np.ceil(shortest * 100 / beat / 16)) * 16, int(last / beat) + 1, 16): # whole groups of four bars
    for off in range(-3, 4):
        L = int(round(beats * beat)) + off
        lo, hi = 100, last - L - W
        if hi <= lo: continue
        sim = (F[:, :n - L] * F[:, L:]).sum(0); s = np.convolve(sim, np.ones(2 * W) / (2 * W), 'valid')
        for a in range(lo + W, hi + W, 4): found.append((s[a - W], a, L, beats))
found.sort(reverse=True)
picked = []
for c in found: # the best places, not too close together
    if all(abs(c[1] - q[1]) > 12 or c[3] != q[3] for q in picked): picked.append(c)
    if len(picked) == 60: break


def blend(A, B, fade): # the end slides into what came before the start
    f = int(fade * sr); p, q = x[B - f:B], x[A - f:A]
    r = np.clip((p * q).sum() / np.sqrt((p ** 2).sum() * (q ** 2).sum() + 1e-12), 0, 1) # how alike the waves are
    u = np.linspace(0, 1, f)[:, None]; g, h = 1 - u, u
    k = 1 / np.sqrt(g * g + h * h + 2 * r * g * h) # keeps the loudness even
    loop = x[A:B].copy(); loop[-f:] = p * g * k + q * h * k
    return loop, r


def spectrum(y):
    _, _, Y = stft(y.mean(1), sr, nperseg=2048, noverlap=2048 - hop, boundary=None, padded=False)
    fr = np.fft.rfftfreq(2048, 1 / sr); e = np.geomspace(60, 12000, 33)
    return np.stack([np.log1p(200 * np.abs(Y[(fr >= a) & (fr < max(b, a + 22))]).mean(0)) for a, b in zip(e[:-1], e[1:])])


def roughness(loop, A, B, fade): # around the join: the distance to the song itself, before (its end) and after (its start)
    k = int(1.2 * sr); y = spectrum(np.concatenate([loop[-k:], loop[:k]]))
    end, start = spectrum(x[B - k:B + k]), spectrum(x[A - k:A + k]); m = min(y.shape[1], end.shape[1], start.shape[1])
    d1, d2 = np.abs(y - end)[:, :m].mean(0), np.abs(y - start)[:, :m].mean(0)
    return float(np.minimum(d1, d2).max() + np.abs(end - start)[:, :m].mean())


best = None
for score, a, L, beats in picked:
    A, B0 = a * hop, (a + L) * hop
    w = sr // 4; ref = mono[A - w:A + w]; shifts = range(-hop * 2, hop * 2 + 1, 2) # line the waves up
    B = B0 + max(shifts, key=lambda d: float(ref @ mono[B0 + d - w:B0 + d + w]))
    for fade in (0.03, 0.12, 0.24, 0.48):
        loop, r = blend(A, B, fade); rough = roughness(loop, A, B, fade)
        if best is None or rough < best[0]: best = (rough, score, A, B, beats, fade, r, loop)
rough, score, A, B, beats, fade, r, loop = best
m = int(MARGIN * sr); out = np.concatenate([loop[-m:], loop, loop[:m]])
out *= min(LEVEL / np.sqrt((loop ** 2).mean()), 0.97 / np.abs(out).max())
wavfile.write(pcm, sr, (out * 32767).astype(np.int16))
os.makedirs(os.path.dirname(dst) or '.', exist_ok=True)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', pcm, '-c:a', 'libmp3lame', '-b:a', '160k', dst], check=True)
jump = np.abs(np.diff(np.r_[loop[-1:, 0], loop[:1, 0]]))[0]
print(f'{os.path.basename(dst)}: {6000 / beat:.1f} bpm, loop {A / sr:.2f}-{B / sr:.2f} s = {(B - A) / sr:.2f} s ({beats} beats), likeness {score:.3f}, waves alike {r:.2f}, blend {fade} s, roughness {rough:.3f}, step at the seam {jump:.4f}, level {np.sqrt((loop ** 2).mean()):.3f}, peak {np.abs(out).max():.2f}, {os.path.getsize(dst) // 1024} KB')
