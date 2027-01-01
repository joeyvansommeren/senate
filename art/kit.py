# The building kit. One unit = one tile. The front of each model looks to -y.
# Everything here is made from simple parts; no outside models or pictures.
import bpy, math, random
from mathutils import Vector, noise

F = .4  # one floor, 20 pixels on the screen

# name: (colour A, colour B, noise scale, kind)
S = {
 'unseen': ('#cdb88c', '#a58f66', 7, ''),
 'lime':   ('#e9dfc9', '#cdbd9f', 5, 'wall'), 'cream': ('#e3cfa4', '#c6a878', 5, 'wall'), 'ochre': ('#d3a35a', '#b07f3e', 5, 'wall'),
 'rose':   ('#cf9179', '#ab6b57', 5, 'wall'), 'mud':   ('#b39470', '#8c6d4e', 6, 'wall'), 'daub':  ('#a98a66', '#7d6146', 9, 'wall'),
 'red':    ('#9c4a3c', '#80392f', 6, ''), 'band': ('#84443a', '#6b352e', 6, ''), 'trim': ('#efe6d2', '#d6c8ab', 8, ''),
 'tileA':  ('#bb7a58', '#a4654a', 14, ''), 'tileB': ('#a96a4d', '#91563f', 14, ''), 'tileC': ('#cb9270', '#b37a5a', 14, ''), 'tileD': ('#c9a283', '#b08a6c', 14, ''), 'under': ('#8a5340', '#704234', 10, ''),
 'stone':  ('#c9c1ae', '#a39a86', 7, 'block'), 'stone2': ('#aaa392', '#837c6d', 7, 'block'), 'marble': ('#f2eee2', '#d9d2c1', 5, ''), 'basalt': ('#7d7a74', '#625f5b', 8, ''),
 'brick':  ('#bd8467', '#a26d54', 9, 'brick'), 'wood': ('#8b6440', '#6a492e', 12, ''), 'woodL': ('#b08658', '#8d673f', 12, ''), 'woodD': ('#5a3f2a', '#43301f', 12, ''),
 'thatch': ('#b99a5b', '#8d7140', 26, ''), 'thatchD': ('#927543', '#6d5530', 26, ''), 'dark': ('#2d2420', '#221b18', 5, ''), 'hole': ('#3d302a', '#2d2420', 5, ''),
 'earth':  ('#b69a70', '#9b7f58', 7, ''), 'pave': ('#c2b69c', '#a49880', 7, 'flag'), 'gravel': ('#c9b991', '#ae9c74', 22, ''),
 'water':  ('#5c94a3', '#48808f', 9, ''), 'foam': ('#c9e0df', '#a6cbcd', 9, ''), 'bronze': ('#8d7a3c', '#6c5b2b', 9, ''), 'iron': ('#6f7478', '#54595d', 9, ''),
 'leafA':  ('#66803f', '#4d6733', 14, ''), 'leafB': ('#53703a', '#3d572d', 14, ''), 'leafC': ('#839650', '#687d40', 14, ''), 'cypress': ('#3f5a39', '#2f472d', 14, ''), 'cypressL': ('#55703f', '#435d35', 14, ''),
 'oliveA': ('#8b9a71', '#6f805a', 14, ''), 'oliveB': ('#74845f', '#5a694a', 14, ''), 'oliveL': ('#a9b58c', '#93a177', 14, ''), 'pineA': ('#587a3f', '#436233', 14, ''), 'pineB': ('#466636', '#34502a', 14, ''), 'pineL': ('#74924a', '#5c7a3e', 14, ''), 'bark': ('#7b5b41', '#5c4230', 12, ''),
 'blue':   ('#4f7591', '#3c5d77', 9, ''), 'white': ('#eee8d9', '#d8cfba', 9, ''), 'green': ('#6d8458', '#566b45', 9, ''), 'yellow': ('#d5a944', '#b98d34', 9, ''), 'wine': ('#8b3a3f', '#6c2b32', 9, ''), 'sack': ('#c4a677', '#a4875b', 12, ''),
 'clay':   ('#c4754c', '#a65c3a', 9, ''), 'samian': ('#b0533e', '#914434', 9, ''), 'bread': ('#d09a4d', '#b07b38', 9, ''), 'fire': ('#f3b442', '#e07b2c', 9, 'glow'), 'brickD': ('#97614c', '#7a4d3e', 9, 'brick'), 'soot': ('#5b4a41', '#43372f', 9, ''),
 'skin':   ('#c98f68', '#b97f5a', 5, ''), 'skinD': ('#9c6644', '#8c5a3c', 5, ''), 'hair': ('#4a3325', '#3a281d', 5, ''), 'hairG': ('#a39a8d', '#8f867a', 5, ''), 'hairR': ('#6e3b20', '#5a2f1a', 5, ''),
 'fur':    ('#8f8171', '#7a6d5f', 9, ''), 'furL': ('#cfc4b1', '#b9ad99', 9, ''), 'rock': ('#a29a8b', '#7d7568', 5, ''), 'rockD': ('#878071', '#676154', 5, ''), 'flower': ('#c9584c', '#b24339', 9, ''), 'flowerW': ('#efe4c4', '#e0d0a4', 9, ''),
}
_m = {}
def lin(h):
    c = [int(h[i:i+2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c) + (1,)
def mat(k):
    if k in _m: return _m[k]
    a, b, sc, kind = S[k]; m = bpy.data.materials.new(k); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links
    n.clear(); out = n.new('ShaderNodeOutputMaterial'); co = n.new('ShaderNodeTexCoord')
    nz = n.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = sc; nz.inputs['Detail'].default_value = 4; l.new(co.outputs['Object'], nz.inputs['Vector'])
    r = n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .38; r.color_ramp.elements[1].position = .62; r.color_ramp.elements[0].color = lin(b); r.color_ramp.elements[1].color = lin(a); l.new(nz.outputs[0], r.inputs[0]); col = r.outputs[0]
    def mul(col, fac):
        x = n.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1; l.new(col, x.inputs[6]); l.new(fac, x.inputs[7]); return x.outputs[2]
    if kind == 'wall': # dirt rises from the street
        sx = n.new('ShaderNodeSeparateXYZ'); l.new(co.outputs['Object'], sx.inputs[0]); q = n.new('ShaderNodeValToRGB'); q.color_ramp.elements[0].color = (.62, .56, .5, 1); q.color_ramp.elements[1].position = .3; q.color_ramp.elements[1].color = (1, 1, 1, 1); l.new(sx.outputs[2], q.inputs[0]); col = mul(col, q.outputs[0])
    if kind in ('block', 'brick', 'calm'): # joints from the height and the place along the wall
        sx = n.new('ShaderNodeSeparateXYZ'); l.new(co.outputs['Object'], sx.inputs[0]); ad = n.new('ShaderNodeMath'); l.new(sx.outputs[0], ad.inputs[0]); l.new(sx.outputs[1], ad.inputs[1]); cb = n.new('ShaderNodeCombineXYZ'); l.new(ad.outputs[0], cb.inputs[0]); l.new(sx.outputs[2], cb.inputs[1])
        t = n.new('ShaderNodeTexBrick'); l.new(cb.outputs[0], t.inputs['Vector']); w, h = (.26, .125) if kind != 'brick' else (.14, .062)
        t.inputs['Scale'].default_value = 1; t.inputs['Brick Width'].default_value = w; t.inputs['Row Height'].default_value = h; t.inputs['Mortar Size'].default_value = .009; t.inputs['Color1'].default_value = (1, 1, 1, 1); t.inputs['Color2'].default_value = (.93, .93, .93, 1) if kind == 'calm' else (.82, .82, .82, 1); t.inputs['Mortar'].default_value = (.77, .74, .69, 1) if kind == 'calm' else (.56, .54, .5, 1); col = mul(col, t.outputs[0])
    if kind == 'flag': # irregular flat stones
        vo = n.new('ShaderNodeTexVoronoi'); vo.feature = 'DISTANCE_TO_EDGE'; vo.inputs['Scale'].default_value = 5; l.new(co.outputs['Object'], vo.inputs['Vector']); q = n.new('ShaderNodeValToRGB'); q.color_ramp.elements[0].position = .03; q.color_ramp.elements[1].position = .07; q.color_ramp.elements[0].color = (.6, .57, .52, 1); l.new(vo.outputs[0], q.inputs[0]); col = mul(col, q.outputs[0])
    if kind == 'plates': # a broken floor of rock: uneven plates of colour A, and dust of colour B that lies over them
        vo = n.new('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value = 3.4; vo.inputs['Randomness'].default_value = 1; bend = n.new('ShaderNodeVectorMath'); bend.operation = 'MULTIPLY_ADD'; bend.inputs[1].default_value = (.35, .35, 0); l.new(nz.outputs[1], bend.inputs[0]); l.new(co.outputs['Object'], bend.inputs[2]); l.new(bend.outputs[0], vo.inputs['Vector'])
        sp = n.new('ShaderNodeSeparateColor'); l.new(vo.outputs['Color'], sp.inputs[0]); q = n.new('ShaderNodeValToRGB'); q.color_ramp.elements[0].color = (.87, .86, .85, 1); q.color_ramp.elements[1].color = (1, 1, 1, 1); q.color_ramp.interpolation = 'CONSTANT'; q.color_ramp.elements[1].position = .5; l.new(sp.outputs[0], q.inputs[0]); plain = n.new('ShaderNodeRGB'); plain.outputs[0].default_value = lin(a); col = mul(plain.outputs[0], q.outputs[0])
        ed = n.new('ShaderNodeTexVoronoi'); ed.feature = 'DISTANCE_TO_EDGE'; ed.inputs['Scale'].default_value = 3.4; l.new(bend.outputs[0], ed.inputs['Vector']); w = n.new('ShaderNodeValToRGB'); w.color_ramp.elements[0].position = .02; w.color_ramp.elements[1].position = .05; w.color_ramp.elements[0].color = (.72, .7, .66, 1); l.new(ed.outputs[0], w.inputs[0]); col = mul(col, w.outputs[0])
        du = n.new('ShaderNodeTexNoise'); du.inputs['Scale'].default_value = 1.5; du.inputs['Detail'].default_value = 2; l.new(co.outputs['Object'], du.inputs['Vector']); f = n.new('ShaderNodeValToRGB'); f.color_ramp.elements[0].position = .47; f.color_ramp.elements[1].position = .56; l.new(du.outputs[0], f.inputs[0]); x = n.new('ShaderNodeMix'); x.data_type = 'RGBA'; l.new(f.outputs[0], x.inputs[0]); l.new(col, x.inputs[6]); x.inputs[7].default_value = lin(b); col = x.outputs[2]
    if kind == 'signal': # a line on the water, that only the camera sees: see water_lines.py
        from water_lines import LINES
        e, mix = n.new('ShaderNodeEmission'), n.new('ShaderNodeMixShader'); e.inputs[0].default_value = (*LINES[k][0], 1); l.new(n.new('ShaderNodeLightPath').outputs['Is Camera Ray'], mix.inputs[0]); l.new(n.new('ShaderNodeBsdfTransparent').outputs[0], mix.inputs[1]); l.new(e.outputs[0], mix.inputs[2]); l.new(mix.outputs[0], out.inputs[0])
    elif kind == 'glow': e = n.new('ShaderNodeEmission'); e.inputs[1].default_value = 1.1; l.new(col, e.inputs[0]); l.new(e.outputs[0], out.inputs[0])
    else: d = n.new('ShaderNodeBsdfDiffuse'); l.new(col, d.inputs[0]); l.new(d.outputs[0], out.inputs[0])
    _m[k] = m; return m

class Model:
    """Collects parts per material and becomes one Blender object per material."""
    def __init__(s, seed=1): s.p = {}; s.r = random.Random(seed); s.tiles = ('tileA', 'tileA', 'tileB', 'tileC'); s.off = Vector((0, 0, 0)); s.rot = 0; s.hip_cap = 'tileC'; s.family = None; s.over = None; s.alive = False; s.grown = []
    def add(s, vs, fs, m):
        V, Q = s.p.setdefault(m, ([], [])); n = len(V); c, k = math.cos(s.rot), math.sin(s.rot)
        V.extend((x * c - y * k + s.off.x, x * k + y * c + s.off.y, z + s.off.z) for x, y, z in vs); Q.extend(tuple(i + n for i in f) for f in fs)
    def cover(s, how='bare'):
        """All parts so far only hide. What comes now is a picture of its own that lies exactly on the building.
        shade = it throws a shade on the ground; lit = the sun reaches it under the roof, so that one can read it; bare = neither."""
        V, Q, start = [], [], {}
        for mt, (vs, fs) in s.p.items(): n = start[mt] = len(V); V.extend(vs); Q.extend(tuple(i + n for i in f) for f in fs)
        s.grown = [('hold', a + start[mt], b + start[mt], z) for mt, a, b, z in s.grown]
        s.p = {'hold': (V, Q)}; s.over = how
    def unseen(s):
        """All parts so far only throw their shade on what comes now: the neighbours of a tile in a long row."""
        V, Q = [], []
        for vs, fs in s.p.values(): n = len(V); V.extend(vs); Q.extend(tuple(i + n for i in f) for f in fs)
        s.p = {'unseen': (V, Q)}
    def at(s, x=0, y=0, z=0, rot=0): s.off = Vector((x, y, z)); s.rot = rot; return s
    def box(s, x0, y0, z0, x1, y1, z1, m):
        x0, x1 = min(x0, x1), max(x0, x1); y0, y1 = min(y0, y1), max(y0, y1); z0, z1 = min(z0, z1), max(z0, z1)
        s.add([(x0,y0,z0),(x1,y0,z0),(x1,y1,z0),(x0,y1,z0),(x0,y0,z1),(x1,y0,z1),(x1,y1,z1),(x0,y1,z1)], [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)], m)
    def prism(s, pts, z0, z1, m): # flat outline, pushed up
        n = len(pts); s.add([(x, y, z0) for x, y in pts] + [(x, y, z1) for x, y in pts], [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)], m)
    def rod(s, a, b, r0, r1=None, m='wood', n=8):
        a, b = Vector(a), Vector(b); r1 = r0 if r1 is None else r1; d = (b - a).normalized(); u = d.orthogonal().normalized(); w = d.cross(u); V = []
        for c, r in ((a, r0), (b, r1)):
            for i in range(n): t = i * 2 * math.pi / n; V.append(tuple(c + (u * math.cos(t) + w * math.sin(t)) * r))
        s.add(V, [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)], m)
    def cyl(s, x, y, z0, z1, r0, r1=None, m='stone', n=14): s.rod((x, y, z0), (x, y, z1), r0, r1, m, n)
    def turn(s, x, y, z, prof, m, n=12): # a turned shape: jars, domes. prof = [(radius, height)]
        V = [(x + r * math.cos(i * 2 * math.pi / n), y + r * math.sin(i * 2 * math.pi / n), z + h) for r, h in prof for i in range(n)]
        Q = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(prof) - 1) for i in range(n)] + [tuple(range((len(prof) - 1) * n, len(prof) * n)), tuple(range(n))[::-1]]
        s.add(V, Q, m)
    def ball(s, x, y, z, r, m, sq=1, n=10): s.turn(x, y, z, [(max(.0001, r * math.sin(math.pi * j / 7)), -r * sq * math.cos(math.pi * j / 7)) for j in range(8)], m, n)
    def dome(s, x, y, z, r, m, sq=1, n=20): s.turn(x, y, z, [(max(.0001, r * math.cos(math.pi / 2 * j / 7)), r * sq * math.sin(math.pi / 2 * j / 7)) for j in range(8)], m, n)
    # ---- roofs ----
    def slope(s, a, b, c, d, step=.09):
        """One tiled roof side. a-b is the eave, d-c the ridge above it."""
        a, b, c, d = map(Vector, (a, b, c, d)); s.add([tuple(v) for v in (a, b, c, d)], [(0, 1, 2, 3)], 'under')
        e = b - a; L = e.length; e.normalize(); up = d - a; s0 = up.dot(e); up = up - e * s0; T = up.length; up.normalize(); s1 = (c - a).dot(e); nrm = e.cross(up)
        k = max(1, round(L / step)); st = L / k
        for i in range(-math.ceil(max(0, -s0) / st), k + math.ceil(max(0, s1 - L) / st)): # beyond 0..k where the ridge is longer than the eave
            x = (i + .5) * st; t = T if s0 - 1e-6 <= x <= s1 + 1e-6 else T * x / s0 if 0 < x < s0 else T * (L - x) / (L - s1) if s1 < x < L else 0; q = T * x / s0 if x < 0 else T * (x - L) / (s1 - L) if x > L else 0
            while q < t - .01:
                w = min(t, q + .13); lift = .012; r = st * .30; A = a + e * x + up * q; B = a + e * x + up * w; V = []
                for P, h in ((A, lift + r * .9), (B, lift * .2 + r * .75)):
                    V += [tuple(P - e * r), tuple(P - e * r * .55 + nrm * h), tuple(P + e * r * .55 + nrm * h), tuple(P + e * r)]
                s.add(V, [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (0, 3, 2, 1)], s.r.choice(s.tiles)); q = w
    def ridge(s, a, b, m='tileC'): s.rod(a, b, .026, None, m, 6)
    def gable(s, x0, y0, x1, y1, z, rise, along='x', wall='lime', o=.07):
        if along == 'x':
            my = (y0 + y1) / 2; dz = rise * o / ((y1 - y0) / 2); X0, X1 = x0 - o, x1 + o; top = z + rise
            for x in (x0, x1): s.add([(x, y0, z), (x, y1, z), (x, my, top)], [(0, 1, 2)], wall) # one face only: two on the same place draw black
            s.slope((X0, y0 - o, z - dz), (X1, y0 - o, z - dz), (X1, my, top), (X0, my, top)); s.slope((X1, y1 + o, z - dz), (X0, y1 + o, z - dz), (X0, my, top), (X1, my, top)); s.ridge((X0, my, top + .015), (X1, my, top + .015))
        else:
            mx = (x0 + x1) / 2; dz = rise * o / ((x1 - x0) / 2); Y0, Y1 = y0 - o, y1 + o; top = z + rise
            for y in (y0, y1): s.add([(x0, y, z), (x1, y, z), (mx, y, top)], [(0, 1, 2)], wall)
            s.slope((x0 - o, Y1, z - dz), (x0 - o, Y0, z - dz), (mx, Y0, top), (mx, Y1, top)); s.slope((x1 + o, Y0, z - dz), (x1 + o, Y1, z - dz), (mx, Y1, top), (mx, Y0, top)); s.ridge((mx, Y0, top + .015), (mx, Y1, top + .015))
    def hip(s, x0, y0, x1, y1, z, rise, o=.08):
        x0 -= o; y0 -= o; x1 += o; y1 += o; w, d = x1 - x0, y1 - y0; h = min(w, d) / 2; z -= .02; top = z + rise
        if w >= d: p, q = (x0 + h, (y0 + y1) / 2, top), (x1 - h, (y0 + y1) / 2, top); s.slope((x0, y0, z), (x1, y0, z), q, p); s.slope((x1, y1, z), (x0, y1, z), p, q); s.slope((x1, y0, z), (x1, y1, z), q, q); s.slope((x0, y1, z), (x0, y0, z), p, p)
        else: p, q = ((x0 + x1) / 2, y0 + h, top), ((x0 + x1) / 2, y1 - h, top); s.slope((x1, y0, z), (x1, y1, z), q, p); s.slope((x0, y1, z), (x0, y0, z), p, q); s.slope((x0, y0, z), (x1, y0, z), p, p); s.slope((x1, y1, z), (x0, y1, z), q, q)
        s.box(x0 + .02, y0 + .02, z - .03, x1 - .02, y1 - .02, z, 'woodD')
        for c, e in (((x0, y0), p), ((x1, y0), q if w >= d else p), ((x1, y1), q), ((x0, y1), p if w >= d else q)): s.rod((*c, z + .015), (e[0], e[1], e[2] + .015), .022, None, s.hip_cap, 6)
        if p != q: s.ridge((*p[:2], top + .015), (*q[:2], top + .015))
    def ring(s, x0, y0, x1, y1, z, rise, hole, o=.08):
        """A roof round an open court: it falls to the street and to the court."""
        x0 -= o; y0 -= o; x1 += o; y1 += o; hx0, hy0, hx1, hy1 = hole; t = z + rise; O = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]; I = [(hx0, hy0), (hx1, hy0), (hx1, hy1), (hx0, hy1)]; M = [((a[0] * .55 + b[0] * .45), (a[1] * .55 + b[1] * .45)) for a, b in zip(O, I)]
        for i in range(4):
            j = (i + 1) % 4; s.slope((*O[i], z - .02), (*O[j], z - .02), (*M[j], t), (*M[i], t)); s.slope((*I[j], z + rise * .3), (*I[i], z + rise * .3), (*M[i], t), (*M[j], t)); s.ridge((*M[i], t + .015), (*M[j], t + .015)); s.rod((*O[i], z), (*M[i], t + .01), .022, None, s.hip_cap, 6)
        s.box(x0 + .02, y0 + .02, z - .05, x1 - .02, y0 + .1, z - .02, 'woodD'); s.box(x1 - .1, y0 + .02, z - .05, x1 - .02, y1 - .02, z - .02, 'woodD'); s.box(x0 + .02, y1 - .1, z - .05, x1 - .02, y1 - .02, z - .02, 'woodD'); s.box(x0 + .02, y0 + .02, z - .05, x0 + .1, y1 - .02, z - .02, 'woodD')
    # ---- on a wall: side f, r, b, l; u runs from the left as you look at it ----
    def on(s, rect, side, u0, u1, z0, z1, d0, d1, m):
        x0, y0, x1, y1 = rect
        if side == 'f': s.box(x0 + u0, y0 - d0, z0, x0 + u1, y0 - d1, z1, m)
        elif side == 'r': s.box(x1 + d0, y0 + u0, z0, x1 + d1, y0 + u1, z1, m)
        elif side == 'b': s.box(x1 - u0, y1 + d0, z0, x1 - u1, y1 + d1, z1, m)
        else: s.box(x0 - d0, y1 - u0, z0, x0 - d1, y1 - u1, z1, m)
    def window(s, R, side, u, z, w=.13, h=.17, shut=None, sill='trim'):
        s.on(R, side, u - w / 2, u + w / 2, z, z + h, -.01, .006, 'dark'); s.on(R, side, u - w / 2 - .02, u + w / 2 + .02, z - .025, z, 0, .03, sill)
        if shut: s.on(R, side, u - w / 2 - .06, u - w / 2, z, z + h, 0, .02, shut); s.on(R, side, u + w / 2, u + w / 2 + .06, z, z + h, 0, .02, shut)
    def door(s, R, side, u, w=.2, h=.33, m='wood', frame='trim'):
        s.on(R, side, u - w / 2 - .03, u + w / 2 + .03, 0, h + .03, 0, .02, frame); s.on(R, side, u - w / 2, u + w / 2, 0, h, .01, .025, m); s.on(R, side, u - .006, u + .006, 0, h, .02, .032, 'dark'); s.on(R, side, u - w / 2 - .04, u + w / 2 + .04, 0, .03, 0, .09, 'stone')
    def shop(s, R, side, u, w=.36, h=.32, cloth='red', goods='bread'):
        s.on(R, side, u - w / 2 - .03, u + w / 2 + .03, 0, h + .04, 0, .015, 'woodD'); s.on(R, side, u - w / 2, u + w / 2, 0, h, .01, .02, 'dark'); s.on(R, side, u - w / 2, u + w / 2 - .1, 0, .13, .02, .1, 'stone')
        for i in range(3): s.on(R, side, u - w / 2 + .02 + i * .085, u - w / 2 + .075 + i * .085, .13, .17, .03, .08, goods)
        s.awning(R, side, u, w + .1, h + .06, .24, cloth)
    def awning(s, R, side, u, w, z, d, cloth, other='white'):
        k = max(3, round(w / .075)); x0, y0, x1, y1 = R
        for i in range(k):
            a, b = u - w / 2 + i * w / k, u - w / 2 + (i + 1) * w / k; m = cloth if i % 2 == 0 else other
            f = {'f': lambda t, q, h: (x0 + t, y0 - q, h), 'r': lambda t, q, h: (x1 + q, y0 + t, h), 'b': lambda t, q, h: (x1 - t, y1 + q, h), 'l': lambda t, q, h: (x0 - q, y1 - t, h)}[side]
            s.add([f(a, 0, z), f(b, 0, z), f(b, d, z - .1), f(a, d, z - .1), f(b, d, z - .14), f(a, d, z - .14)], [(0, 3, 2, 1), (3, 5, 4, 2)], m)
        for t in (u - w / 2 + .01, u + w / 2 - .01): s.rod(f(t, d - .01, 0), f(t, d - .01, z - .1), .01, None, 'woodD', 5)
    # ---- small things ----
    def jar(s, x, y, z=0, k=1, m='clay'): s.turn(x, y, z, [(.018*k, 0), (.045*k, .05*k), (.05*k, .1*k), (.022*k, .145*k), (.028*k, .17*k)], m, 9)
    def column(s, x, y, z0, z1, r=.035, m='marble', base='trim'): s.box(x - r * 1.45, y - r * 1.45, z0, x + r * 1.45, y + r * 1.45, z0 + .03, base); s.cyl(x, y, z0 + .03, z1 - .04, r, r * .86, m, 10); s.box(x - r * 1.5, y - r * 1.5, z1 - .04, x + r * 1.5, y + r * 1.5, z1, base)
    def leaves(s, x, y, z, r, mats, sq=.8, n=170, size=.05):
        s.ball(x, y, z, r * .86, mats[0], sq, 12)
        for _ in range(n):
            v = Vector((s.r.gauss(0, 1), s.r.gauss(0, 1), s.r.gauss(0, 1))).normalized(); p = Vector((x + v.x * r, y + v.y * r, z + v.z * r * sq)); t = v.orthogonal().normalized(); w = v.cross(t); a = s.r.random() * 6.3; q = (t * math.cos(a) + w * math.sin(a)); o = v.cross(q); k = size * s.r.uniform(.6, 1.3)
            m = mats[2] if v.z > .25 and s.r.random() < .55 else s.r.choice(mats[:2]); s.add([tuple(p - q * k + v * k * .3), tuple(p + o * k * .6), tuple(p + q * k + v * k * .6), tuple(p - o * k * .6)], [(0, 1, 2, 3)], m)
    def bush(s, x, y, r=.09, m=('leafB', 'leafA', 'leafC')): s.leaves(x, y, r * .7, r, m, .8, 45, .035)
    def cypress(s, x, y, h=.9, r=.09):
        s.cyl(x, y, 0, .12, .02, None, 'bark', 6); s.turn(x, y, .06, [(r * .5, 0), (r * .85, h * .12), (r * .8, h * .4), (r * .5, h * .75), (.005, h)], 'cypress', 10)
        for _ in range(int(230 * h)):
            t = s.r.random() ** 1.2; a = s.r.random() * 6.3; q = r * (.95 if t < .4 else .95 * (1 - (t - .4) / .62)) + .004; c, k = math.cos(a), math.sin(a); z = .06 + t * h; s.add([(x + c * q - k * .02, y + k * q + c * .02, z), (x + c * q + k * .02, y + k * q - c * .02, z), (x + c * q * 1.12, y + k * q * 1.12, z + .09)], [(0, 1, 2), (2, 1, 0)], s.r.choice(('cypress', 'cypress', 'cypressL')))
    def ground(s, n, m, rough=.0, z=.012, inset=.05):
        if not rough: s.box(-n / 2 + inset, -n / 2 + inset, 0, n / 2 - inset, n / 2 - inset, z, m); return
        P = []; k = 9
        for e in range(4):
            for i in range(k):
                t = -1 + 2 * i / k; x, y = [(t, -1), (1, t), (-t, 1), (-1, -t)][e]; q = n / 2 - inset - s.r.random() * rough; P.append((x * q, y * q))
        s.prism(P, 0, z, m)
    def objects(s):
        O = []
        for m, (V, Q) in s.p.items():
            me = bpy.data.meshes.new(m); me.from_pydata(V, [], Q); me.materials.append(mat(m)); o = bpy.data.objects.new(m, me); bpy.context.scene.collection.objects.link(o); O.append(o)
        return O

