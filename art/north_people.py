"""People of the lower Rhine about the year 100, and their animals.

Found: brooches at Nijmegen, a pair for the shoulders of a woman and one for a man; closed shoes of leather at Vindolanda; a letter from
there that names socks, sandals and underpants; cattle of 106 to 114 centimetres at the shoulder in the Dutch river land.
Written: checked wool and cloaks with a hood among the Gauls (Diodorus, Martial). A guess: that Batavians wore checks, hoods and
trousers too, and each colour, for the dyes have gone.
"""
import math
from mathutils import Vector
import animals
from animals import RIGHT, UP, Stock, beak, bird_legs, frame, horn, joints, limb, plumage, spine, taper
import figure_finish as finish
from kit import S
from people import DRESS, CALM, Build, body, burden, firm, leg, loft, put, sole, walk
from sizes import SLIM, TALL
import north # its paints

S.update({'hairF': ('#b08a52', '#94703e', 5, ''), 'hairB': ('#7a5836', '#634527', 5, ''), 'nBlueD': ('#3c5468', '#304557', 8, ''), 'wCream': ('#e2d6bb', '#cbbd9e', 8, ''), 'wGrey': ('#8d8a80', '#77746b', 8, ''), 'wBrown': ('#7b5f46', '#654c37', 8, ''), 'wDark': ('#54463b', '#45392f', 8, ''), 'wMoss': ('#6f7650', '#5b6240', 8, ''), 'goose': ('#dcd8cc', '#c3beb1', 9, ''), 'gooseG': ('#8a857b', '#726d65', 9, ''), 'bill': ('#d98a3f', '#bf7430', 9, '')})

def axes(P):
    up = Vector((0, 0, 1)); turn, lean = P.get('turn', 0), P.get('lean', 0); ahead = Vector((math.sin(turn), -math.cos(turn), 0)); right = Vector((math.cos(turn), math.sin(turn), 0)); spine = up*math.cos(lean)+ahead*math.sin(lean); back = up*math.sin(lean)-ahead*math.cos(lean)
    return Vector(P['hip']), ahead, right, spine, back
def dressed(q, P, B, legs=None, shoes='leather', wraps=None):
    """Trousers, or bands round the calf, and closed shoes. They cover what body() leaves bare."""
    hip, ahead, right, spine, back = axes(P)
    for side, foot, roll in zip((-1, 1), P['feet'], P.get('pitch', (0, 0))):
        knee, ankle = leg(hip+right*side*B.hips, foot, roll, ahead, right*side); squeeze = lambda v: v-right*((v-hip).dot(right)*(1-SLIM)); knee, ankle = squeeze(knee), squeeze(ankle); top = squeeze(hip+right*side*B.hips)
        if legs: q.rod(top, knee, .033, .029, legs, 8); q.ball(*knee, .029, legs, 1, 8); q.rod(knee, ankle+Vector((0, 0, .012)), .029, .022, legs, 8)
        if wraps: [q.rod(ankle.lerp(knee, t), ankle.lerp(knee, t+.13), .0235, None, wraps if k % 2 else finish.shade(wraps, -20), 8) for k, t in enumerate((.12, .27, .42, .57))]
        x, y, z = ankle; sole(q, x, y, z, roll, .0215, .056, .024, -.022, .004, shoes); sole(q, x, y, z, roll, .018, .036, .02, .004, .018, shoes); q.rod(ankle, ankle+Vector((0, 0, .03)), .022, .021, shoes, 7)
def sleeves(q, P, B, grip, paint, edge=None):
    """Long sleeves to the wrist."""
    hip, ahead, right, spine, back = axes(P)
    for i, (side, name) in enumerate(((-1, 'left'), (1, 'right'))):
        hand = Vector(grip[name]); top = hip+right*(side*B.chest*SLIM)+back*(-B.reach*.5)+spine*(.14+B.rise); e = P.get('elbows'); from people import bend
        elbow, hand = bend(top, hand, .078, .078, Vector(e[i]) if e else right*(side*.7)-ahead*.6-Vector((0, 0, .5))); q.rod(top, elbow, .026, .023, paint, 8); q.ball(*elbow, .0225, paint, 1, 7); w = elbow.lerp(hand, .8); q.rod(elbow, w, .0225, .019, paint, 8); edge and q.rod(elbow.lerp(hand, .68), w+(hand-elbow)*.02, .0215, .0205, edge, 8)
def check(a, b, c): # thin lines both ways over one colour, and a light thread where they cross
    return lambda row, side: c if row % 3 == 1 and side % 4 == 1 else b if row % 3 == 1 or side % 4 == 1 else a
def cloak(q, P, B, paint, low, gap=3, n=18, rows=8, hem=None, wide=1., out=0.):
    """A square of thick wool over both shoulders. gap = how many folds stay open in front. paint may be a check."""
    hip, ahead, right, spine, back = axes(P); stands = abs(P['feet'][0][1]-P['feet'][1][1]); V = []; top = .168+B.rise
    for j in range(rows+1):
        t = j/rows; u = low+(top-low)*t; tight = max(0, (t-.72)/.28); w = ((.098+.01*(1-t))*(1-tight)+.03*tight)*wide; d = ((.066+stands*.3*(1-t)**2)*(1-tight)+.028*tight); c = hip+(spine*u if u > 0 else Vector((0, 0, u)))+back*(.012*(1-tight)+out*(1-t))-back*(B.reach*t)
        for i in range(n): a = -math.pi/2+(i+.5)*TAU/n; f = 1+.05*math.sin(i*2.1+.5)*(1-t)**.6*2; V.append(tuple(c+right*(w*f*math.cos(a))+back*(d*f*math.sin(a))))
    groups = {}
    for j in range(rows):
        for i in range(n):
            if min((i+1) % n, n-(i+1) % n) <= (gap-1)//2+.0 and gap and j < rows-1 and not (gap == 0): continue
            mt = paint(j, i) if callable(paint) else finish.shade(paint, (0, -16, 0, 13, -26, 0)[i % 6]); groups.setdefault(hem if hem and j == 0 else mt, []).append((j*n+i, j*n+(i+1) % n, (j+1)*n+(i+1) % n, (j+1)*n+i))
    for mt, quads in groups.items(): ids = sorted({i for f in quads for i in f}); at = {i: k for k, i in enumerate(ids)}; q.add([V[i] for i in ids], [tuple(at[i] for i in f) for f in quads], mt)
