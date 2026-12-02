#!/usr/bin/env python3
"""Generates the Crow Cage pixel art: an iron birdcage hung from a wooden gallows over the path, with crows on it.

Run from anywhere: python3 scripts/generate-crow-cage.py

Outputs, in public/resources/path/, one image for each way the path crosses the tile (see CrowCageResources):
- crow-cage-vertical.png: the path runs up and down. Two poles stand left and right of it near the front of the tile,
  the bar across the path, the cage hung high right under it (the user's sketch).
- crow-cage-turn-rising.png: a turn joining up and right, or down and left: a gibbet in the bottom right corner, which
  the path leaves free, its arm reaching back to above the middle of the tile. A path running left and right leaves
  that corner free too, so it uses this image.
- crow-cage-turn-falling.png: the other turns, the same gibbet mirrored in the bottom left corner.

The poles stand near the front edge of the tile so the whole design stays on its cell on screen. The game draws the
trap just over the units: a unit on the path passes behind the gallows, and a caught one is drawn at half size in the
middle of the cage, whose position for each design the script prints (CrowCageResources).

The tile is modeled one cell wide on the ground: 128 voxels across, and 183 deep, so it covers a square cell on
screen (the camera draws 0.7 pixels per voxel of depth). The path takes the middle 60% of the tile, so the poles
stand at 40% of a cell from its center, beside the path. The image is centered on the cell center, since the game
draws images centered on their cell.

It follows the voxel style of the totems (see the pixel-art-assets skill) and is rendered by voxel_sprite.py.
"""

import math
from pathlib import Path

from voxel_sprite import EMPTY, Hit, VoxelGrid, bayer, outline, render, write_png

ROOT = Path(__file__).resolve().parent.parent
OUTPUT_DIR = ROOT / "public" / "resources" / "path"
WIDTH = 128
HEIGHT = 160
ORIGIN_Y = HEIGHT // 2

# The cell: half width in voxels across, half depth in voxels (128 px of depth on screen)
HALF_X = 64
HALF_Y = 92
# Where the poles stand, in voxels from the center: 40% of a cell across, and near the front edge of the tile so the
# whole gallows stays on its cell on screen
POLE_X = 51
FRONT = -66

# Wood: weathered brown, its dark end leaning violet next to the ink (the house wood ramp of the skill)
WOOD = [(72, 56, 66, 255), (90, 70, 70, 255), (134, 99, 83, 255), (180, 131, 85, 255), (218, 181, 112, 255)]
# Old iron, cold and a little rusty on its dark end
IRON = [(52, 46, 62, 255), (78, 76, 96, 255), (112, 114, 132, 255), (160, 164, 172, 255)]
RUST = (122, 72, 60, 255)
# Crows: black feathers with a blue-violet sheen, a dark grey beak and a pale eye
CROW = [(30, 28, 44, 255), (44, 42, 64, 255), (66, 66, 96, 255), (104, 108, 144, 255)]
BEAK = [(58, 58, 70, 255), (96, 96, 104, 255)]
EYE = (226, 214, 160, 255)

POLE, BAR, ROPE, CAGE, CAGE_BASE, CROW_BODY, CROW_BEAK, CROW_EYE = range(1, 9)

# Poles: square section half size. Each design sets their height and the bar's (BAR_THICKNESS voxels thick), which
# lies across their tops, which poke out above it.
POLE_HALF = 4
BAR_THICKNESS = 7
BAR_HALF = 3
BAR_OVERHANG = 10
# The cage: a birdcage, its body CAGE_HEIGHT tall under a dome, a knob on top and a rod up to the beam holding it
CAGE_RADIUS = 19
CAGE_HEIGHT = 34
CAGE_BARS = 8
DOME = 10
KNOB = 3


def rough(x: int, y: int, z: int) -> float:
    """A stable pseudo-random value in 0..1 for a voxel, for grain and wobble."""
    value = math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453
    return value - math.floor(value)


def segment_distance(px: float, py: float, ax: float, ay: float, bx: float, by: float) -> tuple[float, float]:
    """Distance from (px, py) to the segment a-b on the ground, and where along it (0..1) the closest point is."""
    dx, dy = bx - ax, by - ay
    t = max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
    return math.hypot(px - ax - t * dx, py - ay - t * dy), t


