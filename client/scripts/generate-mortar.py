#!/usr/bin/env python3
"""Generates the Mortar tower pixel art.

Run from anywhere: python3 scripts/generate-mortar.py

Outputs public/resources/towers/mortar.png, the single front view of the two cell piece, cropped to the art and kept
centered on its footprint.

A neutral stone emplacement in the style of the Powder Magazine: two squat masonry wings under red clay tile roofs,
the left one with an arched plank door, the right one with a shuttered window, and between them an open yard paved
with stone where a big iron mortar stands straight up from the ground. The barrel flares at its foot on a round plank
platform, is held by two iron bands and opens in a wide lipped muzzle, taller than the roofs. A powder barrel stands in
front of the left wing and a pyramid of cannonballs in front of the right one, behind a low parapet at the back of the
yard. It is modeled as voxels and rendered by voxel_sprite.py, which holds the camera, lighting and outlines.
"""

import math
from pathlib import Path

from voxel_sprite import EMPTY, OUTLINE, Hit, VoxelGrid, outline, render, write_png

ROOT = Path(__file__).resolve().parent.parent
OUTPUT = ROOT / "public" / "resources" / "towers" / "mortar.png"
CANVAS_WIDTH = 216
CANVAS_HEIGHT = 170
ORIGIN_Y = 118
# Transparent margin kept around the art when cropping
CROP_MARGIN = 2

# Shared ramps, from dark to light (see generate-powder-magazine.py)
STONE = [(72, 63, 97, 255), (67, 91, 125, 255), (68, 142, 159, 255), (90, 185, 187, 255), (143, 226, 185, 255)]
WOOD = [(90, 70, 70, 255), (134, 99, 83, 255), (180, 131, 85, 255), (218, 181, 112, 255)]
IRON = [(48, 44, 68, 255), (66, 64, 92, 255), (92, 94, 124, 255), (136, 142, 168, 255)]
TILE = [(74, 40, 62, 255), (120, 52, 60, 255), (170, 74, 62, 255), (212, 112, 78, 255), (236, 160, 104, 255)]

# The two wings, x ranges, sharing their depth and height
WINGS = ((-92, -38), (38, 92))
WING_FRONT = -6
WING_BACK = 40
WALL_TOP = 28
# Gable roofs, ridge along y (front to back) so the stone gable faces the camera, overhanging the walls
ROOF_OVERHANG = 3
ROOF_RISE = 24
ROOF_THICKNESS = 4
# Yard between the wings
YARD_FRONT = -16
YARD_BACK = WING_BACK
PAVING = 2
PARAPET_FRONT = 32
PARAPET_TOP = 12
# Door of the left wing, window of the right one
DOOR_X = -65
DOOR_HALF = 8
DOOR_HEIGHT = 24
DOOR_RECESS = 2
WINDOW_X = 65
WINDOW_HALF = 7
WINDOW_BOTTOM = 12
WINDOW_TOP = 26

# The mortar, standing in the middle of the yard
CANNON = (0, 12)
PLATFORM_RADIUS = 21
PLATFORM_HEIGHT = 3
FOOT_RADIUS = 18
FOOT_TOP = 10
BARREL_RADIUS = 15
BARREL_TOP_RADIUS = 13
MUZZLE_RADIUS = 17
MUZZLE_BOTTOM = 56
MUZZLE_TOP = 62
BORE_RADIUS = 10
BORE_DEPTH = 16
BANDS = ((22, 26), (40, 44))

# Props in front of the wings
POWDER_BARREL = (-30, -24)
POWDER_BARREL_RADIUS = 7
POWDER_BARREL_HEIGHT = 16
CANNONBALL_RADIUS = 4
CANNONBALL_PILE = (28, -26)

SHADOW_MARGIN = 3
SHADOW_OFFSET = (0, -2)
SHADOW_JITTER = 0.3

(
    WALL_LABEL,
    TILE_LABEL,
    DOOR_LABEL,
    DOOR_FRAME_LABEL,
    SHUTTER_LABEL,
    PAVING_LABEL,
    PLATFORM_LABEL,
    CANNON_LABEL,
    BAND_LABEL,
    BORE_LABEL,
    BARREL_LABEL,
    HOOP_LABEL,
    BALL_LABEL,
) = range(1, 14)


