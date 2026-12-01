#!/usr/bin/env python3
"""Generates the Fletchery (Elf arrow maker's workshop) pixel art.

Run from anywhere: python3 scripts/generate-fletchery.py

Outputs public/resources/totem/fletchery.png, the single front view of a one-cell totem.

A small timber workshop under a mossy green shingle roof, its gable facing the camera, stands at the back. Three
things tell what it makes: a big arrow-shaped shop sign across the gable over the door (red fletching, iron head,
pointing right), a workbench at the front left with finished arrows laid out on it, and a barrel bristling with
arrows at the front right, their red and white fletchings up. It follows the house art (see the pixel-art-assets
skill) and is rendered by voxel_sprite.py.
"""

from pathlib import Path

from voxel_sprite import EMPTY, OUTLINE, Hit, VoxelGrid, outline, render, write_png

ROOT = Path(__file__).resolve().parent.parent
OUTPUT = ROOT / "public" / "resources" / "totem" / "fletchery.png"
WIDTH = 110
HEIGHT = 96
ORIGIN_Y = 67

# Ramps from dark to light. Wood is shared with the towers; the roof is the cabin's leaves as moss shingles
WOOD = [(90, 70, 70, 255), (134, 99, 83, 255), (180, 131, 85, 255), (218, 181, 112, 255)]
BEAM = [(62, 52, 64, 255), (94, 76, 78, 255), (128, 102, 92, 255), (160, 132, 110, 255)]
MOSS = [(38, 58, 72, 255), (44, 94, 78, 255), (70, 136, 70, 255), (120, 178, 80, 255), (188, 214, 108, 255)]
IRON = [(38, 42, 58, 255), (58, 64, 86, 255), (84, 92, 116, 255), (120, 128, 152, 255), (176, 184, 200, 255)]
RED = [(78, 34, 52, 255), (140, 46, 56, 255), (196, 68, 60, 255), (232, 120, 90, 255)]
WHITE = [(110, 108, 128, 255), (170, 168, 176, 255), (214, 210, 204, 255), (244, 240, 222, 255)]
DARK = [(26, 22, 34, 255), (40, 34, 48, 255), (56, 48, 62, 255)]

# Workshop: walls, then a gable roof whose ridge runs from the front to the back (along y)
WALL_X = 24
WALL_FRONT, WALL_BACK = 8, 34
RIDGE_Z = 52
ROOF_SLOPE = 1.0
ROOF_THICKNESS = 4
ROOF_X = 31
ROOF_FRONT, ROOF_BACK = 4, 38
DOOR_HALF = 7
DOOR_HEIGHT = 18

# Shop sign across the gable, the arrow pointing right
SIGN_Y = (4, 6)
SIGN_Z = 32
SIGN_TAIL, SIGN_HEAD, SIGN_TIP = -27, 10, 28
HEAD_HALF = 7
SHAFT_HALF = 2
FLETCH_LENGTH, FLETCH_HEIGHT = 11, 6

# Workbench at the front left with arrows laid on it, pointing right
BENCH = (-50, -24, -30, -16)
BENCH_Z = 12
BENCH_ARROWS_Y = (-27, -21)
BENCH_ARROW_X = (-49, -25)

# Barrel of arrows at the front right
BARREL_CENTER = (35, -20)
BARREL_RADIUS = 11
BARREL_HEIGHT = 20
HOOPS = ((3, 5), (15, 17))
# Arrow feet inside the barrel (offset from its center); they lean out toward the top
ARROWS = [(-5, -4), (0, -6), (5, -4), (-6, 1), (0, 0), (6, 1), (-3, 5), (3, 5)]
ARROW_TOP = 42
FLETCH_BOTTOM = 32
LEAN = 0.6

WALL, ROOF, DOOR, BEAM_L, SHAFT, HEAD, FLETCH = 1, 2, 3, 4, 5, 6, 7
BARREL, HOOP, INSIDE, ARROW, FEATHER_RED, FEATHER_WHITE, BENCH_L = 8, 9, 10, 11, 12, 13, 14

SHADOW_MARGIN = 4
SHADOW_OFFSET = (0, -3)
SHADOW_JITTER = 0.3
# Ignored by the renderer since shadow_shape replaces the ellipse
SHADOW_RADII = (1, 1)