Point = tuple[float, float]
# A beam: from one ground point to another at a height (its bottom voxel), sagging in the middle or not
Beam = tuple[Point, Point, int, bool]


def build(design: dict) -> VoxelGrid:
    """Poles standing on the ground, beams lying across their tops, braces under the beams, the cage hung under the
    middle of the tile and crows perched around."""
    grid = VoxelGrid(HALF_X, HALF_Y)
    # Crooked poles: they lean a voxel or two as they rise, like the sketch's hand-cut posts
    for index, (px, py) in enumerate(design["poles"]):
        lean = 1 if index % 2 == 0 else -1
        top = design["pole_top"]
        for z in range(top):
            shift = round(lean * 1.5 * math.sin(z / top * math.pi))
            grid.box(px - POLE_HALF + shift, px + POLE_HALF + shift, py - POLE_HALF, py + POLE_HALF, z, z + 1, POLE)
    for (ax, ay), (bx, by), bottom, sags in design["beams"]:
        for x in range(-HALF_X, HALF_X):
            for y in range(-HALF_Y, HALF_Y):
                distance, t = segment_distance(x + 0.5, y + 0.5, ax, ay, bx, by)
                if distance > BAR_HALF + 0.5:
                    continue
                sag = round(1.5 * math.sin(t * math.pi)) if sags else 0
                for z in range(bottom - sag, bottom + BAR_THICKNESS - sag):
                    grid.set(x, y, z, BAR)
    for start, end in design.get("braces", []):
        add_brace(grid, start, end)
    add_cage(grid, design["cage"], design["hook"], design.get("drop", 0))
    for crow in design["crows"]:
        add_crow(grid, *crow)
    return grid


def add_brace(grid: VoxelGrid, start: tuple[float, float, float], end: tuple[float, float, float]) -> None:
    """A slanted beam from a pole up to the beam it holds."""
    for step in range(160):
        t = step / 159
        cx, cy, cz = (start[i] + (end[i] - start[i]) * t for i in range(3))
        grid.box(round(cx) - 2, round(cx) + 2, round(cy) - 2, round(cy) + 2, round(cz) - 2, round(cz) + 2, POLE)


def cage_bottom(hook: int, drop: int = 0) -> int:
    """The cage hangs right under its beam, or `drop` voxels lower on a longer rod."""
    return hook - drop - KNOB - DOME - CAGE_HEIGHT


def cage_center(cage: Point, hook: int, drop: int = 0) -> tuple[float, float]:
    """Where the middle of the cage's inside is drawn, in image pixels right of and above the cell center: a caught
    unit is drawn there (CrowCageResources)."""
    bottom = cage_bottom(hook, drop)
    middle = (bottom + 4 + bottom + CAGE_HEIGHT + DOME / 2) / 2
    return cage[0], cage[1] * 0.7 + middle * 0.75


def add_cage(grid: VoxelGrid, cage: Point, hook: int, drop: int = 0) -> None:
    """A birdcage around (cx, cy): a base ring, vertical bars, a middle and a top ring, a dome of arches meeting at a
    knob, and the rod it hangs from, up to the beam at `hook`."""
    cx, cy = round(cage[0]), round(cage[1])
    bottom = cage_bottom(hook, drop)
    top = bottom + CAGE_HEIGHT
    middle = (bottom + top) // 2

    def box(x0: int, x1: int, y0: int, y1: int, z0: int, z1: int, label: int) -> None:
        grid.box(cx + x0, cx + x1, cy + y0, cy + y1, z0, z1, label)

    def ring(z0: int, z1: int, label: int) -> None:
        for x in range(-CAGE_RADIUS - 2, CAGE_RADIUS + 3):
            for y in range(-CAGE_RADIUS - 2, CAGE_RADIUS + 3):
                if abs(math.hypot(x + 0.5, y + 0.5) - CAGE_RADIUS) <= 1.2:
                    box(x, x + 1, y, y + 1, z0, z1, label)

    ring(bottom, bottom + 4, CAGE_BASE)
    ring(middle - 1, middle + 1, CAGE)
    ring(top - 2, top, CAGE)
    for index in range(CAGE_BARS):
        angle = index / CAGE_BARS * 2 * math.pi
        bx, by = CAGE_RADIUS * math.cos(angle), CAGE_RADIUS * math.sin(angle)
        box(round(bx) - 1, round(bx) + 1, round(by) - 1, round(by) + 1, bottom + 4, top, CAGE)
        # Its arch over the dome, a quarter circle up to the knob
        for step in range(40):
            t = step / 39 * math.pi / 2
            ax, ay = bx * math.cos(t), by * math.cos(t)
            az = top + DOME * math.sin(t)
            box(round(ax) - 1, round(ax) + 1, round(ay) - 1, round(ay) + 1, round(az) - 1, round(az) + 1, CAGE)
    box(-2, 3, -2, 3, top + DOME - 1, top + DOME + KNOB, CAGE_BASE)
    box(-1, 2, -1, 2, top + DOME + KNOB, hook, ROPE)


