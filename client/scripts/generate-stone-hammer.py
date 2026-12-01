#!/usr/bin/env python3
"""Generates the Stone Hammer tower pixel art.

Run from anywhere: python3 scripts/generate-stone-hammer.py

Outputs public/resources/towers/stone-hammer.png, the still front view, and stone-hammer.sheet.png with its .json:
the still pose (tag "idle") then the 3 frames of the slam (tag "slam"), which the battle tower plays when its cast
resolves: the handles level, the heads striking the middle cell, the heads bouncing back up. The Stone Hammer is `sodos`: two pillars
on the outer cells of a 3 cell wide box, the middle cell free for the path. The image covers the whole box, one
cell per third of its width.

Each pillar is a stout dwarf tower of granite blocks on a stepped plinth, a bronze band under its corbelled cap
and a bronze rune inlaid in its front face. A stone bracket sticks out of its inner side wall, two cheeks holding
an iron axle, and a big iron war hammer with bronze bands pivots on it, raised at 45 degrees toward the middle cell, about to slam. The two
heads meet in a V over the middle cell, which is always a path, low enough to stay out of the cell above. It is modeled as
voxels and rendered by voxel_sprite.py, which holds the camera, lighting and outlines.
"""

import json
import math
from pathlib import Path
from typing import Callable

from sprite_sheet import write_strip
from voxel_sprite import EMPTY, Hit, VoxelGrid, outline, render, write_png

ROOT = Path(__file__).resolve().parent.parent
OUTPUT = ROOT / "public" / "resources" / "towers" / "stone-hammer.png"
SHEET = OUTPUT.with_name("stone-hammer.sheet.png")
CELL = 98
WIDTH = 3 * CELL
HEIGHT = 2 * CELL
# The ground under the middle of the box sits a little below the image center, like the one cell pieces
ORIGIN_Y = HEIGHT // 2 + 30
HALF_X = 150
HALF_Y = 40

# Ramps from dark to light. Grey granite as on the Stonemason, bronze and iron for the dwarf metalwork
GRANITE = [(58, 54, 72, 255), (88, 86, 102, 255), (124, 122, 134, 255), (164, 162, 166, 255), (204, 202, 194, 255)]
BRONZE = [(94, 65, 69, 255), (166, 116, 80, 255), (226, 179, 110, 255), (246, 216, 140, 255)]
IRON = [(38, 42, 58, 255), (58, 64, 86, 255), (84, 92, 116, 255), (120, 128, 152, 255), (168, 176, 196, 255)]
WOOD = [(90, 70, 70, 255), (134, 99, 83, 255), (180, 131, 85, 255), (218, 181, 112, 255)]
INK = (22, 28, 46, 255)

# Pillars, centered on the outer cells
PILLAR_X = CELL
PLINTH_HALF = (30, 26, 9)  # half x, half y, height
STEP_HALF = (26, 23, 14)  # second tier: half x, half y, top z
BODY_HALF = (18, 16)
# The walls lean in as they rise, wider at the foot by this much on each side
BODY_BATTER = 4
BODY_TOP = 70
BAND_Z = (64, 67)
CAP_HALF = (22, 20)
CAP_TOP = 79
MERLON_HALF = 3
MERLON_HEIGHT = 6
BRICK_HEIGHT = 7
BRICK_LENGTH = 12

# Bracket on the inner side wall: two stone cheeks sticking out toward the middle cell, holding the axle the hammer
# pivots on
BRACKET_LENGTH = 13  # how far it sticks out of the wall
BRACKET_HALF_Z = 8
CHEEK_Y = (5, 11)  # inner and outer y of each cheek
PIVOT_Z = 50
PIVOT_OUT = 7  # the axle, out from the wall
AXLE_RADIUS = 3

# Hammer, its handle at this many degrees from straight up, leaning toward the middle cell: raised at 45 at rest
HAMMER_TILT = 45
# The slam: handles level, then the heads on the ground of the middle cell (IMPACT_TILT, computed), then bouncing back
SWING_TILT = 90
BOUNCE_TILT = 72
# Milliseconds per slam frame; the battle tower plays them on its battle clock
SLAM_DURATIONS = (60, 130, 100)
HANDLE_LENGTH = 56
HANDLE_HALF = 2.5
HEAD_HALF_LENGTH = 17
HEAD_HALF_THICKNESS = 9
HEAD_HALF_DEPTH = 9
HEAD_BAND = 4  # bronze band width near each striking face