# ======== parts for land, work and people (art-land) ========
S.update({
 'soil':  ('#6b533c', '#56412f', 9, ''), 'soilL': ('#77603f', '#614c33', 7, ''), 'soilD': ('#54402e', '#443324', 9, ''),
 'sprout': ('#7f9a4c', '#66823f', 11, ''), 'sproutL': ('#9cb060', '#839a4d', 11, ''), 'wheat': ('#d0b16a', '#ba9951', 11, ''), 'wheatL': ('#e4cc86', '#d6bb70', 11, ''), 'wheatD': ('#ab8c4c', '#94773d', 11, ''), 'straw': ('#d8c48c', '#bfa76c', 16, ''),
 'bank':  ('#b98866', '#a07052', 6, ''), 'bankL': ('#cb9c79', '#b58462', 6, ''), 'bankD': ('#8f6248', '#7a513c', 6, ''), 'bronzeL': ('#b59a4c', '#94803d', 9, ''), 'rope': ('#b9a27a', '#9c865f', 12, ''),
 'shingle': ('#8d7a63', '#73624e', 16, ''), 'shingleD': ('#746350', '#5d4f40', 16, ''), 'sproutD': ('#6c7f40', '#566a33', 11, ''), 'stubble': ('#b79c68', '#9c8053', 12, ''), 'steel': ('#b6bcbe', '#8f979b', 9, ''), 'cut': ('#e6c795', '#cfa971', 14, ''), 'mudwater': ('#7e9a94', '#64807f', 7, ''), 'reed':  ('#a89572', '#8d7a59', 22, ''), 'reedD': ('#8f7c5c', '#746349', 22, ''),
 'ox':    ('#d3bd98', '#bda37c', 5, ''), 'oxD': ('#a78a68', '#8f7353', 5, ''), 'goat': ('#d6c09a', '#b89f78', 7, ''), 'dog': ('#a87f55', '#8a6642', 7, ''), 'hen': ('#e4d3b0', '#cdb68e', 7, ''), 'cream2': ('#ead9b4', '#d2bb8e', 5, 'wall'), 'flour': ('#efe7d6', '#ddd1ba', 9, ''),
})
_mat = mat
def mat(k):
    if k == 'catch': return _mat('trim') # only the shade of the others falls on it: see render.py
    if k == 'catchback': return mat('hold') # and no shade shows through its back
    if k == 'ghost': return _mat('trim') # it only throws a shade: see render.py
    if k != 'hold' or k in _m: return _mat(k)
    # "hold" cuts a hole in the picture: the ground in front of a pit hides the pit wall below it
    m = bpy.data.materials.new(k); m.use_nodes = True; n = m.node_tree.nodes; n.clear(); m.node_tree.links.new(n.new('ShaderNodeHoldout').outputs[0], n.new('ShaderNodeOutputMaterial').inputs[0]); _m[k] = m; return m

