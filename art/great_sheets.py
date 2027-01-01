"""From the raw states of great_grow.py to what the game reads: small pictures for pack.py and one table for each work.

python3 art/great_sheets.py SPRITES OUT WORK ...     pictures into SPRITES (the s folder of make.sh), OUT/WORK.json
python3 art/great_sheets.py SPRITES OUT kit
python3 art/great_sheets.py SPRITES OUT WORK:looks       only the looks and the other answers again

The game takes all that stays from the picture of the finished work. A map says from which state on each pixel is there. So a patch
holds only what is covered later. See docs/plan/32-monuments.md, "The file that the art writes".
"""
import sys, os, json, math, numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from reduce import blur, lab, shadow, COLOURS
from detail_finish import PALETTE, closest
# Some works are saved a little more: fewer colours, a wider rule for repeated pieces, and more light that waits. Look at them when you change this.
SPARE = {'great_temple': dict(FEW=32, SAME=.1, SHADE=34), 'great_bronze': dict(FEW=40, SHADE=34), 'forum': dict(FEW=32, SAME=.1, SHADE=34), 'amphitheatre': dict(FEW=26, SAME=.1, SHADE=40), 'colosseum': dict(FEW=32, SAME=.1, SHADE=40), 'great_circus': dict(FEW=32, SAME=.1, SHADE=40)}
RAW = os.environ.get('TMPDIR', '/private/tmp') + '/great/'
TABLE = np.array(COLOURS, np.uint8)
FEW = 64        # colours for what is covered later
SEEN = .06      # so large a difference of colour one can see at double size
SHADE = 24      # a change of light smaller than this is left out until the part itself changes
SAME = .06      # a repeated piece may differ so much for the eye from its first picture

def shrink(a, k=4):
    H, W = a.shape[0] // k, a.shape[1] // k; al = a[..., 3:] / 255
    pm = np.concatenate([a[..., :3] * al, al], 2).reshape(H, k, W, k, 4).mean((1, 3)); A = pm[..., 3]
    return pm[..., :3] / np.maximum(A, 1e-6)[..., None], A
def ink(rgb, A): # as the public buildings are reduced
    on = A > .5; r = np.clip(rgb + (rgb - blur(rgb, on)) * .45, 0, 255); g = r.mean(2, keepdims=True); r = np.clip(g + (r - g) * .97, 0, 255)
    glare = np.maximum(0, r.mean(2) - 211); r = r - glare[..., None] * [.18, .34, .57]; out = np.zeros((*on.shape, 4), np.uint8)
    if on.any(): out[on] = PALETTE[closest(lab(r[on]), 1.03)]
    return out
def crumbs(m, least=3):
    for _ in range(2):
        p = np.pad(m.astype(np.uint8), 1); n = sum(np.roll(np.roll(p, a, 0), b, 1) for a in (-1, 0, 1) for b in (-1, 0, 1))[1:-1, 1:-1]; m = m & (n >= least)
    return m
def spread(m, n, out): # n steps wider, or narrower
    for _ in range(n):
        p = np.pad(m, 1, constant_values=not out); q = [p[1:-1, 1:-1], p[:-2, 1:-1], p[2:, 1:-1], p[1:-1, :-2], p[1:-1, 2:]]
        m = np.logical_or.reduce(q) if out else np.logical_and.reduce(q)
    return m
raw = lambda path: np.asarray(Image.open(path).convert('RGBA'), np.float32)
def turned(x, y, side):
    for _ in range(side): x, y = y, -x
    return x, y
def pixels(x, y, up, side): X, Y = turned(x, y, side); return math.floor((X + Y) * 40 + .5), math.floor((X - Y) * 20 - up * 49 + .5)
def finer(name): return name.replace(' ', '-')