def noise(*values: int) -> float:
    """Deterministic pseudo random value in 0..1."""
    h = 2166136261
    for value in values:
        h = ((h ^ (value & 0xFFFFFFFF)) * 16777619) & 0xFFFFFFFF
    h ^= h >> 13
    h = (h * 1274126177) & 0xFFFFFFFF
    return (h & 0xFFFF) / 0xFFFF


def roof_top(x: int) -> int:
    return round(RIDGE_Z - abs(x + 0.5) * ROOF_SLOPE)


def build_workshop(grid: VoxelGrid) -> None:
    for x in range(-WALL_X, WALL_X):
        grid.box(x, x + 1, WALL_FRONT, WALL_BACK, 0, roof_top(x) - ROOF_THICKNESS + 1, WALL)
    # Corner posts and the beam across the front under the gable
    for x0 in (-WALL_X - 1, WALL_X - 3):
        grid.box(x0, x0 + 4, WALL_FRONT - 1, WALL_FRONT + 3, 0, roof_top(x0 + 2) - ROOF_THICKNESS, BEAM_L)
    grid.box(-WALL_X, WALL_X, WALL_FRONT - 1, WALL_FRONT, 24, 27, BEAM_L)
    # Door: a dark recess in the front wall with a frame
    grid.box(-DOOR_HALF - 2, DOOR_HALF + 2, WALL_FRONT - 1, WALL_FRONT, 0, DOOR_HEIGHT + 2, BEAM_L)
    grid.box(-DOOR_HALF, DOOR_HALF, WALL_FRONT - 1, WALL_FRONT + 3, 0, DOOR_HEIGHT, EMPTY)
    grid.box(-DOOR_HALF, DOOR_HALF, WALL_FRONT + 3, WALL_FRONT + 4, 0, DOOR_HEIGHT, DOOR)
    for x in range(-ROOF_X, ROOF_X):
        top = roof_top(x)
        grid.box(x, x + 1, ROOF_FRONT, ROOF_BACK, top - ROOF_THICKNESS, top, ROOF)


def lay_arrow(grid: VoxelGrid, x0: int, x1: int, y0: int, y1: int, z: int, shaft: int, head_half: int,
              fletch_length: int, fletch_height: int, shaft_half: int, head_depth: int = 1) -> None:
    """An arrow along x from its tail at x0 to its tip at x1, centered on z, in the y slab y0..y1."""
    head = x1 - max(4, head_half * 2)
    for x in range(x0, x1):
        if x < head:
            grid.box(x, x + 1, y0, y1, z - shaft_half, z + shaft_half, shaft)
        else:
            half = round(head_half * (x1 - x) / (x1 - head))
            grid.box(x, x + 1, y0 - head_depth, y1 + head_depth, z - half, z + half + 1, HEAD)
        along = x - x0
        if along < fletch_length:
            # Feathers sweep back: tallest at the tail
            height = round(fletch_height * (1 - along / (fletch_length * 1.4))) + 1
            grid.box(x, x + 1, y0, y1, z + shaft_half, z + shaft_half + height, FLETCH)
            grid.box(x, x + 1, y0, y1, z - shaft_half - height, z - shaft_half, FLETCH)


def build_sign(grid: VoxelGrid) -> None:
    sy0, sy1 = SIGN_Y
    lay_arrow(grid, SIGN_TAIL, SIGN_TIP, sy0, sy1, SIGN_Z, SHAFT, HEAD_HALF, FLETCH_LENGTH, FLETCH_HEIGHT, SHAFT_HALF, 0)
    # Two short chains holding it to the gable eave
    for x in (SIGN_TAIL + 12, SIGN_HEAD - 4):
        grid.box(x, x + 2, sy0 + 1, sy1, SIGN_Z + SHAFT_HALF, roof_top(x) - ROOF_THICKNESS, BEAM_L)


def build_bench(grid: VoxelGrid) -> None:
    x0, x1, y0, y1 = BENCH
    grid.box(x0, x1, y0, y1, BENCH_Z - 3, BENCH_Z, BENCH_L)
    for lx in (x0 + 1, x1 - 4):
        for ly in (y0 + 1, y1 - 3):
            grid.box(lx, lx + 3, ly, ly + 2, 0, BENCH_Z - 3, BEAM_L)
    for y in BENCH_ARROWS_Y:
        lay_arrow(grid, BENCH_ARROW_X[0], BENCH_ARROW_X[1], y, y + 2, BENCH_Z + 1, ARROW, 2, 6, 2, 1, 0)