def noise(*values: int) -> float:
    """Deterministic pseudo random value in 0..1."""
    h = 2166136261
    for value in values:
        h = ((h ^ (value & 0xFFFFFFFF)) * 16777619) & 0xFFFFFFFF
    h ^= h >> 13
    h = (h * 1274126177) & 0xFFFFFFFF
    return (h & 0xFFFF) / 0xFFFF


def wing_of(x: float) -> tuple[int, int]:
    """The wing nearest to column x."""
    return min(WINGS, key=lambda wing: abs(x - (wing[0] + wing[1]) / 2))


def ridge_x(x: float) -> float:
    x0, x1 = wing_of(x)
    return (x0 + x1) / 2


def roof_height(x: float) -> float:
    """Top of the gable roof of the wing over column x."""
    x0, x1 = wing_of(x)
    half = (x1 - x0) / 2 + ROOF_OVERHANG
    return WALL_TOP + ROOF_RISE * max(0.0, 1 - abs(x - ridge_x(x)) / half)


def cannon_radius(z: int) -> float:
    """Radius of the mortar at height z, 0 above it."""
    if z < PLATFORM_HEIGHT:
        return 0
    if z < FOOT_TOP:
        # The foot flares out to the ground
        t = (z - PLATFORM_HEIGHT) / (FOOT_TOP - PLATFORM_HEIGHT)
        return FOOT_RADIUS - (FOOT_RADIUS - BARREL_RADIUS) * t
    if z < MUZZLE_BOTTOM:
        t = (z - FOOT_TOP) / (MUZZLE_BOTTOM - FOOT_TOP)
        radius = BARREL_RADIUS - (BARREL_RADIUS - BARREL_TOP_RADIUS) * t
        if any(bottom <= z < top for bottom, top in BANDS):
            radius += 1.5
        return radius
    if z < MUZZLE_TOP:
        return MUZZLE_RADIUS
    return 0


def build_model() -> VoxelGrid:
    grid = VoxelGrid(half_x=104, half_y=64)
    for x0, x1 in WINGS:
        build_wing(grid, x0, x1)
    build_yard(grid)
    build_door(grid)
    build_window(grid)
    build_cannon(grid)
    build_powder_barrel(grid)
    build_cannonballs(grid)
    return grid


def build_wing(grid: VoxelGrid, x0: int, x1: int) -> None:
    grid.box(x0, x1, WING_FRONT, WING_BACK, 0, WALL_TOP, WALL_LABEL)
    # The front and back gables rise into the roof
    for x in range(x0, x1):
        top = round(roof_height(x + 0.5) - ROOF_THICKNESS)
        grid.box(x, x + 1, WING_FRONT, WING_BACK, WALL_TOP, top, WALL_LABEL)
    # Tiled roof shell, overhanging the walls
    for x in range(x0 - ROOF_OVERHANG, x1 + ROOF_OVERHANG):
        top = roof_height(x + 0.5)
        bottom = max(WALL_TOP - 2, top - ROOF_THICKNESS - 1)
        grid.box(x, x + 1, WING_FRONT - ROOF_OVERHANG, WING_BACK + ROOF_OVERHANG, round(bottom), round(top) + 1,
                 TILE_LABEL)


def build_yard(grid: VoxelGrid) -> None:
    x0, x1 = WINGS[0][1], WINGS[1][0]
    grid.box(x0, x1, YARD_FRONT, YARD_BACK, 0, PAVING, PAVING_LABEL)
    grid.box(x0, x1, PARAPET_FRONT, YARD_BACK, 0, PARAPET_TOP, WALL_LABEL)


def build_door(grid: VoxelGrid) -> None:
    for z in range(0, DOOR_HEIGHT + 3):
        for x in range(DOOR_X - DOOR_HALF - 2, DOOR_X + DOOR_HALF + 2):
            spring = DOOR_HEIGHT - DOOR_HALF
            dx = x + 0.5 - DOOR_X
            arch = spring + math.sqrt(max(0, (DOOR_HALF + 2) ** 2 - dx**2))
            inner = spring + math.sqrt(max(0, DOOR_HALF**2 - dx**2))
            if z < inner and abs(dx) < DOOR_HALF:
                grid.box(x, x + 1, WING_FRONT - 1, WING_FRONT + DOOR_RECESS, z, z + 1, EMPTY)
                grid.set(x, WING_FRONT + DOOR_RECESS, z, DOOR_LABEL)
            elif z < arch:
                grid.box(x, x + 1, WING_FRONT - 2, WING_FRONT, z, z + 1, DOOR_FRAME_LABEL)


