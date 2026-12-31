"""Find visible faces in the same camera as render.py, before reduction.

A nose is a tetrahedron. Its base gives us the local axes and scale even
on a seated child, a turned head or a person inside another model.
"""
import math
from mathutils import Vector
from mathutils.bvhtree import BVHTree


def faces(model, width, height, foot, side):
    noses = [(key[5:], vertices) for key, (vertices, _) in model.p.items() if key.startswith('nose_')]
    if not noses: return []
    # Trace through the whole model. A hat, load, beard or building in front
    # of the face must keep its own pixels. Holdout walls count too.
    vertices, polygons, materials = [], [], []
    for key, (points, polys) in model.p.items():
        if key in ('unseen', 'ghost'): continue
        start = len(vertices)
        vertices.extend(points)
        polygons.extend(tuple(i + start for i in face) for face in polys)
        materials.extend([key] * len(polys))
    tree = BVHTree.FromPolygons(vertices, polygons)
    # Screen axes in the unturned model. The same 30 degree view and scale
    # as shot(), expressed in final pixels.
    px = 80 / math.sqrt(2)
    a = math.pi / 4 + side * math.pi / 2
    across = Vector((math.cos(a), math.sin(a), 0))
    near = Vector((across.y, -across.x, 0))
    up = Vector((0, 0, 1))
    camera = near * math.sqrt(.75) + up * .5
    down = near * .5 - up * math.sqrt(.75)

    def project(p):
        return round(width / 2 + px * across.dot(p), 2), round(height - foot + px * down.dot(p), 2)

    visible = []
    for skin, points in noses:
        for i in range(0, len(points), 4):
            top, left, right, tip = map(Vector, points[i:i+4])
            bottom = (left + right) / 2
            vertical = (top - bottom) / .034
            lateral = (right - left) / .028
            front = lateral.cross(vertical).normalized()
            if near.dot(front) <= 0 or camera.dot(front) <= 0: continue
            centre = top - vertical * .016 - front * (.037 * vertical.length)
            cx, cy = project(centre)
            radius = math.ceil(.071 * px * max(vertical.length, lateral.length))
            cheek, nose = 'cheek_' + skin, 'nose_' + skin
            cells = []
            for y in range(max(0, int(cy)-radius), min(height, int(cy)+radius+1)):
                for x in range(max(0, int(cx)-radius), min(width, int(cx)+radius+1)):
                    ray = centre + camera * 5 + (across * (x+.5-cx) + down * (y+.5-cy)) / px
                    hits = 0
                    for dx in (-.32, 0, .32):
                        for dy in (-.32, 0, .32):
                            hit, _, index, _ = tree.ray_cast(ray + (across * dx + down * dy) / px, -camera)
                            if index is None or materials[index] not in (cheek, nose): continue
                            offset = hit - centre
                            if offset.dot(front) > 0 and offset.length < .08 * vertical.length:
                                hits += 1
                    if hits >= 4: cells.append((x, y))
            if not cells: continue
            sign = 1 if lateral.dot(camera) > 0 else -1
            eye = top + lateral * (.017 * sign) - vertical * .012
            visible.append((skin, cells, project(tip), project(eye)))
    return visible
