# Models everything on the beach in Blender and writes lib/models/beach.glb.
#   blender.exe -b --factory-startup -P art/beach.py -- [folder for a preview picture]
# Sizes are meters. Obstacles look towards +z (the player). Parts that move are separate pieces:
# "gull" has "gull-wing-left" and "gull-wing-right", "crab" has "crab-claw-left" and "crab-claw-right".
import bpy, math, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE); sys.dont_write_bytecode = True
from kit import *

PREVIEW = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else None
WHITE, INK, CREAM = '#ffffff', '#35233f', '#fff6ea'
SAND, DARK, LIGHT = '#eba36d', '#cf8252', '#f8bd8c'
PINK, BLUE, YELLOW, GREEN, LILAC = '#ff7f9c', '#6cc9e8', '#ffd166', '#8fd9a8', '#b79cf0'
rng = np.random.default_rng(4)


def eye(p, at, r, look=0.0): # a white ball with a big dark pupil and a spark of light
    x, y, z = at
    blob(p, WHITE, at, (r, r * 1.12, r * 0.8), n=12)
    blob(p, INK, (x + look, y, z + r * 0.45), (r * 0.62, r * 0.76, r * 0.45), n=10)
    blob(p, WHITE, (x + look + r * 0.22, y + r * 0.3, z + r * 0.84), (r * 0.2, r * 0.22, r * 0.09), n=6)


def smile(p, at, w, r, color='#8c2f4a'):
    sweep(p, color, [np.add(at, d) for d in ((-w, w * 0.35, -r), (0, -w * 0.3, 0), (w, w * 0.35, -r))], [r * 0.6, r, r * 0.6], sides=8, steps=12)


def gores(p, profile, colors, count, at=(0, 0, 0), each=5, sag=0.0):
    """A round shape made of coloured slices, like a beach ball. sag lifts the hem between the ribs."""
    prof = np.array(profile, float)
    for g in range(count):
        v, f = [], []
        for i, (r, y) in enumerate(prof):
            for k in range(each + 1):
                u = k / each; a = (g + u) * 2 * math.pi / count; low = 4 * u * (1 - u) * r / prof[:, 0].max()
                v.append((math.sin(a) * r * (1 - sag * 0.5 * low), y + sag * low * 0.6, math.cos(a) * r * (1 - sag * 0.5 * low)))
        for i in range(len(prof) - 1):
            for k in range(each):
                a, b = i * (each + 1) + k, (i + 1) * (each + 1) + k
                f.append((a, a + 1, b + 1, b))
        p.add(np.array(v) + at, f, colors[g % len(colors)])
    return p


# ---------------------------------------------------------------- things to dodge
def gull():
    b, wing = Piece(), Piece()
    def body(v): # pointed at the tail
        v = v.copy(); k = 1 - 0.55 * step(0.0, -0.45, v[:, 2]); v[:, 0] *= k; v[:, 1] *= k; v[:, 1] += 0.10 * step(-0.1, -0.45, v[:, 2])
        return v
    blob(b, WHITE, (0, 0, 0), (0.27, 0.24, 0.46), 2.3, 18, body)
    blob(b, WHITE, (0, 0.24, 0.29), (0.245, 0.235, 0.225), 2.2, 18)
    for k in (-1, 0, 1): blob(b, '#8f9dcb' if k else '#aab6dc', (k * 0.09, 0.10, -0.55), (0.065, 0.025, 0.17), 2.4, 8)
    for i, z in enumerate((0.27, 0.20, 0.13)): # a little tuft of feathers
        sweep(b, WHITE, [(0, 0.44, z), (0, 0.53 - i * 0.02, z - 0.03), (0, 0.56 - i * 0.03, z - 0.10)], [0.035, 0.026, 0.006], sides=8, steps=8)
    for s in (-1, 1):
        eye(b, (s * 0.115, 0.31, 0.455), 0.082, -s * 0.012)
        blob(b, '#ffa3b8', (s * 0.185, 0.195, 0.445), (0.045, 0.03, 0.025), n=7)
        sweep(b, '#f58b2e', [(s * 0.11, -0.19, -0.05), (s * 0.11, -0.29, -0.10), (s * 0.11, -0.31, -0.16)], [0.022, 0.02, 0.018], sides=8, steps=8)
        blob(b, '#f58b2e', (s * 0.11, -0.315, -0.20), (0.06, 0.02, 0.075), 2.5, 7)
    sweep(b, '#ffae3d', [(0, 0.225, 0.47), (0, 0.225, 0.60), (0, 0.195, 0.70), (0, 0.15, 0.735)], [0.075, 0.062, 0.04, 0.012], sides=14, flat=0.8, steps=12)
    sweep(b, '#ee7f2a', [(0, 0.165, 0.47), (0, 0.15, 0.57), (0, 0.145, 0.63)], [0.055, 0.042, 0.01], sides=12, flat=0.6, steps=8)
    J = np.array([0.20, 0.08, -0.02])
    blob(wing, '#dfe6f8', J + [0.27, 0, 0], (0.33, 0.05, 0.21), 2.3, 14)
    for k, (x, z, l) in enumerate(((0.36, -0.15, 0.24), (0.50, -0.10, 0.25), (0.62, -0.03, 0.24), (0.68, 0.06, 0.19))): # long feathers
        blob(wing, '#8f9dcb' if k > 1 else '#b9c4e6', J + [x, -0.012 + k * 0.004, z], (l, 0.028, 0.062), 2.3, 8)
    return b, wing, J