TAU = math.tau
def hood(q, P, B, grip, paint, peak=True):
    """Sewn to the cloak. The face looks out, and the point falls back."""
    hip, ahead, right, spine, back = axes(P); H = Vector(grip['head']); nod = P.get('nod', 0); face = Vector((0, 0, 1))*math.cos(nod)+ahead*math.sin(nod); front = ahead*math.cos(nod)-Vector((0, 0, 1))*math.sin(nod); at = lambda f, u: H-front*f+face*u
    loft(q, [(at(.012, -.085), .07, .046, .02), (at(.014, -.058), .05, .042, .02), (at(.018, -.02), .052, .043, 0), (at(.02, .018), .052, .045, 0), (at(.022, .044), .042, .037, 0), (at(.03, .064), .022, .022, 0), (at(.036, .07), .006, .006, 0)], paint, right, -front, dye=lambda row, side: finish.shade(paint, (-20, -24, 0, 12, 18, 10)[row]))
    if peak: q.rod(at(.03, .05), at(.072, .045), .027, .008, paint, 7)
def brooch(q, P, B, xs, u=.142, mat='bronzeL'):
    hip, ahead, right, spine, back = axes(P)
    for x in xs: c = hip+right*x+spine*(u+B.rise)-back*.052; q.ball(*c, .0155, mat, .9, 7); q.rod(c, c-spine*.03, .008, .005, mat, 5)

# ---------- who is who ----------
# Each one is a look and a way to walk. dress() puts the look on any pose, so the same person can walk, carry a jar, work and sit.
def stripes(q, P, B, g): # two narrow stripes on the tunic of Rome
    hip, ahead, right, spine, back = axes(P)
    for s in (-1, 1): q.rod(hip+right*(s*.026)+spine*.145-back*.046, hip+right*(s*.032)-back*.056, .0065, None, 'nMadder', 5)
def beads(q, P, B, g):
    hip, ahead, right, spine, back = axes(P)
    for i in range(5): c = hip+right*(-.03+.015*i)+spine*(.128-.012*(1-abs(i-2)/2))-back*.055; q.ball(*c, .007, ('nWeld', 'samian', 'nWoad')[i % 3], 1, 5)
def scarf(q, P, B, g):
    hip, ahead, right, spine, back = axes(P); N = hip+spine*.158-back*.014; loft(q, [(N-spine*.022, .06, .05, .05), (N+spine*.004, .057, .05, .04), (N+spine*.022, .043, .042, 0)], 'nWoad', right, back); q.rod(N-back*.05+right*.03, hip+spine*.07-back*.068+right*.034, .018, .016, 'nWoad', 7)
    for name in ('left', 'right'): q.ball(*g[name], .02, 'skinD', 1, 7)
    for side, foot, roll in zip((-1, 1), P['feet'], P.get('pitch', (0, 0))): _, a = leg(hip+right*side*B.hips, foot, roll, ahead, right*side); x, y, z = a; x *= SLIM; sole(q, x, y, z, roll, .023, .058, .026, -.022, -.008, 'woodD'); [q.rod((x-.022, y-d, z+.006), (x+.022, y-d, z+.006), .006, None, 'woodD', 5) for d in (.0, .032)] # straps over socks
def plates(q, P, B, g): # the belt of a soldier, which he keeps when he goes home
    hip, ahead, right, spine, back = axes(P)
    for i in range(6): a = -.9+.36*i; c = hip+right*(.062*math.sin(a))-back*(.052*math.cos(a))+spine*.042; q.ball(*c, .0125, 'bronzeL', .8, 6)
def baby(q, P, B, g): # he sleeps against her back in the same shawl
    hip, ahead, right, spine, back = axes(P); c = hip+spine*.115+back*.085; q.ball(*c, .052, 'wCream', 1.25, 10); q.ball(*(c+spine*.062+back*.006), .03, 'skinL', 1, 9); q.ball(*(c+spine*.074+back*.012), .027, 'hairF', .9, 8)
    for s in (-1, 1): q.rod(c+right*s*.045-spine*.03, hip+right*s*.055+spine*.1-back*.04, .016, .014, 'wMoss', 6)
def plaits(q, P, B, g):
    hip, ahead, right, spine, back = axes(P); H = Vector(g['head'])
    for s in (-1, 1): q.rod(H+right*s*.034-spine*.02+back*.01, hip+right*s*.042+spine*.1-back*.045, .013, .009, 'hairF', 6)
def horn_(q, P, B, g): # he calls them home with it
    hip, ahead, right, spine, back = axes(P); a = hip+right*.06+spine*.03-back*.05; q.rod(a, a+right*.03+spine*.045-back*.01, .008, .013, 'trim', 7); q.rod(a+right*.03+spine*.045-back*.01, a+right*.05+spine*.085, .013, .018, 'nCurd', 7)

