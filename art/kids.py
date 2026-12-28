# Models the girl and the boy in Blender and writes lib/models/kids/*.glb.
#   blender.exe -b --factory-startup -P art/kids.py -- [folder for preview pictures]
# Every body part is its own rigid piece, centred on the joint it turns around, so the
# game can hang it on the skeleton of the Kenney model and reuse all of its moves.
# The lower arms are separate pieces too: the game bends them at the elbow.
import bpy, math, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE); sys.dont_write_bytecode = True
from kit import *

PREVIEW = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else None
JOINT = {'leg': (0.0836, 0.17625, -0.02875), 'torso': (0, 0.17625, -0.02875),
         'arm': (0.0999, 0.28775, -0.01725), 'head': (0, 0.34325, -0.00236)}
ELBOW = (0.222, 0.288, -0.016)
INK, IRIS, WHITE, MOUTH, TONGUE = '#35233f', '#8a4a34', '#ffffff', '#7a2f4a', '#ff8fa3'
flip = lambda j: (-j[0], j[1], j[2])

# ---------------------------------------------------------------- the head
HC, HR, HP = np.array([0, 0.503, 0.0]), np.array([0.166, 0.158, 0.155]), 2.7


def head_radius(d): return 1 / np.sum(np.abs(d / HR) ** HP, axis=1) ** (1 / HP)


def cheeky(v): # rounder cheeks low down, a little narrower on top
    y = (v[:, 1] - HC[1]) / HR[1]
    v = v.copy(); v[:, 0] *= 1 + 0.045 * np.exp(-((y + 0.4) / 0.4) ** 2) - 0.03 * step(0.2, 1, y)
    return v


def on_face(x, y, lift=0.0):
    """The point of the face at x, y, moved outwards a little."""
    x, y = np.asarray(x, float), np.asarray(y, float)
    q = 1 - np.abs(x / HR[0] / 1.03) ** HP - np.abs((y - HC[1]) / HR[1]) ** HP
    return np.stack([x, y, HC[2] + HR[2] * np.maximum(q, 0) ** (1 / HP) + lift], -1)


def patch(piece, color, at, size, lift, half=False, n=20):
    """A flat round shape (or the lower half of one) lying on the face."""
    v, f = [on_face(*at, lift)], []
    rings = 5
    for r in range(1, rings + 1):
        for k in range(n):
            a = 2 * math.pi * k / n
            x, y = math.cos(a) * r / rings, math.sin(a) * r / rings
            if half and y > 0: y *= 0.12
            v.append(on_face(at[0] + x * size[0], at[1] + y * size[1], lift * (1 - 0.8 * (r == rings))))
    for k in range(n):
        l = (k + 1) % n
        f.append((0, 1 + k, 1 + l))
        for r in range(rings - 1):
            a, b = 1 + r * n, 1 + (r + 1) * n
            f.append((a + k, b + k, b + l, a + l))
    return piece.add(v, f, color)


def face_line(piece, color, pts, r, lift=0.001):
    path = [on_face(x, y, lift) for x, y in pts]
    return sweep(piece, color, path, [r * 0.45, r, r, r, r * 0.45], sides=8, steps=14)


def girl_hair(head, c):
    d, f = cube_sphere(34)
    R = head_radius(d)
    x, y, z = (HC + d * R[:, None]).T
    fringe = 0.566 - 0.026 * np.abs(np.sin(math.pi * (x - 0.035) / 0.078)) - 0.10 * np.maximum(np.abs(x) - 0.11, 0)
    side = 0.052 - z + 0.02 * np.sin((y - 0.4) * 30)
    hem = y - (0.398 + 0.012 * np.abs(np.sin(x * 32)) + 0.06 * step(-0.05, 0.05, z))
    inside = np.minimum(np.maximum(y - fringe, side), hem)
    s = step(-0.005, 0.011, inside)
    ax = np.abs(x)
    angle = np.arctan2(y - TAIL[1], z - TAIL[2])
    near = np.hypot(y - TAIL[1], z - TAIL[2])
    strands = np.cos(angle * 11) * 0.015 * step(0.02, 0.07, near) * step(0.03, 0.09, ax)
    strands += np.cos((x - 0.035) * 2 * math.pi / 0.026) * 0.007 * step(0.09, 0.12, z) * (y > 0.5)
    parting = 0.016 * np.exp(-(x / 0.007) ** 2) * step(0.10, 0.02, z)
    crown = 0.075 * step(0.03, 0.16, y - HC[1]) * np.exp(-(x / 0.10) ** 2 - ((z + 0.02) / 0.12) ** 2) # rounder on top
    k = 0.95 + s * (0.135 + strands - parting + crown)
    shine = np.exp(-((y - 0.615) / 0.018) ** 2) * 0.75 + strands * 14
    tone = np.clip(0.18 + shine, 0, 1)[:, None]
    head.add(cheeky(HC + d * (R * k)[:, None]), f, rgb(c['hair']) * (1 - tone) + rgb(c['shine']) * tone)