SHADOW_MARGIN = 3
SHADOW_OFFSET = (0, -2)
# Ignored by the renderer since shadow_shape replaces the ellipse
SHADOW_RADII = (1, 1)

STONE_LABEL, CAP_LABEL, BAND_LABEL, CHEEK_LABEL, AXLE_LABEL, WOOD_LABEL, HEAD_LABEL, HEAD_BAND_LABEL = range(1, 9)


def build_model(tilt: float = HAMMER_TILT) -> VoxelGrid:
    grid = VoxelGrid(half_x=HALF_X, half_y=HALF_Y)
    for sign in (-1, 1):
        cx = sign * PILLAR_X
        hx, hy, top = PLINTH_HALF
        grid.box(cx - hx, cx + hx, -hy, hy, 0, top, STONE_LABEL)
        hx, hy, step_top = STEP_HALF
        grid.box(cx - hx, cx + hx, -hy, hy, top, step_top, STONE_LABEL)
        bx, by = BODY_HALF
        for z in range(step_top, BODY_TOP):
            batter = round(BODY_BATTER * (1 - (z - step_top) / (BODY_TOP - step_top)))
            grid.box(cx - bx - batter, cx + bx + batter, -by - batter, by + batter, z, z + 1, STONE_LABEL)
        grid.box(cx - bx - 1, cx + bx + 1, -by - 1, by + 1, BAND_Z[0], BAND_Z[1], BAND_LABEL)
        # Corbelled cap, wider than the body like the tower ramparts
        kx, ky = CAP_HALF
        grid.box(cx - kx + 2, cx + kx - 2, -ky + 2, ky - 2, BODY_TOP, BODY_TOP + 3, CAP_LABEL)
        grid.box(cx - kx, cx + kx, -ky, ky, BODY_TOP + 3, CAP_TOP, CAP_LABEL)
        add_merlons(grid, cx)
        # The inner wall faces the middle cell; it leans in, so measure it at the pivot height
        toward = -sign
        wall = cx + toward * (bx + round(BODY_BATTER * (1 - (PIVOT_Z - step_top) / (BODY_TOP - step_top))))
        add_bracket(grid, wall, toward)
        add_hammer(grid, wall + toward * PIVOT_OUT, toward, tilt)
    return grid


def add_merlons(grid: VoxelGrid, cx: int) -> None:
    """Square merlons around the cap's rim, one on each corner and one in the middle of each side."""
    kx, ky = CAP_HALF
    half = MERLON_HALF
    for mx in (-kx + half, 0, kx - half):
        for my in (-ky + half, 0, ky - half):
            if mx == 0 and my == 0:
                continue
            x, y = cx + mx, my
            grid.box(x - half, x + half, y - half, y + half, CAP_TOP, CAP_TOP + MERLON_HEIGHT, CAP_LABEL)


def add_bracket(grid: VoxelGrid, wall: int, toward: int) -> None:
    """Two cheeks sticking out of the wall at x = wall toward `toward`, rounded at their end around the axle."""
    inner, outer = CHEEK_Y
    pivot = wall + toward * PIVOT_OUT
    for step in range(BRACKET_LENGTH):
        x = wall + toward * step - (1 if toward < 0 else 0)
        for z in range(PIVOT_Z - BRACKET_HALF_Z, PIVOT_Z + BRACKET_HALF_Z):
            beyond = (x + 0.5 - pivot) * toward
            if beyond > 0 and math.hypot(beyond, z + 0.5 - PIVOT_Z) > BRACKET_HALF_Z - 1:
                continue
            for y0, y1 in ((-outer, -inner), (inner, outer)):
                grid.box(x, x + 1, y0, y1, z, z + 1, CHEEK_LABEL)
    cx = pivot
    for z in range(PIVOT_Z - AXLE_RADIUS, PIVOT_Z + AXLE_RADIUS):
        for x in range(cx - AXLE_RADIUS, cx + AXLE_RADIUS):
            if math.hypot(x + 0.5 - cx, z + 0.5 - PIVOT_Z) <= AXLE_RADIUS:
                grid.box(x, x + 1, -outer - 2, outer + 2, z, z + 1, AXLE_LABEL)