W_ = dict(skin='skinL', belt='leather')
CH = finish.shade
LOOKS = {
    # --- of the town ---
    'nwoman': dict(build=Build(hips=.036, chest=.06, neck=.017, rise=.008, jaw=.023, brow=.01, cut='plait', sleeve=.5), body=dict(tunic='nMadder', skin='skinL', hair='hairF', long=True, hem='nWeld', belt='leather'), sleeves=('wCream', 'nWoad'), cloak=(check('nWoad', 'nBlueD', 'nCurd'), -.06, dict(gap=3)), brooch=(-.042, .042), extra=beads),
    'nman': dict(build=Build(hips=.034, chest=.068, neck=.022, jaw=.031, nose=.017, rise=.008, cut='waves', sleeve=.72), body=dict(tunic='nWoad', skin='skin', hair='hairB', hem='nWeld', beard=True, belt='leather'), legs='wBrown', sleeves=('nWoad',), cloak=('nOchre', -.005, dict(gap=3, hem=CH('nOchre', -34))), hood='nOchre'),
    'nroman': dict(build=Build(hips=.031, chest=.062, neck=.019, rise=.011, jaw=.026, brow=.006, cut='fringe', sleeve=.62), body=dict(tunic='white', skin='skinL', hair='hairF', hem='nMadder', belt='leather'), wraps='wCream', cloak=('nWoad', -.02, dict(gap=7, hem='nWeld')), brooch=(.05,), extra=stripes),
    'ncold': dict(build=Build(hips=.035, chest=.066, neck=.02, reach=.014, rise=-.004, jaw=.028, nose=.02, brow=.004, cut='curls', sleeve=.72), body=dict(tunic='ochre', skin='skinD', hair='hair', hem='wine', belt='woodD'), legs='wCream', shoes='nCurd', sleeves=('wine',), extra=scarf),
    'nchild': dict(k=.74, build=Build(hips=.032, chest=.056, neck=.016, nose=.009, jaw=.024, cut='fringe', sleeve=.72), body=dict(tunic='wCream', skin='skinL', hair='hairF', hem='nMadder', belt='leather'), legs='wGrey', sleeves=('wCream',), cloak=(check('nMadder', CH('nMadder', -30), 'nWeld'), -.0, dict(gap=3, n=14, rows=6))),
    'ngoosewoman': dict(build=Build(hips=.037, chest=.056, reach=.02, rise=-.01, belly=.04, jaw=.024, nose=.018, brow=.003, cut='knot', sleeve=.6), body=dict(tunic='wDark', skin='skin', hair='hairG', long=True, head='scarfW', apron='wCream', hem='nWoad', belt='leather'), sleeves=('wGrey',), cloak=(check('wMoss', CH('wMoss', -30), 'wGrey'), .03, dict(gap=3, rows=5)), brooch=(.0,), brooch_u=.11),
    'nboy': dict(k=.8, build=Build(hips=.026, chest=.052, neck=.016, nose=.01, jaw=.024, cut='waves', sleeve=.72), body=dict(tunic='nWeld', skin='skin', hair='hairB', hem='wDark', belt='leather'), legs='wBrown', sleeves=('nWeld',)),
    'ngirl': dict(k=.79, build=Build(hips=.032, chest=.051, neck=.015, nose=.009, jaw=.022, cut='plait', waist=.06, sleeve=.5), body=dict(tunic='nWoad', skin='skinL', hair='hairF', long=True, hem='nMadder', belt='nMadder'), sleeves=('wCream',), brooch=(-.036, .036), extra=plaits),
    'noldman': dict(k=.97, build=Build(hips=.028, chest=.056, reach=.022, nose=.021, brow=.003, jaw=.028, cut='bald', sleeve=.72), body=dict(tunic='wCream', skin='skin', hair='hairG', hem='wBrown', beard=True, belt='leather'), legs='wGrey', sleeves=('wCream',), cloak=('wDark', -.05, dict(gap=3, hem=CH('wDark', 30))), brooch=(.045,)),
    'nromana': dict(build=Build(hips=.037, chest=.061, neck=.016, rise=.011, jaw=.022, brow=.011, cut='knot', sleeve=.5), body=dict(tunic='wCream', skin='skinL', hair='hairB', long=True, mantle='nGreen', head='veil', hem='nMadder', belt='ochre'), sleeves=('wCream',)),
    'nveteran': dict(build=Build(hips=.037, chest=.076, neck=.024, jaw=.034, nose=.018, brow=.004, cut='crop', sleeve=.66), body=dict(tunic='nMadder', skin='skinD', hair='hairG', hem='wCream', belt='leather'), wraps='wGrey', cloak=('wBrown', -.03, dict(gap=7, hem=CH('wBrown', -28))), brooch=(.055,), extra=plates),
    'nbride': dict(build=Build(hips=.033, chest=.055, neck=.016, rise=.012, jaw=.021, brow=.012, cut='plait', waist=.075, sleeve=.5), body=dict(tunic='nGreen', skin='skin', hair='hairB', long=True, hem='nWeld', belt='nWeld'), sleeves=('nWeld',), brooch=(-.04, .04), extra=beads),
    'nsmallholder': dict(build=Build(hips=.04, chest=.073, belly=.026, neck=.022, jaw=.031, nose=.015, cut='curls', sleeve=.72), body=dict(tunic='wGrey', skin='skin', hair='hairF', hem='nMadder', beard=True, belt='leather'), legs='nBlueD', sleeves=('wGrey',)),
    'nmother': dict(build=Build(hips=.04, chest=.063, reach=.012, neck=.017, jaw=.023, brow=.009, cut='knot', sleeve=.5), body=dict(tunic='wBrown', skin='skinL', hair='hairF', long=True, hem='wCream', belt='leather', apron='wCream'), sleeves=('nMadder',), extra=baby),
    # --- at work ---
    'ntannerman': dict(build=Build(hips=.036, chest=.079, neck=.024, jaw=.033, nose=.016, cut='crop', sleeve=.3), body=dict(tunic='wCream', skin='skinD', hair='hair', hem='wDark', beard=True, belt='leather', apron='nHideR'), legs='wDark'),
    'ndairy': dict(build=Build(hips=.04, chest=.065, neck=.018, jaw=.024, brow=.01, cut='knot', sleeve=.5), body=dict(tunic='nWoad', skin='skinL', hair='hairF', long=True, hem='wCream', belt='leather', apron='wCream', head='scarfW')),
    'ncowherd': dict(k=.9, build=Build(hips=.027, chest=.055, reach=.012, neck=.018, nose=.014, jaw=.025, cut='fringe', sleeve=.72), body=dict(tunic='wCream', skin='skin', hair='hairB', hem='wMoss', belt='leather'), legs='wBrown', sleeves=('wCream',), cloak=('wMoss', .0, dict(gap=3, hem=CH('wMoss', -30))), hood='wMoss', extra=horn_),
    'nfarmer': dict(build=Build(hips=.034, chest=.07, reach=.014, neck=.021, nose=.018, brow=.005, cut='waves', sleeve=.72), body=dict(tunic='nOchre', skin='skinD', hair='hairB', hem='wDark', belt='leather'), legs='wGrey', sleeves=('nOchre',)),
    'nwoodcutter': dict(build=Build(hips=.036, chest=.08, neck=.025, jaw=.034, cut='crest', sleeve=.5), body=dict(tunic='nGreen', skin='skin', hair='hairF', hem='wDark', beard=True, belt='leather'), legs='wDark', wraps='wGrey'),
    'nbaker': dict(build=Build(hips=.04, chest=.072, belly=.03, neck=.022, jaw=.032, sleeve=.45), body=dict(tunic='wCream', skin='skin', hair='hairB', hem='nMadder', belt='nMadder', apron='white', head='cap'), legs='wGrey'),
    'nfoodwoman': dict(build=Build(hips=.039, chest=.063, neck=.017, jaw=.023, brow=.011, cut='plait', waist=.073, sleeve=.5), body=dict(tunic='nMadder', skin='skin', hair='hairB', long=True, hem='wCream', belt='leather', apron='wCream'), sleeves=('wGrey',), brooch=(-.04, .04)),
    'npotman': dict(build=Build(hips=.031, chest=.06, reach=.012, nose=.017, brow=.01, cut='fringe', sleeve=.72), body=dict(tunic='wGrey', skin='skinD', hair='hair', hem='nWoad', belt='leather', apron='sack'), legs='wBrown', sleeves=('wGrey',)),
    'nwatchman': dict(build=Build(hips=.034, chest=.074, rise=.012, neck=.022, jaw=.032, nose=.017, sleeve=.72), body=dict(tunic='nMadder', skin='skin', hair='hairB', hem='wDark', belt='leather'), legs='wDark', sleeves=('nMadder',), cloak=('wDark', -.02, dict(gap=3, hem=CH('wDark', 30))), hood='wDark'),
    'nbuilder': dict(build=Build(hips=.034, chest=.074, neck=.022, jaw=.03, cut='curls', sleeve=.4), body=dict(tunic='wCream', skin='skin', hair='hairF', hem='wBrown', belt='leather'), legs='wBrown'),
    'nfisher': dict(build=Build(hips=.028, chest=.057, reach=.014, jaw=.029, brow=.005, sleeve=.72), body=dict(tunic='nBlueD', skin='skinD', hair='hairG', hem='wGrey', beard=True, belt='rope', head='browncap'), legs='wGrey', sleeves=('nBlueD',)),
    'nbuyer': dict(build=Build(hips=.036, chest=.071, belly=.018, neck=.022, rise=.008, jaw=.032, nose=.019, brow=.004, cut='crop', sleeve=.62), body=dict(tunic='white', skin='skinD', hair='hair', hem='nMadder', belt='leather'), wraps='nMadder', cloak=('nMadder', -.06, dict(gap=7, hem='nWeld')), brooch=(.055,), extra=plates),
    'nmoverman': dict(build=Build(hips=.033, chest=.068, reach=.016, neck=.021, jaw=.03, cut='waves', sleeve=.72), body=dict(tunic='wBrown', skin='skin', hair='hairB', hem='nWeld', beard=True, belt='leather'), legs='wGrey', sleeves=('wBrown',)),
}
def lap(q, P, B, cloth, hem): # a long dress over the knees of somebody who sits: body() draws it short
    hip, ahead, right, spine, back = axes(P); K = []
    for side, foot in zip((-1, 1), P['feet']): knee, ankle = leg(hip+right*side*B.hips, foot, 0, ahead, right*side); K.append((hip+right*side*B.hips, knee, ankle.lerp(knee, .22)))
    for top, knee, low in K: q.rod(top, knee, .038, .037, cloth, 9); q.ball(*knee, .037, cloth, 1, 9); q.rod(knee, low, .037, .039, finish.shade(cloth, -12), 9); hem and q.rod(low.lerp(knee, .12), low, .0395, .0405, hem, 9)
    (a, b, c), (d, e, f) = K; m1, m2, m3 = (a+d)/2, (b+e)/2, (c+f)/2; q.rod(m1, m2, .034, .034, finish.shade(cloth, -20), 8); q.rod(m2, m3, .034, .036, finish.shade(cloth, -26), 8)