def toward(a, b, t): # from direction a to direction b, along the round of the head
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b)
    w = math.acos(np.clip(a @ b, -1, 1)); t = np.asarray(t)[:, None]
    return (np.sin((1 - t) * w) * a + np.sin(t * w) * b) / math.sin(w)


def on_hair(d, k): return cheeky(HC + d * (head_radius(d) * k)[:, None])


def girl_locks(head, c): # combed from the parting to the ponytails, and a fringe
    def k(d):
        x, y, z = (HC + d * head_radius(d)[:, None]).T
        return 1.092 + 0.075 * step(0.03, 0.16, y - HC[1]) * np.exp(-(x / 0.10) ** 2 - ((z + 0.02) / 0.12) ** 2)
    n = 13
    for sx in (-1, 1):
        end = (TAIL - HC) * [sx, 1, 1]
        for i in range(n):
            a = math.radians(52 + 152 * i / (n - 1))
            d = toward(np.array([sx * 0.012, math.sin(a), math.cos(a)]), end, np.linspace(0, 0.93, 16))
            lock(head, on_hair(d, k(d)), HC, [0.0215, 0.0215, 0.018, 0.012, 0.007], 0.0075 + 0.002 * (i % 2), c['hair'], c['shine'], 0.30 + 0.07 * (i % 3))
    for x0, x1, w in ((-0.030, -0.084, 0.031), (0.012, -0.004, 0.031), (0.040, 0.076, 0.031), (-0.052, -0.124, 0.020), (0.066, 0.120, 0.020), (-0.008, -0.044, 0.017), (0.028, 0.036, 0.017)):
        d = toward(np.array([x0, 0.125, 0.070]), on_face(x1, 0.546 if w > 0.03 else 0.556) - HC, np.linspace(0, 1, 14))
        lock(head, on_hair(d, 1.090 - 0.02 * np.linspace(0, 1, 14) ** 3), HC, [w * 0.5, w, w * 0.95, w * 0.6, 0.002], 0.010, c['hair'], c['shine'], 0.45)
    # a starfish clip in the fringe
    d = np.array([[0.098, 0.090, 0.112]]); d = d / np.linalg.norm(d)
    slab(head, c['button'], star_outline(0.024), 0.010, on_hair(d, np.array([1.17]))[0], (-0.55, 0.70, 0.2))


def boy_locks(head, c): # short layered locks, longer on top
    k = lambda d: 1.045 + 0.085 * step(0.05, 0.10, d[:, 1] * head_radius(d))
    dirs = lambda el, az: np.stack([np.cos(el) * np.sin(az), np.sin(el), -np.cos(el) * np.cos(az)], -1) # az 0 = the back
    rnd = np.random.default_rng(4)
    for el, drop, count, reach, w, thick in ((-13, 21, 14, 94, 0.015, 0.006), (-2, 22, 13, 98, 0.017, 0.006), (14, 25, 13, 98, 0.020, 0.008), (31, 27, 13, 102, 0.023, 0.010), (50, 28, 15, 180, 0.026, 0.013), (68, 28, 9, 180, 0.028, 0.014)):
        for i in range(count):
            az = -reach + 2 * reach * (i + (0.5 if reach == 180 else 0)) / (count if reach == 180 else count - 1) + rnd.uniform(-3, 3)
            t = np.linspace(0, 1, 11)
            d = dirs(np.radians(el - drop * t), np.radians(az + 9 * t * (1 if az < 0 else -1) + rnd.uniform(-4, 4) * t))
            lock(head, on_hair(d, k(d) + 0.07 * thick / 0.014 * t ** 2), HC, [w * 0.6, w, w * 0.9, w * 0.5, 0.0015], thick, c['hair'], c['shine'], 0.35)