def head_bottom(tilt_degrees: float) -> float:
    """The lowest z of a hammer head with its handle at tilt_degrees from straight up."""
    tilt = math.radians(tilt_degrees)
    center = PIVOT_Z + math.cos(tilt) * HANDLE_LENGTH
    return center - HEAD_HALF_LENGTH * abs(math.sin(tilt)) - HEAD_HALF_THICKNESS * abs(math.cos(tilt))


# The tilt at which the heads just touch the ground
IMPACT_TILT = next(t for t in range(90, 180) if head_bottom(t) <= 1)


def add_hammer(grid: VoxelGrid, cx: int, toward: int, tilt_degrees: float) -> None:
    """A hammer pivoting on (cx, PIVOT_Z), its handle at tilt_degrees from straight up, toward `toward` (-1 left, 1 right)."""
    tilt = math.radians(tilt_degrees)
    direction = (toward * math.sin(tilt), math.cos(tilt))
    across = (direction[1], -direction[0])
    head = (cx + direction[0] * HANDLE_LENGTH, PIVOT_Z + direction[1] * HANDLE_LENGTH)
    reach = HANDLE_LENGTH + HEAD_HALF_LENGTH + HEAD_HALF_THICKNESS + 2
    inner = CHEEK_Y[0]
    for z in range(max(0, PIVOT_Z - reach), PIVOT_Z + reach):
        for x in range(cx - reach, cx + reach):
            px, pz = x + 0.5, z + 0.5
            u = (px - cx) * direction[0] + (pz - PIVOT_Z) * direction[1]
            v = (px - cx) * across[0] + (pz - PIVOT_Z) * across[1]
            # The handle starts a little behind the axle, between the cheeks
            if -5 <= u <= HANDLE_LENGTH and abs(v) <= HANDLE_HALF:
                grid.box(x, x + 1, -inner + 1, inner - 1, z, z + 1, WOOD_LABEL)
            hu = (px - head[0]) * direction[0] + (pz - head[1]) * direction[1]
            hv = (px - head[0]) * across[0] + (pz - head[1]) * across[1]
            if abs(hv) <= HEAD_HALF_LENGTH and abs(hu) <= HEAD_HALF_THICKNESS:
                # Bevelled corners so the head reads as forged, not a box
                if abs(hv) > HEAD_HALF_LENGTH - 2 and abs(hu) > HEAD_HALF_THICKNESS - 2:
                    continue
                band = HEAD_HALF_LENGTH - HEAD_BAND - 3 <= abs(hv) <= HEAD_HALF_LENGTH - 3
                label = HEAD_BAND_LABEL if band else HEAD_LABEL
                depth = HEAD_HALF_DEPTH + (1 if band else 0)
                grid.box(x, x + 1, -depth, depth, z, z + 1, label)


def ramp(colors: list[tuple[int, int, int, int]], light: float) -> tuple[int, int, int, int]:
    steps = [0.1, 0.45, 0.75, 0.93][: len(colors) - 1]
    return colors[sum(light >= step for step in steps)]


def rune(dx: int, z: int) -> bool:
    """The dwarf rune inlaid in the front face of a pillar: a diamond crossed by a vertical stroke."""
    center = 42
    if abs(dx) <= 1 and 30 <= z <= 54:
        return True
    d = abs(dx) + abs(z - center)
    return 8 <= d <= 9.5