def dress(q, name, P):
    """One person in this pose. Returns where the hands and the head are."""
    L = LOOKS[name]; B = L['build']; g = body(q, P, shape=B, **L['body']); dressed(q, P, B, L.get('legs'), L.get('shoes', 'leather'), L.get('wraps'))
    if P.get('skirt'): lap(q, P, B, L['body']['tunic'], L['body'].get('hem'))
    if 'sleeves' in L: sleeves(q, P, B, g, *L['sleeves'])
    if 'cloak' in L: paint, low, more = L['cloak']; cloak(q, P, B, paint, low, **more)
    if 'hood' in L: hood(q, P, B, g, L['hood'])
    if 'brooch' in L: brooch(q, P, B, L['brooch'], L.get('brooch_u', .142 if len(L['brooch']) > 1 else .146))
    if 'extra' in L: L['extra'](q, P, B, g)
    return g

# ---------- how each of them walks, and what is in his hands ----------
def stick(q, g, lean=.0, high=.46): h = g['right']; q.rod((h.x+.006, h.y-.012, .0), (h.x, h.y+lean, high), .011, .009, 'nPlankL', 6)
def gait(name, p):
    """The pose of one step, and what he holds."""
    long = LOOKS[name]['body'].get('long'); s = {'nchild': .1, 'nboy': .1, 'ngirl': .08, 'ncold': .07, 'ngoosewoman': .06, 'noldman': .064}.get(name, DRESS if long else CALM); P = walk(p, s, scale={'nchild': .8}.get(name, LOOKS[name].get('k', 1))); up = P['hip'][2]-.19; H = P['hands']; hold = None
    if name == 'nwoman': H[0] = (-.07, -.06, .2+up); hold = lambda q, g: firm(q, g['left'].z, lambda o: o.basket(g['left'].x-.045, g['left'].y-.03, g['left'].z-.085, .68, 'nCheese'))
    elif name == 'nman': hold = stick
    elif name == 'nroman': # a tablet of wax: he can read what the camp orders
        H[0] = (-.05, -.1, .275+up); hold = tablet
    elif name == 'ncold': P.update(lean=.11, nod=.08, hands=[(.05, -.098, .272+up), (-.05, -.108, .245+up)], elbows=[(-1, -.2, -.6), (1, -.2, -.6)])
    elif name == 'nchild': # seven years old, with a goose feather
        H[1] = (.1, -.06, .36+up); hold = lambda q, g: (q.rod(g['right'], g['right']+Vector((.02, -.02, .12)), .006, .004, 'goose', 5), q.rod(g['right']+Vector((.01, -.01, .05)), g['right']+Vector((.022, -.022, .13)), .017, .006, 'goose', 5))
    elif name == 'ngoosewoman': # a hazel rod that she hardly needs
        P.update(lean=.2, nod=.06); P['hands'] = [(-.085, -.05, .2+up), (.13, -.09, .3+up)]; hold = lambda q, g: q.rod((g['right'].x-.01, g['right'].y+.06, g['right'].z-.12), (g['right'].x+.03, g['right'].y-.2, g['right'].z+.17), .0075, .004, 'nPlankL', 5)
    elif name == 'nboy': P.update(lean=.12, nod=-.2); hold = lambda q, g: (q.ball(g['right'].x+.005, g['right'].y-.01, g['right'].z-.014, .017, 'fruitR', 1, 7))
    elif name == 'ngirl': H[0] = (-.05, -.09, .25+up); H[1] = (.05, -.09, .25+up); hold = lambda q, g: (q.leaves(0, g['left'].y-.03, g['left'].z+.03, .045, ('leafB', 'nWeld', 'nCurd'), .9, 26, .028))
    elif name == 'noldman': P.update(lean=.2, nod=.05); H[1] = (.11, -.07, .235+up); hold = lambda q, g: stick(q, g, .02, .33)
    elif name == 'nromana': H[0] = (-.0, -.08, .3+up); P.update(nod=.03)
    elif name == 'nveteran': P.update(lean=-.0, nod=-.05); H[0] = (-.085, .0, .2+up)
    elif name == 'nbride': P.update(nod=-.05); H[1] = (.085, -.05, .2+up); hold = lambda q, g: firm(q, g['right'].z, lambda o: o.turn(g['right'].x+.01, g['right'].y-.01, g['right'].z-.1, [(.03, 0), (.042, .05), (.03, .085), (.034, .1)], 'greyC', 10))
    elif name == 'nsmallholder': P.update(lean=.08, hands=[(-.1, -.04, .215+up), (.1, -.04, .215+up)]); hold = lambda q, g: q.rod((.1, .02, .30+up), (.12, -.05, .2+up), .0, .0, 'rope', 4) if False else None
    elif name == 'nmother': P.update(lean=.13, nod=.04); H[0] = (-.03, -.08, .27+up); H[1] = (.05, -.085, .25+up)
    elif name == 'ntannerman': H[0] = (-.075, -.095, .26+up); hold = lambda q, g: [q.add([(g['left'].x-.01+x, g['left'].y-.01+d, g['left'].z+.02-h*1.0) for x, h in ((-.05, 0), (.05, 0), (.06, .12), (.03, .17), (-.03, .15), (-.055, .11))]+[], [tuple(range(6))], c) for d, c in ((-.008, 'nHideR'), (.008, 'nHideD'))]
    elif name == 'ncowherd': P.update(lean=.05, nod=-.04); hold = lambda q, g: stick(q, g, .0, .42)
    elif name == 'nbuyer': P.update(lean=-.02, nod=-.02); H[0] = (-.05, -.1, .275+up); hold = tablet
    return P, hold