def boy_hair(head, c): # short at the sides, a thick tousled top swept to one side
    d, f = cube_sphere(34)
    R = head_radius(d)
    x, y, z = (HC + d * R[:, None]).T
    ax = np.abs(x)
    saw = np.abs(((x * 0.9 + 0.33) / 0.062) % 1 - 0.45) # pointed locks
    fringe = 0.592 - 0.040 * (1 - saw / 0.55) - 0.12 * np.maximum(ax - 0.12, 0)
    side = np.maximum(0.040 - z, 0) + np.minimum(0.040 - z, 0)
    hem = y - (0.425 + 0.045 * step(-0.06, 0.02, z))
    s = step(-0.004, 0.010, np.minimum(np.maximum(y - fringe, side), hem))
    top = step(0.05, 0.10, y - HC[1])
    strands = np.cos((x + 0.35 * z) * 2 * math.pi / 0.040) * 0.020 * top + np.cos(ax * 90 + y * 60) * 0.004 * (1 - top)
    k = 0.95 + s * (0.085 + 0.085 * top + strands)
    tone = np.clip(0.12 + np.exp(-((y - 0.630) / 0.02) ** 2) * 0.7 + strands * 12 * top, 0, 1)[:, None]
    head.add(cheeky(HC + d * (R * k)[:, None]), f, rgb(c['hair']) * (1 - tone) + rgb(c['shine']) * tone)
    for px, pz, h, lean in ((-0.09, 0.075, 0.036, 0.5), (-0.03, 0.095, 0.046, 0.6), (0.035, 0.09, 0.044, 0.6), (0.09, 0.065, 0.034, 0.7), (0.0, 0.03, 0.036, 0.5), (-0.06, -0.03, 0.028, 0.4), (0.06, -0.03, 0.030, 0.5)):
        base = np.array([px, 0.655 - abs(px) * 0.15, pz])
        sweep(head, c['hair'], [base - [0.02, 0.02, 0.01], base + [0.006, h * 0.6, 0.004], base + [lean * h, h, 0.012], base + [lean * h * 1.9, h * 0.8, 0.018]],
              [0.030, 0.030, 0.019, 0.002], sides=12, steps=12)


def make_head(c):
    head = Piece(); skin = c['skin']
    d, f = cube_sphere(16)
    head.add(cheeky(HC + d * head_radius(d)[:, None]), f, skin)
    c['cut'](head, c); c['locks'](head, c)
    for x, y in c['freckles']:
        for sx in (-1, 1): patch(head, c['nose'], (sx * x, y), (0.0032, 0.0028), 0.0024, n=8)
    for sx in (-1, 1):
        blob(head, skin, (sx * 0.172, 0.474, 0.022), (0.021, 0.032, 0.021), n=8)
        blob(head, c['blush'], (sx * 0.186, 0.473, 0.030), (0.010, 0.019, 0.013), n=6)
        patch(head, c['blush'], (sx * 0.104, 0.424), (0.024, 0.016), 0.0016)
        face_line(head, c['hair'], [(sx * 0.044, 0.519), (sx * 0.066, 0.528), (sx * 0.089, 0.520)], c['brow'])
    blob(head, c['nose'], on_face(0, 0.446, 0.001), (0.0105, 0.0075, 0.007), n=6)
    patch(head, MOUTH, (0, 0.424), (0.030, 0.030), 0.0014, half=True)
    face_line(head, c['nose'], [(-0.010, 0.3885), (0, 0.3870), (0.010, 0.3885)], 0.0022)
    patch(head, TONGUE, (0, 0.4035), (0.0165, 0.0075), 0.0026)
    patch(head, WHITE, (0, 0.4215), (0.021, 0.0042), 0.0026)
    return head


def eye(sx, lashes, c_iris=IRIS):
    e = Piece(); at = on_face(sx * 0.066, 0.473, -0.001)
    d, f = cube_sphere(26)
    v = d * [0.0245, 0.033, 0.0085]
    far = np.hypot(d[:, 0], d[:, 1] + 0.05)
    tone = (step(0.40, 0.50, far) * step(0.93, 0.80, far) * (0.30 + 0.70 * step(0.45, -0.75, d[:, 1])) * (0.88 + 0.12 * np.cos(np.arctan2(d[:, 1], d[:, 0]) * 16)))[:, None]
    e.add(turn(v, sx) + at, f, rgb(INK) * (1 - tone) + rgb(c_iris) * tone)
    lid = [np.array([[0.0262 * math.cos(a), 0.0345 * math.sin(a), 0.0035]]) for a in np.radians(np.linspace(22, 158, 9))]
    sweep(e, INK, [turn(p, sx)[0] + at for p in lid], [0.0010, 0.0030, 0.0034, 0.0030, 0.0010], sides=8, steps=16)
    for x, y, z, w, h in ((0.0075, 0.013, 0.0066, 0.0088, 0.0105), (-0.009, -0.013, 0.0066, 0.0045, 0.0052)):
        blob(e, WHITE, turn(np.array([[x, y, z]]), sx)[0] + at, (w, h, 0.0028), n=6)
    for y, up in ((0.017, 0.012), (0.006, 0.007)) if lashes else ():
        pts = [np.array([[sx * a, b, c]]) for a, b, c in ((0.018, y, 0.003), (0.028, y + up * 0.5, 0.002), (0.036, y + up, -0.001))]
        sweep(e, INK, [turn(p, sx)[0] + at for p in pts], [0.0036, 0.003, 0.0012], sides=8, steps=8)
    return e, at


