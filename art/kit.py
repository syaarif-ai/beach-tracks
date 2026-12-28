# Shapes shared by kids.py and beach.py. Coordinates are the game's: x = left, y = up, z = forward.
import bpy, math, os
import numpy as np


def rgb(h):
    c = np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


class Piece:
    """Collects shapes; colours are stored on the corners of the mesh."""
    def __init__(self): self.v, self.f, self.c, self.n = [], [], [], 0

    def add(self, v, f, color):
        v = np.asarray(v, float)
        c = rgb(color) if isinstance(color, str) else np.asarray(color)
        self.v.append(v); self.c.append(np.broadcast_to(c, v.shape).copy())
        self.f += [tuple(i + self.n for i in q) for q in f]
        self.n += len(v)
        return self

    def mirrored(self):
        p = Piece()
        p.v = [v * [-1, 1, 1] for v in self.v]; p.c = self.c; p.n = self.n
        p.f = [q[::-1] for q in self.f]
        return p

    def build(self, name, joint, material, parent=None, parent_joint=(0, 0, 0)):
        v = np.concatenate(self.v) - joint
        me = bpy.data.meshes.new(name)
        me.from_pydata([(x, -z, y) for x, y, z in v], [], self.f)
        layer = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
        c = np.concatenate(self.c)
        layer.data.foreach_set('color', np.c_[c, np.ones(len(c))].ravel())
        me.shade_smooth()
        me.materials.append(material)
        o = bpy.data.objects.new(name, me)
        bpy.context.collection.objects.link(o)
        d = np.subtract(joint, parent_joint)
        o.parent = parent
        o.location = (d[0], -d[2], d[1])
        return o


def cube_sphere(n):
    """Unit directions on an even grid, with faces pointing outwards."""
    seen, v, f = {}, [], []
    t = np.tan(np.linspace(-math.pi / 4, math.pi / 4, n + 1))
    for axis in range(3):
        for s in (-1, 1):
            ids = {}
            for i, a in enumerate(t):
                for j, b in enumerate(t):
                    p = [0, 0, 0]; p[axis] = s; p[(axis + 1) % 3] = a; p[(axis + 2) % 3] = b
                    k = tuple(round(q, 5) + 0.0 for q in p)
                    if k not in seen: seen[k] = len(v); v.append(p)
                    ids[i, j] = seen[k]
            for i in range(n):
                for j in range(n):
                    q = (ids[i, j], ids[i + 1, j], ids[i + 1, j + 1], ids[i, j + 1])
                    f.append(q if s > 0 else q[::-1])
    v = np.array(v, float)
    return v / np.linalg.norm(v, axis=1)[:, None], f


def blob(piece, color, at, size, p=2.0, n=10, shape=None):
    """A ball (p=2) up to a soft box (p=4). size = half width, height, depth."""
    d, f = cube_sphere(max(4, round(n * 0.7)))
    v = d / (np.sum(np.abs(d) ** p, axis=1) ** (1 / p))[:, None] * size
    if shape: v = shape(v)
    return piece.add(v + at, f, color)


def sweep(piece, color, path, radii, sides=16, lobes=0, depth=0.0, flat=1.0, steps=24, closed=False):
    """A tube along a smooth line; lobes make it look like strands of hair."""
    path = np.array(path, float)
    if closed: line = path
    else: # Catmull-Rom through the points
        q = np.vstack([2 * path[0] - path[1], path, 2 * path[-1] - path[-2]])
        line = []
        for u in np.linspace(0, len(path) - 1 - 1e-6, steps):
            i, t = int(u), u % 1
            a, b, c, d = q[i:i + 4]
            line.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
        line = np.array(line)
    m = len(line)
    r = np.interp(np.linspace(0, 1, m), np.linspace(0, 1, len(radii)), radii)
    tan = np.roll(line, -1, 0) - np.roll(line, 1, 0) if closed else np.gradient(line, axis=0)
    tan /= np.linalg.norm(tan, axis=1)[:, None]
    up = np.array([0, 0, 1.0]) if abs(tan[0][2]) < 0.8 else np.array([0, 1.0, 0])
    if np.abs(tan @ up).max() > 0.995: up = np.eye(3)[np.abs(tan).max(0).argmin()] # the line turns towards 'up' somewhere: take the axis it stays away from
    v, f = [], []
    for i in range(m):
        side = np.cross(up, tan[i]); side /= np.linalg.norm(side)
        top = np.cross(tan[i], side)
        for k in range(sides):
            a = 2 * math.pi * k / sides
            w = r[i] * (1 + depth * math.cos(lobes * a))
            v.append(line[i] + side * math.cos(a) * w + top * math.sin(a) * w * flat)
    for i in range(m if closed else m - 1):
        for k in range(sides):
            j, l = (i + 1) % m, (k + 1) % sides
            f.append((i * sides + k, i * sides + l, j * sides + l, j * sides + k))
    if not closed:
        v += [line[0], line[-1]]
        for k in range(sides):
            l = (k + 1) % sides
            f += [(m * sides, l, k), (m * sides + 1, (m - 1) * sides + k, (m - 1) * sides + l)]
    return piece.add(v, f, color)