def crab():
    b, claw = Piece(), Piece()
    S, C, P = np.array([0.52, 0.27, 0.37]), np.array([0, 0.45, 0]), 2.5
    front = lambda x, y, lift=0.0: (x, y, C[2] + lift + S[2] * max(0, 1 - abs(x / S[0]) ** P - abs((y - C[1]) / S[1]) ** P) ** (1 / P))
    blob(b, '#ff6f61', C, S, P, 20)
    blob(b, '#ffc3a8', (0, 0.36, 0.03), (0.44, 0.19, 0.355), 2.6, 16)
    for x, z, r in ((-0.24, -0.08, 0.09), (0.12, -0.16, 0.12), (0.30, 0.03, 0.07), (-0.05, 0.05, 0.05)):
        y = C[1] + S[1] * (1 - abs(x / S[0]) ** P - abs(z / S[2]) ** P) ** (1 / P)
        blob(b, '#ff9c86', (x, y - 0.005, z), (r, 0.022, r), n=8)
    for s in (-1, 1):
        sweep(b, '#ff6f61', [(s * 0.17, 0.62, 0.16), (s * 0.19, 0.76, 0.20), (s * 0.20, 0.86, 0.21)], [0.062, 0.05, 0.055], sides=12, steps=8)
        eye(b, (s * 0.20, 0.94, 0.22), 0.135, -s * 0.02)
        blob(b, '#ff8fa6', front(s * 0.31, 0.46), (0.065, 0.045, 0.03), n=8)
        for k in range(3):
            z = (k - 1) * 0.21 - 0.02
            sweep(b, '#ee5a4d', [(s * 0.40, 0.34, z), (s * 0.60, 0.42, z * 1.25), (s * 0.68, 0.20, z * 1.4), (s * 0.70, 0.01, z * 1.5)], [0.065, 0.06, 0.045, 0.014], sides=10, steps=14)
    smile(b, front(0, 0.47, 0.004), 0.12, 0.02)
    J = np.array([0.46, 0.50, 0.20])
    sweep(claw, '#ee5a4d', [J, J + [0.14, 0.0, 0.03], J + [0.22, 0.13, 0.04]], [0.07, 0.065, 0.075], sides=12, steps=10)
    blob(claw, '#ff6f61', J + [0.25, 0.24, 0.04], (0.19, 0.165, 0.13), 2.2, 14)
    sweep(claw, '#ff6f61', [J + [0.34, 0.28, 0.04], J + [0.43, 0.44, 0.04], J + [0.35, 0.60, 0.05], J + [0.27, 0.62, 0.05]], [0.10, 0.095, 0.05, 0.012], sides=12, steps=14)
    sweep(claw, '#ff9684', [J + [0.17, 0.32, 0.04], J + [0.12, 0.45, 0.04], J + [0.17, 0.55, 0.05]], [0.075, 0.06, 0.012], sides=12, steps=10)
    return b, claw, J


def shell(p, color, dark, size, at, rot): # a scallop, standing on its hinge and facing forward
    s, n = Piece(), 40
    v, f = [(0, 0, 0)], []
    for i in range(1, 7):
        u = i / 6
        for k in range(n + 1):
            a = math.pi * (0.1 + 0.8 * k / n); rib = abs(math.cos(k / n * 7 * math.pi))
            w = u * (0.93 + 0.07 * rib)
            v.append((math.cos(a) * w, math.sin(a) * w, 0.34 * math.sin(math.pi * u ** 0.8 * 0.93) * math.sin(a) + 0.05 * rib * u))
    for k in range(n): f.append((0, 1 + k, 2 + k))
    for i in range(5):
        for k in range(n): a = 1 + i * (n + 1) + k; f.append((a, a + n + 1, a + n + 2, a + 1))
    v = np.array(v); t = (0.5 + 0.5 * np.cos(np.hypot(v[:, 0], v[:, 1]) * 13))[:, None] * 0.6
    s.add(v, f, rgb(color) * (1 - t) + rgb(dark) * t)
    blob(s, dark, (0, 0.03, 0.02), (0.22, 0.09, 0.07), 2.6, 7)
    return put(p, s, at, rot, size)


def turret(p, x, z, r, h, roof, y=0.0, sides=24):
    """An upturned bucket of sand with teeth around the top and a pointed roof."""
    lathe(p, SAND, [(0, 0), (r * 1.12, 0), (r * 1.0, h * 0.5), (r * 0.9, h), (0, h)], (x, y, z), sides)
    ring(p, LIGHT, (x, y + h * 0.96, z), r * 0.92, r * 0.92, r * 0.10, n=sides)
    ring(p, DARK, (x, y + h * 0.06, z), r * 1.10, r * 1.10, r * 0.08, n=sides)
    for k in range(8):
        a = (k + 0.5) * math.pi / 4
        blob(p, LIGHT, (x + math.sin(a) * r * 0.86, y + h + r * 0.14, z + math.cos(a) * r * 0.86), (r * 0.2, r * 0.2, r * 0.2), 4, 6)
    if roof:
        lathe(p, roof, [(0, 0), (r * 0.86, 0), (r * 0.72, r * 0.25), (r * 0.05, r * 1.5), (0, r * 1.55)], (x, y + h + r * 0.12, z), sides, 1)
        blob(p, CREAM, (x, y + h + r * 1.68, z), (r * 0.12,) * 3, n=6)


