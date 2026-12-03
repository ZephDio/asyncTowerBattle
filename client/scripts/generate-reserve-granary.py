#!/usr/bin/env python3
"""Generates the Reserve Granary pixel art: an old granary locked up in famine time, crows on the roof, rats below.

Run from anywhere: python3 scripts/generate-reserve-granary.py

Outputs public/resources/totem/reserve-granary.png, the single front view of a horizontal three-cell piece (ooo).

A long timber granary stands on a low stone plinth. Its walls are grey weathered planks in a dark oak frame, under a
heavy old thatch roof whose ridge runs along the building; a patch of the front slope has rotted away down to the
rafters. Two double doors, one in each outer third, are barred: a thick beam lies across each in iron brackets,
chains cross the leaves in an X and a big brass padlock hangs where they meet. The middle third has a small hatch
boarded up with crossed planks. Crows perch along the ridge, and rats prowl in front around a torn, empty grain sack.

It follows the voxel style of the other totems (see the pixel-art-assets skill) and is rendered by voxel_sprite.py.
"""

import math
from pathlib import Path

from voxel_sprite import EMPTY, OUTLINE, Hit, VoxelGrid, bayer, outline, render, write_png

ROOT = Path(__file__).resolve().parent.parent
OUTPUT = ROOT / "public" / "resources" / "totem" / "reserve-granary.png"
# Three cells: the art cropped to its 340 px, about 115 px a cell like the one-cell totems
WIDTH = 344
HEIGHT = 144
ORIGIN_Y = 105
HALF_X = 184

# Ramps from dark to light, their dark ends leaning violet next to the ink
STONE = [(58, 54, 72, 255), (88, 86, 102, 255), (124, 122, 134, 255), (164, 162, 166, 255), (204, 202, 194, 255)]
# Old planks, grey and weathered like the Rat Nest's cellar oak
PLANK = [(58, 48, 60, 255), (88, 72, 74, 255), (122, 100, 90, 255), (158, 134, 112, 255), (196, 178, 150, 255)]
# The frame, the doors and the bars: darker, browner oak
OAK = [(62, 46, 54, 255), (90, 64, 62, 255), (126, 88, 72, 255), (166, 120, 86, 255), (204, 160, 108, 255)]
# Old thatch, greyed straw
THATCH = [(70, 58, 68, 255), (104, 88, 88, 255), (140, 120, 106, 255), (176, 156, 124, 255), (208, 192, 150, 255)]
ATTIC = [(30, 26, 42, 255), (44, 38, 56, 255)]
IRON = [(52, 46, 62, 255), (78, 76, 96, 255), (112, 114, 132, 255), (160, 164, 172, 255)]
RUST = (122, 72, 60, 255)
BRASS = [(96, 62, 42, 255), (150, 104, 48, 255), (206, 160, 62, 255), (242, 214, 120, 255)]
BURLAP = [(92, 72, 64, 255), (138, 110, 84, 255), (182, 152, 112, 255), (218, 196, 150, 255)]
GRAIN = (224, 196, 120, 255)
# Rats from the Rat Nest, crows from the Crow Cage
FUR = [(52, 44, 60, 255), (80, 70, 84, 255), (112, 100, 108, 255), (150, 138, 138, 255)]
SKIN = [(122, 80, 96, 255), (176, 120, 128, 255)]
RAT_EYE = (214, 52, 56, 255)
CROW = [(30, 28, 44, 255), (44, 42, 64, 255), (66, 66, 96, 255), (104, 108, 144, 255)]
BEAK = [(58, 58, 70, 255), (96, 96, 104, 255)]
CROW_EYE_COLOR = (226, 214, 160, 255)

# The plinth, in voxels: half width, front, back, height
PLINTH_HALF = 166
PLINTH_FRONT = -30
PLINTH_BACK = 40
PLINTH_HEIGHT = 8
# The building body on the plinth
BODY_HALF = 158
BODY_FRONT = -22
BODY_BACK = 34
WALL_TOP = PLINTH_HEIGHT + 66
# The roof: ridge along x, eaves overhanging the walls, its slope rising this much per voxel of depth
EAVE_FRONT = 9
EAVE_SIDE = 7
ROOF_SLOPE = 1.05
ROOF_THICKNESS = 5
# The ridge sags this much in its middle
SAG = 5
# The ridge cap, a roll of darker bundles along the top
CAP = 3
# Ragged eave tufts hang up to this much below the roof
TUFT = 4
RIDGE_Y = (BODY_FRONT + BODY_BACK) // 2
# The rotted patch of the front slope, down to the rafters: x range, and y range on the slope
HOLE_X = (34, 76)
HOLE_Y = (-14, 0)
RAFTER_SPACING = 9