def lock(piece, path, centre, half, thick, low, high, shine=0.4):
    """A flat lock of hair lying on a round head. half = half its width along the way (the path is dense already)."""
    path = np.array(path, float); m, K = len(path), 12
    t = np.linspace(0, 1, m); w = np.interp(t, np.linspace(0, 1, len(half)), half)
    out = path - centre; out /= np.linalg.norm(out, axis=1)[:, None]
    tan = np.gradient(path, axis=0); tan /= np.linalg.norm(tan, axis=1)[:, None]
    side = np.cross(out, tan); side /= np.linalg.norm(side, axis=1)[:, None]
    a = 2 * math.pi * np.arange(K) / K
    high_ = np.where(np.sin(a) > 0, 1 + 0.28 * np.cos(4 * a), 0.5) * np.sin(a) # two fine grooves along the top
    v = path[:, None] + side[:, None] * (np.cos(a)[None, :, None] * w[:, None, None]) + out[:, None] * (high_[None, :, None] * (thick * np.minimum(1, w / max(half) * 1.4))[:, None, None])
    tone = np.clip(0.10 + 0.85 * np.exp(-((t - shine) / 0.17) ** 2), 0, 1)[:, None] * (0.35 + 0.65 * np.maximum(np.sin(a), 0))[None]
    c = rgb(low) * (1 - tone[..., None]) + rgb(high) * tone[..., None]
    c = c * (0.72 + 0.28 * np.maximum(np.sin(a), 0) ** 0.5)[None, :, None] # darker where two locks meet
    f = [(i * K + k, i * K + (k + 1) % K, (i + 1) * K + (k + 1) % K, (i + 1) * K + k) for i in range(m - 1) for k in range(K)]
    f += [tuple(range(K))[::-1], tuple((m - 1) * K + k for k in range(K))]
    return piece.add(v.reshape(-1, 3), f, c.reshape(-1, 3))


def stitches(piece, color, path, r=0.0011, gap=0.0085):
    """A dashed seam along a line of points."""
    path = np.array(path, float)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]
    at = lambda u: np.array([np.interp(u, s, path[:, i]) for i in range(3)])
    n = max(1, round(s[-1] / gap))
    for k in range(n):
        u = (k + 0.2) * s[-1] / n
        sweep(piece, color, [at(u), at(u + 0.3 * s[-1] / n), at(u + 0.6 * s[-1] / n)], [r * 0.7, r, r * 0.7], sides=5, steps=3)


def ring(piece, color, at, rx, rz, r, tilt=None, n=32, lumps=0, power=2.0):
    a = np.linspace(0, 2 * math.pi, n, endpoint=False)
    c, s = np.cos(a), np.sin(a)
    k = (np.abs(c) ** power + np.abs(s) ** power) ** (-1 / power)
    line = np.c_[c * k * rx, np.zeros(n), s * k * rz]
    if tilt is not None: line = line @ tilt.T
    line += at
    rad = r * (1 + (0.22 * np.cos(lumps * a) if lumps else 0))
    p = Piece(); sweep(p, color, line, [r, r], sides=10, closed=True)
    v = p.v[0].reshape(n, 10, 3); v = line[:, None] + (v - line[:, None]) * (np.broadcast_to(rad, n) / r)[:, None, None]
    return piece.add(v.reshape(-1, 3), p.f, color)


def turned(v, rot): # rotate points: first around x, then y, then z
    for axis, a in enumerate(rot):
        if a:
            c, s, i, j = math.cos(a), math.sin(a), (axis + 1) % 3, (axis + 2) % 3
            m = np.eye(3); m[i, i] = m[j, j] = c; m[i, j] = -s; m[j, i] = s
            v = v @ m.T
    return v


def put(dst, src, at=(0, 0, 0), rot=(0, 0, 0), size=1):
    """Adds a copy of a finished piece: resized, turned and moved."""
    v = turned(np.concatenate(src.v) * size, rot) + at
    return dst.add(v, src.f, np.concatenate(src.c))