def turn(v, sx): # follow the curve of the face
    a = sx * 0.13
    return v @ np.array([[math.cos(a), 0, -math.sin(a)], [0, 1, 0], [math.sin(a), 0, math.cos(a)]])


TAIL = np.array([0.150, 0.575, -0.050])
def tail(c):
    t = Piece()
    a = math.radians(-62) # the band sits square to the hair as it leaves the head
    tilt = np.array([[math.cos(a), -math.sin(a), 0], [math.sin(a), math.cos(a), 0], [0, 0, 1]])
    p = Piece()
    b = np.array([0.166, 0.580, -0.050])
    sweep(p, c['hair'], [b, b + [0.045, 0.016, -0.004], b + [0.083, -0.045, -0.008], b + [0.078, -0.120, -0.006], b + [0.050, -0.178, 0.006]],
          [0.024, 0.044, 0.058, 0.060, 0.050, 0.028, 0.004], sides=28, lobes=7, depth=0.075, steps=24)
    sweep(p, c['hair'], [b + [0.01, 0, 0], b + [0.060, -0.010, 0.016], b + [0.092, -0.080, 0.024], b + [0.100, -0.150, 0.020]],
          [0.015, 0.032, 0.036, 0.022, 0.003], sides=16, lobes=4, depth=0.08, steps=18)
    for v, f0 in ((np.concatenate(p.v), p.f),):
        tone = np.clip(0.18 + 0.8 * np.exp(-((v[:, 1] - 0.545) / 0.022) ** 2), 0, 1)[:, None]
        t.add(v, f0, rgb(c['hair']) * (1 - tone) + rgb(c['shine']) * tone)
    mid = np.array([b + [0.045, 0.016, -0.004], b + [0.083, -0.045, -0.008], b + [0.078, -0.120, -0.006], b + [0.050, -0.178, 0.006]])
    for i in range(9): # locks around the outside, with loose tips
        a = 2 * math.pi * i / 9; o = np.array([math.cos(a), 0.25 * math.sin(a), math.sin(a)])
        pts = [b + [0.012, 0, 0] + o * [0.004, 0.02, 0.018], mid[0] + o * [0.020, 0.034, 0.046], mid[1] + o * [0.052, 0, 0.052], mid[2] + o * [0.046, 0, 0.045], mid[3] + o * [0.020, 0, 0.022] + [0, -0.012 * (i % 3), 0]]
        g = Piece(); sweep(g, c['hair'], pts, [0.008, 0.017, 0.021, 0.016, 0.0015], sides=10, steps=18, lobes=3, depth=0.10)
        gv = g.v[0]; tone = np.clip(0.10 + 0.75 * np.exp(-((gv[:, 1] - 0.548 - 0.008 * (i % 3)) / 0.020) ** 2), 0, 1)[:, None]
        t.add(gv, g.f, (rgb(c['hair']) * (1 - tone) + rgb(c['shine']) * tone) * (0.86 + 0.14 * (i % 2)))
    for s in (-1, 1): # a ribbon bow behind the band
        blob(t, c['shoe'], b + [0.016 + s * 0.006, 0.026 + s * 0.030, -0.058], (0.018, 0.032, 0.012), 2.3, 10, lambda v, s=s: v * np.c_[0.45 + 0.75 * step(-0.032, 0.032, s * v[:, 1]), np.ones(len(v)), np.ones(len(v))])
        sweep(t, c['shoe'], [b + [0.016, 0.026, -0.060], b + [0.030 + s * 0.012, 0.004, -0.068], b + [0.034 + s * 0.024, -0.034, -0.070]], [0.004, 0.0085, 0.0100], sides=8, steps=8, flat=0.5)
    blob(t, c['button'], b + [0.016, 0.026, -0.064], (0.012, 0.012, 0.010), n=8)
    ring(t, c['button'], b + [0.012, 0.004, 0], 0.030, 0.030, 0.0135, tilt, n=48, lumps=8)
    return t, b


# ---------------------------------------------------------------- the body
def taper(lo, hi, h): # sizes at the bottom and the top
    def go(v):
        k = lo + (hi - lo) * step(-h, h, v[:, 1])
        return v * np.c_[k, np.ones(len(v)), k]
    return go