class Side:
    """One work from one side: a picture for each state, each a full frame of colours."""
    def __init__(s, name, side):
        s.name, s.side, s.dir = name, side, f'{RAW}{name}_{side}/'; s.log = L = json.load(open(s.dir + 'log.json')); s.W, s.H, s.foot = L['W'], L['H'], L['foot']; s.rows, s.parts = L['rows'], L['parts']
        s.finished = ink(*shrink(raw(s.dir + 'finished.png'))); s.states()
    def states(s): # what one sees after each state. Small changes of light wait, so that a patch stays small
        W, H = s.W, s.H; hi = np.zeros((H * 4, W * 4, 4), np.float32); flat = np.zeros((H, W, 3), np.float32); cur = np.zeros((H, W, 4), np.uint8); hull = json.load(open(s.dir + 'hull.json')); s.changed = []; s.colour = []
        for r in s.rows:
            if not r.get('file'): s.changed.append(None); s.colour.append(None); continue
            x0, y0, x1, y1 = r['box']; im = raw(s.dir + r['file'])[:(y1 - y0) * 4, :(x1 - x0) * 4]; hi[y0 * 4:y0 * 4 + im.shape[0], x0 * 4:x0 * 4 + im.shape[1]] = im
            box = np.s_[max(0, y0 - 2):min(H, y1 + 2), max(0, x0 - 2):min(W, x1 + 2)]; a0, b0 = box[1].start, box[0].start
            rgb, A = shrink(hi[box[0].start * 4:box[0].stop * 4, box[1].start * 4:box[1].stop * 4]); new = ink(rgb, A); c = cur[box]; on, was = new[..., 3] > 0, c[..., 3] > 0
            own = Image.new('L', (on.shape[1], on.shape[0])); pen = ImageDraw.Draw(own)
            for k in r['adds'] + r['takes']:
                q = hull.get(k, []); k not in s.log['aside'] and len(q) > 2 and pen.polygon([(a - a0, b - b0) for a, b in q], fill=1)
            soft = (np.abs(rgb - flat[box]).max(2) > np.where(np.asarray(own) > 0, 5, SHADE)) & (np.abs(new[..., :3].astype(int) - c[..., :3]).max(2) > 0)
            ch = crumbs(soft & on); ch = (on != was) | (on & (ch | spread(spread(ch, 3, True), 3, False))); flat[box][ch] = rgb[ch]; c[ch] = new[ch]
            full = np.zeros((H, W), bool); full[box] = ch; s.changed.append(full); s.colour.append(cur.copy())
    def share(s):
        """map: from which state on a pixel is the finished one, 1 for the first. temp: what each state shows that is covered later. gone: what it leaves empty."""
        H, W = s.H, s.W; last = np.zeros((H, W), int); there = np.zeros((H, W), bool)
        for i, ch in enumerate(s.changed):
            if ch is not None: last[ch] = i + 1; there[ch] = s.colour[i][ch][:, 3] > 0
        fin = s.finished[..., 3] > 0; end = max(i for i, c in enumerate(s.changed) if c is not None) + 1
        s.map = np.where(fin, np.where(there, last, end), 0); s.temp = []; s.gone = []
        # A finished pixel that differs much from what its state showed comes with the last part, not before: then the sun was another.
        final = s.colour[end - 1]; far = fin & there & (np.abs(final[..., :3].astype(int) - s.finished[..., :3]).max(2) > 60); s.map[far] = end; late = far & (last < end)
        for i, ch in enumerate(s.changed):
            if ch is None: s.temp.append(None); s.gone.append(None); continue
            now = s.colour[i][..., 3] > 0; keep = ch & ((s.map > i + 1) | (s.map == 0)); # 0: it is gone before the end
            s.temp.append(keep & now); s.gone.append(ch & ~now & spread(~now, 0, True) & s.shown_before(i))
        stray = there & ~fin; s.temp[end - 1] &= ~stray; s.gone[end - 1] |= stray # an edge that the picture of the finished work does not have
        s.pool = np.concatenate([s.colour[i][t][:, :3] for i, t in enumerate(s.temp) if t is not None and t.any()])
    def paint(s, P):
        H, W = s.H, s.W; s.pic = []; s.of = {}
        for i, t in enumerate(s.temp):
            if t is None: s.pic.append(None); continue
            pic = np.zeros((H, W, 4), np.uint8)
            if t.any(): c, back = np.unique(s.colour[i][t][:, :3], axis=0, return_inverse=True); pic[t, :3] = np.array([P[tuple(q)] for q in c.tolist()], np.uint8)[back.reshape(-1)]; pic[t, 3] = 255
            s.pic.append(pic)
    def begin(s, name, x, y):
        """The first state is the small work and what is new round it. Its pixels come from the picture of the small one."""
        old = Side.__new__(Side); old.dir = f'{RAW}{name}_{s.side}/'; L = json.load(open(old.dir + 'log.json')); a = ink(*shrink(raw(old.dir + 'finished.png'))); u, v = pixels(x, y, 0, s.side); dx, dy = (s.W - L['W']) // 2 + u, (s.H - s.log['foot']) - (L['H'] - L['foot']) + v
        i = next(i for i, p in enumerate(s.pic) if p is not None); m = np.zeros_like(s.pic[i]); m[dy:dy + a.shape[0], dx:dx + a.shape[1]] = a; on = m[..., 3] > 0; t = s.pic[i][..., 3] > 0; ok = on & t; ok[ok] = apart(m[ok], s.pic[i][ok]) <= SAME; done = (s.map > 0) & (s.map <= i + 1)
        rest = (t & ~ok) | (on & ~ok & ~done); q = np.zeros_like(m); q[rest] = np.where(done[rest][:, None], s.finished[rest], s.pic[i][rest]); stray = on & ~t & ~done; s.stray = int(stray.sum()); s.pic[i] = q; s.first = (a, f'gwf_{name}_0', L); s.of[i] = ('first', u, v) # the game puts foot on foot, so only the way between the two feet counts
    def shown_before(s, i): return next((s.colour[k][..., 3] > 0 for k in range(i - 1, -1, -1) if s.colour[k] is not None), np.zeros((s.H, s.W), bool))
    def repeat(s, ends):
        """A state that looks like an earlier one, moved: the game draws the old picture at the new place, and then only what is not right."""
        first = {}; s.of = {}; H, W = s.H, s.W; page = np.zeros((H, W, 4), np.uint8)
        price = lambda m: int(m.sum()) + 2 * int((m[:, 1:] != m[:, :-1]).sum()) # about what it costs on a sheet
        for i, pic in enumerate(s.pic):
            if pic is None: continue
            t = pic[..., 3] > 0; page[s.gone[i]] = 0; page[t] = pic[t]; r = s.rows[i]; part = s.parts[r['part']]; key = (part['piece'], r['state'], part['load']); done = (s.map > 0) & (s.map <= i + 1)
            shut = np.zeros((H, W), bool); [np.logical_or(shut, (s.map > 0) & (s.map <= k + 1), out=shut) for k in ends if k < i] # laid already, so nothing may fall on it
            if not part['piece'] or t.sum() < 60: continue
            at = pixels(*part['at'], s.side); best = None
            for j in first.get(key, []):
                old = pixels(*s.parts[s.rows[j]['part']]['at'], s.side); dx, dy = at[0] - old[0], at[1] - old[1]; m = np.zeros_like(pic); a, b = max(0, dx), max(0, dy); h, w = H - abs(dy), W - abs(dx); m[b:b + h, a:a + w] = s.pic[j][b - dy:b - dy + h, a - dx:a - dx + w]
                on = m[..., 3] > 0; ok = on & t; ok[ok] = apart(m[ok], pic[ok]) <= SAME; free = on & done & ~shut; rest = (t & ~ok) | (on & ~ok & ~free)
                if (rest & (page[..., 3] == 0) & ~done).any(): continue # it would fall on the sky
                if best is None or price(rest) < best[0]: best = (price(rest), rest, j, dx, dy, m, ok)
            if best and best[0] < price(t) * .7:
                _, rest, j, dx, dy, m, ok = best; q = np.zeros_like(pic); q[rest] = np.where(done[rest][:, None], s.finished[rest], page[rest]); s.pic[i] = q; s.of[i] = (j, dx, dy); page[ok] = m[ok]
            else: first.setdefault(key, []).append(i); first[key] = first[key][:6]