def tablet(q, g): h = g['left']; firm(q, h.z, lambda o: (o.box(h.x-.03, h.y-.05, h.z-.006, h.x+.045, h.y+.005, h.z+.006, 'nPlankL'), o.box(h.x-.022, h.y-.044, h.z+.006, h.x+.037, h.y-.001, h.z+.0075, 'nHideD')))
def scaled(m, name, draw): k = LOOKS[name].get('k', 1); put(m, draw, k=k) if k != 1 else draw(m)
def walks(name):
    def draw(m, p):
        P, hold = gait(name, p); scaled(m, name, lambda q: (lambda g: hold and hold(q, g))(dress(q, name, P)))
    return draw
def with_jar(name): # water from the well or the river, as in the south
    def draw(m, p):
        P, hold = gait(name, p); burden(P, p, P['lean']+.129, .57); z = P['hip'][2]; P['hands'][0] = (-.089, -.024-.16*P['lean'], z+.222)
        def figure(q): g = dress(q, name, P); h = g['head']; z = g['top']-.102; firm(q, z, lambda o: o.jar(h.x-.095, h.y+.024, z, 1.05, 'greyC')); name in ('nman', 'noldman', 'ncowherd') and hold(q, g)
        scaled(m, name, figure)
    return draw
def sitting(name, turn, lawn): # the poses of theatre.py: still, laughs, leans to a neighbour, and on the grass
    woman = LOOKS[name]['body'].get('long')
    def draw(m, p):
        if lawn: i = round(p*2) % 2; a = .05 if woman else 0; P = dict(hip=(0, .035, .04/TALL), lean=(.16, -.16)[i], nod=(.02, -.3)[i], turn=(0, .25)[i], feet=((-.035+a, -.068, 0), (.035+a*1.2, -.075, 0)), hands=[((-.045, -.075, .097), (-.09, .1, .024))[i], (.045, -.075, .102)], elbows=((-1, .3, -.2), (1, .2, -.3)))
        else: i = round(p*3) % 3; a = .6 if woman else 1; knee = lambda s: (s*.064*a, -.09, .125); P = dict(hip=(0, .04, .115/TALL), lean=(.27, -.12, .25)[i], nod=(.06, -.3, .16)[i], turn=(0, .1, .45)[i], feet=((-.068*a, -.075, 0), (.068*a, -.085, 0)), hands=[[knee(-1), knee(1)], [(-.03, -.115, .235), (.03, -.12, .245)], [knee(-1), (.02, -.12, .217)]][i], elbows=((-1, .1, -.2), (1, .1, -.2)))
        if woman: P['skirt'] = True
        put(m, lambda q: dress(q, name, P), k=LOOKS[name].get('k', 1), rot=turn*math.pi/4)
    return draw