def shade(hit: Hit) -> tuple[int, int, int, int]:
    if hit.label == WOOD_LABEL:
        # Thin handles get noisy normals: light the faces with empty space up or left of them
        lit = hit.neighbor(0, 0, 1) == EMPTY or hit.neighbor(-1, 0, 0) == EMPTY
        shaded = hit.neighbor(0, 0, -1) == EMPTY or hit.neighbor(1, 0, 0) == EMPTY
        if lit and not shaded:
            return WOOD[3]
        if shaded and not lit:
            return WOOD[1]
        return WOOD[2]
    if hit.label == AXLE_LABEL:
        return IRON[1] if hit.neighbor(0, 0, 1) == EMPTY else IRON[0]

    light = hit.light(hit.normal())
    if hit.label == STONE_LABEL:
        front = hit.neighbor(0, -1, 0) == EMPTY and hit.neighbor(0, 0, 1) != EMPTY
        cx = PILLAR_X if hit.mx > 0 else -PILLAR_X
        if front and STEP_HALF[2] <= hit.z < BAND_Z[0] and rune(hit.mx - cx, hit.z):
            return BRONZE[2] if hit.z >= 42 else BRONZE[1]
        row = hit.z // BRICK_HEIGHT
        offset = (BRICK_LENGTH // 2) * (row % 2)
        if hit.neighbor(0, 0, 1) != EMPTY:
            if hit.z % BRICK_HEIGHT == 0 or (hit.mx + offset + 300) % BRICK_LENGTH == 0:
                return GRANITE[max(0, GRANITE.index(ramp(GRANITE, light)) - 1)]
        return ramp(GRANITE, light)
    if hit.label in (CAP_LABEL, CHEEK_LABEL):
        return ramp(GRANITE, light + 0.05)
    if hit.label == BAND_LABEL:
        return ramp(BRONZE, light - 0.05)
    if hit.label == HEAD_BAND_LABEL:
        return ramp(BRONZE, light)
    return ramp(IRON, light)


def crack(label: int, other: int) -> tuple[int, int, int, int] | None:
    metal = {BAND_LABEL, AXLE_LABEL, WOOD_LABEL, HEAD_LABEL, HEAD_BAND_LABEL}
    if {label, other} & metal and label != other:
        return INK
    if {label, other} == {STONE_LABEL, CAP_LABEL} or {label, other} == {CAP_LABEL, CHEEK_LABEL}:
        return INK
    return None


def footprint_shadow(grid: VoxelGrid) -> Callable[[float, float], float]:
    """Shadow shape from the top-down footprint of the two pillars, hammers left out.

    Returns the distance to the footprint in units of SHADOW_MARGIN, so 1 or less is in shadow.
    """
    solid = (STONE_LABEL, CAP_LABEL)
    cells = {
        (x, y)
        for x in range(-grid.half_x, grid.half_x)
        for y in range(-grid.half_y, grid.half_y)
        if any(grid.get(x, y, z) in solid for z in range(0, CAP_TOP, 4))
    }
    distances: dict[tuple[int, int], float] = {}
    reach = SHADOW_MARGIN + 1
    for cx, cy in cells:
        for dy in range(-reach, reach + 1):
            for dx in range(-reach, reach + 1):
                key = (cx + dx + SHADOW_OFFSET[0], cy + dy + SHADOW_OFFSET[1])
                d = (abs(dx) + abs(dy)) / SHADOW_MARGIN
                if d < distances.get(key, 2):
                    distances[key] = d

    def shape(x: float, y: float) -> float:
        return distances.get((math.floor(x), math.floor(y)), 2)

    return shape


def render_pose(tilt: float) -> list[list[tuple[int, int, int, int]]]:
    grid = build_model(tilt)
    sprite = render(
        grid, 0, WIDTH, HEIGHT, ORIGIN_Y, shade, SHADOW_RADII, shadow_jitter=0.3, shadow_shape=footprint_shadow(grid)
    )
    outline(sprite, crack, depth_gap=8)
    return sprite.pixels


def main() -> None:
    still = render_pose(HAMMER_TILT)
    write_png(OUTPUT, still)
    print(f"wrote {OUTPUT.relative_to(ROOT)}")
    slam = [render_pose(tilt) for tilt in (SWING_TILT, IMPACT_TILT, BOUNCE_TILT)]
    # write_strip takes one duration per tag: the slam frames get theirs in the JSON afterwards
    write_strip(SHEET, [("idle", [still], 450), ("slam", slam, SLAM_DURATIONS[0])])
    data = json.loads(SHEET.with_suffix(".json").read_text())
    for frame, duration in zip(data["frames"][1:], SLAM_DURATIONS):
        frame["duration"] = duration
    SHEET.with_suffix(".json").write_text(json.dumps(data, indent=2) + "\n")
    print(f"wrote {SHEET.relative_to(ROOT)} (impact at {IMPACT_TILT} degrees)")


if __name__ == "__main__":
    main()