def flag(p, color, at, h, size):
    x, y, z = at
    sweep(p, CREAM, [(x, y, z), (x, y + h, z)], [size * 0.07, size * 0.06], sides=8, steps=2)
    blob(p, YELLOW, (x, y + h, z), (size * 0.12,) * 3, n=6)
    v, f, n = [], [], 10
    for i in range(n + 1):
        u = i / n
        for s in (1, -1): v.append((x + u * size, y + h - size * 0.36 + s * size * 0.3 * (1 - u * 0.85), z + math.sin(u * 5) * size * 0.08))
    for i in range(n): f.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2))
    p.add(v, f, color)


def door(p, at, w, h, depth=0.08):
    x, y, z = at
    slab(p, LIGHT, arch(w * 1.35, h * 1.17), depth, (x, y, z), bevel=0.08)
    slab(p, '#8a4b3a', arch(w, h), depth, (x, y, z + depth * 0.45), bevel=0.08)


def pile(): # a low sandcastle wall right across the track
    p = Piece()
    blob(p, DARK, (0, 0.06, 0), (3.5, 0.14, 0.55), 3, 26)
    blob(p, SAND, (0, 0.33, 0), (3.2, 0.33, 0.31), 7, 22)
    blob(p, LIGHT, (0, 0.62, 0), (3.2, 0.045, 0.335), 6, 18)
    for i in range(-5, 6):
        if i % 3: blob(p, LIGHT, (i * 0.55, 0.73, 0), (0.16, 0.12, 0.27), 5, 8)
    for i, x in enumerate((-3.1, -1, 1, 3.1)): turret(p, x, 0, 0.40, 0.80, (PINK, BLUE, YELLOW, GREEN)[i], sides=20)
    for l in (-1, 0, 1):
        x = l * 2
        door(p, (x, 0.08, 0.31), 0.32, 0.40)
        flag(p, '#ff5f86', (x, 0.62, 0), 0.62, 0.36)
        shell(p, CREAM, '#ffb199', 0.13, (x - 0.46, 0.32, 0.31), (0, 0, 0.2))
        slab(p, (YELLOW, '#ff9db0', LILAC)[l + 1], star_outline(0.13), 0.07, (x + 0.45, 0.40, 0.33), (0, 0, 0.2), bevel=0.3)
    return shade(p, 0, 0.6, 0.15)


def duckling(): # floats in the puddles
    p = Piece()
    def tail(v): v = v.copy(); v[:, 1] += 0.09 * step(-0.08, -0.25, v[:, 2]); return v
    blob(p, '#ffd84d', (0, 0.12, 0), (0.18, 0.135, 0.25), 2.2, 14, tail)
    blob(p, '#ffd84d', (0, 0.36, 0.10), (0.145, 0.14, 0.14), n=14)
    sweep(p, '#ffd84d', [(0, 0.47, 0.10), (0.01, 0.54, 0.08), (0.02, 0.55, 0.03)], [0.025, 0.018, 0.005], sides=8, steps=6)
    blob(p, '#ff9a3d', (0, 0.335, 0.25), (0.075, 0.03, 0.07), 2.4, 8)
    for s in (-1, 1):
        blob(p, '#ffc62e', (s * 0.17, 0.15, -0.02), (0.035, 0.07, 0.13), n=8)
        blob(p, INK, (s * 0.075, 0.395, 0.212), (0.024, 0.032, 0.018), n=7)
        blob(p, WHITE, (s * 0.075 + 0.007, 0.407, 0.229), (0.008, 0.009, 0.004), n=4)
        blob(p, '#ff9d8a', (s * 0.105, 0.335, 0.19), (0.022, 0.015, 0.014), n=5)
    return p


def coin(): # stands upright, turning around the middle
    p, d = Piece(), Piece()
    lathe(d, '#ffb300', [(0, -0.035), (0.31, -0.035), (0.31, 0.035), (0, 0.035)], sides=36, soften=1)
    ring(d, '#ffd24a', (0, 0, 0), 0.32, 0.32, 0.055, n=40)
    put(p, d, rot=(math.pi / 2, 0, 0))
    slab(p, '#fff0a6', star_outline(0.20), 0.15, bevel=0.3)
    return p


# ---------------------------------------------------------------- beside the track
def starfish(color, dot):
    p = Piece()
    slab(p, color, star_outline(0.36, 0.42), 0.13, (0, 0.06, 0), (-math.pi / 2, 0, 0), bevel=0.42)
    for i in range(5):
        a = math.pi / 2 + i * 2 * math.pi / 5
        for r, w in ((0.09, 0.024), (0.155, 0.02), (0.215, 0.015)): blob(p, dot, (math.cos(a) * r, 0.128 - r * 0.02, -math.sin(a) * r), (w, 0.012, w), n=5)
    blob(p, dot, (0, 0.128, 0), (0.028, 0.012, 0.028), n=5)
    return p


def ball(colors):
    prof = [(0.42 * math.sin(a), -0.42 * math.cos(a)) for a in np.linspace(0.02, math.pi - 0.02, 18)]
    b, p = gores(Piece(), prof, colors, 6, each=7), Piece()
    for s in (-1, 1): blob(b, WHITE, (0, s * 0.415, 0), (0.075, 0.018, 0.075), n=8)
    return put(p, b, (0, 0.42, 0), (0.5, 0, 0.4))


