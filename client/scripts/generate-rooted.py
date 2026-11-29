#!/usr/bin/env python3
"""Generates the rooted status art: ivy creeping over a building, a native 32x32 pixel sprite.

Run from anywhere: python3 scripts/generate-rooted.py

Outputs public/resources/effect/rooted.png (32x32, drawn without smoothing by Rooted.draw).

Several stems grow from the bottom and the sides toward the middle along hand-picked curves, carrying leaves on
alternate sides. Leaves are small rotated ovals in three greens (light from the top left) with a darker midrib, and
a near-black outline is drawn around the whole mass like the units. The layout is fixed by SEED.
"""

import math
import random
from pathlib import Path

from voxel_sprite import TRANSPARENT, write_png

ROOT = Path(__file__).resolve().parent.parent
OUTPUT = ROOT / "public" / "resources" / "effect" / "rooted.png"
SIZE = 32
SEED = 7

OUTLINE = (29, 29, 28, 255)
STEM = (92, 60, 44, 255)
STEM_LIGHT = (137, 94, 62, 255)
LEAF_LIGHT = (164, 214, 110, 255)
LEAF = (98, 178, 80, 255)
LEAF_DARK = (52, 130, 72, 255)
LEAF_RIB = (33, 82, 57, 255)

# Stems: start (x, y), initial heading in degrees (0 = right, 90 = up on screen), length, curl per step.
STEMS = [
    (6, 31, 85, 34, -2.4),
    (17, 31, 100, 36, 2.6),
    (27, 31, 95, 34, -2.0),
    (1, 18, 20, 12, -3.0),
    (31, 12, 160, 12, 3.0),
]


def leaf(grid: dict, cx: float, cy: float, angle: float, length: int, width: float) -> None:
    """An oval of leaf pixels around (cx, cy) whose long axis points at angle (degrees, y up on screen)."""
    a = math.radians(angle)
    ux, uy = math.cos(a), -math.sin(a)
    for dy in range(-length, length + 1):
        for dx in range(-length, length + 1):
            along = dx * ux + dy * uy
            across = -dx * uy + dy * ux
            if (along / (length * 0.75)) ** 2 + (across / width) ** 2 > 1:
                continue
            px, py = round(cx + dx), round(cy + dy)
            if not (0 <= px < SIZE and 0 <= py < SIZE):
                continue
            if abs(across) < 0.5:
                color = LEAF_RIB if along < length * 0.3 else LEAF_DARK
            elif across * uy + along * ux < -0.15 * length or (dx + dy) < -1:
                color = LEAF_LIGHT if (dx + dy) < -1 else LEAF
            else:
                color = LEAF_DARK if (dx + dy) > 1 else LEAF
            grid[(px, py)] = color


def build() -> list[list[tuple[int, int, int, int]]]:
    rng = random.Random(SEED)
    stems: dict = {}
    leaves: dict = {}
    side = 1
    for sx, sy, heading, length, curl in STEMS:
        x, y, h = float(sx), float(sy), float(heading)
        for step in range(length):
            x += math.cos(math.radians(h)) * 0.9
            y -= math.sin(math.radians(h)) * 0.9
            h += curl * 0.5 + rng.uniform(-3, 3)
            if not (1 <= x < SIZE - 1 and 1 <= y < SIZE - 1):
                break
            stems[(round(x), round(y))] = STEM_LIGHT if step % 3 == 0 else STEM
            if step % 5 == 2:
                side = -side
                angle = h + side * rng.uniform(55, 80)
                a = math.radians(angle)
                size = 2 if step % 10 else 3
                leaf(leaves, x + math.cos(a) * (size + 0.5), y - math.sin(a) * (size + 0.5), angle, size + 1, 1.2 if size == 2 else 1.6)
    pixels = {**stems, **leaves}
    filled = set(leaves)
    for x, y in list(filled):
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if (nx, ny) not in filled and 0 <= nx < SIZE and 0 <= ny < SIZE:
                pixels.setdefault((nx, ny), OUTLINE)
    return [[pixels.get((x, y), TRANSPARENT) for x in range(SIZE)] for y in range(SIZE)]


def main() -> None:
    write_png(OUTPUT, build())
    print(f"wrote {OUTPUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