def apart(a, b): return np.sqrt(((lab(a[:, :3].astype(float)) - lab(b[:, :3].astype(float))) ** 2 * [1, 2.2, 2.2]).sum(1)) # how far two colours are for the eye
def few_colours(pool, few=None):
    """Which colours may go. One by one the colour goes that nobody misses: few pixels have it, and another one is near for the eye. Gives old colour -> new colour."""
    have, count = np.unique(pool, axis=0, return_counts=True); L = lab(have.astype(float)) * [1, 2.2, 2.2]; far = ((L[:, None] - L[None]) ** 2).sum(2); np.fill_diagonal(far, np.inf); weight = count.astype(float); goes = np.arange(len(have)); alive = np.ones(len(have), bool)
    while alive.sum() > 8:
        near = far.min(1); price = np.where(alive, weight * near, np.inf); k = int(price.argmin())
        if alive.sum() <= (few or FEW): break
        to = int(far[k].argmin()); goes[goes == k] = to; weight[to] += weight[k]; alive[k] = False; far[k] = np.inf; far[:, k] = np.inf
    return {tuple(a): have[b] for a, b in zip(have.tolist(), goes)}

def lay(s, states, ends):
    """What the game does (layOf in src/view/greatParts.ts), without the things beside the work: patches in their order, and the finished pixels in steps."""
    page = np.zeros((s.H, s.W, 4), np.uint8); shown = 0
    def finish(to):
        nonlocal shown; m = (s.map > shown) & (s.map <= to); page[m] = s.finished[m]; shown = to
    for i in range(states):
        if s.pic[i] is not None:
            page[s.gone[i]] = 0
            if i in s.of:
                if s.of[i][0] == 'first': a, _, L = s.first; _, u, v = s.of[i]; m = np.zeros_like(page); x, y = s.W // 2 - L['W'] // 2 + u, s.H - s.log['foot'] - L['H'] + L['foot'] + v; m[y:y + a.shape[0], x:x + a.shape[1]] = a; on = m[..., 3] > 0; page[on] = m[on]; on = s.pic[i][..., 3] > 0; page[on] = s.pic[i][on]; i in ends and finish(i + 1); continue
                j, dx, dy = s.of[i]; ys, xs = np.where(s.pic[j][..., 3] > 0); ok = (ys + dy >= 0) & (ys + dy < s.H) & (xs + dx >= 0) & (xs + dx < s.W); page[ys[ok] + dy, xs[ok] + dx] = s.pic[j][ys[ok], xs[ok]]
            on = s.pic[i][..., 3] > 0; page[on] = s.pic[i][on]
        if i in ends: finish(i + 1)
    finish(states); return page