def umbrella(color):
    top, p = Piece(), Piece()
    sweep(top, CREAM, [(0, -0.1, 0), (0, 2.75, 0)], [0.04, 0.04], sides=12, steps=2)
    gores(top, [(1.45, 2.10), (1.24, 2.31), (0.92, 2.52), (0.5, 2.68), (0.03, 2.75)], [color, WHITE], 8, each=6, sag=0.16)
    blob(top, color, (0, 2.80, 0), (0.075, 0.09, 0.075), n=8)
    put(p, top, rot=(0, 0, 0.12))
    for i in range(7): blob(p, WHITE if i % 2 else color, (-0.75, 0.03, i * 0.26 - 0.6), (0.48, 0.03, 0.135), 6, 7) # striped towel
    blob(p, CREAM, (-0.75, 0.13, -0.50), (0.34, 0.09, 0.15), 3, 10)
    return p


def bucket(a, b):
    p = Piece()
    lathe(p, a, [(0, 0), (0.24, 0), (0.33, 0.58), (0.30, 0.58), (0.29, 0.5)], sides=28, soften=1)
    ring(p, b, (0, 0.58, 0), 0.325, 0.325, 0.032, n=32)
    ring(p, b, (0, 0.05, 0), 0.25, 0.25, 0.022, n=32)
    blob(p, '#ffdcb8', (0, 0.55, 0), (0.30, 0.17, 0.30), n=14)
    slab(p, WHITE, star_outline(0.12), 0.05, (0, 0.31, 0.285), (-0.15, 0, 0), bevel=0.3)
    sweep(p, WHITE, [(-0.33, 0.57, 0), (-0.27, 0.72, 0.22), (0, 0.78, 0.34), (0.27, 0.72, 0.22), (0.33, 0.57, 0)], [0.016, 0.016], sides=8, steps=20)
    s = Piece()
    sweep(s, b, [(0, -0.15, 0), (0, 0.42, 0)], [0.032, 0.032], sides=10, steps=2)
    sweep(s, b, [(-0.10, 0.44, 0), (0, 0.46, 0), (0.10, 0.44, 0)], [0.038, 0.038, 0.038], sides=10, steps=8)
    blob(s, a, (0, -0.28, 0), (0.14, 0.2, 0.028), 3, 12)
    put(p, s, (0.60, 0.40, 0.1), (0, 0, -0.25))
    return p


def surfboards():
    p = Piece()
    for s, a, b in ((-1, PINK, YELLOW), (1, BLUE, LILAC)):
        t = Piece()
        point = lambda v: v * np.stack([1 - 0.35 * step(0.3, 1.25, v[:, 1]), np.ones(len(v)), np.ones(len(v))], 1)
        blob(t, a, (0, 0, 0), (0.34, 1.25, 0.055), 2.3, 24, point)
        blob(t, WHITE, (0, 0, 0.014), (0.235, 1.08, 0.055), 2.3, 20, point)
        blob(t, b, (0, 0, 0.026), (0.06, 1.0, 0.052), 2.6, 14)
        slab(t, a, star_outline(0.13), 0.03, (0, 0.42, 0.08), bevel=0.3)
        put(p, t, (s * 0.42, 1.08, 0), (0, 0, s * 0.1))
    blob(p, '#f7c6a8', (0, 0, 0), (1.0, 0.18, 0.42), 2.2, 16)
    return p


def palm(h, bend, seed): # bends towards +x
    p, r = Piece(), np.random.default_rng(seed)
    line = lambda u: np.array([bend * u ** 2, h * u, 0])
    sweep(p, '#a9774a', [line(u) for u in np.linspace(-0.03, 1, 7)], [0.25, 0.17, 0.14, 0.13, 0.15], sides=14, steps=22)
    n = round(h * 2.4)
    for i in range(1, n): # rings of old bark
        u = i / n; ring(p, '#8a5a36' if i % 2 else '#bd8a58', line(u), 0.175 - 0.03 * u, 0.175 - 0.03 * u, 0.032, n=14)
    top = line(1)
    for i in range(9):
        a = i / 9 * 2 * math.pi + r.uniform(-0.15, 0.15); L = r.uniform(1.7, 2.1); up = 0.75 if i % 2 else 0.35
        out, side = np.array([math.cos(a), 0, math.sin(a)]), np.array([-math.sin(a), 0, math.cos(a)])
        v, f, c, m = [], [], [], 26
        for k in range(m + 1): # a leaf with a toothed edge that droops at the tip
            u = k / m; mid = top + out * L * u * (1 - 0.18 * u) + [0, up * u - (1.5 + up * 0.5) * u * u * L / 2, 0]
            w = 0.40 * math.sin(math.pi * min(1, u * 0.93 + 0.07)) ** 0.7 * (1 if k % 2 else 0.62)
            v += [mid + side * w - [0, w * 0.45, 0], mid + [0, 0.03, 0], mid - side * w - [0, w * 0.45, 0]]
            edge, rib = rgb('#3fae72' if i % 2 else '#57c283'), rgb('#a5e08a'); c += [edge, rib, edge]
        for k in range(m):
            q = k * 3; f += [(q, q + 1, q + 4, q + 3), (q + 1, q + 2, q + 5, q + 4)]
        p.add(v, f, np.array(c))
    for a in (0.3, 2.3, 4.4): blob(p, '#7a4c30', top + [math.cos(a) * 0.19, -0.17, math.sin(a) * 0.19], (0.15, 0.165, 0.15), n=9)
    return p