def lathe(piece, color, profile, at=(0, 0, 0), sides=20, soften=2, squash=1.0):
    """Turns an outline of (radius, height) points, bottom to top, into a round shape with soft edges."""
    p = np.array(profile, float)
    for _ in range(soften): # cut the corners off
        q = [p[0]]
        for a, b in zip(p[:-1], p[1:]): q += [a * 0.8 + b * 0.2, a * 0.2 + b * 0.8]
        p = np.array(q + [p[-1]])
    a = np.linspace(0, 2 * math.pi, sides, endpoint=False)
    v = np.stack([np.outer(p[:, 0], np.sin(a)), np.repeat(p[:, 1:], sides, 1), np.outer(p[:, 0], np.cos(a)) * squash], -1).reshape(-1, 3)
    f = [(i * sides + k, i * sides + (k + 1) % sides, (i + 1) * sides + (k + 1) % sides, (i + 1) * sides + k)
         for i in range(len(p) - 1) for k in range(sides)]
    return piece.add(v + at, f, color)


def slab(piece, color, outline, depth, at=(0, 0, 0), rot=(0, 0, 0), bevel=0.12):
    """A flat shape cut out of thick board, with rounded rims. The outline runs anticlockwise around its middle."""
    o = np.array(outline, float); n = len(o); mid = o.mean(0)
    rings = [(1 - bevel, 0.5), (1 - bevel * 0.3, 0.38), (1, 0.15), (1, -0.15), (1 - bevel * 0.3, -0.38), (1 - bevel, -0.5)]
    v = [np.r_[mid, depth * 0.5]]
    for k, z in rings: v += [np.r_[mid + (q - mid) * k, z * depth] for q in o]
    v.append(np.r_[mid, -depth * 0.5])
    f = [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)]
    for r in range(len(rings) - 1):
        f += [(1 + r * n + i, 1 + (r + 1) * n + i, 1 + (r + 1) * n + (i + 1) % n, 1 + r * n + (i + 1) % n) for i in range(n)]
    e = 1 + (len(rings) - 1) * n
    f += [(len(v) - 1, e + (i + 1) % n, e + i) for i in range(n)]
    return piece.add(turned(np.array(v), rot) + at, f, color)


def star_outline(r, inner=0.5, points=5):
    out = []
    for i in range(points * 4): # rounded tips
        t = i / 4; k = abs(t - round(t)) * 2
        w = r * (1 - (1 - inner) * k ** 0.8)
        a = math.pi / 2 + t * 2 * math.pi / points
        out.append((math.cos(a) * w, math.sin(a) * w))
    return out


def rect(w, h, r=0.25, n=4): # a rectangle with round corners
    r *= min(w, h); out = []
    for cx, cy, a0 in ((1, 1, 0), (-1, 1, 1), (-1, -1, 2), (1, -1, 3)):
        for i in range(n):
            a = (a0 + i / (n - 1)) * math.pi / 2
            out.append((cx * (w / 2 - r) + math.cos(a) * r, cy * (h / 2 - r) + math.sin(a) * r))
    return out


def arch(w, h, n=8): # a door with a round top, standing on y = 0
    return [(-w / 2, 0), (0, 0), (w / 2, 0)] + [(math.cos(a) * w / 2, h - w / 2 + math.sin(a) * w / 2) for a in np.linspace(0, math.pi, n)]


def shade(piece, low, high, strength=0.25):
    """Darkens a piece a little towards the ground, as if the light came from above."""
    for v, i in zip(piece.v, range(len(piece.v))):
        k = 1 - strength * (1 - step(low, high, v[:, 1]))
        piece.c[i] = piece.c[i] * k[:, None]
    return piece


def material(name, rough):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Roughness'].default_value = rough
    a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Color'
    nt.links.new(a.outputs['Color'], b.inputs['Base Color'])
    return m


def save(path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, export_animations=False,
                              export_vertex_color='MATERIAL', export_texcoords=False, use_visible=True)
    n = sum(len(p.vertices) - 2 for o in bpy.data.objects if o.type == 'MESH' for p in o.data.polygons)
    print('SAVED', os.path.basename(path), os.path.getsize(path) // 1024, 'KB', n, 'triangles')


def studio(width, height, samples=24): # lights and a camera for preview pictures
    sc = bpy.context.scene
    w = sc.world = bpy.data.worlds.new('w')
    w.node_tree.nodes['Background'].inputs[0].default_value = (0.8, 0.72, 0.85, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = 0.7
    for power, turn in ((2.6, (0.8, 0.1, 0.5)), (1.2, (-0.9, 0, 0.4))):
        sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
        sun.data.energy = power; sun.data.angle = 0.2; sun.rotation_euler = turn
        sc.collection.objects.link(sun)
    cam = sc.camera = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    sc.collection.objects.link(cam); cam.data.lens = 60
    sc.render.engine = 'CYCLES'; sc.cycles.samples = samples; sc.cycles.use_denoising = True
    sc.view_settings.view_transform = 'Standard'
    sc.render.resolution_x = width; sc.render.resolution_y = height
    return cam


def shoot(cam, pos, look, path):
    from mathutils import Vector
    cam.location = pos
    cam.rotation_euler = (Vector(look) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