TOWN = ('nman', 'nwoman', 'nroman', 'nmother', 'ncold', 'nbride', 'nsmallholder', 'nromana', 'nboy', 'nveteran', 'ngoosewoman', 'nchild', 'noldman', 'ngirl')

# ---------- at work, on the way ----------
def loaded(name, arms, load, thing):
    """A load on the body: the poses of people.person()."""
    def draw(m, p):
        from people import person
        seen = {}
        # person() knows the poses but not these clothes, so it only tells where the body goes
        import people
        keep = people.body
        def body_(q, P, **look): seen['P'] = P; return dress(q, name, P)
        people.body = body_
        try: g = person(m, p, arms=arms, load=load, **LOOKS[name]['body'])
        finally: people.body = keep
        m.at(*g.get('shift', (0, 0, 0))); thing(m, g, seen['P'], p); m.at()
    return draw
def pails(m, g, P, p):
    import people
    def hang(q, x, y): q.turn(x, y, .125, [(.05, 0), (.064, .1), (.055, .1), (.048, .08)], 'nPlankL', 11); q.turn(x, y, .16, [(.058, 0), (.0605, .018)], 'nPost', 11); q.cyl(x, y, .2, .215, .053, None, 'nCurd', 11)
    people.yoke(m, p, hang, .19)
def pots(m, g, P, p):
    import people
    def hang(q, x, y): q.turn(x, y, .125, [(.05, 0), (.07, .035), (.06, .035)], 'cane', 10); [q.jar(x+a, y+b, .14, .74, c) for a, b, c in ((-.03, -.02, 'greyC'), (.03, -.02, 'nTuffL'), (0, .03, 'greyC'))]
    people.yoke(m, p, hang, .2)
def loaves(m, g, P, p): # a deep basket on his back, with straps, and bread to its rim
    z = P['hip'][2]; firm(m, z+.02, lambda q: (q.turn(0, .125, z-.02, [(.055, 0), (.07, .09), (.082, .18), (.07, .18)], 'cane', 11), [q.ball(.035*math.cos(a), .125+.035*math.sin(a), z+.17+.012*(i % 2), .034, 'bread', .7, 8) for i, a in enumerate((.4, 1.9, 3.4, 4.9))], q.ball(0, .125, z+.2, .033, 'bread', .7, 8))); [m.rod((s*.05, -.055, z+.1), (s*.055, .075, z+.165), .009, None, 'leather', 5) for s in (-1, 1)]
def beets(m, g, P, p): l, r = g['left'], g['right']; x, y, z = (l.x+r.x)/2, (l.y+r.y)/2-.035, (l.z+r.z)/2-.045; import people; firm(m, z, lambda q: people.vegetables(q, x, y, z, 1.2, 3))
def timber(m, g, P, p): z = P['hip'][2]+.155; firm(m, z, lambda q: q.rod((.1, -.36, z+.035), (.1, .42, z-.0), .032, .03, 'nPlankL', 8) or q.rod((.1, -.362, z+.035), (.1, -.36, z+.035), .026, None, 'cut', 8))
def hoe(m, g, P, p): h = g['right']; d = Vector((-.1, .9, .2)).normalized(); a, b = h-d*.1, h+d*.38; m.rod(a, b, .011, None, 'nPlankL', 6); m.rod(b-Vector((.0, 0, -.01)), b+Vector((.0, .02, -.09)), .01, .028, 'iron', 6)
def axe_(m, g, P, p): h = g['right']; d = Vector((-.06, .9, .22)).normalized(); a, b = h-d*.08, h+d*.3; m.rod(a, b, .012, None, 'nPlankL', 6); m.box(b.x-.012, b.y-.03, b.z-.09, b.x+.012, b.y+.02, b.z+.015, 'iron'); m.box(b.x-.006, b.y-.038, b.z-.11, b.x+.006, b.y+.028, b.z-.085, 'steel')
def lantern(m, g, P, p): h = g['left']; r = g['right']; m.rod(h, h-Vector((0, 0, .04)), .005, None, 'iron', 4); firm(m, h.z-.04, lambda q: (q.cyl(h.x, h.y-.0, h.z-.115, h.z-.05, .026, None, 'fire', 9), q.cyl(h.x, h.y, h.z-.12, h.z-.108, .032, None, 'iron', 9), q.turn(h.x, h.y, h.z-.055, [(.032, 0), (.006, .03)], 'iron', 9), [q.rod((h.x+.027*math.cos(a), h.y+.027*math.sin(a), h.z-.115), (h.x+.027*math.cos(a), h.y+.027*math.sin(a), h.z-.052), .004, None, 'iron', 4) for a in (.6, 2.2, 3.8, 5.3)])); m.rod((r.x+.01, r.y-.02, .0), (r.x, r.y+.01, .5), .012, .01, 'nPost', 6); m.rod((r.x, r.y+.01, .46), (r.x+.05, r.y-.02, .52), .009, .005, 'iron', 5)
def eeltraps(m, g, P, p): # two baskets for eels on his shoulder, made from the willows by the water
    z = P['hip'][2]+.15
    def draw(q):
        for s, h in ((.0, .0), (.02, .07)): a, b = Vector((.11+s*.4, -.2, z+.02+h)), Vector((.11+s*.4, .28, z+.05+h)); q.rod(a, a.lerp(b, .3), .046, .037, 'cane', 9); q.rod(a.lerp(b, .3), b, .037, .012, 'nWand', 9); [q.rod(a.lerp(b, t), a.lerp(b, t+.03), .047-.03*t, None, 'nPlank', 9) for t in (.02, .3, .6)]
    firm(m, z, draw)
