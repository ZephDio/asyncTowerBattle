#!/usr/bin/env python3
"""Generates the blowgunner unit pixel art, its idle sprite sheet, and its poison dart.

Run from anywhere: python3 scripts/generate-blowgunner.py

Outputs public/resources/units/blowgunner/blowgunner.png, public/resources/units/blowgunner/blowgunner.sheet.png with
its json (see sprite_sheet.py), and public/resources/projectiles/poison-dart.png.

A small forest tribesman in the style of the elf: front facing, upscaled 4x, flat colors with one shade per part, light
from the top left, and a near-black outline added around the silhouette. Most of it is a big carved wooden mask
painted red, teal and yellow, with dark eye holes, a toothy grin and a crest of pink, purple and green feathers. Under
it, a little furry brown body in a grass skirt holds a bamboo blowgun cane, taller than itself, raised in its right hand.

The sheet's frame 1 is blowgunner.png. Frame 2 breathes out: the mask, the body and the cane top drop one sprite pixel
(SQUEEZED_ROW, the skirt's plain waistband, is the one squeezed out) while the feet and the cane's foot stay planted.

The dart points right, as the projectiles are drawn turned to their flight: pink fletching, a pale bamboo shaft and a
tip dipped in purple poison.
"""

from pathlib import Path

from sprite_sheet import breath_out, outline, to_pixels, write_sheet
from voxel_sprite import write_png

ROOT = Path(__file__).resolve().parent.parent
OUTPUT = ROOT / "public" / "resources" / "units" / "blowgunner" / "blowgunner.png"
SHEET = ROOT / "public" / "resources" / "units" / "blowgunner" / "blowgunner.sheet.png"
DART = ROOT / "public" / "resources" / "projectiles" / "poison-dart.png"
SCALE = 4
DART_SCALE = 3

PALETTE = {
    "#": (29, 29, 28, 255),  # outline, also the mask's eye holes
    # Carved wood of the mask and its shade
    "M": (232, 184, 104, 255),
    "m": (178, 122, 66, 255),
    # Paint on the mask
    "R": (222, 62, 62, 255),
    "T": (38, 182, 170, 255),
    "Y": (255, 214, 72, 255),
    "W": (246, 244, 232, 255),  # teeth and the eyes' glint
    # Feather crest
    "P": (244, 104, 172, 255),
    "V": (148, 84, 206, 255),
    "F": (122, 204, 82, 255),
    # Fur of the little body, its shade, and the hands
    "B": (156, 104, 70, 255),
    "b": (112, 72, 50, 255),
    "H": (196, 142, 98, 255),
    # Grass skirt
    "G": (132, 184, 70, 255),
    "g": (88, 140, 52, 255),
    # Bamboo cane, its shade and its nodes
    "C": (214, 200, 118, 255),
    "c": (156, 142, 72, 255),
    "n": (110, 96, 46, 255),
}

# The first and last rows and columns stay empty for the outline, and columns 15-16 keep the mask apart from the cane.
SPRITE = [
    "....................",
    "......P..V..F....nn.",
    "......PP.VV.FF...Cc.",
    ".......PPVVFF....Cc.",
    "....MMMMMMMMMM...Cc.",
    "...MMRRMMMMRRMM..Cc.",
    "...MR##RMMR##RM..Cc.",
    "...MRW#RMMRW#RM..Cc.",
    "...MMRRMTTMRRMM..nn.",
    "...mYMYMTTMYMYm..Cc.",
    "....mWTWTWTWTm...Cc.",
    ".....mmmmmmmm..HHCc.",
    "......BBBBBB.bb..Cc.",
    "....HbBBBBBbb....Cc.",
    ".....GGGGGGGg....Cc.",
    ".....gGgGgGgG....nn.",
    "......g.g.g.g....Cc.",
    "......BB..Bb.....Cc.",
    ".....bbb..bbb....cc.",
    "....................",
]
SQUEEZED_ROW = 14

DART_SPRITE = [
    "..................",
    "..P...............",
    ".PPCCCCCCCCCCCVVV.",
    "..P...............",
    "..................",
]


def main() -> None:
    for grid in (SPRITE, DART_SPRITE):
        assert all(len(row) == len(grid[0]) for row in grid), "every row must be as wide as the first"
    rest = outline(SPRITE, "#")
    write_png(OUTPUT, to_pixels(rest, PALETTE, scale=SCALE))
    write_sheet(
        SHEET,
        [("idle", [rest, outline(breath_out(SPRITE, SQUEEZED_ROW), "#")], 450)],
        PALETTE,
        scale=SCALE,
    )
    write_png(DART, to_pixels(outline(DART_SPRITE, "#"), PALETTE, scale=DART_SCALE))
    print(f"wrote {OUTPUT.relative_to(ROOT)}, {SHEET.relative_to(ROOT)} and its json, and {DART.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
