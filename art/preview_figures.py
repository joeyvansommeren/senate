"""Flat geometry proofs, without Blender's renderer. Called by check_figures.py.
One row per camera direction, one column per frame. System Python runs
the same palette reduction as make.sh, since Blender has no Pillow.
"""
import io
from pathlib import Path
import subprocess
import sys
import numpy as np


def raster(model, box, view, project):
    from kit import S
    w, h, _ = box
    rgb = np.zeros((6 * h, 6 * w, 4), np.uint8)
    depth = np.full((6 * h, 6 * w), -np.inf)
    # render.py's 47 degree sun in screen axes (right, down, toward camera).
    sun = np.array([-.491, -.398, .773])
    for mt, (vertices, faces) in model.p.items():
        if mt == 'hold': continue
        colour = np.mean([list(bytes.fromhex(c[1:])) for c in S[mt][:2]], axis=0)
        points = project(vertices, box, view) * 6
        triangles = [(f[0], a, b) for f in faces for a, b in zip(f[1:], f[2:])]
        # Project each triangle onto the pixel centres in its bounding box.
        # Screen Y points down, so reverse the cross product.
        for start in range(0, len(triangles), 256):
            tri = points[triangles[start:start+256]]
            low = np.maximum(0, np.floor(tri[:, :, :2].min(1)).astype(int))
            high = np.minimum([6*w, 6*h], np.ceil(tri[:, :, :2].max(1)).astype(int))
            width, height = np.maximum(high - low, 0).T
            size = width * height
            idx = np.repeat(np.arange(len(tri)), size)
            if not len(idx): continue
            offset = np.arange(len(idx)) - (size.cumsum() - size)[idx]
            x = low[idx, 0] + offset % width[idx]
            y = low[idx, 1] + offset // width[idx]
            a, b, c = tri.transpose(1, 0, 2)
            normal = np.cross(c - a, b - a)
            normal /= np.maximum(1e-10, np.linalg.norm(normal, axis=1, keepdims=True))
            shade = .64 + .48 * np.maximum(0, normal @ sun)
            u, v = (b-a)[idx], (c-a)[idx]
            dx, dy = x + .5 - a[idx, 0], y + .5 - a[idx, 1]
            det = u[:, 0]*v[:, 1] - u[:, 1]*v[:, 0]
            det[abs(det) < 1e-10] = np.nan
            s = (dx*v[:, 1] - dy*v[:, 0]) / det
            t = (dy*u[:, 0] - dx*u[:, 1]) / det
            z = a[idx, 2] + s*u[:, 2] + t*v[:, 2]
            on = (s >= 0) & (t >= 0) & (s+t <= 1)
            np.maximum.at(depth, (y[on], x[on]), z[on])
            keep = on & (z == depth[y, x])
            rgb[y[keep], x[keep], :3] = np.clip(colour * shade[idx[keep], None], 0, 255)
            rgb[y[keep], x[keep], 3] = 255
    return rgb


def preview(folder, name, frames, box, project):
    folder.mkdir(exist_ok=True, parents=True)
    stream = io.BytesIO()
    for r in range(4):
        for model in frames: np.save(stream, raster(model, box, r, project))
    subprocess.run(['python3', str(Path(__file__).resolve()), str(folder), name, str(len(frames))],
                   input=stream.getvalue(), check=True)


if __name__ == '__main__':
    from PIL import Image
    from tempfile import TemporaryDirectory
    from reduce import sprite
    folder, name, count = Path(sys.argv[1]), sys.argv[2], int(sys.argv[3])
    stream = io.BytesIO(sys.stdin.buffer.read())
    with TemporaryDirectory(dir=folder) as temp:
        path = str(Path(temp) / f'P{name}_0_0_0.png')
        frames = []
        for i in range(count * 4):
            Image.fromarray(np.load(stream)).save(path)
            frames.append(Image.fromarray(sprite(path)))
    # Use one crop across all frames so it is possible to judge contacts and bob.
    boxes = np.array([im.getbbox() for im in frames])
    x, y = boxes[:, :2].min(0)
    w, h = boxes[:, 2:].max(0) - (x, y)
    sheet = Image.new('RGB', ((w+6)*count, (h+6)*4), '#f2ebdb')
    for i, im in enumerate(frames):
        sheet.paste(im, (i%count*(w+6)+3-x, i//count*(h+6)+3-y), im)
    sheet.save(folder / (name + '.png'))
    sheet.resize((sheet.width * 4, sheet.height * 4), Image.Resampling.NEAREST).save(folder / (name + '@4.png'))