def flank(at, size, p, x, y, z=1, k=1.0, lift=0.0006): # the front (z=1) or back (z=-1) of a blob at x, y
    q = 1 - abs((x - at[0]) / size[0] / k) ** p - abs((y - at[1]) / size[1]) ** p
    return np.array([x, y, at[2] + z * (size[2] * k * max(q, 0) ** (1 / p) + lift)])


def ball_line(at, size, p, dirs, lift=0.0005): # a line over a blob, given as directions
    d = np.array(dirs, float)
    return d / (np.sum(np.abs(d) ** p, axis=1) ** (1 / p))[:, None] * (np.array(size) + lift) + at


def outline(w, h, n=32, p=4.0): # a rounded rectangle
    a = np.linspace(0, 2 * math.pi, n + 1); s = (np.abs(np.cos(a)) ** p + np.abs(np.sin(a)) ** p) ** (-1 / p)
    return np.c_[np.cos(a) * s * w, np.sin(a) * s * h]


def denim_details(torso, c):
    seam = c['seam']
    bib, back, hips = ((0, 0.283, 0.056), (0.058, 0.040, 0.021)), ((0, 0.268, -0.100), (0.050, 0.030, 0.014)), ((0, 0.212, -0.020), (0.123, 0.062, 0.103))
    k = lambda y: 1.0 - 0.05 * step(-0.06, 0.06, y - 0.212)
    stitches(torso, seam, [flank(*bib, 4, x, 0.283 + y) for x, y in outline(0.047, 0.031)])
    stitches(torso, seam, [flank((0, 0.274, 0.075), (0.030, 0.019, 0.007), 4, x, 0.274 + y) for x, y in outline(0.0245, 0.0145)], gap=0.007)
    stitches(torso, seam, [flank(*back, 4, x, 0.268 + y, -1) for x, y in outline(0.041, 0.023)])
    for sx in (-1, 1):
        stitches(torso, seam, [flank(*hips, 3, sx * 0.0045, y, 1, k(y)) for y in np.linspace(0.236, 0.168, 8)])
        stitches(torso, seam, [flank(*hips, 3, sx * x, y, 1, k(y)) for x, y in ((0.048, 0.240), (0.052, 0.224), (0.066, 0.210), (0.088, 0.204), (0.104, 0.203))]) # side pocket
        # back pockets with a button and a seam
        at = flank(*hips, 3, sx * 0.050, 0.212, -1, k(0.212), 0.0); size = (0.031, 0.026, 0.0065)
        blob(torso, c['dark'], at, size, 4.0, 12)
        stitches(torso, seam, [flank(at, size, 4, at[0] + x, at[1] + y, -1) for x, y in outline(0.0255, 0.0205)], gap=0.007)
        blob(torso, c['button'], at + [0, 0.010, -0.0070], (0.0050, 0.0050, 0.0030), n=6)
        # belt loops, buckles and side buttons
        for x, z in ((0.056, 1), (0.030, -1), (0.086, -1)):
            w = (1 - (x / 0.113) ** 2.9) ** (1 / 2.9) * 0.094 + 0.0095
            blob(torso, c['trousers'], (sx * x, 0.250, -0.019 + z * w), (0.0060, 0.0140, 0.0036), 4.0, 6)
        ring(torso, '#fff1c2', (sx * 0.046, 0.306, 0.0845), 0.0135, 0.0135, 0.0022, np.array([[1, 0, 0], [0, 0, 1], [0, 1, 0]]), n=20)
        for y in (0.222, 0.238): blob(torso, c['button'], (sx * (0.1215 if y < 0.23 else 0.1195), y, -0.020), (0.0035, 0.0048, 0.0048), n=6)
        # a round collar
        sweep(torso, c['trim'], [(sx * 0.006, 0.333, 0.060), (sx * 0.030, 0.331, 0.060), (sx * 0.052, 0.337, 0.038), (sx * 0.064, 0.342, 0.004)], [0.007, 0.0155, 0.0150, 0.006], sides=12, steps=14, flat=0.55)