# The frame posts on the front face: x of their left edge, width; they stand out of the wall by FRAME_DEPTH
POST_WIDTH = 7
POSTS_X = (-BODY_HALF, -108, -48, 41, 101, BODY_HALF - POST_WIDTH)
FRAME_DEPTH = 2
SILL = (PLINTH_HEIGHT, PLINTH_HEIGHT + 5)
TOP_PLATE = (WALL_TOP - 6, WALL_TOP)
# The double doors: center x, half width, top; each leaf half of it
DOORS_X = (-76, 76)
DOOR_HALF = 25
DOOR_TOP = PLINTH_HEIGHT + 50
LINTEL = (DOOR_TOP, DOOR_TOP + 5)
# The bar across each door: bottom, height, overhang past the door, how far it stands out
BAR_Z = PLINTH_HEIGHT + 30
BAR_HEIGHT = 6
BAR_OVERHANG = 6
BAR_DEPTH = 4
# Chains in an X across each door, in front of the leaves, and the padlock where they cross, under the bar
CHAIN_INSET = 4
PADLOCK_Z = PLINTH_HEIGHT + 17
PADLOCK_HALF = 5
PADLOCK_HEIGHT = 10
# The boarded hatch in the middle third: center z, half width, half height
HATCH_Z = PLINTH_HEIGHT + 38
HATCH_HALF = (13, 11)
# A stone step in front of each door
STEP_DEPTH = 8
STEP_HEIGHT = 4

# Crows (x, y, z of the feet, facing +x 1 or -x -1): on the ridge, and one pecking at the spilled grain
RIDGE_CROWS = ((-118, 1), (-34, -1), (12, 1), (124, -1))
GROUND_CROWS = ()
# A crow perched on the thatch at the hole's front edge, facing into it: (x, y on the slope, facing)
HOLE_CROW = (HOLE_X[0] + 14, HOLE_Y[0] - 6, 1)
# Rats on all fours: (x, y, z of the belly, heading in degrees, 0 toward +x, 90 away from the camera, size)
RATS = [
    (-138, -38, 0, 20, 1.0),
    (-50, -43, 0, 165, 1.0),
    (-8, -36, 0, 200, 0.9),
    (54, -40, 0, 195, 1.0),
    (96, -27, PLINTH_HEIGHT, 15, 0.9),
    (140, -41, 0, 340, 1.0),
]
BODY = (6.5, 3.5, 3.2)
HEAD = 2.8
TAIL = 9
# The torn sack lying empty in front: center, radii, and the grain spilled out of it
SACK = (-26, -42, (11, 6, 4))
SPILLED = (-11, -44)

# The plinth casts a thin rim toward the camera; rats, the sack and the ground crow small blobs
SHADOW_MARGIN = 4
SHADOW_OFFSET = (0, -3)
SHADOW_JITTER = 0.2

(PLINTH, STEP, WALL, ATTIC_LABEL, ROOF, RAFTER, FRAME, DOOR_LEFT, DOOR_RIGHT, BAR, BRACKET, CHAIN, PADLOCK, SHACKLE,
 HATCH, BOARD, SACK_LABEL, GRAIN_LABEL, CROW_BODY, CROW_BEAK, CROW_EYE, RAT_EYE_LABEL, CAP_LABEL) = range(1, 24)
RAT_LABELS = range(40, 40 + len(RATS))
SKIN_LABELS = range(60, 60 + len(RATS))


def noise(*values: int) -> float:
    """Deterministic pseudo random value in 0..1."""
    h = 2166136261
    for value in values:
        h = ((h ^ (value & 0xFFFFFFFF)) * 16777619) & 0xFFFFFFFF
    h ^= h >> 13
    h = (h * 1274126177) & 0xFFFFFFFF
    return (h & 0xFFFF) / 0xFFFF