def rocks(seed, color, dark): # smooth boulders, close together
    p, r = Piece(), np.random.default_rng(seed)
    for x, z, w in ((0, 0, 0.55), (0.55, 0.12, 0.34), (-0.42, 0.28, 0.26)):
        a, b = r.uniform(0, 6, 2)
        def bumpy(v): return v * (1 + 0.07 * np.sin(v[:, 0] / w * 2.6 + a) + 0.07 * np.sin(v[:, 2] / w * 3.1 + b))[:, None]
        blob(p, color, (x, w * 0.42, z), (w, w * 0.78, w * 0.85), 2.7, 18, bumpy)
    return shade(p, 0, 0.45, 0.3) if dark else p


def grass(seed, low, high, flower=None): # a tuft of soft blades
    p, r = Piece(), np.random.default_rng(seed)
    for i in range(15):
        a, h = i * 2.4, r.uniform(0.38, 0.72); out = np.array([math.cos(a), 0, math.sin(a)]); lean = 0.12 + 0.024 * i
        base = out * 0.012 * i
        sweep(p, high if i % 3 == 0 else low, [base, base + out * lean * 0.35 + [0, h * 0.6, 0], base + out * lean + [0, h * 0.95, 0], base + out * lean * 1.5 + [0, h * 0.9, 0]], [0.045, 0.05, 0.03, 0.005], sides=8, flat=0.5, steps=9)
    if flower:
        for x, z, h in ((0.12, 0.16, 0.62), (-0.2, 0.06, 0.52)):
            sweep(p, low, [(x * 0.4, 0, z * 0.4), (x, h, z)], [0.016, 0.014], sides=6, steps=4)
            for k in range(5): blob(p, flower, (x + math.cos(k * 1.257) * 0.062, h + 0.01, z + math.sin(k * 1.257) * 0.062), (0.045, 0.022, 0.045), n=6)
            blob(p, YELLOW, (x, h + 0.022, z), (0.034, 0.024, 0.034), n=6)
    return p


WOOD, PLANK, SEAM, GOLD = '#c98550', '#dd9f66', '#8f5636', '#ffc83d'


def barrel():
    p = Piece()
    lathe(p, WOOD, [(0, 0), (0.27, 0), (0.345, 0.25), (0.355, 0.42), (0.345, 0.59), (0.27, 0.84), (0.235, 0.84), (0.235, 0.79), (0, 0.79)], sides=60, soften=1)
    v = p.v[-1]; a = np.arctan2(v[:, 0], v[:, 2]) / (2 * math.pi) * 12 # twelve boards, every second one lighter
    seam = step(0.10, 0.04, np.abs((a + 0.5) % 1 - 0.5))[:, None] * (np.hypot(v[:, 0], v[:, 2]) > 0.24)[:, None]
    board = (np.floor(a) % 2 == 0)[:, None]
    p.c[-1] = np.where(board, rgb(PLANK), rgb(WOOD)) * (1 - seam) + rgb(SEAM) * seam
    for y, r in ((0.13, 0.318), (0.29, 0.357), (0.55, 0.357), (0.71, 0.318)): ring(p, '#a99bd6', (0, y, 0), r, r, 0.022, n=40)
    return p


def chest(): # open, full of gold
    p, lid = Piece(), Piece()
    W, D, H = 0.80, 0.52, 0.36
    blob(p, WOOD, (0, H / 2, 0), (W / 2, H / 2, D / 2), 9, 18)
    for y in (0.12, 0.24): blob(p, SEAM, (0, y, 0), (W / 2 + 0.003, 0.007, D / 2 + 0.003), 9, 12)
    for x in (-0.30, 0.30): blob(p, GOLD, (x, H / 2, 0), (0.045, H / 2 + 0.012, D / 2 + 0.016), 8, 10)
    blob(p, GOLD, (0, H - 0.02, 0), (W / 2 + 0.018, 0.028, D / 2 + 0.018), 8, 14)
    slab(p, '#fff0a6', rect(0.13, 0.15), 0.04, (0, H - 0.06, D / 2 + 0.02))
    blob(p, INK, (0, H - 0.05, D / 2 + 0.042), (0.017, 0.022, 0.006), n=6)
    blob(p, '#ffb928', (0, H, 0), (W / 2 - 0.05, 0.12, D / 2 - 0.04), 2.6, 14)
    r = np.random.default_rng(3)
    for i in range(22): # coins on top of the heap
        x, z = r.uniform(-0.3, 0.3), r.uniform(-0.16, 0.19); c = Piece()
        lathe(c, '#ffd95a' if i % 2 else '#ffc02e', [(0, -0.012), (0.055, -0.012), (0.055, 0.012), (0, 0.012)], sides=14, soften=1)
        put(p, c, (x, H + 0.125 * (1 - (x / 0.38) ** 2 - (z / 0.26) ** 2) ** 0.4 if (x / 0.38) ** 2 + (z / 0.26) ** 2 < 1 else H + 0.02, z), (r.uniform(-0.5, 0.5), 0, r.uniform(-0.5, 0.5)))
    for x, z, col in ((-0.17, 0.1, PINK), (0.16, 0.06, BLUE), (0.02, -0.02, LILAC)): blob(p, col, (x, H + 0.13, z), (0.045, 0.045, 0.045), 1.4, 8)
    side = (0, math.pi / 2, 0) # the lid is a half round board; its hinge lies at 0, 0
    half = lambda k: [(x * k, y * k) for x, y in arch(D, D / 2 + 0.03, 14)]
    slab(lid, PLANK, half(1), W, (0, 0, D / 2), side, bevel=0.05)
    blob(lid, SEAM, (0, -0.002, D / 2), (W / 2 - 0.05, 0.012, D / 2 - 0.045), 8, 10)
    for x in (-0.30, 0.30): slab(lid, GOLD, half(1.05), 0.09, (x, -0.004, D / 2), side, bevel=0.05)
    put(p, lid, (0, H + 0.02, -D / 2), (-1.15, 0, 0))
    return p


