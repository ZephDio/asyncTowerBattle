#!/usr/bin/env python3
"""Generates the pixel art of the shop's ring bell (src/shared/hud-element/refresh-bell-hud.ts).

Run from anywhere: python3 scripts/generate-ring-bell.py

Outputs, in public/resources/hud/ring-bell/, separate parts so the game can swing them:
- bell.png: the golden bell, 19x15, hung by its crown: the pivot is the middle of the top row.
- clapper.png: the clapper, 5x19, drawn behind the bell: only its ball shows under the lip. Same pivot.
- knob.png: the knot at the end of the rope, 3x4.
- arm.png: the wooden bracket that sticks out of the shop sign's top right corner, 39x20. Its iron hook, where the
  bell and the tag hang, is at ARM_HOOK.
- refresh.png: the two arrows in a circle of the price tag, 9x9, in the text color of the price signs.
"""

import math
from pathlib import Path

from voxel_sprite import write_png

OUT = Path(__file__).resolve().parents[1] / "public" / "resources" / "hud" / "ring-bell"

CLEAR = (0, 0, 0, 0)
INK = (42, 26, 16, 255)
WOOD = (138, 90, 52, 255)
WOOD_LIGHT = (176, 122, 72, 255)
WOOD_DARK = (122, 80, 48, 255)
NAIL = (222, 190, 120, 255)
IRON = (96, 100, 118, 255)
IRON_LIGHT = (170, 176, 192, 255)
GOLD_INK = (96, 52, 16, 255)
GOLD = [(176, 104, 28, 255), (222, 148, 36, 255), (250, 190, 52, 255), (254, 224, 96, 255), (255, 244, 176, 255)]
ROPE = (214, 176, 110, 255)
ROPE_DARK = (140, 98, 54, 255)
TEXT = (255, 229, 173, 255)

# Half width of the bell's rows, from row 2 (under the crown) to the lip.
HALF = [3, 4, 4, 5, 5, 5, 6, 6, 7, 7, 8, 9, 9]
BELL_W, BELL_H = 19, 15


def blank(w, h):
    return [[CLEAR] * w for _ in range(h)]


def bell():
    px = blank(BELL_W, BELL_H)
    cx = BELL_W // 2
    # Crown: an iron ring to hang it by.
    for x, y in [(cx - 1, 0), (cx, 0), (cx + 1, 0), (cx - 1, 1), (cx + 1, 1)]:
        px[y][x] = IRON_LIGHT if y == 0 else IRON
    px[1][cx] = INK
    for i, half in enumerate(HALF):
        y = 2 + i
        for x in range(cx - half, cx + half + 1):
            f = (x - (cx - half)) / max(1, 2 * half)
            if x in (cx - half, cx + half) or y == 2:
                color = GOLD_INK
            elif f < 0.22:
                color = GOLD[4] if i > 1 else GOLD[3]
            elif f < 0.42:
                color = GOLD[3]
            elif f < 0.7:
                color = GOLD[2]
            elif f < 0.9:
                color = GOLD[1]
            else:
                color = GOLD[0]
            px[y][x] = color
    # The lip: a brighter rim, and the dark mouth under it.
    for x in range(cx - 9, cx + 10):
        px[13][x] = GOLD_INK if x in (cx - 9, cx + 9) else GOLD[3] if x < cx else GOLD[2]
        px[14][x] = GOLD_INK
    for x in range(cx - 7, cx + 8):
        px[14][x] = (60, 30, 14, 255)
    return px


def clapper():
    px = blank(5, 19)
    for y in range(0, 15):
        px[y][2] = IRON
    ball = ["..#..".replace("#", "o"), ".ooo.", "ooooo", "ooooo", ".ooo."]
    for dy, row in enumerate(ball):
        for dx, char in enumerate(row):
            if char == "o":
                lit = dx <= 1 and dy <= 2
                px[14 + dy][dx] = IRON_LIGHT if lit else IRON
    for dx in range(5):
        if px[18][dx] != CLEAR:
            px[18][dx] = INK
    return px


def knob():
    return [
        [CLEAR, ROPE, CLEAR],
        [ROPE, ROPE, ROPE_DARK],
        [ROPE, ROPE_DARK, ROPE_DARK],
        [CLEAR, ROPE_DARK, CLEAR],
    ]


ARM_W, ARM_H = 39, 20
# Where the hook is in the arm's sprite, in pixels.
ARM_HOOK = (35, 5)


def arm():
    px = blank(ARM_W, ARM_H)

    def beam(x0, x1, y0, y1):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                if y in (y0, y1) or x == x1 and False:
                    color = INK
                elif y == y0 + 1:
                    color = WOOD_LIGHT
                elif y == y1 - 1:
                    color = WOOD_DARK
                else:
                    color = WOOD
                px[y][x] = color

    # The brace first, a diagonal of two pixels' thickness from the sign up to the beam.
    for x in range(3, 28):
        y = 19 - int((x - 3) * 14 / 24)
        for dy in (0, 1):
            if 0 <= y + dy < ARM_H and px[y + dy][x] == CLEAR:
                px[y + dy][x] = WOOD_DARK if dy else WOOD
        if px[y - 1][x] == CLEAR:
            px[y - 1][x] = INK
        if y + 2 < ARM_H and px[y + 2][x] == CLEAR:
            px[y + 2][x] = INK
    beam(0, 38, 0, 4)
    # The plate that holds it on the sign, with its nails.
    for y in range(0, 20):
        for x in range(0, 4):
            px[y][x] = INK if x == 3 or y in (0, 19) else WOOD_DARK if x == 2 else WOOD_LIGHT if x == 0 else WOOD
    px[3][1] = NAIL
    px[16][1] = NAIL
    # The iron hook hanging the bell.
    hx, hy = ARM_HOOK
    for dx, dy in [(0, 0), (-1, 1), (1, 1), (0, 2), (0, 1)]:
        px[hy + dy][hx + dx] = IRON_LIGHT if dy == 0 else IRON
    px[hy + 1][hx] = INK
    for y in range(4, hy + 1):
        px[y][hx] = IRON
    return px


def refresh():
    size = 9
    px = blank(size, size)
    c = 4
    for step in range(0, 360, 3):
        angle = math.radians(step)
        # Two arcs with a gap at the right and the left.
        if 20 < step < 160 or 200 < step < 340:
            x = round(c + 3.3 * math.cos(angle))
            y = round(c - 3.3 * math.sin(angle))
            px[y][x] = TEXT
    # Arrowheads at the end of each arc.
    for x, y in [(7, 2), (8, 2), (7, 3), (1, 6), (0, 6), (1, 5)]:
        px[y][x] = TEXT
    return px


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for name, pixels in {"bell": bell(), "clapper": clapper(), "knob": knob(), "arm": arm(), "refresh": refresh()}.items():
        write_png(OUT / f"{name}.png", pixels)
        print(f"{name}.png {len(pixels[0])}x{len(pixels)}")


if __name__ == "__main__":
    main()