def build_barrel(grid: VoxelGrid) -> None:
    cx, cy = BARREL_CENTER
    for y in range(cy - BARREL_RADIUS - 1, cy + BARREL_RADIUS + 2):
        for x in range(cx - BARREL_RADIUS - 1, cx + BARREL_RADIUS + 2):
            d = ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2) ** 0.5
            for z in range(BARREL_HEIGHT):
                # Staves bulge a little at mid height
                bulge = 1 if 5 <= z < 15 else 0
                if d > BARREL_RADIUS + bulge:
                    continue
                hoop = any(z0 <= z < z1 for z0, z1 in HOOPS)
                if d < BARREL_RADIUS - 2 and z >= BARREL_HEIGHT - 4:
                    if z == BARREL_HEIGHT - 4:
                        grid.set(x, y, z, INSIDE)
                    continue
                grid.set(x, y, z, HOOP if hoop and d > BARREL_RADIUS - 2 else BARREL)
    base = BARREL_HEIGHT - 4
    for index, (ax, ay) in enumerate(ARROWS):
        feather = FEATHER_WHITE if index % 3 == 1 else FEATHER_RED
        for z in range(base, ARROW_TOP):
            t = (z - base) / (ARROW_TOP - base)
            x = round(cx + ax * 0.6 + ax * LEAN * t)
            y = round(cy + ay * 0.6 + ay * LEAN * t)
            if FLETCH_BOTTOM <= z < ARROW_TOP - 2:
                grid.box(x - 1, x + 2, y - 1, y + 1, z, z + 1, feather)
            else:
                grid.box(x, x + 2, y - 1, y + 1, z, z + 1, ARROW)


def build_model() -> VoxelGrid:
    grid = VoxelGrid()
    build_workshop(grid)
    build_sign(grid)
    build_bench(grid)
    build_barrel(grid)
    return grid


INKED = {
    frozenset(pair)
    for pair in (
        (WALL, BEAM_L), (ROOF, WALL), (ROOF, BEAM_L), (SHAFT, FLETCH), (SHAFT, HEAD), (ARROW, FLETCH),
        (ARROW, HEAD), (BARREL, HOOP), (INSIDE, BARREL), (FEATHER_RED, FEATHER_WHITE), (ARROW, FEATHER_RED),
        (ARROW, FEATHER_WHITE), (ARROW, INSIDE), (BENCH_L, ARROW), (BENCH_L, FLETCH), (BENCH_L, HEAD),
        (BENCH_L, BEAM_L), (SHAFT, WALL), (HEAD, WALL), (FLETCH, WALL), (SHAFT, BEAM_L), (HEAD, BEAM_L),
        (FLETCH, BEAM_L), (HEAD, ROOF),
    )
}


def crack(label: int, other: int) -> tuple[int, int, int, int] | None:
    """Ink between touching parts of different materials."""
    return OUTLINE if frozenset((label, other)) in INKED else None


def face(hit: Hit) -> str:
    if hit.neighbor(0, 0, 1) == EMPTY:
        return "top"
    if hit.neighbor(0, -1, 0) == EMPTY:
        return "front"
    if hit.neighbor(1, 0, 0) == EMPTY:
        return "right"
    return "left"