class Hull:
    """A boat along z, with the bow at +z. L and W are half the length and width; the rim is at y = D in the middle."""
    def __init__(self, L, W, D, lift, stern=0.55): self.L, self.W, self.D, self.lift, self.stern = L, W, D, lift, stern
    def width(self, u):
        return self.W * (1 - max(0, u) ** 2.6) ** 0.75 * (1 - (1 - self.stern) * max(0, -u) ** 2.4)
    def rim(self, u, x=0): return np.array([x * self.width(u), self.D + self.lift * abs(u) ** 2.4, u * self.L])
    def at(self, u, a, k=1.0): # a goes from one rim (0) under the keel to the other (pi)
        top, keel = self.D + self.lift * abs(u) ** 2.4, self.D * (0.55 * max(0, u) ** 3 + 0.18 * max(0, -u) ** 3) + (1 - k) * self.D
        c, s = math.cos(a), math.sin(a)
        return (math.copysign(abs(c) ** 0.6, c) * self.width(u) * k, top - (top - keel) * abs(s) ** 0.75, u * self.L * (k if k < 1 else 1))
    def skin(self, p, colors, k=1.0, n=36, m=40):
        """colors: bands from the rim down, as (share of the way to the keel, colour)."""
        v, f, c = [], [], []
        for i in range(n + 1):
            u = -1 + 2 * i / n * 0.9985
            for j in range(m + 1):
                a = math.pi * j / m; down = 1 - abs(1 - 2 * j / m)
                v.append(self.at(u, a, k)); c.append(rgb(next(col for t, col in colors if down <= t + 1e-6)))
        for i in range(n):
            for j in range(m): q = i * (m + 1) + j; f.append((q, q + 1, q + m + 2, q + m + 1))
        p.add(v, f, np.array(c))
        stern = [(0, self.rim(-1)[1] * 0.6, -self.L * k)] + v[:m + 1] # flat, in one colour
        p.add(stern, [(0, j + 2, j + 1) for j in range(m)] + [(0, 1, m + 1)], PLANK)
        if k == 1: # a post closes the bow
            sweep(p, SEAM, [(0, self.at(0.995, a)[1], self.L * 0.995) for a in np.linspace(0, math.pi / 2, 8)], [self.W * 0.05, self.W * 0.05], sides=10, steps=14)
    def rail(self, p, color, r, up=0.0, k=1.0):
        us = np.linspace(-1, 0.997, 26); pts = [self.rim(u, k) + [0, up, 0] for u in us] + [self.rim(u, -k) + [0, up, 0] for u in us[::-1]]
        sweep(p, color, pts, [r, r], sides=10, steps=110)
        sweep(p, color, [self.rim(-1, k) + [0, up, 0], self.rim(-1, -k) + [0, up, 0]], [r, r], sides=10, steps=4)


def rowboat(main, stripe):
    p, h = Piece(), Hull(1.35, 0.56, 0.48, 0.24)
    h.skin(p, [(0.16, stripe), (0.24, WHITE), (1, main)])
    h.skin(p, [(1, PLANK)], 0.92)
    h.rail(p, CREAM, 0.034)
    for z, w in ((-0.62, 0.45), (0.05, 0.52), (0.68, 0.36)): blob(p, WOOD, (0, 0.38, z), (w, 0.028, 0.115), 6, 10)
    for s in (-1, 1):
        ring(p, GOLD, (s * 0.56, 0.54, 0.02), 0.045, 0.045, 0.013, n=16)
        sweep(p, PLANK, [(s * 0.18, 0.66, 0.12), (s * 0.56, 0.55, 0.02), (s * 1.22, 0.24, -0.20)], [0.024, 0.022, 0.024], sides=10, steps=10)
        o = Piece(); blob(o, stripe, (0, 0, 0), (0.24, 0.02, 0.085), 3, 12)
        put(p, o, (s * 1.36, 0.17, -0.247), (0, s * 0.32, -s * 0.45))
    for k in range(8): # a life ring on the back bench
        a = np.linspace(k, k + 1, 6) * math.pi / 4
        sweep(p, WHITE if k % 2 else stripe, np.c_[np.cos(a) * 0.17, np.full(6, 0.47), np.sin(a) * 0.17 - 0.66], [0.05, 0.05], sides=10, steps=8)
    return p


def sail(p, colors, y0, y1, w0, w1, z, belly, strips=5): # a striped sail full of wind
    for g in range(strips):
        v, f, n, m = [], [], 4, 12
        for i in range(m + 1):
            t = i / m; w = w0 + (w1 - w0) * t
            for k in range(n + 1):
                x = -1 + 2 * (g + k / n) / strips
                v.append((x * w * (1 - 0.06 * math.sin(math.pi * t)), y0 + (y1 - y0) * t + 0.10 * (1 - x * x) * (1 - t) * (y1 - y0) , z + belly * (0.25 + math.sin(math.pi * (0.12 + 0.8 * t))) * (1 - 0.55 * x * x)))
        for i in range(m):
            for k in range(n): q = i * (n + 1) + k; f.append((q, q + 1, q + n + 2, q + n + 1))
        p.add(v, f, colors[g % len(colors)])
    for y, w in ((y1, w1), (y0, w0)): sweep(p, SEAM, [(-w * 1.08, y, z), (w * 1.08, y, z)], [0.045, 0.045], sides=8, steps=3)


