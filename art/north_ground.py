"""The colours of the ground for the land of the north, as the page wants them: see GROUND_COLOURS in src/data/look.ts.

Use: python3 art/north_ground.py. It reads the colours of Italy and writes art/north_ground.json with the rows that differ. The page computes
every pattern, so this costs colours and no pictures. A guess, all of it: nobody can dig up a green.

Wet ground is darker. Grass leans to blue in summer and never turns gold. Streets are mud and not dust. The river carries clay, so it is
grey green in the middle and brown where it is shallow. The light is soft: no green is as full as in Italy.
"""
import colorsys
import json
import re
import subprocess
from pathlib import Path

HERE = Path(__file__).resolve().parent
NAMES = ('plain', 'lush', 'meadow', 'dry', 'trodden', 'marsh', 'sand', 'woodFloor', 'earth', 'gravel', 'stone', 'clayBank', 'fallow', 'mud', 'bottom', 'river', 'sea', 'lips')
SEASONS = ('winter', 'spring', 'summer', 'autumn')

def italy():
    """The rows as the page has them now. Bun reads the TypeScript, so nothing is copied by hand."""
    code = f"const {{GROUND_COLOURS}}=await import('{HERE.parent}/src/data/look.ts'); console.log(JSON.stringify(GROUND_COLOURS))"
    return json.loads(subprocess.run(['bun', '-e', code], capture_output=True, text=True, check=True).stdout)
def mixed(a, b, t): return sum(round((a >> s & 255)*(1-t)+(b >> s & 255)*t) << s for s in (16, 8, 0))
def turned(c, hue=0., full=1., light=1.):
    h, l, s = colorsys.rgb_to_hls(*((c >> k & 255)/255 for k in (16, 8, 0))); return sum(round(v*255) << k for v, k in zip(colorsys.hls_to_rgb((h+hue) % 1, min(1, l*light), min(1, s*full)), (16, 8, 0)))
# The four grasses of the approved style test, dark, middle and light.
GRASS = {
    'plain': ((0x55573f, 0x6c6b4f, 0x8d8a6c), (0x40552f, 0x566e3a, 0x768d4e), (0x42502c, 0x5d6f3d, 0x7a8c4a), (0x4b4a2e, 0x68633a, 0x867c4b)),
    'lush': ((0x46503d, 0x5f684c, 0x808468), (0x354d2e, 0x4b6637, 0x6b864a), (0x394b2a, 0x506639, 0x6f8748), (0x414429, 0x5b5d36, 0x7b7748)),
    'meadow': ((0x5d5b42, 0x7a7657, 0x9c9778), (0x4b6231, 0x6d8642, 0x95a75c), (0x5a6632, 0x7e8c46, 0xa3ab60), (0x5c5630, 0x80753f, 0xa29454)),
    'dry': ((0x62604a, 0x7c795e, 0x9d987c), (0x556335, 0x738344, 0x97a35c), (0x5d6636, 0x7c8447, 0x9ea35e), (0x625835, 0x807345, 0xa08f59)),
    'trodden': ((0x504a3a, 0x69604b, 0x877d65), (0x4b5332, 0x656d3f, 0x838a54), (0x4f5433, 0x696c40, 0x868655), (0x504a31, 0x6a613f, 0x877b51))}
# The river: deep in the middle, then lighter and browner to the bank. Ten depths come from these three, then its lights and its glint.
WATER = ((0x414f43, 0x5d6b55, 0x938d69), {10: 0x8b977f, 11: 0x98a38b, 14: 0xd6d8c4})
def water(i, season):
    deep, middle, clear = WATER[0]; t = min(i, 9)/9*2
    return turned(WATER[1].get(i, mixed(deep, middle, t) if t < 1 else mixed(middle, clear, t-1)), 0, (.75, 1.05, 1., .95)[season], (.95, 1.02, 1.02, .98)[season])
def north(rows):
    out = {}
    for name, row in zip(NAMES, rows):
        rest = [list(r) for r in row['rest']]; ramp = row.get('ramp')
        if name in GRASS: ramp = [[turned(c, .012, .86, 1.03) for c in r] for r in GRASS[name]]; rest = [[turned(c, 0, .8, .78) for c in r] for r in rest]
        elif name == 'marsh': ramp = [[turned(c, .01, .95, .86) for c in r] for r in ramp]; rest = [[water((5, 4, 2, 10)[i], k) if i < 4 else mixed(turned(c, 0, .7, .88), 0x5d5f4f, .1) for i, c in enumerate(r)] for k, r in enumerate(rest)] # its pools are the water of the river
        elif name == 'sand': ramp = [[mixed(c, 0x8d8468, .35) for c in r] for r in ramp]; rest = [[mixed(c, 0x8d8468, .35) for c in r] for r in rest]
        elif name == 'woodFloor': # beech leaves lie on it from October until the grass of May covers them
            ramp = [[turned(c, 0, .95, .84) for c in r] for r in ramp]; rest = [[mixed(c, (0x6b4a30, 0x5a5a34, 0x54562f, 0x9a552c)[k], (.34, .22, .22, .4)[k]) if i not in (2, 3) else turned(c, 0, 1, .86) for i, c in enumerate(r)] for k, r in enumerate(rest)]
        elif name in ('earth', 'mud'): rest = [[mixed(turned(c, -.01, .9, .7), 0x4b3c2f, .12) for c in r] for r in rest]
        elif name == 'gravel': rest = [[mixed(turned(c, 0, .9, .84), 0x6a5744, .14) for c in r] for r in rest]
        elif name in ('clayBank', 'fallow'): rest = [[turned(c, -.005, .88, .84) for c in r] for r in rest]
        elif name == 'bottom': rest = [[mixed(c, water(8, k), .7) for c in r] for k, r in enumerate(rest)]
        elif name == 'river': rest = [[c if i in (12, 13) else water(i, k) for i, c in enumerate(r)] for k, r in enumerate(rest)]
        elif name == 'lips': rest = [[mixed(turned(c, -.01, .9, .74), 0x4b3c2f, .1) if i not in (4, 5, 6, 7) else turned(c, 0, .9, .86) for i, c in enumerate(r)] for r in rest]
        else: continue
        out[name] = {**({'ramp': [[f'#{c:06x}' for c in r] for r in ramp]} if ramp else {}), 'rest': [[f'#{c:06x}' for c in r] for r in rest]}
    return out
if __name__ == '__main__':
    made = north(italy()); text = json.dumps({'about': 'Rows of GROUND_COLOURS for the land of the north, by name. Made by north_ground.py. A list of four is winter, spring, summer, autumn.', 'order': NAMES, 'rows': made}, indent=1)
    text = re.sub(r'\[\s+((?:"#[0-9a-f]{6}",?\s*)+)\]', lambda m: '['+' '.join(m[1].split())+']', text); (HERE/'north_ground.json').write_text(text+'\n'); print(len(made), 'rows')
