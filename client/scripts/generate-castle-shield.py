#!/usr/bin/env python3
"""Generates the castle shield icon used for the castle's health in the battle HUD.

Run from anywhere: python3 scripts/generate-castle-shield.py

Outputs public/resources/icons/castle-shield.png and public/resources/icons/castle-shield-empty.png, the same shield
with a dark hollow in place of the blue (EMPTY_PALETTE).

Same recipe as the heart container (see generate-heart-container.py): a 16x16 sprite upscaled 4x, flat colors, the
icons' dark ink outline drawn automatically around the silhouette. The shield has a crenellated top and is split down
the middle: the left half is the light blue, the right half the darker one.
"""

from pathlib import Path

from sprite_sheet import outline, to_pixels
from voxel_sprite import write_png

ROOT = Path(__file__).resolve().parent.parent
OUTPUT = ROOT / "public" / "resources" / "icons" / "castle-shield.png"
EMPTY_OUTPUT = ROOT / "public" / "resources" / "icons" / "castle-shield-empty.png"
SCALE = 4

OUTLINE = (24, 20, 37, 255)
PALETTE = {
    "W": (160, 214, 255, 255),
    "L": (44, 150, 235, 255),
    "D": (28, 110, 196, 255),
    "K": OUTLINE,
}
EMPTY_PALETTE = {
    **PALETTE,
    "W": (84, 70, 102, 255),
    "L": (60, 48, 78, 255),
    "D": (42, 34, 56, 255),
}

SPRITE = [
    "................",
    "................",
    "..WLL..LD..DDD..",
    "..WLL..LD..DDD..",
    "..WLLLLLDDDDDD..",
    "..WLLLLLDDDDDD..",
    "..LLLLLLDDDDDD..",
    "..LLLLLLDDDDDD..",
    "..LLLLLLDDDDDD..",
    "..LLLLLLDDDDDD..",
    "..LLLLLLDDDDDD..",
    "...LLLLLDDDDD...",
    "....LLLLDDDD....",
    ".....LLLDDD.....",
    ".......LD.......",
    "................",
]


def main() -> None:
    assert all(len(row) == len(SPRITE) for row in SPRITE), "every row must be as long as the sprite is tall"
    sprite = outline(SPRITE, "K")
    write_png(OUTPUT, to_pixels(sprite, PALETTE, scale=SCALE))
    write_png(EMPTY_OUTPUT, to_pixels(sprite, EMPTY_PALETTE, scale=SCALE))
    print(f"wrote {OUTPUT.relative_to(ROOT)} and {EMPTY_OUTPUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