def shade_roof(hit: Hit, side: str) -> tuple[int, int, int, int]:
    if side == "front":
        # The roof's thickness along the gable: a lit timber edge
        return BEAM[3] if hit.z == roof_top(hit.mx) - 1 else BEAM[2]
    if abs(hit.mx + 0.5) < 1.5:
        return MOSS[4]
    left = hit.mx < 0
    # Shingle courses down each slope, staggered, a dark seam over each course
    down = abs(hit.mx + 0.5)
    course = int(down) // 5
    if int(down) % 5 == 0:
        return MOSS[1] if left else MOSS[0]
    if (hit.my + (course % 2) * 4) % 8 == 0:
        return MOSS[1] if left else MOSS[0]
    step = 3 if left else 2
    if int(down) % 5 >= 3:
        step -= 1
    if noise(course, (hit.my + (course % 2) * 4) // 8, 3) > 0.8:
        step -= 1
    return MOSS[max(0, step)]


def shade(hit: Hit) -> tuple[int, int, int, int]:
    side = face(hit)
    if hit.label == ROOF:
        return shade_roof(hit, side)
    if hit.label == WALL:
        if side == "right":
            return WOOD[1]
        # Gable planks run across, the lower wall planks stand up; the wall under the eave is in contact shadow
        under_eave = hit.z > roof_top(hit.mx) - ROOF_THICKNESS - 6
        seam = (hit.z % 5 == 0) if hit.z >= 27 else ((hit.mx + 64) % 6 == 0)
        if seam:
            return WOOD[0] if under_eave else WOOD[1]
        step = 1 if under_eave else 2
        grain = noise(hit.z // 5, hit.mx // 7, 5) if hit.z >= 27 else noise((hit.mx + 64) // 6, hit.z // 4, 5)
        if grain > 0.82:
            step -= 1
        return WOOD[step]
    if hit.label == BEAM_L:
        if side == "top":
            return BEAM[3]
        if side == "right":
            return BEAM[1]
        return BEAM[2] if noise(hit.z // 3, hit.mx, 2) > 0.2 else BEAM[1]
    if hit.label == BENCH_L:
        if side == "top":
            return BEAM[2] if (hit.mx + 64) % 9 else BEAM[1]
        return BEAM[1]
    if hit.label == DOOR:
        return DARK[1] if (hit.mx + 64) % 5 else DARK[0]
    if hit.label == SHAFT:
        return WOOD[3] if hit.z >= SIGN_Z else WOOD[2]
    if hit.label == HEAD:
        if side == "top":
            return IRON[4]
        return IRON[3] if hit.z >= SIGN_Z or hit.z < 20 else IRON[2]
    if hit.label in (FLETCH, FEATHER_RED, FEATHER_WHITE):
        ramp = WHITE if hit.label == FEATHER_WHITE else RED
        if side == "top":
            return ramp[3]
        if side == "right":
            return ramp[1]
        # Vanes: a darker barb line every few voxels on the sign
        if hit.label == FLETCH and hit.z > 20 and (hit.mx + 64) % 4 == 0:
            return ramp[1]
        return ramp[2]
    if hit.label == BARREL:
        if side == "top":
            return WOOD[3]
        dx = hit.mx + 0.5 - BARREL_CENTER[0]
        if (hit.mx + 64) % 4 == 0:
            return WOOD[1]
        # Round: lit on the left, darker on both edges
        if dx > 6:
            return WOOD[1]
        if dx < -7:
            return WOOD[2]
        return WOOD[3] if dx < -2 else WOOD[2]
    if hit.label == HOOP:
        dx = hit.mx + 0.5 - BARREL_CENTER[0]
        if dx > 5:
            return IRON[1]
        return IRON[3] if side == "top" else IRON[2]
    if hit.label == INSIDE:
        return DARK[0]
    if hit.label == ARROW:
        return WOOD[3] if side in ("top", "left") or hit.neighbor(-1, 0, 0) == EMPTY else WOOD[2]
    return WOOD[2]


def footprint_shadow(x: float, y: float) -> float:
    """Distance outside the workshop, bench and barrel footprints, in units of the margin."""
    x, y = x - SHADOW_OFFSET[0], y - SHADOW_OFFSET[1]
    cx, cy = BARREL_CENTER
    boxes = (
        (-ROOF_X + 2, ROOF_X - 2, ROOF_FRONT, ROOF_BACK),
        BENCH,
        (cx - BARREL_RADIUS, cx + BARREL_RADIUS, cy - BARREL_RADIUS, cy + BARREL_RADIUS),
    )
    distance = min(max(x0 - x, x - x1, y0 - y, y - y1, 0) for x0, x1, y0, y1 in boxes)
    return distance / SHADOW_MARGIN


def main() -> None:
    grid = build_model()
    sprite = render(
        grid, 0, WIDTH, HEIGHT, ORIGIN_Y, shade, SHADOW_RADII, SHADOW_JITTER, shadow_shape=footprint_shadow
    )
    outline(sprite, crack, depth_gap=5, depth_width=1)
    write_png(OUTPUT, sprite.pixels)
    print(f"wrote {OUTPUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