def ends_of(log): # after these states the game lays things that stand behind the work
    last = {}
    for i, r in enumerate(log['rows']): last[log['parts'][r['part']]['id']] = i
    return sorted({last[below] for _, below in log['aside'].values()})
def prove(s, ends):
    n = len(s.rows); end = lay(s, n, ends); wrong = int((end != s.finished).any(2).sum()); shape = worst = 0; seen = None; rows = []
    for i in range(n - 1):
        seen = s.colour[i] if s.colour[i] is not None else seen
        if seen is None: continue
        page = lay(s, i + 1, ends) if i % 7 == 0 or i == n - 2 else None
        if page is None: continue
        a, b = page[..., 3] > 0, seen[..., 3] > 0; shape = max(shape, int((a != b).sum())); both = a & b; d = apart(page[both], seen[both]); worst = max(worst, round(100 * float((d > SEEN).mean()), 1)); rows.append(i)
    return dict(end=wrong, outline=shape, colour=worst, asked=len(rows))

def save(folder, name, a): Image.fromarray(a).save(f'{folder}/{name}.png', compress_level=1)
BEGINS = {'colosseum': ('amphitheatre', 0, 0), 'great_circus': ('circus', -.3, 0)} # a giant begins as the small one: its first state is the finished picture that the page has already
ANSWERS = {'great_bronze': ('potter', 'god')} # the plain name is the first answer: a woman with wheat
VIEWS = {'great_sundial': 1, 'colosseum': 2} # the light comes always from the same side of the screen, so the hours are right in one place only: the sundial does not turn with the map. An oval looks the same after half a turn
def work(folder, out, name, sides=range(4)):
    sides = sides[:VIEWS.get(name, 4)]
    more = ANSWERS.get(name, ()); log = json.load(open(f'{RAW}{name}_{sides[0]}/log.json')); ends = ends_of(log); n = len(log['rows']); assert n <= 255, (name, n); number = {}; pieces = {}; gone = {}; report = []; own = set()
    logs = [json.load(open(f'{RAW}{name}{a}_{sides[0]}/log.json')) for a in ('', *('-' + a for a in more))]; assert len({len(l['rows']) for l in logs}) == 1
    for i in range(n):
        if any(l['rows'][i].get('file') for l in logs): number[i] = len(number)
    kept = []
    for k in sides:
        V = [Side(name + a, k) for a in ('', *('-' + a for a in more))]; [s.share() for s in V]; P = few_colours(np.concatenate([s.pool for s in V])); [s.paint(P) for s in V]
        if not more: V[0].repeat(ends) # an answer changes the picture of a state, so nothing may borrow from it
        if name in BEGINS: V[0].begin(*BEGINS[name])
        same = lambda a, b: (a is None or not a.any()) and (b is None or not b.any()) or a is not None and b is not None and np.array_equal(a, b)
        for i in number:
            if any(not same(s.pic[i], V[0].pic[i]) or not same(s.gone[i], V[0].gone[i]) for s in V[1:]): own.add(i)
        report += [dict(side=k, of=s.name, **prove(s, ends), moved=len(s.of), clears=int(sum(g.sum() for g in s.gone if g is not None))) for s in V]
        for s in V: s.colour = s.changed = s.temp = None # they are large
        kept.append(V)
    for V in kept:
        for nth, s in enumerate(V):
            k = s.side; a = '-' + more[nth - 1] if nth else ''; save(folder, f'gwf_{name}{a}_0_0_{k}', s.finished); save(folder, f'gwm_{name}{a}_0_0_{k}', TABLE[s.map])
            for i, pic in enumerate(s.pic):
                if pic is None or nth and i not in own: continue
                nr = number[i]; full = (pic[..., 3] > 0).any()
                save(folder, f'gw_{name}_{nr}{a}_0_{k}', pic) # one that shows nothing from here becomes a picture of 1 x 1, so that every name is there
                if i in s.of: j, dx, dy = s.of[i]; pieces.setdefault(nr, {})[k] = [[s.first[1] if j == 'first' else f'gw_{name}_{number[j]}', dx, dy]] + ([[f'gw_{name}_{nr}', 0, 0]] if full else [])
                if s.gone[i].any(): q = np.zeros_like(pic); q[s.gone[i]] = TABLE[1]; save(folder, f'gwx_{name}_{nr}{a}_0_{k}', q); k not in gone.setdefault(nr, []) and gone[nr].append(k)
            for i, row in enumerate(s.rows):
                if row.get('shade'): save(folder, f'gws_{name}_{i + 1}{a}_0_{k}', shadow(s.dir + row['shade']))
            day = whole_look(s, f'open {k}', s.log['looks'][f'open {k}']) if f'open {k}' in s.log['looks'] else s.finished
            for l in log['layers']: m = shrink(raw(f'{s.dir}l_{l}.png'))[1] > .5; q = day.copy(); q[~m] = 0; save(folder, f'gwl_{name}_{l}_0_{k}', q)
            looks(folder, name, s, k)
    beside = {k: dict(side=v[0], below=v[1], kit=[[f'gwp_{q[0]}-{q[1]}-{q[5]}', *q[2:5]] for q in log['places'][k]]) for k, v in log['aside'].items()}; first, last = {}, {}
    for i, r in enumerate(log['rows']): p = log['parts'][r['part']]['id']; first.setdefault(p, i); last[p] = i
    parts = []; i = 0
    for p in log['parts']:
        states = []
        for adds, takes in p['states']:
            row = {}
            if i in number: row['patch'] = number[i]
            if i in own: row['byAnswer'] = True
            for key, L in (('comes', adds), ('goes', takes)):
                L = [q for q in L if q in log['aside']]
                if L: row[key] = L
            states.append(row); i += 1
        parts.append({k: p[k] for k in ('id', 'stage', 'who', 'load', 'days', 'piece')} | dict(at=[round(v, 3) for v in p['at']], men=[[round(v, 2) for v in m[:3]] + [m[3]] for m in p['men'][:4]], states=states))
    kitted = lambda L: [[f'gwp_{q[0]}-{q[1]}-{q[5]}', *q[2:5]] for q in L]
    size = {'circus': [6, 12], 'colosseum': [12, 14], 'great_circus': [9, 24], 'forum': [6, 9], 'great_arch': [4, 2], 'fountain_wall': [5, 4], 'library': [5, 4], 'great_sundial': [6, 6]}.get(name, [log['size']] * 2)
    table = dict(name=name, size=size, sides=len(sides), finished=True, parts=parts, beside=beside, pieces=pieces, clears=gone, rest=dict(over=[dict(since=last[a] + 1, until=first[b] + 1, kit=kitted(L)) for a, b, L in log['rest']], beside=kitted(log['shelter'])),
        shades=[i + 1 for i, r in enumerate(log['rows']) if r.get('shade')], points=[dict(kind=k, x=round(x, 3), y=round(y, 3), up=u, since=last[a] + 1, **(dict(until=first[b] + 1) if b else {})) for k, x, y, u, a, b in log['points']])
    if log['race']: table['race'] = log['race']
    if log['layers']: table['layers'] = log['layers']
    if any(d['layer'] for d in log['looks'].values()): table['looks'] = {finer(k.rsplit(' ', 1)[0] if 'side' in d else k): d['layer'] for k, d in log['looks'].items() if d['layer']}
    if others(log): table['others'] = others(log)
    os.makedirs(out, exist_ok=True); json.dump(table, open(f'{out}/{name}.json', 'w'), separators=(',', ':')); print(name, 'states', n, 'patches', len(number), 'by answer', len(own)); print(*report, sep='\n'); return report