def dungarees(c):
    torso = Piece()
    blob(torso, c['shirt'], (0, 0.268, -0.018), (0.108, 0.088, 0.088), 3.0, 16, taper(1.06, 0.86, 0.088))
    ring(torso, c['trim'], (0, 0.342, -0.014), 0.060, 0.052, 0.010)
    blob(torso, c['trousers'], (0, 0.212, -0.020), (0.123, 0.062, 0.103), 3.0, 16, taper(1.0, 0.95, 0.06)) # trousers
    ring(torso, c['dark'], (0, 0.250, -0.019), 0.113, 0.094, 0.0095, power=2.9, n=40)
    blob(torso, c['trousers'], (0, 0.283, 0.056), (0.058, 0.040, 0.021), 4.0, 10) # bib
    blob(torso, c['dark'], (0, 0.274, 0.075), (0.030, 0.019, 0.007), 4.0, 8) # pocket
    blob(torso, c['trousers'], (0, 0.268, -0.100), (0.050, 0.030, 0.014), 4.0, 8)


    def strap(sx):
        pts = [(0.046, 0.305, 0.073), (0.060, 0.338, 0.040), (0.062, 0.350, -0.018), (0.050, 0.335, -0.074), (0.030, 0.300, -0.101), (0.018, 0.275, -0.108)]
        sweep(torso, c['trousers'], [(sx * a, b, c) for a, b, c in pts], [0.0125, 0.0125], sides=12, flat=0.75, steps=24)
        blob(torso, c['button'], (sx * 0.046, 0.306, 0.082), (0.0115, 0.0115, 0.007), n=6)


    strap(1); strap(-1)
    denim_details(torso, c)
    # a small starfish on the pocket
    star = [(0, 0.274, 0.0845)] + [((0.0155 if i % 2 == 0 else 0.0075) * math.sin(i * math.pi / 5), 0.274 + (0.0155 if i % 2 == 0 else 0.0075) * math.cos(i * math.pi / 5), 0.0822) for i in range(10)]
    torso.add(star, [(0, 1 + (i + 1) % 10, 1 + i) for i in range(10)], c['shoe'])
    return torso


def wave_suit(c): # a sea hero: a wave across the chest and a gold star, front and back
    torso = Piece()
    C, S = np.array([0, 0.268, -0.018]), np.array([0.112, 0.090, 0.088])
    shape = taper(1.04, 0.90, 0.088)
    blob(torso, c['shirt'], C, S, 3.0, 56, shape)
    def skin(a, y, lift=0.0006): # the point of the suit at angle a (0 = front) and height y
        k = max(0, 1 - abs((y - C[1]) / S[1]) ** 3) ** (1 / 3)
        x, z = math.sin(a), math.cos(a); r = k / (abs(x) ** 3 + abs(z) ** 3) ** (1 / 3)
        q = shape(np.array([[S[0] * r * x, y - C[1], S[2] * r * z]]))[0] + C
        return q + np.array([x, 0, z]) * lift
    for back in (0, math.pi):
        for low, color, w in ((0.250, c['foam'], 0.0042), (0.241, c['stripe'], 0.0030)): # waves
            sweep(torso, color, [skin(back + u * 1.0, low + 0.0065 * math.sin(u * 9), 0.0006) for u in np.linspace(-1, 1, 41)], [w * 0.5, w, w, w * 0.5], sides=8, steps=80)
        slab(torso, c['stripe'], star_outline(0.034), 0.010, skin(back, 0.296, 0.002), (0, back, 0))
    ring(torso, c['stripe'], (0, 0.342, -0.014), 0.060, 0.052, 0.010)
    blob(torso, c['trousers'], (0, 0.196, -0.020), (0.124, 0.050, 0.102), 3.0, 16)
    ring(torso, c['foam'], (0, 0.232, -0.019), 0.116, 0.095, 0.0125, power=2.9, n=40)
    slab(torso, c['stripe'], star_outline(0.019), 0.010, (0, 0.232, 0.090)) # buckle
    for sx in (-1, 1):
        hips = ((0, 0.196, -0.020), (0.124, 0.050, 0.102))
        for z in (1, -1): stitches(torso, c['seam'], [flank(*hips, 3, sx * x, y, z) for x, y in ((0.030, 0.222), (0.050, 0.205), (0.078, 0.192), (0.106, 0.188))])
    return torso