class Parts:
    """More parts for a Model. They are joined to it below."""
    def thatch(s, x0, y0, x1, y1, z, rise, along='x', wall='daub', o=.09, mats=('reed', 'reedD'), layers=5):
        """A straw roof in layers with an uneven lower edge."""
        P = (lambda u, w, h: (u, w, h)) if along == 'x' else (lambda u, w, h: (w, u, h)); (a0, a1), (b0, b1) = ((x0, x1), (y0, y1)) if along == 'x' else ((y0, y1), (x0, x1)); mid = (b0 + b1) / 2; half = (b1 - b0) / 2; low = z - rise * o / half; top = z + rise
        for u in (a0, a1): s.add([P(u, b0, z), P(u, b1, z), P(u, mid, top - .02)], [(0, 1, 2)], wall)
        n = max(3, round((a1 - a0 + 2 * o) / .09))
        for side in (-1, 1):
            q = lambda t, d: (mid + side * (half + o) * (1 - t), low + (top - low) * t + d)
            for i in range(layers):
                for j in range(n):
                    u, v = a0 - o + (a1 - a0 + 2 * o) * j / n, a0 - o + (a1 - a0 + 2 * o) * (j + 1) / n; a = i / layers - s.r.uniform(-.02, .035) * (1 if i else .5); b = min(1, (i + 1.35) / layers); m = mats[s.r.random() < .32 + .2 * (i % 2)]
                    s.add([P(u, *q(a, .035)), P(v, *q(a, .035)), P(v, *q(b, .008)), P(u, *q(b, .008)), P(u, *q(a, -.012)), P(v, *q(a, -.012))], [(0, 1, 2, 3), (0, 4, 5, 1)], m)
        s.rod(P(a0 - o - .02, mid, top + .01), P(a1 + o + .02, mid, top + .01), .034, None, mats[1], 6)
    def sack(s, x, y, z=0, k=1, m='sack'): s.turn(x, y, z, [(.05*k, 0), (.07*k, .03*k), (.066*k, .09*k), (.04*k, .125*k), (.018*k, .135*k), (.034*k, .165*k)], m, 9)
    def basket(s, x, y, z=0, k=1, fill=None): s.turn(x, y, z, [(.05*k, 0), (.075*k, .085*k), (.062*k, .085*k), (.05*k, .05*k)], 'woodL', 10); fill and s.dome(x, y, z + .062*k, .062*k, fill, .8, 9)
    def plates(s, x, y, z, n=4, k=1, m='samian'): [s.turn(x, y, z + i * .021 * k, [(.03*k, 0), (.062*k, .016*k), (.056*k, .018*k)], m, 10) for i in range(n)]
    def logs(s, x0, y, x1, n=4, rows=2, r=.03, m='bark', z=0):
        """A pile of round wood along x."""
        for i in range(rows):
            for j in range(n - i):
                Y = y + (j + i / 2) * r * 2; Z = z + r + i * r * 1.75; e = s.r.uniform(-.02, .02); s.rod((x0 + e, Y, Z), (x1 + e, Y, Z), r, None, m, 8); [s.rod((x + d, Y, Z), (x + d * 1.6, Y, Z), r * .86, None, 'cut', 8) for x, d in ((x0 + e, -.004), (x1 + e, .004))]
    def fence(s, a, b, h=.17, m='wood', rails=2, gap=.2):
        n = max(1, round(math.dist(a, b) / gap)); P = lambda t: (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
        for i in range(n + 1): s.rod((*P(i / n), 0), (*P(i / n), h), .013, None, 'woodD', 5)
        for k in range(rails): z = h * (.88 - .42 * k); s.rod((*a, z), (*b, z), .009, None, m, 5)
    def lowwall(s, a, b, h=.2, m='lime', t=.035):
        """A garden wall with a tiled top; a and b lie on one line along x or y."""
        if a[0] == b[0]: t, h = t - .003, h - .003 # two walls meet at a corner: two faces on the same place draw black
        x0, x1, y0, y1 = min(a[0], b[0]) - t, max(a[0], b[0]) + t, min(a[1], b[1]) - t, max(a[1], b[1]) + t; s.box(x0, y0, 0, x1, y1, h, m); s.box(x0 - .005, y0 - .005, 0, x1 + .005, y1 + .005, .04, 'stone')
        n = max(1, round(max(x1 - x0, y1 - y0) / .08))
        for i in range(n):
            g, k = i / n, (i + 1) / n; box = (x0 + (x1 - x0) * g, y0 - .02, x0 + (x1 - x0) * k, y1 + .02) if x1 - x0 > y1 - y0 else (x0 - .02, y0 + (y1 - y0) * g, x1 + .02, y0 + (y1 - y0) * k); s.box(box[0], box[1], h, box[2], box[3], h + .03, s.tiles[i % 4])
    def pole(s, x, y, h, r=.014, m='woodD', z=0): s.rod((x, y, z), (x, y, h), r, None, m, 6)
    def lean(s, x0, y0, x1, y1, z0, z1, side='f', step=.09, posts=True):
        """A tiled roof with one slope: z0 at the low eave on that side, z1 at the high edge."""
        c = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]; k = 'frbl'.index(side); p = [c[(k + i) % 4] for i in range(4)]; s.slope((*p[0], z0), (*p[1], z0), (*p[2], z1), (*p[3], z1), step)
        if posts: [s.pole(x + (.03 if x == x0 else -.03), y + (.03 if y == y0 else -.03), z) for (x, y), z in zip(p, (z0, z0, z1, z1))]
    def ladder(s, a, b, w=.05, n=5):
        s.rod((a[0] - w, *a[1:]), (b[0] - w, *b[1:]), .01, None, 'woodL', 5); s.rod((a[0] + w, *a[1:]), (b[0] + w, *b[1:]), .01, None, 'woodL', 5)
        for i in range(n): t = (i + .5) / n; q = [a[j] + (b[j] - a[j]) * t for j in range(3)]; s.rod((q[0] - w, *q[1:]), (q[0] + w, *q[1:]), .008, None, 'woodL', 4)
for _k, _v in list(vars(Parts).items()):
    if callable(_v): setattr(Model, _k, _v)
def inside(m, building):
    """Begins a picture that lies on a building: only what comes now shows, cut out by all that stands before it. The seed
    is that of the building itself, so that every straw lies in the same place."""
    m.r.seed(8); building(m, 1, 0); m.cover()
def ghost(m): # what was drawn so far does not show, but it still throws its shade on what comes now
    V, Q = [], []
    for vs, fs in m.p.values(): n = len(V); V.extend(vs); Q.extend(tuple(i + n for i in f) for f in fs)
    m.p = {'ghost': (V, Q)}
# ======== end of art-land ========
