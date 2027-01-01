"""Where many feet go on a great work, so that the stone is bare there in snow. x, y and z are lists of places, in tiles from the middle."""
import numpy as np

def altar(x, y, z): # from the street to the table, over the steps
    return (np.abs(x + .05 * np.sin(y * 5)) < .2) & (np.abs(y) > .45) & (z < .5)
def colosseum(x, y, z): # once round along the shops, and out at the four gates
    a = np.arctan2(y / 1.17, x); r = np.hypot(x, y / 1.17); wave = .06 * np.sin(a * 11) + .04 * np.sin(a * 23 + 1); gate = np.minimum(np.abs(x), np.abs(y))
    return (r > 5) & (z < .1) & ((r + wave < 5.42) | (gate + wave < .24))
def temple(x, y, z): # up the middle of the steps and to the door
    return (np.abs(x + .06 * np.sin(y * 4)) < .32) & (y < -.6)
def arch(x, y, z): # through it
    return (np.abs(x + .05 * np.sin(y * 5)) < .34) & (z < .3)
def library(x, y, z): return (np.abs(x + .05 * np.sin(y * 6)) < .24) & (y < -.5) & (z < .8)
def tomb(x, y, z): return (np.abs(x + .04 * np.sin(y * 6)) < .2) & (y < -1.6) & (z < .1)
PATHS = {'peace_altar': altar, 'colosseum': colosseum, 'great_temple': temple, 'great_arch': arch, 'library': library, 'round_tomb': tomb}