def make_arm(c): # points straight out to the left, as in the skeleton
    arm, fore, sleeve = Piece(), Piece(), c.get('sleeve', c['skin'])
    glove = c.get('glove', c['skin'])
    def gathers(v): # small folds in the puffed sleeve
        a = np.arctan2(v[:, 1], v[:, 2]); k = 1 + 0.035 * np.cos(a * 13) * step(0.0, 0.040, np.abs(v[:, 0]))
        return v * np.c_[np.ones(len(v)), k, k]
    blob(arm, c['shirt'], (0.128, 0.288, -0.017), (0.056, 0.050, 0.052), 2.5, 12 if 'suit' in c else 36, None if 'suit' in c else gathers)
    if 'suit' not in c:
        sweep(arm, c['trim'], [np.array([0.172, 0.288, -0.017]) + [0, 0.041 * math.cos(a), 0.042 * math.sin(a)] for a in np.linspace(0, 2 * math.pi, 28, endpoint=False)], [0.0085, 0.0085], sides=8, closed=True)
    sweep(arm, sleeve, [(0.145, 0.288, -0.017), (0.185, 0.288, -0.016), ELBOW], [0.034, 0.033, 0.032], sides=18, steps=8)
    blob(arm, sleeve, ELBOW, (0.034, 0.034, 0.034), n=12) # the elbow
    e = np.array(ELBOW)
    sweep(fore, sleeve, [e, e + [0.045, 0, 0.001], e + [0.095, 0, 0.002]], [0.032, 0.034, 0.029], sides=18, steps=10)
    blob(fore, glove, e + [0.124, 0, 0.003], (0.043, 0.036, 0.041), 2.4, 12)
    blob(fore, glove, e + [0.106, 0.026, 0.024], (0.017, 0.021, 0.016), n=8) # thumb, on top when the arm is out
    if 'suit' not in c: # a bracelet of beads
        for i in range(14):
            a = 2 * math.pi * i / 14
            blob(fore, (c['shoe'], c['button'], '#6fd3c7', '#ffffff')[i % 4], e + [0.080, 0.0335 * math.cos(a), 0.0015 + 0.0335 * math.sin(a)], (0.0070, 0.0070, 0.0070), n=7)
    if 'suit' in c: # gold cuffs on the gloves
        sweep(fore, c['stripe'], [e + [0.088, 0.0335 * math.cos(a), 0.002 + 0.0335 * math.sin(a)] for a in np.linspace(0, 2 * math.pi, 28, endpoint=False)], [0.0060, 0.0060], sides=8, closed=True)
    return arm, fore


def make_leg(c):
    leg = Piece()
    L = 0.0700 # the legs stand a little closer than the joints
    blob(leg, c['trousers'], (L, 0.148, -0.022), (0.056, 0.056, 0.064), 2.8, 12)
    if 'suit' not in c: ring(leg, c['dark'], (L, 0.106, -0.021), 0.049, 0.056, 0.0115, power=2.4)
    sweep(leg, c['trousers'] if 'suit' in c else c['skin'], [(L, 0.125, -0.022), (L, 0.090, -0.022), (L, 0.055, -0.022)], [0.041, 0.039, 0.037], sides=18, steps=8)
    ring(leg, c['sock'], (L, 0.066, -0.022), 0.035, 0.035, 0.0105, n=72, lumps=18)
    if 'suit' in c: # boot tops with a gold rim
        sweep(leg, c['glove'], [(L, 0.060, -0.022), (L, 0.080, -0.022), (L, 0.100, -0.022)], [0.0405, 0.0415, 0.0420], sides=28, steps=6)
        ring(leg, c['stripe'], (L, 0.100, -0.022), 0.0415, 0.0415, 0.0045)
        for z in (1, -1): stitches(leg, c['seam'], [flank((L, 0.148, -0.022), (0.056, 0.056, 0.064), 2.8, L + x, y, z) for x, y in ((-0.036, 0.128), (0, 0.120), (0.036, 0.128))])
    else:
        ring(leg, c['shoe'], (L, 0.0765, -0.022), 0.0375, 0.0375, 0.0030) # stripe on the sock
        stitches(leg, c['seam'], [(L + 0.0605 * (abs(math.cos(a)) ** 2.4 + abs(math.sin(a)) ** 2.4) ** (-1 / 2.4) * math.cos(a), 0.107, -0.021 + 0.0675 * (abs(math.cos(a)) ** 2.4 + abs(math.sin(a)) ** 2.4) ** (-1 / 2.4) * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 48)])
    def shoe(v): # flat underneath, higher at the heel
        v = v.copy(); toe = step(-0.02, 0.07, v[:, 2]); v[:, 1] *= 1 - 0.25 * toe * (v[:, 1] > 0)
        return v
    blob(leg, c['shoe'], (L + 0.002, 0.038, 0.002), (0.055, 0.034, 0.082), 2.7, 14, shoe)
    blob(leg, WHITE, (L + 0.002, 0.0145, 0.002), (0.059, 0.0145, 0.087), 3.4, 14)
    blob(leg, WHITE, (L + 0.002, 0.036, 0.060), (0.036, 0.021, 0.027), 2.4, 8)
    ring(leg, c['stripe'], (L + 0.002, 0.0165, 0.002), 0.0590, 0.0870, 0.0024, power=3.4, n=64) # a line around the sole
    blob(leg, c['stripe'], (L + 0.002, 0.052, -0.078), (0.013, 0.017, 0.007), 3.0, 8) # heel tab
    slab(leg, c['stripe'], star_outline(0.0125), 0.006, (L + 0.0560, 0.040, -0.014), (0, math.pi / 2, 0)) # star on the outside
    for s in (-1, 1): # laces tied in a bow
        sweep(leg, WHITE, [(L + 0.002, 0.071, 0.004), (L + 0.002 + s * 0.012, 0.081, 0.006), (L + 0.002 + s * 0.022, 0.074, 0.008), (L + 0.002 + s * 0.011, 0.068, 0.007), (L + 0.002, 0.071, 0.004)], [0.0030, 0.0030], sides=7, steps=18)
        for lace in (0.030, 0.014): blob(leg, c['stripe'], (L + 0.002 + s * 0.029, 0.0585, lace), (0.0042, 0.0042, 0.0042), n=5)
    blob(leg, WHITE, (L + 0.002, 0.071, 0.005), (0.0052, 0.0048, 0.0052), n=6)
    for lace in (0.030, 0.014):
        sweep(leg, WHITE, [(L - 0.026, 0.058, lace), (L + 0.002, 0.069 - lace * 0.12, lace), (L + 0.030, 0.058, lace)], [0.0045, 0.0045], sides=8, steps=8)
    return leg