def build_window(grid: VoxelGrid) -> None:
    x0, x1 = WINDOW_X - WINDOW_HALF, WINDOW_X + WINDOW_HALF
    # A wooden frame standing proud of the wall, the shutters recessed in it
    grid.box(x0 - 2, x1 + 2, WING_FRONT - 2, WING_FRONT, WINDOW_BOTTOM - 2, WINDOW_TOP + 2, DOOR_FRAME_LABEL)
    grid.box(x0, x1, WING_FRONT - 2, WING_FRONT + 1, WINDOW_BOTTOM, WINDOW_TOP, EMPTY)
    grid.box(x0, x1, WING_FRONT + 1, WING_FRONT + 2, WINDOW_BOTTOM, WINDOW_TOP, SHUTTER_LABEL)


def build_cannon(grid: VoxelGrid) -> None:
    cx, cy = CANNON
    reach = max(PLATFORM_RADIUS, MUZZLE_RADIUS, FOOT_RADIUS) + 2
    for z in range(0, MUZZLE_TOP):
        radius = PLATFORM_RADIUS if z < PLATFORM_HEIGHT else cannon_radius(z)
        if z < PLATFORM_HEIGHT:
            label = PLATFORM_LABEL
        elif any(bottom <= z < top for bottom, top in BANDS) or z >= MUZZLE_BOTTOM:
            label = BAND_LABEL
        else:
            label = CANNON_LABEL
        for y in range(cy - reach, cy + reach):
            for x in range(cx - reach, cx + reach):
                distance = math.hypot(x + 0.5 - cx, y + 0.5 - cy)
                if distance > radius:
                    continue
                # The bore is open at the top, dark at its bottom
                if z >= MUZZLE_TOP - BORE_DEPTH and distance < BORE_RADIUS:
                    if z == MUZZLE_TOP - BORE_DEPTH:
                        grid.set(x, y, z, BORE_LABEL)
                    continue
                grid.set(x, y, z, label)


def build_powder_barrel(grid: VoxelGrid) -> None:
    cx, cy = POWDER_BARREL
    r = POWDER_BARREL_RADIUS
    for z in range(POWDER_BARREL_HEIGHT):
        # Bulging staves, widest in the middle
        t = (z + 0.5) / POWDER_BARREL_HEIGHT
        radius = r - 1.2 * (2 * t - 1) ** 2
        label = HOOP_LABEL if z in (2, 3, POWDER_BARREL_HEIGHT - 4, POWDER_BARREL_HEIGHT - 3) else BARREL_LABEL
        for y in range(cy - r - 1, cy + r + 1):
            for x in range(cx - r - 1, cx + r + 1):
                if math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= radius:
                    grid.set(x, y, z, label)


def build_cannonballs(grid: VoxelGrid) -> None:
    cx, cy = CANNONBALL_PILE
    r = CANNONBALL_RADIUS
    step = 2 * r
    centers = []
    # A 3x3 bottom layer, a 2x2 layer in its hollows and one ball on top
    for layer, count in enumerate((3, 2, 1)):
        offset = (count - 1) / 2
        for i in range(count):
            for j in range(count):
                centers.append((cx + (i - offset) * step, cy + (j - offset) * step, r + layer * r * 1.4))
    # One label per ball so neighbor balls get an ink seam between them
    for index, (bx, by, bz) in enumerate(centers):
        for z in range(math.floor(bz - r), math.ceil(bz + r)):
            for y in range(math.floor(by - r), math.ceil(by + r)):
                for x in range(math.floor(bx - r), math.ceil(bx + r)):
                    if math.dist((x + 0.5, y + 0.5, z + 0.5), (bx, by, bz)) <= r:
                        grid.set(x, y, z, BALL_LABEL + index)


def step(ramp: list[tuple[int, int, int, int]], index: int) -> tuple[int, int, int, int]:
    return ramp[max(0, min(len(ramp) - 1, index))]


def face(hit: Hit) -> str:
    """Face orientation from the empty neighbors: top, front, left or right."""
    if hit.neighbor(0, 0, 1) == EMPTY:
        return "top"
    if hit.neighbor(0, -1, 0) == EMPTY:
        return "front"
    if hit.neighbor(-1, 0, 0) == EMPTY:
        return "left"
    return "right"