def ship(L, W, D, masts, band, stripe, badge):
    p, h = Piece(), Hull(L, W, D, D * 0.55, 0.72)
    h.skin(p, [(0.12, band), (0.17, CREAM), (0.32, PLANK), (0.35, SEAM), (0.52, WOOD), (0.55, SEAM), (1, '#a9683f')], n=44, m=80)
    deck = [h.rim(u, x) * [0.97, 1, 1] - [0, 0.16, 0] for u in np.linspace(-0.99, 0.96, 24) for x in (1, -1)]
    p.add(deck, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(23)], PLANK)
    h.rail(p, CREAM, 0.055)
    # the cabin at the back, with windows, a roof and a lantern
    top, w = h.rim(-1)[1], h.width(-0.8)
    blob(p, WOOD, (0, top + 0.02, -L * 0.78), (w * 0.93, D * 0.42, L * 0.20), 7, 16)
    blob(p, band, (0, top + D * 0.42, -L * 0.78), (w * 1.02, 0.07, L * 0.225), 6, 14)
    for s in (-1, 1):
        for z in (-0.86, -0.72): blob(p, '#fff0a6', (s * w * 0.93, top + 0.07, L * z), (0.03, 0.13, 0.10), 3, 8)
        blob(p, '#fff0a6', (s * w * 0.42, top + 0.05, -L * 0.985), (0.14, 0.15, 0.03), 3, 8)
        for u in (-0.42, -0.14, 0.14, 0.42): # round portholes with a gold edge
            q = np.array(h.at(u, 0.42)); q[0] = abs(q[0]) * s; o = Piece()
            ring(o, GOLD, (0, 0, 0), 0.11, 0.11, 0.032, n=20); blob(o, '#5b7fc4', (0, 0, 0), (0.10, 0.025, 0.10), n=8)
            put(p, o, q, (0, 0, -s * 1.35))
    sweep(p, CREAM, [(0, top + D * 0.42, -L * 0.96), (0, top + D * 0.42 + 0.35, -L * 0.98)], [0.03, 0.03], sides=8, steps=3)
    blob(p, GOLD, (0, top + D * 0.42 + 0.45, -L * 0.98), (0.11, 0.14, 0.11), 2.6, 8)
    b = h.rim(0.93); sweep(p, WOOD, [b - [0, 0.1, 0.2], b + [0, 0.42, L * 0.34]], [0.09, 0.045], sides=10, steps=4)
    blob(p, GOLD, b + [0, 0.42, L * 0.34], (0.08, 0.08, 0.08), n=6)
    for z, height, width in masts:
        base = D - 0.2
        sweep(p, WOOD, [(0, base, z), (0, height, z)], [0.115, 0.07], sides=12, steps=4)
        sail(p, stripe, D + 0.55, height * 0.66, width, width * 0.86, z + 0.12, 0.55)
        sail(p, stripe, height * 0.69, height * 0.90, width * 0.74, width * 0.58, z + 0.12, 0.32)
        y = D + 0.55 + (height * 0.66 - D - 0.55) * 0.52
        slab(p, badge, star_outline(width * 0.36), 0.07, (0, y, z + 0.12 + 0.55 * 1.25 + 0.03), bevel=0.3)
        lathe(p, WOOD, [(0, 0), (0.17, 0), (0.25, 0.22), (0.21, 0.22), (0.18, 0.06), (0, 0.06)], (0, height * 0.915, z), 20, 1)
        flag(p, badge, (0, height * 0.95, z), height * 0.10 + 0.35, 0.75)
    return p


def castle():
    p = Piece()
    blob(p, DARK, (0, 0, -0.8), (7.4, 0.35, 2.6), 3.5, 26)
    for s in (-1, 1): # the front wall, on both sides of the gate
        blob(p, SAND, (s * 2.9, 1.0, 0), (1.9, 1.05, 0.45), 8, 16)
        blob(p, LIGHT, (s * 2.9, 2.03, 0), (1.95, 0.09, 0.52), 6, 14)
        for k in range(5): blob(p, LIGHT, (s * (1.35 + k * 0.75), 2.28, 0), (0.22, 0.22, 0.38), 5, 8)
        turret(p, s * 5.2, 0, 1.0, 3.2, (PINK, BLUE)[s > 0], sides=32)
        turret(p, s * 2.5, -1.9, 0.85, 4.3, (YELLOW, GREEN)[s > 0], sides=28)
        turret(p, s * 1.25, 0.1, 0.55, 2.6, LILAC, sides=24)
        flag(p, (BLUE, PINK)[s > 0], (s * 5.2, 4.8, 0), 1.1, 0.9)
        flag(p, (PINK, YELLOW)[s > 0], (s * 2.5, 5.6, -1.9), 1.0, 0.8)
        for y in (1.9,): door(p, (s * 5.2, y, 0.93), 0.42, 0.66, 0.14)
        door(p, (s * 2.5, 2.9, -1.12), 0.38, 0.6, 0.14)
        shell(p, CREAM, '#ffb199', 0.34, (s * 2.2, 1.1, 0.46), (0, 0, s * 0.2))
        shell(p, '#ffd9ee', LILAC, 0.30, (s * 3.7, 0.9, 0.46), (0, 0, -s * 0.2))
        slab(p, (YELLOW, '#ff9db0')[s > 0], star_outline(0.33), 0.16, (s * 2.95, 1.35, 0.49), (0, 0, s * 0.2), bevel=0.3)
    turret(p, 0, -2.5, 1.35, 5.0, PINK, sides=36)
    flag(p, YELLOW, (0, 7.2, -2.5), 1.4, 1.3)
    door(p, (0, 3.3, -1.27), 0.55, 0.9, 0.16)
    blob(p, SAND, (0, 1.2, -0.1), (1.0, 1.2, 0.42), 8, 16)
    blob(p, LIGHT, (0, 2.42, -0.1), (1.05, 0.1, 0.5), 6, 12)
    door(p, (0, 0.1, 0.36), 1.15, 1.75, 0.18)
    for x in (-0.28, 0, 0.28): sweep(p, '#6f3a2e', [(x, 0.15, 0.55), (x, 1.55, 0.55)], [0.022, 0.022], sides=6, steps=2)
    blob(p, YELLOW, (0.4, 0.85, 0.57), (0.06, 0.06, 0.05), n=7)
    return shade(p, 0, 2.2, 0.18)