def add_crow(grid: VoxelGrid, cx: float, cy: float, cz: float, facing: int) -> None:
    """A crow in profile standing at (cx, cy) with its feet at height cz, its beak toward +x (facing 1) or -x (-1)."""
    # Body: a fat ellipsoid leaning forward, the tail a flat wedge behind, the head a ball in front and above
    for x in range(-14, 15):
        for y in range(-6, 7):
            for z in range(0, 18):
                fx = x * facing
                body = ((fx + 1) / 7.5) ** 2 + (y / 4.5) ** 2 + ((z - 6 - fx * 0.25) / 4.5) ** 2 <= 1
                head = ((fx - 6) / 3.6) ** 2 + (y / 3.4) ** 2 + ((z - 11.5) / 3.6) ** 2 <= 1
                tail = -13 <= fx <= -6 and abs(y) <= 2.5 + (-6 - fx) * 0.2 and abs(z - (4.5 + (-6 - fx) * 0.35)) <= 1.2
                legs = fx in (0, 1) and abs(y) == 2 and z < 2
                beak = 9 <= fx <= 12 and abs(y) <= 1 and abs(z - (11 - (fx - 9) * 0.4)) <= 1.1 - (fx - 9) * 0.15
                vx, vy, vz = round(cx + x), round(cy + y), round(cz + z)
                if beak:
                    grid.set(vx, vy, vz, CROW_BEAK)
                elif head and fx == 8 and z == 12 and y < 0:
                    grid.set(vx, vy, vz, CROW_EYE)
                elif body or head or tail:
                    grid.set(vx, vy, vz, CROW_BODY)
                elif legs:
                    grid.set(vx, vy, vz, CROW_BEAK)


def ramp_step(ramp: list, level: float, x: int, y: int, offset: int = 0) -> tuple:
    """Quantizes a light level in -1..1 onto a ramp, with ordered dithering only on the boundary between steps."""
    position = (level + 0.35) / 1.25 * (len(ramp) - 1) + offset
    index = math.floor(position)
    if position - index > bayer(x, y) * 0.3 + 0.85:
        index += 1
    return ramp[max(0, min(len(ramp) - 1, index))]