def looks(folder, name, s, k): # the finished work at another moment (gwl), or with another answer of the player (gwa, and gwx for what is empty then)
    for l, d in s.log['looks'].items():
        pic, empty = look(s, l, d); on = pic[..., 3] > 0; short = finer(l.rsplit(' ', 1)[0] if 'side' in d else l) # one that belongs to a side has its number at the end
        if d.get('since') and on.any(): P = few_colours(pic[on][:, :3], 24); c, back = np.unique(pic[on][:, :3], axis=0, return_inverse=True); pic[on, :3] = np.array([P[tuple(q)] for q in c.tolist()], np.uint8)[back.reshape(-1)]
        save(folder, f"{'gwa' if d.get('since') else 'gwl'}_{name}_{short}_0_{k}", pic)
        if d.get('since') or l.startswith('open'): q = np.zeros_like(pic); q[empty] = TABLE[1]; save(folder, f'gwx_{name}_{short}_0_{k}', q)
def others(log): # another answer: which state brings it
    first = {}; i = 0
    for p in log['parts']: first.setdefault(p['id'], i); i += len(p['states'])
    return {finer(k): first[d['since']] + 1 for k, d in log['looks'].items() if d.get('since')}
def only_looks(folder, out, name): # new looks on a work that is packed already: only their pictures, and one row in its table
    for k in range(VIEWS.get(name, 4)): s = Side.__new__(Side); s.dir = f'{RAW}{name}_{k}/'; s.side = k; s.log = json.load(open(s.dir + 'log.json')); s.finished = ink(*shrink(raw(s.dir + 'finished.png'))); looks(folder, name, s, k)
    t = json.load(open(f'{out}/{name}.json')); t['others'] = others(s.log); json.dump(t, open(f'{out}/{name}.json', 'w'), separators=(',', ':')); print(name, 'looks and answers', len(s.log['looks']))