def nmover(m, p): # he carries the chest and the bedding, and their daughter has the goose
    def man(q):
        def pack(o, g, P, p_): z = P['hip'][2]; firm(o, z, lambda c: (c.box(-.085, .07, z-.03, .085, .17, z+.09, 'nPlankL'), [c.box(-.088, .067, z+h, .088, .173, z+h+.014, 'nPost') for h in (-.01, .06)], c.rod((-.11, .12, z+.135), (.11, .12, z+.135), .05, None, 'nWoad', 10), [c.rod((x, .12, z+.135), (x+.008, .12, z+.135), .053, None, 'rope', 10) for x in (-.06, .05)], c.turn(.0, .12, z+.18, [(.03, 0), (.045, .03), (.05, .055), (.04, .055)], 'greyC', 10))); [o.rod((s*.05, -.055, z+.1), (s*.055, .075, z+.165), .009, None, 'leather', 5) for s in (-1, 1)]
        loaded('nmoverman', 'swing', (.3, 1.1), pack)(q, p)
    put(m, man, -.1, .02, k=1)
    def child(q):
        P = walk((2*p+.125) % 1, .1, scale=1.3); up = P['hip'][2]-.19; P['hands'] = [(-.05, -.09, .25+up), (.05, -.095, .25+up)]; g = dress(q, 'ngirl', P); q.ball(0, g['left'].y-.03, g['left'].z+.015, .052, 'goose', .85, 10); q.rod((.03, g['left'].y-.05, g['left'].z+.03), (.05, g['left'].y-.08, g['left'].z+.12), .016, .013, 'goose', 7); q.ball(.05, g['left'].y-.088, g['left'].z+.125, .018, 'goose', 1, 7); q.rod((.05, g['left'].y-.1, g['left'].z+.123), (.05, g['left'].y-.125, g['left'].z+.117), .008, .003, 'bill', 5)
    put(m, child, .13, -.05, k=.66)
WORK = {'ntannerman': walks('ntannerman'), 'ncowherd': walks('ncowherd'), 'nbuyer': walks('nbuyer'), 'ndairy': loaded('ndairy', 'yoke', (.27, .9), pails), 'npotman': loaded('npotman', 'yoke', (.31, .96), pots), 'nbaker': loaded('nbaker', 'swing', (.26, .8), loaves), 'nfoodwoman': loaded('nfoodwoman', 'front', (.16, .6), beets),
    'nbuilder': loaded('nbuilder', 'bundle', (.3, 1), timber), 'nfarmer': loaded('nfarmer', 'bundle', (.1, .3), hoe), 'nwoodcutter': loaded('nwoodcutter', 'bundle', (.1, .3), axe_), 'nfisher': loaded('nfisher', 'bundle', (.2, .6), eeltraps), 'nwatchman': loaded('nwatchman', 'tool', None, lantern)}

# ---------- animals ----------
COW = Stock(.335, .86, .222, .52, .29, .14, .039)
def cow_head(m, coat, blaze, nod, udder=False, young=False):
    loft(m, [(Vector((0, y, (z+b)/2)), w, (z-b)/2, 0) for y, z, b, w in ((-.4, .93+nod, .72+nod, .092), (-.27, .97+nod*.5, .63+nod, .128), (-.12, .985, .55, .152), (.03, .99, .54, .165))], coat, RIGHT, -UP, 12); poll, nose = Vector((0, -.4, .9+nod)), Vector((0, -.66, .64+nod))
    taper(m, poll, nose, [(-.2, .085, .08), (.08, .135, .14), (.43, .115, .13), (.78, .085, .085), (1, .09, .06)], coat); taper(m, poll+Vector((0, -.05, .03)), nose+Vector((0, -.04, .035)), [(0, .03, .07), (.5, .04, .1), (1, .045, .07)], blaze); taper(m, poll, nose, [(.84, .094, .08), (1, .112, .085), (1.1, .095, .06)], 'face')
    for s in (-1, 1): m.rod(poll+Vector((s*.09, .03, -.02)), poll+Vector((s*.25, .07, -.04)), .046, .02, coat, 7); m.ball(s*.115, -.5, .87+nod, .024, 'ink', .83, 7); m.ball(s*.055, -.72, .66+nod, .019, 'dark', .74, 6); young or horn(m, s, [(.06, -.41, .98+nod, .046), (.15, -.43, 1.04+nod, .038), (.19, -.5, 1.1+nod, .028), (.17, -.56, 1.17+nod, .014)], 'trim', 'dark')
def cow(m, p, moves, coat, patch, still=False): # short in the leg, short in the horn: a metre and a little at the withers
    def draw(q):
        spine(q, COW, coat, False)
        for side in (-1, 1):
            for rear in (False, True): limb(q, COW, side, rear, joints(COW, p, side, rear, moves), coat, coat)
        nod = .024*math.sin(4*math.pi*p) if moves else (-.02, -.05, -.02, .0)[frame(p)]; put(q, cow_head, k=1, coat=patch if still else coat, blaze=patch, nod=nod)
        root = Vector((0, 1.02, .86)); end = Vector((.05*math.sin(TAU*p), 1.12, .36)); q.rod(root, end, .034, .02, coat, 7); q.rod(end, end-Vector((0, 0, .14)), .045, .02, 'hair', 7); q.ball(0, .68, .47, .1, 'nHideW', .8, 9); [q.ball(s*.045, .66, .385, .02, 'nHideW', 1.5, 6) for s in (-1, 1)]
        for y, z, x, r in ((.16, .74, .1, .15), (.66, .72, .09, .15), (.42, .86, .03, .15)) if patch == 'nCowW' else (): q.ball(x, y, z, r, patch, .9, 9); q.ball(-x, y+.1, z-.03, r, patch, .9, 9)
    put(m, draw, y=-.13, k=COW.height)