def masonry(hit: Hit, orientation: str, index: int) -> int:
    """Staggered blocks with mortar one step lower, some cut by a crack."""
    row = hit.z // 6
    along = hit.mx if orientation in ("front", "top") else hit.my
    if hit.z % 6 == 0 or (along + (row % 2) * 5 + 128) % 10 == 0:
        return index - 1
    if noise(along // 10, row, 3) > 0.9 and (along + hit.z) % 7 == 0:
        return index - 1
    return index


def cylinder_index(hit: Hit, radius: float, lit: int) -> int:
    """A cylinder lit from the top left: brightest left of center, a step darker on both edges."""
    side = (hit.mx + 0.5 - CANNON[0]) / max(radius, 1)
    if -0.6 < side < 0.0:
        return lit
    if side <= -0.6 or side < 0.5:
        return lit - 1
    return lit - 2


def shade(hit: Hit) -> tuple[int, int, int, int]:
    orientation = face(hit)

    if hit.label == WALL_LABEL:
        index = {"top": 4, "front": 3, "left": 3, "right": 1}[orientation]
        # Contact shadow under the roof's overhang, along the eaves and up the gable
        if orientation == "front" and hit.z >= roof_height(hit.mx + 0.5) - ROOF_THICKNESS - 5:
            index -= 1
        # Big corner stones lighter on the lit edge of each wing
        if orientation == "front" and any(x0 <= hit.mx < x0 + 4 for x0, _ in WINGS):
            index += 1
        return step(STONE, masonry(hit, orientation, index))

    if hit.label == PAVING_LABEL:
        # Square flagstones, the joints one step lower, a little shade around the platform
        index = 3
        if (hit.mx + 128) % 9 == 0 or (hit.my + 128) % 9 == 0:
            index = 2
        if math.hypot(hit.mx + 0.5 - CANNON[0], hit.my + 0.5 - CANNON[1]) < PLATFORM_RADIUS + 3:
            index -= 1
        return step(STONE, index)

    if hit.label == TILE_LABEL:
        if orientation != "top" and hit.neighbor(0, 0, 1) != EMPTY:
            return TILE[0]
        # The left slope faces the light, the right one is a step darker, the ridge is the lightest
        offset = hit.mx + 0.5 - ridge_x(hit.mx + 0.5)
        index = 3 if offset < 0 else 2
        if abs(offset) < 2:
            index = 4
        # The front edge of the shell: the tile ends seen head on
        if orientation == "front":
            return step(TILE, 1)
        # Tile courses down each slope, staggered joints along y
        course = math.floor(abs(offset) / 4)
        if abs(offset) % 4 < 1 or (hit.my + (course % 2) * 3 + 128) % 6 == 0:
            index -= 1
        return step(TILE, index)

    if hit.label == DOOR_LABEL:
        # Vertical planks, seams in the lowest step, the top in the shade of the arch
        index = 1 if (hit.mx + 128) % 5 == 0 else 2
        if hit.z > DOOR_HEIGHT - 6:
            index -= 1
        return step(WOOD, index)

    if hit.label == DOOR_FRAME_LABEL:
        if orientation == "top" or orientation == "left":
            return WOOD[3]
        return WOOD[1] if orientation == "right" else WOOD[2]

    if hit.label == SHUTTER_LABEL:
        # Two leaves, horizontal slats
        if hit.mx == WINDOW_X or hit.z % 3 == 0:
            return WOOD[0]
        return WOOD[1] if hit.z > WINDOW_TOP - 4 else WOOD[2]

    if hit.label == PLATFORM_LABEL:
        if orientation == "top":
            # Radial planks around the foot of the barrel
            angle = math.atan2(hit.my + 0.5 - CANNON[1], hit.mx + 0.5 - CANNON[0])
            return WOOD[2] if math.floor(angle / (math.pi / 8)) % 2 else WOOD[3]
        return WOOD[1]

    if hit.label in (CANNON_LABEL, BAND_LABEL):
        lit = 3 if hit.label == BAND_LABEL else 2
        # Inside of the bore: in the dark
        if math.hypot(hit.mx + 0.5 - CANNON[0], hit.my + 0.5 - CANNON[1]) < BORE_RADIUS + 1:
            return IRON[0]
        # Only the muzzle's rim and the top of each band catch the light from above: the taper's small ledges don't
        if orientation == "top" and (hit.z >= MUZZLE_TOP - 1 or any(hit.z == top - 1 for _, top in BANDS)):
            return IRON[3]
        return step(IRON, cylinder_index(hit, cannon_radius(hit.z), lit))

    if hit.label == BORE_LABEL:
        return OUTLINE

    if hit.label in (BARREL_LABEL, HOOP_LABEL):
        ramp = IRON if hit.label == HOOP_LABEL else WOOD
        cx, cy = POWDER_BARREL
        if orientation == "top":
            # Lid planks, the powder mark burnt in the middle
            if abs(hit.mx + 0.5 - cx) + abs(hit.my + 0.5 - cy) < 3:
                return OUTLINE
            return WOOD[2] if (hit.mx + 128) % 4 == 0 else WOOD[3]
        side = (hit.mx + 0.5 - cx) / POWDER_BARREL_RADIUS
        index = len(ramp) - 2 if side < -0.2 else len(ramp) - 3 if side < 0.5 else len(ramp) - 4
        if hit.label == BARREL_LABEL and (hit.mx - cx + 128) % 3 == 0 and abs(side) < 0.8:
            index -= 1
        return step(ramp, index)

    if hit.label >= BALL_LABEL:
        light = hit.light(hit.normal())
        return step(IRON, 3 if light > 0.8 else 2 if light > 0.45 else 1 if light > 0 else 0)
    return (255, 0, 255, 255)


def crack(label: int, other: int) -> tuple[int, int, int, int] | None:
    # A material switch always has ink between the two materials
    if label == other or {label, other} <= {BARREL_LABEL, HOOP_LABEL} or {label, other} <= {CANNON_LABEL, BAND_LABEL}:
        return None
    if {label, other} <= {WALL_LABEL, PAVING_LABEL}:
        return None
    return OUTLINE


def footprint_shadow(x: float, y: float) -> float:
    """Distance outside the wings, the yard and the props, in units of the margin, 1 or less inside the shadow.

    The light is overhead: the shadow rims every part evenly and drops a little toward the camera.
    """
    x, y = x - SHADOW_OFFSET[0], y - SHADOW_OFFSET[1]
    left, right = WINGS[0][0] - ROOF_OVERHANG, WINGS[1][1] + ROOF_OVERHANG
    distances = [max(left - x, x - right, WING_FRONT - ROOF_OVERHANG - y, y - WING_BACK - ROOF_OVERHANG, 0)]
    distances.append(max(0, math.hypot(x - POWDER_BARREL[0], y - POWDER_BARREL[1]) - POWDER_BARREL_RADIUS))
    cx, cy = CANNONBALL_PILE
    reach = 3 * CANNONBALL_RADIUS
    distances.append(max(abs(x - cx) - reach, abs(y - cy) - reach, 0))
    return min(distances) / SHADOW_MARGIN


def crop(pixels: list[list[tuple[int, int, int, int]]]) -> list[list[tuple[int, int, int, int]]]:
    """Crops to the art plus a margin, keeping the art's center column at the image's center column."""
    rows = [y for y, row in enumerate(pixels) if any(p[3] for p in row)]
    columns = [x for x in range(len(pixels[0])) if any(row[x][3] for row in pixels)]
    center = len(pixels[0]) // 2
    half = max(center - columns[0], columns[-1] + 1 - center) + CROP_MARGIN
    top, bottom = max(0, rows[0] - CROP_MARGIN), min(len(pixels), rows[-1] + 1 + CROP_MARGIN)
    return [row[center - half : center + half] for row in pixels[top:bottom]]


def main() -> None:
    grid = build_model()
    # shadow_radii is ignored, footprint_shadow gives the shape
    sprite = render(
        grid, 0, CANVAS_WIDTH, CANVAS_HEIGHT, ORIGIN_Y, shade, (1, 1), SHADOW_JITTER, shadow_shape=footprint_shadow
    )
    outline(sprite, crack, depth_gap=6, depth_width=1)
    pixels = crop(sprite.pixels)
    write_png(OUTPUT, pixels)
    print(f"wrote {OUTPUT.relative_to(ROOT)}, {len(pixels[0])}x{len(pixels)}")


if __name__ == "__main__":
    main()
