#!/usr/bin/env python3
"""Generates the plague-doctor (a beaked plague doctor) unit pixel art and its idle sprite sheet.

Run from anywhere: python3 scripts/generate-plague-doctor.py

Outputs public/resources/units/plague-doctor/plague-doctor.png, and public/resources/units/plague-doctor/plague-doctor.sheet.png with its json (see
sprite_sheet.py).

It follows the blowgunner: a 20x20 sprite upscaled 4x, flat colors with one shade per part, light from the top left,
and a near-black outline drawn around the silhouette. The sprite is hand placed in SPRITE below (one character per
pixel), the outline is added automatically on the transparent pixels around it.

Unlike the other units it is seen three quarters, turned to the right, so the long curved beak of the mask reads in
profile: that beak, the round red glass lens and the tall wide brimmed hat are what make a plague doctor. Under them,
a dark hood and a long coat with a high collar, a green vial at the belt and a cane topped with a brass knob.

The sheet's frame 1 is plague-doctor.png. Frame 2 breathes out: the hat, the mask and the coat drop one sprite pixel
(SQUEEZED_ROW, a plain coat row, is the one squeezed out) while the boots and the cane's foot stay planted.
"""

from pathlib import Path

from sprite_sheet import breath_out, outline, to_pixels, write_sheet
from voxel_sprite import write_png

ROOT = Path(__file__).resolve().parent.parent
OUTPUT = ROOT / "public" / "resources" / "units" / "plague-doctor" / "plague-doctor.png"
SHEET = ROOT / "public" / "resources" / "units" / "plague-doctor" / "plague-doctor.sheet.png"
SCALE = 4

PALETTE = {
    "#": (29, 29, 28, 255),  # outline
    # Tall hat, from highlight to shade, and its dull red band
    "H": (78, 70, 90, 255),
    "h": (48, 43, 58, 255),
    "R": (156, 52, 52, 255),
    "r": (104, 34, 40, 255),
    # Hood around the mask
    "k": (58, 53, 68, 255),
    # Bone white leather mask and beak, and their shade
    "M": (238, 226, 196, 255),
    "m": (184, 166, 128, 255),
    # Brass lens rim and the red glass, with its glint
    "E": (214, 166, 64, 255),
    "L": (204, 44, 44, 255),
    "W": (255, 236, 214, 255),
    # Long coat and its shade
    "C": (82, 76, 96, 255),
    "c": (52, 48, 64, 255),
    # Leather glove, boots
    "G": (128, 88, 58, 255),
    "O": (70, 58, 50, 255),
    # Cane and its brass knob
    "w": (138, 96, 60, 255),
    "K": (240, 196, 84, 255),
    # Sickly green vial
    "V": (140, 214, 72, 255),
    "v": (74, 136, 54, 255),
}

# The first and last rows and columns stay empty for the outline.
SPRITE = [
    "....................",
    "........hHHHHh......",
    "........hHHHHh......",
    "........hHHHHh......",
    "........rRRRRr......",
    "....hHHHHHHHHHHHh...",
    ".....hhhhhhhhhhh....",
    "...K..kMMMMMk.......",
    "..KKK.kMEEMMMM......",
    "...w..kELWEMMMMMM...",
    "...w..kELLEmMMMMMMM.",
    "...w..kkEEmmmmmmmmm.",
    "...w.CCkkkkCCc...mm.",
    "..GGCCCCCCcCCc......",
    "...wcCCCvCcCCCc.....",
    "...w.CCCVCcCCCc.....",
    "...w.CCCCCcCCCCc....",
    "...w.cCCCCcCCCCc....",
    "...w..OOO..OOO......",
    "....................",
]
SQUEEZED_ROW = 16


def main() -> None:
    assert all(len(row) == len(SPRITE) for row in SPRITE), "every row must be as long as the sprite is tall"
    rest = outline(SPRITE, "#")
    write_png(OUTPUT, to_pixels(rest, PALETTE, scale=SCALE))
    write_sheet(
        SHEET,
        [("idle", [rest, outline(breath_out(SPRITE, SQUEEZED_ROW), "#")], 450)],
        PALETTE,
        scale=SCALE,
    )
    print(f"wrote {OUTPUT.relative_to(ROOT)}, {SHEET.relative_to(ROOT)} and its json")


if __name__ == "__main__":
    main()
