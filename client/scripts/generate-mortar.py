#!/usr/bin/env python3
"""Generates the Mortar's placeholder image: a pink square in each of its two cells.

Run from anywhere: python3 scripts/generate-mortar.py

Outputs public/resources/towers/mortar.png, 2 cells wide and 1 tall (64 px a cell). The block is a little smaller than
its cell, like the shop's placeholder pieces. Replace it with real art when the tower has some.
"""

from pathlib import Path

from voxel_sprite import TRANSPARENT, write_png

ROOT = Path(__file__).resolve().parent.parent
OUTPUT = ROOT / "public" / "resources" / "towers" / "mortar.png"
CELL = 64
MARGIN = 12
BORDER = 4
DARK = (184, 50, 126, 255)
LIGHT = (255, 110, 199, 255)


def pixel(x: int, y: int):
    column, local_x = divmod(x, CELL)
    inside = MARGIN <= local_x < CELL - MARGIN and MARGIN <= y < CELL - MARGIN
    if column > 1 or not inside:
        return TRANSPARENT
    core = MARGIN + BORDER <= local_x < CELL - MARGIN - BORDER and MARGIN + BORDER <= y < CELL - MARGIN - BORDER
    return LIGHT if core else DARK


def main() -> None:
    write_png(OUTPUT, [[pixel(x, y) for x in range(2 * CELL)] for y in range(CELL)])
    print(f"wrote {OUTPUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