# ---------------------------------------------------------------- write the file
bpy.ops.wm.read_factory_settings(use_empty=True)
soft = material('beach', 0.6)
for name, part, make in (('gull', 'wing', gull), ('crab', 'claw', crab)):
    body, piece, J = make()
    main = body.build(name, (0, 0, 0), soft)
    piece.build(f'{name}-{part}-left', J, soft, main)
    piece.mirrored().build(f'{name}-{part}-right', J * [-1, 1, 1], soft, main)
MODELS = { # "-1", "-2"... are colours of the same thing: the game picks one
    'pile': pile(), 'duckling': duckling(), 'coin': coin(), 'castle': castle(), 'surfboards': surfboards(),
    'starfish-1': starfish('#ff8f70', '#ffe3cf'), 'starfish-2': starfish('#ffb35c', '#fff0d8'), 'starfish-3': starfish('#f27fa5', '#ffdce8'),
    'ball-1': ball([PINK, WHITE, BLUE, WHITE, YELLOW, WHITE]), 'ball-2': ball([LILAC, WHITE, GREEN, WHITE, PINK, WHITE]),
    'umbrella-1': umbrella(PINK), 'umbrella-2': umbrella(BLUE), 'umbrella-3': umbrella(LILAC),
    'bucket-1': bucket(PINK, YELLOW), 'bucket-2': bucket(BLUE, PINK), 'bucket-3': bucket(LILAC, GREEN),
    'shell-1': shell(Piece(), CREAM, '#ffb199', 0.24, (0, 0.03, 0.1), (-1.25, 0, 0)), 'shell-2': shell(Piece(), '#ffd9ee', LILAC, 0.24, (0, 0.03, 0.1), (-1.25, 0, 0)),
    'barrel': barrel(), 'chest': chest(), 'rowboat-1': rowboat(PINK, BLUE), 'rowboat-2': rowboat(BLUE, YELLOW),
    'ship-1': ship(2.6, 0.95, 1.15, [(0.25, 5.6, 1.35)], PINK, [PINK, WHITE], YELLOW),
    'ship-2': ship(2.6, 0.95, 1.15, [(0.25, 5.6, 1.35)], BLUE, [BLUE, WHITE], PINK),
    'galleon': ship(4.0, 1.25, 1.5, [(1.5, 6.4, 1.45), (-0.9, 7.6, 1.75)], LILAC, [LILAC, CREAM], YELLOW),
    'rock-1': rocks(1, '#d9c3cf', True), 'rock-2': rocks(5, '#e6cdb8', True), 'rock-3': rocks(9, '#c6bfdc', True),
    'grass-1': grass(1, '#5fc28a', '#a5dd8c'), 'grass-2': grass(2, '#4fb58a', '#9bdc9f', PINK), 'grass-3': grass(3, '#7cc87a', '#c4e59a', WHITE),
    'palm-1': palm(4.6, 1.3, 1), 'palm-2': palm(5.4, 0.7, 2), 'palm-3': palm(4.0, 1.9, 3),
}
for name, p in MODELS.items(): p.build(name, (0, 0, 0), soft)
save(os.path.join(HERE, '..', 'lib', 'models', 'beach.glb'))

if PREVIEW: # one picture; list here what should be on it, as (x, y, z, turn)
    spots = {'chest': (-1.9, 0, 5.5, 0.3), 'barrel': (0, 0, 5.5, 0), 'rowboat-1': (2.6, 0, 5, 0.9), 'rowboat-2': (-4.6, 0, 4, 2.3), 'ship-1': (-5.2, -0.3, -4, 0.8), 'ship-2': (0, -0.3, -5, 2.5), 'galleon': (6, -0.3, -6, 0.9)}
    for o in bpy.data.objects:
        if o.parent: continue
        if o.name in spots: x, y, z, turn = spots[o.name]; o.location = (x, -z, y); o.rotation_euler = (0, 0, turn)
        else: o.hide_render = True; [setattr(c, 'hide_render', True) for c in o.children]
    ground = Piece(); ground.add([(-40, 0, 20), (40, 0, 20), (40, 0, -40), (-40, 0, -40)], [(0, 1, 2, 3)], '#ffe6cb').build('ground', (0, 0, 0), soft)
    cam = studio(1400, 800, 16); cam.data.lens = 42
    os.makedirs(PREVIEW, exist_ok=True)
    shoot(cam, (0, -17, 5.2), (0, 0, 2.1), os.path.join(PREVIEW, 'beach.png'))