def whole_look(s, l, d):
    x0, y0, x1, y1 = d['box']; hi = np.array(raw(s.dir + 'finished.png')); im = raw(f'{s.dir}k_{finer(l)}.png')[:(y1 - y0) * 4, :(x1 - x0) * 4]; hi[y0 * 4:y0 * 4 + im.shape[0], x0 * 4:x0 * 4 + im.shape[1]] = im; return ink(*shrink(hi))
def look(s, l, d): # only what is not as in the finished picture, or as in the look that it lies on
    new = whole_look(s, l, d); below = whole_look(s, d['over'], s.log['looks'][d['over']]) if d.get('over') else s.finished; far = np.abs(new[..., :3].astype(int) - below[..., :3]).max(2) > SHADE
    if l.startswith('open'): far = (new[..., :3] != below[..., :3]).any(2); m = (new[..., 3] > 0) & (far | (below[..., 3] == 0)) # a wall that goes may leave no trace: each pixel counts
    else: m = (new[..., 3] > 0) & (crumbs(far) | (below[..., 3] == 0))
    out = np.zeros_like(new); out[m] = new[m]; return out, (new[..., 3] == 0) & (below[..., 3] > 0)
def kit(folder, sides=range(4)):
    for k in sides:
        d = f'{RAW}kit_{k}/'; L = json.load(open(d + 'log.json'))
        for b in L['beside']:
            piece, t = b['key'].rsplit('-', 1)
            if t != '0': continue
            x0, y0, x1, y1 = b['box']; im = raw(d + b['file']); h, w = im.shape[0] // 4, im.shape[1] // 4; rgb, A = shrink(im[:h * 4, :w * 4]); a = ink(rgb, np.where(A > .34, 1, 0)); page = np.zeros((L['H'], L['W'], 4), np.uint8); page[y0:y0 + h, x0:x0 + w] = a[:L['H'] - y0, :L['W'] - x0]
            for turn in range(4): save(folder, f"gwp_{piece}-{turn}_0_{(k + turn) % 4}", page) # a turned piece is the straight one from another side, so the packer keeps it once
    print('kit', len(L['beside']) // 4, 'pieces')
if __name__ == '__main__':
    folder, out, *names = sys.argv[1:]; os.makedirs(folder, exist_ok=True)
    usual = dict(FEW=FEW, SAME=SAME, SHADE=SHADE)
    for name in names: globals().update(usual | SPARE.get(name, {})); kit(folder) if name == 'kit' else only_looks(folder, out, name[:-6]) if name.endswith(':looks') else work(folder, out, name)