# ---------------------------------------------------------------- the two children
KIDS = {
    'girl': dict(cut=girl_hair, locks=girl_locks, iris='#b8683c', seam='#d9c8ff', stripe='#ffd23f', freckles=((0.082, 0.437), (0.094, 0.443), (0.104, 0.436)), clothes=dungarees, lashes=True, tails=True, brow=0.0042,
        skin='#fbd9bf', blush='#f9a79b', nose='#f3bea0', hair='#a84f2c', shine='#cf7440',
        shirt='#ffd467', trim='#fff3cf', trousers='#8f6fd6', dark='#7457bd', button='#ffd23f', shoe='#ff8a2b', sock='#fff6ea'),
    'boy': dict(cut=boy_hair, locks=boy_locks, iris='#8f5a3c', seam='#1d4596', stripe='#ffc928', freckles=(), clothes=wave_suit, lashes=False, tails=False, brow=0.0056,
        skin='#eeb48c', blush='#f59a86', nose='#e79f79', hair='#2c2333', shine='#5d4d70',
        suit=True, shirt='#e23b3f', sleeve='#2f62c9', foam='#ffffff', glove='#ffffff', trousers='#2f62c9', shoe='#e23b3f', sock='#ffffff'),
}
for name, c in KIDS.items():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    soft, glossy = material('soft', 0.75), material('glossy', 0.25)
    c['clothes'](c).build('part-torso', JOINT['torso'], soft)
    arm, fore = make_arm(c)
    leg = make_leg(c)
    for side in ('left', 'right'):
        piece = (lambda p: p) if side == 'left' else Piece.mirrored
        at = (lambda j: j) if side == 'left' else flip
        piece(leg).build(f'part-leg-{side}', at(JOINT['leg']), soft)
        upper = piece(arm).build(f'part-arm-{side}', at(JOINT['arm']), soft)
        piece(fore).build(f'fore-{side}', at(ELBOW), soft, upper, at(JOINT['arm']))
    head = make_head(c).build('part-head', JOINT['head'], soft)
    if c['tails']:
        t, base = tail(c)
        t.build('tail-left', base, soft, head, JOINT['head'])
        t.mirrored().build('tail-right', flip(base), soft, head, JOINT['head'])
    for sx, side in ((1, 'left'), (-1, 'right')):
        e, at = eye(sx, c['lashes'], c['iris'])
        e.build(f'eye-{side}', at, glossy, head, JOINT['head'])
    save(os.path.join(HERE, '..', 'lib', 'models', 'kids', name + '.glb'))

    if PREVIEW: # stand them up as they stand in the game, with bent elbows
        for side, m in (('left', 1), ('right', -1)):
            bpy.data.objects[f'part-arm-{side}'].rotation_euler = (0, m * 0.75, 0)
            bpy.data.objects[f'fore-{side}'].rotation_euler = (0, 0, -m * 1.1)
        cam = studio(560, 640)
        os.makedirs(PREVIEW, exist_ok=True)
        for view, pos in (('front', (0, -1.75, 0.5)), ('turned', (1.15, -1.3, 0.55)), ('back', (0.35, 1.7, 0.85))):
            shoot(cam, pos, (0, 0, 0.345), os.path.join(PREVIEW, f'{name}-{view}.png'))