def shade(hit: Hit) -> tuple:
    normal = hit.normal()
    level = hit.light(normal)
    px, py = hit.mx, hit.z
    if hit.label in (POLE, BAR):
        # Grain: 1 voxel streaks one step lower along the wood, on the poles up and down, on the bar along it
        grain = rough(hit.mx // 3, hit.my // 3, hit.z // 6 if hit.label == POLE else hit.z) < 0.22
        top = normal[2] > 0.7
        step = ramp_step(WOOD, level + (0.25 if top else 0), px, py, -1 if grain else 0)
        return step
    if hit.label in (CAGE, ROPE):
        if rough(hit.mx, hit.my, hit.z // 3) < 0.07:
            return RUST
        return ramp_step(IRON, level, px, py)
    if hit.label == CAGE_BASE:
        return ramp_step(IRON, level - 0.3, px, py)
    if hit.label == CROW_BODY:
        return ramp_step(CROW, level, px, py)
    if hit.label == CROW_BEAK:
        return BEAK[1] if level > 0.3 else BEAK[0]
    if hit.label == CROW_EYE:
        return EYE
    return (255, 0, 255, 255)


def ground_shadow(poles: list[Point], cage: Point, crows: list[tuple[float, float, float, int]]):
    """Small blobs under the poles and the ground crows, and a round one under the hanging cage, a little toward the
    camera: the light comes from above."""
    blobs = [(px, py - 2, POLE_HALF + 3) for px, py in poles]
    blobs.append((cage[0], cage[1] - 4, CAGE_RADIUS - 6))
    blobs += [(cx, cy - 2, 7) for cx, cy, cz, _ in crows if cz == 0]

    def shape(x: float, y: float) -> float:
        return min(math.hypot(x - bx, (y - by) * 0.8) / radius for bx, by, radius in blobs)

    return shape


def crack(label: int, other: int):
    # The cage bars against the base, and the crow's beak against its head, keep a 1px ink seam
    if {label, other} in ({CROW_BODY, CROW_BEAK},):
        return (22, 28, 46, 255)
    return None


# Heights of the beams' bottoms, and of the poles' tops which poke out above the beams
VERTICAL_BAR, TURN_ARM = 112, 100
DESIGNS = {
    # The sketch: two poles left and right of a path running up and down, near the front of the tile, the bar
    # across the path and the cage hung high, right under it. A crow on the bar right of the cage, another on the
    # left pole's top.
    "vertical": {
        "poles": [(-POLE_X, FRONT), (POLE_X, FRONT)],
        "pole_top": VERTICAL_BAR + 12,
        "beams": [((-POLE_X - BAR_OVERHANG, FRONT), (POLE_X + BAR_OVERHANG, FRONT), VERTICAL_BAR, True)],
        "cage": (0, FRONT),
        "hook": VERTICAL_BAR,
        "crows": [(30, FRONT, VERTICAL_BAR + BAR_THICKNESS - 1, 1), (-POLE_X - 1, FRONT, VERTICAL_BAR + 12, -1)],
    },
    # Turns, and a path running left and right: a gibbet in the bottom corner the path leaves free, its arm reaching
    # back to above the middle of the tile, with a brace. The cage hangs on a longer rod, so the arm passes over its dome. "rising" for the turns joining up and right or down and left (the bottom right corner is
    # free), "falling" for the others (the bottom left corner).
    "turn-rising": {
        "poles": [(POLE_X, FRONT)],
        "pole_top": TURN_ARM + 8,
        "beams": [((POLE_X + 6, FRONT - 5), (-4, -26), TURN_ARM, False)],
        "braces": [((POLE_X - 1, FRONT + 1, TURN_ARM - 32), (POLE_X - 19, FRONT + 14, TURN_ARM))],
        "cage": (2, -30),
        "hook": TURN_ARM,
        "drop": 12,
        "crows": [(POLE_X + 1, FRONT, TURN_ARM + 8, -1), (8, -32, TURN_ARM + BAR_THICKNESS - 1, 1)],
    },
}
# The falling turn is the rising one mirrored left to right: the geometry, so the light still comes from the left.
_rising = DESIGNS["turn-rising"]
DESIGNS["turn-falling"] = {
    "poles": [(-x, y) for x, y in _rising["poles"]],
    "pole_top": _rising["pole_top"],
    "beams": [((-ax, ay), (-bx, by), z, sag) for (ax, ay), (bx, by), z, sag in _rising["beams"]],
    "braces": [((-a[0], a[1], a[2]), (-b[0], b[1], b[2])) for a, b in _rising["braces"]],
    "cage": (-_rising["cage"][0], _rising["cage"][1]),
    "hook": _rising["hook"],
    "drop": _rising["drop"],
    "crows": [(-x, y, z, -facing) for x, y, z, facing in _rising["crows"]],
}


def main() -> None:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    for name, design in DESIGNS.items():
        grid = build(design)
        sprite = render(
            grid,
            0,
            WIDTH,
            HEIGHT,
            ORIGIN_Y,
            shade,
            # Ignored: shadow_shape gives the shadow its blobs
            (1, 1),
            shadow_jitter=0.2,
            shadow_shape=ground_shadow(design["poles"], design["cage"], design["crows"]),
        )
        outline(sprite, crack, depth_width=1)
        write_png(OUTPUT_DIR / f"crow-cage-{name}.png", sprite.pixels)
        x, y = cage_center(design["cage"], design["hook"], design.get("drop", 0))
        print(f"wrote crow-cage-{name}.png, cage center {x:.0f}, {y:.0f} px from the cell center")


if __name__ == "__main__":
    main()