HALF_DEPTH = RIDGE_Y - (BODY_FRONT - EAVE_FRONT)
ROOF_HALF = BODY_HALF + EAVE_SIDE


def roof_slope(x: float, y: float) -> tuple[float, str]:
    """How far (x, y) is in from the eaves, and which slope of the hipped roof it is on: front, back, left or right.

    The ridge runs along x and sags in its middle, an old roof giving way.
    """
    in_depth = HALF_DEPTH - abs(y - RIDGE_Y)
    in_side = ROOF_HALF - abs(x)
    if in_side < in_depth:
        return in_side, "left" if x < 0 else "right"
    return in_depth, "front" if y < RIDGE_Y else "back"


def roof_top(x: float, y: float) -> float:
    inward, _ = roof_slope(x, y)
    sag = SAG * math.cos(x / ROOF_HALF * math.pi / 2) * min(1.0, inward / HALF_DEPTH)
    return WALL_TOP + ROOF_SLOPE * inward - sag


def in_hole(x: int, y: int) -> bool:
    """The rotted patch of the front slope, its edge ragged."""
    jag = round((noise(x // 3, 41) - 0.5) * 4)
    side = round((noise(y // 3, 42) - 0.5) * 4)
    return HOLE_X[0] + side <= x < HOLE_X[1] + side and HOLE_Y[0] + jag <= y < HOLE_Y[1]


def build_roof(grid: VoxelGrid) -> None:
    for y in range(BODY_FRONT - EAVE_FRONT, BODY_BACK + EAVE_FRONT):
        for x in range(-ROOF_HALF, ROOF_HALF):
            top = round(roof_top(x + 0.5, y + 0.5))
            inward, _ = roof_slope(x + 0.5, y + 0.5)
            # The eaves hang in uneven tufts at the front and sides
            bottom = top - ROOF_THICKNESS
            if inward < HALF_DEPTH - 1 and abs(y + 0.5 - RIDGE_Y) <= CAP and abs(x) < ROOF_HALF - HALF_DEPTH + CAP:
                grid.box(x, x + 1, y, y + 1, top, top + CAP - round(abs(y + 0.5 - RIDGE_Y)), CAP_LABEL)
            if y < BODY_FRONT or abs(x) >= BODY_HALF:
                bottom -= round(noise(x // 3, y // 4, 5) * TUFT)
            hole = in_hole(x, y)
            if abs(x) < BODY_HALF and y >= BODY_FRONT and y < BODY_BACK:
                # The attic fills the gable down to the walls; under the hole it sinks so the opening reads deep
                attic_top = top - ROOF_THICKNESS - (12 if hole else 0)
                grid.box(x, x + 1, y, y + 1, WALL_TOP, max(WALL_TOP, attic_top), ATTIC_LABEL)
            if hole:
                # Rafters run down the slope, a few voxels under where the thatch was
                if (x - HOLE_X[0]) % RAFTER_SPACING < 3:
                    grid.box(x, x + 1, y, y + 1, top - ROOF_THICKNESS - 1, top - 2, RAFTER)
                continue
            grid.box(x, x + 1, y, y + 1, bottom, top, ROOF)


def build_front(grid: VoxelGrid) -> None:
    """Frame, doors, bars, chains, padlocks and the boarded hatch on the front face."""
    front = BODY_FRONT
    # Posts, the sill and the top plate stand out of the wall
    for x in POSTS_X:
        grid.box(x, x + POST_WIDTH, front - FRAME_DEPTH, front, PLINTH_HEIGHT, WALL_TOP, FRAME)
    grid.box(-BODY_HALF, BODY_HALF, front - FRAME_DEPTH, front, *SILL, FRAME)
    grid.box(-BODY_HALF, BODY_HALF, front - FRAME_DEPTH, front, *TOP_PLATE, FRAME)

    for door_x in DOORS_X:
        left, right = door_x - DOOR_HALF, door_x + DOOR_HALF
        # The lintel over the door, the leaves set back a little in the opening
        grid.box(left - 3, right + 3, front - FRAME_DEPTH, front, *LINTEL, FRAME)
        grid.box(left, right, front - 1, front + 2, PLINTH_HEIGHT, DOOR_TOP, EMPTY)
        grid.box(left, door_x, front, front + 2, PLINTH_HEIGHT, DOOR_TOP, DOOR_LEFT)
        grid.box(door_x, right, front, front + 2, PLINTH_HEIGHT, DOOR_TOP, DOOR_RIGHT)
        # A stone step in front
        grid.box(left - 2, right + 2, PLINTH_FRONT - STEP_DEPTH, PLINTH_FRONT, 0, STEP_HEIGHT, STEP)

        # The chains, an X of links from corner to corner a voxel in front of the leaves
        bottom, top = PLINTH_HEIGHT + CHAIN_INSET, DOOR_TOP - CHAIN_INSET
        for x0, z0, x1, z1 in ((left + CHAIN_INSET, top, right - CHAIN_INSET, bottom),
                               (right - CHAIN_INSET, top, left + CHAIN_INSET, bottom)):
            length = math.hypot(x1 - x0, z1 - z0)
            for step in range(round(length)):
                t = step / length
                cx, cz = x0 + (x1 - x0) * t, z0 + (z1 - z0) * t
                # Links: a 2 voxel bead every 3, standing out alternately so the chain reads as links
                if step % 3 == 2:
                    continue
                depth = 2 if (step // 3) % 2 == 0 else 1
                grid.box(round(cx) - 1, round(cx) + 1, front - depth, front, round(cz) - 1, round(cz) + 1, CHAIN)

        # The bar in iron brackets
        grid.box(left - BAR_OVERHANG, right + BAR_OVERHANG, front - BAR_DEPTH - 2, front - 2, BAR_Z, BAR_Z + BAR_HEIGHT,
                 BAR)
        for bx in (left - BAR_OVERHANG + 2, right + BAR_OVERHANG - 5):
            grid.box(bx, bx + 3, front - BAR_DEPTH - 3, front - 1, BAR_Z - 2, BAR_Z + BAR_HEIGHT + 2, BRACKET)

        # The padlock hangs from the crossing of the chains, in front of everything: a shackle loop over a body
        cz = (top + bottom) / 2
        lock_front = front - 7
        for x in range(door_x - 6, door_x + 6):
            for z in range(round(cz) - 6, round(cz) + 6):
                distance = math.hypot(x + 0.5 - door_x, (z + 0.5 - (PADLOCK_Z + PADLOCK_HEIGHT)) * 1.1)
                if 2.2 <= distance <= 4.2 and z >= PADLOCK_Z + PADLOCK_HEIGHT - 1:
                    grid.box(x, x + 1, lock_front + 1, lock_front + 3, z, z + 1, SHACKLE)
        for z in range(PADLOCK_Z, PADLOCK_Z + PADLOCK_HEIGHT):
            # The body is round at the bottom
            t = (z - PADLOCK_Z) / PADLOCK_HEIGHT
            half = PADLOCK_HALF if t > 0.35 else PADLOCK_HALF - round((0.35 - t) * 7)
            grid.box(door_x - half, door_x + half, lock_front, lock_front + 4, z, z + 1, PADLOCK)

    # The hatch in the middle third, boarded up with two crossed planks
    hw, hh = HATCH_HALF
    grid.box(-hw, hw, front - 1, front + 3, HATCH_Z - hh, HATCH_Z + hh, EMPTY)
    grid.box(-hw, hw, front + 2, front + 3, HATCH_Z - hh, HATCH_Z + hh, HATCH)
    grid.box(-hw - 3, hw + 3, front - FRAME_DEPTH, front, HATCH_Z + hh, HATCH_Z + hh + 3, FRAME)
    grid.box(-hw - 3, hw + 3, front - FRAME_DEPTH, front, HATCH_Z - hh - 3, HATCH_Z - hh, FRAME)
    for sign in (1, -1):
        for step in range(-hw - 4, hw + 5):
            z = HATCH_Z + sign * step * (hh + 2) / (hw + 4)
            grid.box(step - 2, step + 2, front - 3 - (sign > 0), front - 1, round(z) - 2, round(z) + 2, BOARD)


def fill(grid: VoxelGrid, cx: float, cy: float, cz: float, radius: float, label: int) -> None:
    r = math.ceil(radius)
    for dz in range(-r, r + 1):
        for dy in range(-r, r + 1):
            for dx in range(-r, r + 1):
                if dx * dx + dy * dy + dz * dz <= radius * radius:
                    grid.set(round(cx + dx), round(cy + dy), round(cz + dz), label)


def ellipsoid(grid: VoxelGrid, center: tuple[float, float, float], radii: tuple[float, float, float],
              axes: tuple[tuple[float, float], tuple[float, float]], label: int) -> None:
    """An ellipsoid with radii along a horizontal axis, the axis across it, and z."""
    (fx, fy), (sx, sy) = axes
    reach = math.ceil(max(radii)) + 1
    for dz in range(-reach, reach + 1):
        for dy in range(-reach, reach + 1):
            for dx in range(-reach, reach + 1):
                along, across = dx * fx + dy * fy, dx * sx + dy * sy
                if (along / radii[0]) ** 2 + (across / radii[1]) ** 2 + (dz / radii[2]) ** 2 <= 1:
                    grid.set(round(center[0] + dx), round(center[1] + dy), round(center[2] + dz), label)


def add_rat(grid: VoxelGrid, index: int, rat: tuple[float, float, float, float, float]) -> None:
    """A rat on all fours, as on the Rat Nest: an ellipsoid body, the head ahead with a pink snout, red eyes and round
    ears, and a tail curling behind, 2 voxels thick so it doesn't turn into ink."""
    x, y, z, heading, size = rat
    fx, fy = math.cos(math.radians(heading)), math.sin(math.radians(heading))
    sx, sy = -fy, fx
    body, skin = RAT_LABELS[index], SKIN_LABELS[index]
    bl, bw, bh = (value * size for value in BODY)
    head = HEAD * size
    ellipsoid(grid, (x, y, z + bh), (bl, bw, bh), ((fx, fy), (sx, sy)), body)
    hx, hy, hz = x + fx * (bl + head * 0.4), y + fy * (bl + head * 0.4), z + bh + 0.5
    fill(grid, hx, hy, hz, head, body)
    fill(grid, hx + fx * head * 0.9, hy + fy * head * 0.9, hz - 0.5, head * 0.6, body)
    fill(grid, hx + fx * head * 1.6, hy + fy * head * 1.6, hz - 0.7, 1.0, skin)
    for flank in (-1, 1):
        ex, ey = hx + fx * head * 0.5 + sx * flank * head * 0.75, hy + fy * head * 0.5 + sy * flank * head * 0.75
        grid.set(round(ex), round(ey), round(hz + 0.8), RAT_EYE_LABEL)
        fill(grid, hx - fx * 0.5 + sx * flank * head * 0.7, hy - fy * 0.5 + sy * flank * head * 0.7, hz + head, 1.4, skin)
    bend = 1 if noise(index, 3) > 0.5 else -1
    for step in range(TAIL):
        t = step / TAIL
        across = bend * 5 * t * t
        tx = x - fx * bl - fx * step + sx * across
        ty = y - fy * bl - fy * step + sy * across
        tz = z + max(0.0, bh * 0.8 * (1 - 2 * t))
        for ox in (0, 1):
            if grid.get(round(tx) + ox, round(ty), round(tz)) == EMPTY:
                grid.set(round(tx) + ox, round(ty), round(tz), skin)


def add_crow(grid: VoxelGrid, cx: float, cy: float, cz: float, facing: int, peck: bool = False) -> None:
    """A crow in profile, as on the Crow Cage, its beak toward +x (facing 1) or -x (-1). A pecking crow dips its head."""
    dip = 6 if peck else 0
    for x in range(-14, 15):
        for y in range(-6, 7):
            for z in range(0, 18):
                fx = x * facing
                body = ((fx + 1) / 7.5) ** 2 + (y / 4.5) ** 2 + ((z - 6 - fx * 0.25) / 4.5) ** 2 <= 1
                hz = 11.5 - dip
                head = ((fx - 6) / 3.6) ** 2 + (y / 3.4) ** 2 + ((z - hz) / 3.6) ** 2 <= 1
                tail = -13 <= fx <= -6 and abs(y) <= 2.5 + (-6 - fx) * 0.2 and abs(z - (4.5 + (-6 - fx) * 0.35 + dip * 0.3)) <= 1.2
                legs = fx in (0, 1) and abs(y) == 2 and z < 2
                beak = 9 <= fx <= 12 and abs(y) <= 1 and abs(z - (hz - 0.5 - (fx - 9) * (0.4 + dip * 0.15))) <= 1.1 - (fx - 9) * 0.15
                vx, vy, vz = round(cx + x), round(cy + y), round(cz + z)
                if beak:
                    grid.set(vx, vy, vz, CROW_BEAK)
                elif head and fx == 8 and round(z - hz) == 0 and y < 0:
                    grid.set(vx, vy, vz, CROW_EYE)
                elif body or head or tail:
                    grid.set(vx, vy, vz, CROW_BODY)
                elif legs:
                    grid.set(vx, vy, vz, CROW_BEAK)


def add_sack(grid: VoxelGrid) -> None:
    """An empty sack slumped flat on the ground, its mouth torn open toward the spilled grain."""
    (cx, cy, (rx, ry, rz)) = SACK
    for x in range(cx - rx - 1, cx + rx + 2):
        for y in range(cy - ry - 1, cy + ry + 2):
            for z in range(0, rz + 1):
                along = (x + 0.5 - cx) / rx
                # Flat and sagging toward its open mouth on the right
                height = rz * (1 - 0.5 * max(0.0, along))
                if along ** 2 + ((y + 0.5 - cy) / ry) ** 2 + (z / max(1.0, height)) ** 2 <= 1:
                    grid.set(x, y, z, SACK_LABEL)
    # The last grain, a small heap spilled out of its mouth
    gx, gy = SPILLED
    for x in range(gx - 5, gx + 6):
        for y in range(gy - 4, gy + 5):
            height = 2.5 - math.hypot((x + 0.5 - gx) / 2.2, (y + 0.5 - gy) / 1.8)
            if height > 0:
                grid.box(x, x + 1, y, y + 1, 0, max(1, round(height)), GRAIN_LABEL)


def build_model() -> VoxelGrid:
    grid = VoxelGrid(half_x=HALF_X)
    grid.box(-PLINTH_HALF, PLINTH_HALF, PLINTH_FRONT, PLINTH_BACK, 0, PLINTH_HEIGHT, PLINTH)
    grid.box(-BODY_HALF, BODY_HALF, BODY_FRONT, BODY_BACK, PLINTH_HEIGHT, WALL_TOP, WALL)
    build_roof(grid)
    build_front(grid)
    for x, facing in RIDGE_CROWS:
        add_crow(grid, x, RIDGE_Y, round(roof_top(x, RIDGE_Y)) + CAP - 1, facing)
    hx, hy, facing = HOLE_CROW
    add_crow(grid, hx, hy, round(roof_top(hx, hy)) - 1, facing, peck=True)
    for x, y, z, facing in GROUND_CROWS:
        add_crow(grid, x, y, z, facing, peck=True)
    add_sack(grid)
    for index, rat in enumerate(RATS):
        add_rat(grid, index, rat)
    return grid


def ramp_step(ramp: list, level: float, x: int, y: int, offset: int = 0) -> tuple:
    """Quantizes a light level in -1..1 onto a ramp, with ordered dithering only on the boundary between steps."""
    position = (level + 0.35) / 1.25 * (len(ramp) - 1) + offset
    index = math.floor(position)
    if position - index > bayer(x, y) * 0.3 + 0.85:
        index += 1
    return ramp[max(0, min(len(ramp) - 1, index))]


def pick(ramp: list, index: int) -> tuple:
    return ramp[max(0, min(len(ramp) - 1, index))]


def face(hit: Hit) -> int:
    """A base step from the face's orientation: 4 on top, 3 on lit fronts and left sides, 1 on shaded sides."""
    if hit.neighbor(0, 0, 1) == EMPTY:
        return 4
    if hit.neighbor(0, -1, 0) == EMPTY:
        return 3 if hit.neighbor(1, 0, 0) != EMPTY or hit.neighbor(-1, 0, 0) == EMPTY else 2
    if hit.neighbor(-1, 0, 0) == EMPTY:
        return 3
    return 1


def under_eave(hit: Hit) -> bool:
    """The top of the front wall, in the shade of the overhanging thatch."""
    return hit.z >= WALL_TOP - 14 and hit.my <= BODY_FRONT


def shade(hit: Hit) -> tuple:
    label, x, y, z = hit.label, hit.mx, hit.my, hit.z

    if label == PLINTH or label == STEP:
        base = face(hit)
        # Masonry: blocks 9 wide, 4 tall, staggered, with mortar one step lower
        course = z // 4
        if z % 4 == 3 and base < 4 or (x + course * 5) % 10 == 0 and base < 4:
            base -= 1
        if base == 4 and noise(x // 4, y // 4, 9) < 0.25:
            base = 3
        return pick(STONE, base - (1 if label == PLINTH and base < 4 else 0))

    if label == WALL:
        if hit.neighbor(0, -1, 0) != EMPTY and hit.neighbor(-1, 0, 0) != EMPTY:
            return pick(PLANK, 0)
        # Vertical planks 6 wide with grain, the side walls in shade
        base = 2 if hit.neighbor(0, -1, 0) == EMPTY else 1
        if x % 6 == 0:
            base -= 1
        elif noise(x, z // 7, 11) < 0.16:
            base -= 1
        elif noise(x, z // 5, 12) > 0.9:
            base += 1
        if under_eave(hit):
            base -= 1
        return pick(PLANK, base)

    if label == ATTIC_LABEL:
        return ATTIC[1] if noise(x // 2, z // 3, 13) > 0.7 else ATTIC[0]

    if label == RAFTER:
        return pick(OAK, 2 if hit.neighbor(-1, 0, 0) == EMPTY or hit.neighbor(-1, 0, 0) == ATTIC_LABEL else 1)

    if label == CAP_LABEL:
        return pick(THATCH, 1 if noise(x // 3, 20) < 0.7 else 0)
    if label == ROOF:
        if hit.neighbor(0, 0, 1) != EMPTY and hit.neighbor(0, 0, -1) == EMPTY:
            # The underside of the hanging tufts
            return pick(THATCH, 0)
        _, slope = roof_slope(x + 0.5, y + 0.5)
        # A flat step per slope: the front and the left hip catch the light, the right hip is in shade
        base = {"front": 3, "left": 3, "right": 1, "back": 4}[slope]
        # Strands run down the slope: streaks across it, one step up or down
        along = x if slope in ("front", "back") else y
        down = y if slope in ("front", "back") else x
        streak = noise(along, down // 6, 14)
        if streak < 0.22:
            base -= 1
        elif streak > 0.88:
            base += 1
        # Clumps of darker, rotting bundles
        if noise(along // 7, down // 6, 15) < 0.14:
            base -= 1
        # The ragged eave edge one step lower
        if roof_slope(x + 0.5, y + 0.5)[0] < 3:
            base -= 1
        return pick(THATCH, base)

    if label == FRAME or label == BAR:
        base = face(hit) - 1
        if noise(x // 2 if label == FRAME else x // 7, z // 6 if label == FRAME else z, 16) < 0.2:
            base -= 1
        if label == FRAME and under_eave(hit):
            base -= 1
        return pick(OAK, base)

    if label in (DOOR_LEFT, DOOR_RIGHT):
        # Vertical boards 5 wide, a strip of shade under the lintel
        base = 2
        if (x - (DOORS_X[0] if x < 0 else DOORS_X[1])) % 5 == 0:
            base -= 1
        elif noise(x, z // 6, 17) < 0.15:
            base -= 1
        if z >= DOOR_TOP - 4:
            base -= 1
        return pick(OAK, base)

    if label == HATCH:
        return ATTIC[0]
    if label == BOARD:
        return pick(PLANK, face(hit) - (1 if noise(x // 4, z, 18) < 0.3 else 0))

    if label in (CHAIN, BRACKET):
        if noise(x, z, y) < 0.08:
            return RUST
        return pick(IRON, 3 if hit.neighbor(0, -1, 0) == EMPTY and hit.neighbor(-1, 0, 1) == EMPTY else 2
                    if hit.neighbor(0, -1, 0) == EMPTY else 1)
    if label == SHACKLE:
        return pick(IRON, 3 if hit.neighbor(-1, 0, 0) == EMPTY or hit.neighbor(0, 0, 1) == EMPTY else 1)
    if label == PADLOCK:
        lock_x = DOORS_X[0] if x < 0 else DOORS_X[1]
        # The keyhole, and a lit left edge on the rounded body
        if abs(x + 0.5 - lock_x) < 1 and PADLOCK_Z + 3 <= z < PADLOCK_Z + 6:
            return OUTLINE
        if hit.neighbor(0, 0, 1) == EMPTY:
            return BRASS[3]
        side = (x + 0.5 - lock_x) / PADLOCK_HALF
        return BRASS[3] if side < -0.55 else BRASS[2] if side < 0.4 else BRASS[1]

    if label == SACK_LABEL:
        return ramp_step(BURLAP, hit.light(hit.normal()), x, y, -1 if noise(x // 2, y // 2, 19) < 0.2 else 0)
    if label == GRAIN_LABEL:
        return GRAIN if hit.neighbor(0, 0, 1) == EMPTY and noise(x, y, 21) > 0.25 else BURLAP[2]

    if label == CROW_BODY:
        return ramp_step(CROW, hit.light(hit.normal()), x, z)
    if label == CROW_BEAK:
        return BEAK[1] if hit.light(hit.normal()) > 0.3 else BEAK[0]
    if label == CROW_EYE:
        return CROW_EYE_COLOR

    if label == RAT_EYE_LABEL:
        return RAT_EYE
    if label in RAT_LABELS:
        light = hit.light(hit.normal())
        base = 2 if hit.neighbor(0, 0, 1) == EMPTY else 1
        base += 1 if light > 0.6 else -1 if light < 0.15 else 0
        return pick(FUR, base)
    if label in SKIN_LABELS:
        return SKIN[1] if hit.light(hit.normal()) > 0.3 else SKIN[0]
    return (255, 0, 255, 255)


def crack(label: int, other: int):
    """Ink seams between parts: the two leaves of a door, frame against wall, crows' beaks against their heads."""
    pair = {label, other}
    if pair == {DOOR_LEFT, DOOR_RIGHT} or pair == {CROW_BODY, CROW_BEAK}:
        return OUTLINE
    if CAP_LABEL in pair and ROOF in pair:
        return OUTLINE
    if FRAME in pair and (WALL in pair or DOOR_LEFT in pair or DOOR_RIGHT in pair):
        return OUTLINE
    if BAR in pair and (DOOR_LEFT in pair or DOOR_RIGHT in pair or BRACKET in pair):
        return OUTLINE
    if ROOF in pair and (WALL in pair or FRAME in pair):
        return OUTLINE
    if PLINTH in pair and pair & {WALL, FRAME, DOOR_LEFT, DOOR_RIGHT, STEP}:
        return OUTLINE
    if BOARD in pair and pair & {WALL, FRAME, HATCH}:
        return OUTLINE
    return None


def ground_shadow(x: float, y: float) -> float:
    """The plinth's box grown by a margin and dropped toward the camera, and blobs under the sack, rats and crow."""
    ox, oy = SHADOW_OFFSET
    outside_x = max(0.0, abs(x - ox) - PLINTH_HALF)
    front, back = PLINTH_FRONT + oy, PLINTH_BACK + oy
    outside_y = max(0.0, front - y, y - back)
    distance = (outside_x + outside_y) / SHADOW_MARGIN
    # The steps stick out of the plinth: a rim around them too
    for door_x in DOORS_X:
        sx = max(0.0, abs(x - door_x) - DOOR_HALF - 2)
        sy = max(0.0, PLINTH_FRONT - STEP_DEPTH + oy - y, y - PLINTH_FRONT)
        distance = min(distance, (sx + sy) / 2)
    cx, cy, (rx, ry, _) = SACK
    distance = min(distance, math.hypot((x - cx) / (rx + 2), (y - cy + 2) / (ry + 1)))
    for rx_, ry_, rz, _, _ in RATS:
        if rz == 0:
            distance = min(distance, ((x - rx_) / 7) ** 2 + ((y - ry_ + 1) / 4) ** 2)
    for gx, gy, _, _ in GROUND_CROWS:
        distance = min(distance, ((x - gx) / 9) ** 2 + ((y - gy + 1) / 4) ** 2)
    return distance


def main() -> None:
    grid = build_model()
    # shadow_shape replaces the ellipse, so its radii are ignored
    sprite = render(grid, 0, WIDTH, HEIGHT, ORIGIN_Y, shade, (1, 1), SHADOW_JITTER, shadow_shape=ground_shadow)
    # Chains, brackets and boards are thin and stand in front of the wall: a 1px depth outline keeps them readable
    outline(sprite, crack, depth_gap=5, depth_width=1)
    write_png(OUTPUT, sprite.pixels)
    print(f"wrote {OUTPUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