def ngoose(m, p, moves=True, coat='goose', wing='gooseG'):
    plumage(m, .185, .062, .098, coat, wing, 'goose', .03); i = frame(p); low = 0 if moves else (0, .62, 1, .3)[i]; neck = Vector((0, -.07, .11)); mid = Vector((0, -.1-.02*low, .17-.07*low)); head = Vector((0, -.108-.045*low, .225-.19*low)); m.rod(neck, mid, .034, .022, coat, 8); m.rod(mid, head, .022, .02, coat, 8); beak(m, head, .026, .032, coat, 'bill', .2)
    steps = [((q-.25)*.16, 0) if q < .5 else ((.75-q)*.16, .018) for q in (p, (p+.5) % 1)] if moves else [(-.012, 0), (.012, 0)]; bird_legs(m, steps, .075, 'bill')

def calf(m, p, moves): # born in March, all legs
    def draw(q):
        spine(q, COW, 'nCowR', False)
        for side in (-1, 1):
            for rear in (False, True): limb(q, COW, side, rear, joints(COW, p, side, rear, moves), 'nCowR', 'nCowR')
        nod = .03*math.sin(4*math.pi*p) if moves else (.02, -.03, -.06, .0)[frame(p)]; put(q, cow_head, k=1, coat='nCowR', blaze='nCowW', nod=nod, young=True); root = Vector((0, 1.02, .86)); end = Vector((.07*math.sin(TAU*p), 1.16, .5)); q.rod(root, end, .032, .02, 'nCowR', 7); q.rod(end, end-Vector((0, 0, .1)), .035, .016, 'hair', 7)
    put(m, draw, y=-.06, k=COW.height*.62, wide=.86)
S.update({'beaver': ('#6b4a33', '#543826', 9, ''), 'beaverD': ('#4a352a', '#3a2920', 9, ''), 'nWake': ('#b9cbd0', '#9fb5bc', 9, '')})
def beaver(m, p, swims):
    """A sight and no good: nobody hunts him in this game. In the water only his head and back show. On land he sits up with a branch."""
    i = frame(p); a = TAU*p
    if swims:
        z = .006*math.sin(a); m.ball(0, .02, .01+z, .062, 'beaver', .6, 10); m.ball(0, -.085, .022+z, .036, 'beaver', .85, 9); m.ball(0, -.116, .018+z, .018, 'beaverD', .8, 7); [m.ball(s*.022, -.075, .05+z, .009, 'beaverD', 1, 5) for s in (-1, 1)]; m.rod((0, .08, .008), (.02*math.sin(a), .19, .006), .024, .03, 'beaverD', 7)
        for s in (-1, 1): m.rod((s*.03, -.1, .003), (s*(.1+.012*i), .1+.02*i, .003), .0055, .003, 'nWake', 4); m.rod((s*.05, .0, .003), (s*(.15+.012*i), .17+.02*i, .003), .004, .002, 'nWake', 4)
        return
    n = (0, .008, 0, -.006)[i]; m.turn(0, .03, 0, [(.05, 0), (.07, .04), (.062, .1), (.042, .15)], 'beaver', 12); m.ball(0, -.005, .175+n, .043, 'beaver', .92, 10); m.ball(0, -.042, .166+n, .024, 'beaverD', .8, 8); [m.ball(s*.03, .01, .207+n, .012, 'beaverD', 1, 6) for s in (-1, 1)]; [m.ball(s*.018, -.036, .186+n, .006, 'ink', 1, 5) for s in (-1, 1)]; [m.rod((s*.045, -.02, .1), (s*.018, -.065, .13+n), .014, .011, 'beaver', 6) for s in (-1, 1)]; [m.ball(s*.045, -.03, .012, .022, 'beaverD', .6, 7) for s in (-1, 1)]; m.rod((0, .07, .015), (.02, .19, .008), .022, .034, 'beaverD', 8)
    m.rod((-.09, -.07, .135+n), (.1, -.075, .15+n), .01, .006, 'nPlankL', 5); [m.ball(.1+.02*k, -.075, .155+.012*k+n, .018, 'nWilA', .8, 6) for k in range(2)]
FIGURES = {**{n: walks(n) for n in TOWN}, **{n+'_jar': with_jar(n) for n in TOWN}, **{f'seated{d}_{n}': sitting(n, d, False) for n in TOWN for d in (0, 1)}, **{f'lawn{d}_{n}': sitting(n, d, True) for n in TOWN for d in (0, 1)}, **WORK, 'nmover': nmover,
    **{f'ncow{k}{"_walk" if w else ""}': (lambda m, p, w=w, c=c, b=b: cow(m, p, w, c, b)) for w in (0, 1) for k, c, b in (('A', 'nCowR', 'nCowW'), ('B', 'nCowK', 'nCowK'), ('C', 'nCowD', 'nCowD'))}, 'ncalf': lambda m, p: calf(m, p, False), 'ncalf_walk': lambda m, p: calf(m, p, True),
    **{f'ngoose{k}{"_walk" if w else ""}': (lambda m, p, w=w, c=c, b=b: ngoose(m, p, bool(w), c, b)) for w in (0, 1) for k, c, b in (('A', 'goose', 'goose'), ('B', 'goose', 'gooseG'), ('C', 'gooseG', 'wDark'))}, 'nbeaver': lambda m, p: beaver(m, p, False), 'nbeaver_swim': lambda m, p: beaver(m, p, True)}
FRAMES = {**{n: 4 for n in FIGURES if n.startswith(('ncow', 'ncalf', 'ngoose', 'nbeaver')) and not n.startswith(('ngoosewoman', 'ncowherd'))}, **{n: 3 for n in FIGURES if n.startswith('seated')}, **{n: 2 for n in FIGURES if n.startswith('lawn')}}
