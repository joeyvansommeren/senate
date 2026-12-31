"""The town palette and the exposure of a sunlit surface, at game resolution."""
import numpy as np

from reduce import COLOURS, lab

PALETTE = np.array(COLOURS, np.uint8)
SLOTS = np.flatnonzero(PALETTE[:, 3] == 255)
LAB = lab(PALETTE[:, :3])
SURFACES = ('wall', 'roof', 'ground')


def canvas(shape, piece, ax, ay):
    h, w = shape
    x = w // 2 - ax
    y = h - ((h-190)//40*20 + 20) - ay
    full = np.zeros((h, w, 4), np.uint8)
    full[y:y+piece.shape[0], x:x+piece.shape[1]] = piece
    return full


def closest(points, chroma):
    # Squared distance without the term common to all candidates. Limit the
    # temporary array even with three workers reducing large renders at once.
    candidates = LAB[SLOTS]*[1, chroma, chroma]
    squares = (candidates**2).sum(1)
    ids = np.empty(len(points), np.uint8)
    for start in range(0, len(points), 2048):
        chunk = points[start:start+2048]*[1, chroma, chroma]
        error = squares - 2*np.einsum('ic,jc->ij', chunk, candidates)
        ids[start:start+len(chunk)] = SLOTS[error.argmin(1)]
    return ids


def expose(points, current, goal, chroma, *, tolerance=.16, paired=None, shared=None):
    """Keep the closest pass when neighbouring palette steps straddle the goal.

    On workshop walls a sill can hide much of the original plaster. Balance
    the whole wall and the part that was also lit before the change.
    """
    best = float('inf')
    chosen = current
    for _ in range(8 if paired is not None else 6):
        rgb = PALETTE[current, :3]
        if paired is None:
            offset = goal - rgb.mean()
            score = abs(offset)
        else:
            light = rgb.mean(1)
            error = goal - light.mean()
            common = paired - light[shared].mean() if shared.any() else error
            score = max(abs(error)/goal, abs(common)/paired)
            offset = (error*paired + common*goal)/(paired+goal)
        if score < best:
            best, chosen = score, current
        if best < tolerance:
            break
        points[:, 0] += offset/300
        if paired is not None and shared.any() and not shared.all():
            points[~shared, 0] += np.clip(error-common, -6, 6)/300
        current = closest(points, chroma)
    return chosen, best
