#!/usr/bin/env python3
"""Generates the Rat Nest pixel art: a rat infested medieval cellar hatch with two doors, one of them open.

Run from anywhere: python3 scripts/generate-rat-nest.py

Outputs public/resources/totem/rat-nest.png, the single front view.

A square frame of four thick, weathered beams lies on the ground around the mouth of a cellar, closed by two doors
side by side, their planks running from front to back. The left door lies shut, an iron ring on a plate near the
seam, and a rat stands up on its hind legs on it. The right door is hinged on the right beam and flipped over past
upright, so it leans out over the ground with its underside, two battens studded with iron nails, toward the camera;
the right half of the cellar shows as a dark pit where rats swarm. More rats climb out on the seam and the front
beam and run on the ground in front. It follows the voxel style of the other totems (see the pixel-art-assets skill)
and is rendered by voxel_sprite.py.
"""

import math
from pathlib import Path

from voxel_sprite import EMPTY, OUTLINE, Hit, VoxelGrid, outline, render, write_png

ROOT = Path(__file__).resolve().parent.parent
OUTPUT = ROOT / "public" / "resources" / "totem" / "rat-nest.png"
WIDTH = 120
HEIGHT = 110
ORIGIN_Y = 63

# Ramps from dark to light. The wood is grey and weathered, like old cellar oak; its dark end leans violet next to
# the ink. The battens take the same ramp one step lower so they stand out from the planks.
WOOD = [(58, 48, 60, 255), (88, 72, 74, 255), (122, 100, 90, 255), (158, 134, 112, 255), (196, 178, 150, 255)]
IRON = [(58, 62, 80, 255), (96, 104, 120, 255), (150, 158, 168, 255), (206, 210, 208, 255)]
PIT = [(34, 28, 46, 255), (48, 40, 58, 255)]
# Rats: a cold grey-brown fur, pink skin on the ears, snout, paws and tail, and red eyes
FUR = [(52, 44, 60, 255), (80, 70, 84, 255), (112, 100, 108, 255), (150, 138, 138, 255)]
SKIN = [(122, 80, 96, 255), (176, 120, 128, 255)]
EYE = (214, 52, 56, 255)

# The frame: half size of its outer square, beam width and height, in voxels
HALF_SIZE = 46
BEAM_WIDTH = 7
BEAM_HEIGHT = 7
INNER = HALF_SIZE - BEAM_WIDTH
# The doors fill the opening, the left and the right half of it, with a 1 voxel seam between them
DOOR_WIDTH = INNER - 1
PLANK_THICKNESS = 4
BATTEN_THICKNESS = 3
# Planks side by side across each door, running front to back, their ends ragged up to this much
PLANKS = 5
PLANK_OVERHANG = 2
# The open door turns around the right beam by this angle, degrees: past 90 it leans out, its underside toward us
OPEN_ANGLE = 118
# Battens across the open door's underside: center along y and half width
BATTENS = ((-22, 4), (22, 4))
NAIL_SPACING = 9
NAIL_MARGIN = 5
# The ring on the shut door, near the seam: center (x, y), plate half size and ring radii
RING_CENTER = (-7, 2)
PLATE_HALF = 3
RING_RADII = (3, 6)

# Rats on all fours: (x, y, z of the belly, heading in degrees with 0 toward +x and 90 away from the camera, size)
RATS = [
    # In the pit
    (10, -22, 1, 0, 1.0),
    (26, -4, 1, 200, 1.0),
    (12, 16, 1, 160, 0.9),
    (26, 26, 1, 20, 0.9),
    # Climbing out over the seam onto the shut door, and over the front beam
    (-4, 10, BEAM_HEIGHT, 195, 1.0),
    (18, -42, BEAM_HEIGHT, 180, 0.9),
    # On the ground in front of the hatch
    (-30, -55, 0, 180, 0.9),
    (30, -56, 0, 0, 1.0),
]
# The rat standing on its hind legs on the shut door, facing the camera: (x, y, size)
STANDING_RAT = (-22, -18, 2.0)
BODY = (6.5, 3.5, 3.2)
HEAD = 2.8
TAIL = 9

# The frame is low and square, so it casts a thin square rim toward the camera; the open door, leaning out, shades
# a strip of ground right of the frame, and rats on the ground cast small blobs
SHADOW_MARGIN = 2
SHADOW_OFFSET = (0, -2)
SHADOW_JITTER = 0.04
DOOR_SHADOW = (HALF_SIZE, HALF_SIZE + 8)
RAT_SHADOW = (7, 4)
# Ignored by the renderer since shadow_shape replaces the ellipse
SHADOW_RADII = (1, 1)

PIT_LABEL, NAIL, PLATE, RING, EYE_LABEL = 1, 2, 3, 4, 5
# One label per beam, plank, batten and rat so neighbors get an ink seam between them
BEAM_LABELS = range(10, 14)
SHUT_LABELS = range(20, 20 + PLANKS)
OPEN_LABELS = range(30, 30 + PLANKS)
BATTEN_LABELS = range(40, 40 + len(BATTENS))
RAT_LABELS = range(50, 50 + len(RATS) + 1)
SKIN_LABELS = range(70, 70 + len(RATS) + 1)

COS, SIN = math.cos(math.radians(OPEN_ANGLE)), math.sin(math.radians(OPEN_ANGLE))
# The open door's hinge line, along y, on the right beam's inner top edge: (x, z)
HINGE = (INNER, BEAM_HEIGHT)


def noise(*values: int) -> float:
    """Deterministic pseudo random value in 0..1."""
    h = 2166136261
    for value in values:
        h = ((h ^ (value & 0xFFFFFFFF)) * 16777619) & 0xFFFFFFFF
    h ^= h >> 13
    h = (h * 1274126177) & 0xFFFFFFFF
    return (h & 0xFFFF) / 0xFFFF


def to_open_door(x: float, z: float) -> tuple[float, float]:
    """Model (x, z) to the open door: u from the hinge toward its free edge, w up from its top face when shut."""
    dx, dz = x - HINGE[0], z - HINGE[1]
    # The free edge direction (-cos, sin) and the top face normal (sin, cos), in (x, z)
    return -dx * COS + dz * SIN, dx * SIN + dz * COS


def plank_label(labels: range, u: float, y: float) -> int:
    """Planks side by side across the door (u from its hinge or seam edge), running along y, their ends ragged."""
    plank = int(u / (DOOR_WIDTH / PLANKS))
    if not 0 <= plank < PLANKS:
        return EMPTY
    front = -INNER - round((noise(labels[0], plank, 1) - 0.5) * PLANK_OVERHANG)
    back = INNER + round((noise(labels[0], plank, 2) - 0.5) * PLANK_OVERHANG)
    return labels[plank] if front <= y < back else EMPTY


def open_door_label(u: float, y: float, w: float) -> int:
    if 0 <= u < DOOR_WIDTH and -PLANK_THICKNESS <= w < 0:
        return plank_label(OPEN_LABELS, u, y)
    # Battens and nails on the underside, now toward the camera
    for (center, half), label in zip(BATTENS, BATTEN_LABELS):
        if abs(y - center) < half and 2 <= u < DOOR_WIDTH - 2:
            if -PLANK_THICKNESS - BATTEN_THICKNESS <= w < -PLANK_THICKNESS:
                return label
            if -PLANK_THICKNESS - BATTEN_THICKNESS - 1 <= w < -PLANK_THICKNESS - BATTEN_THICKNESS:
                along = (u - NAIL_MARGIN) % NAIL_SPACING
                if u >= NAIL_MARGIN and along < 2 and abs(abs(y - center) - 2) < 1:
                    return NAIL
    return EMPTY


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


def add_tail(grid: VoxelGrid, index: int, start: tuple[float, float, float], back: tuple[float, float],
             side: tuple[float, float], lift: float, label: int) -> None:
    """A tail from the rump, curving to one side down to the ground, 2 voxels thick so it doesn't turn into ink."""
    bend = 1 if noise(index, 3) > 0.5 else -1
    for step in range(TAIL):
        t = step / TAIL
        across = bend * 5 * t * t
        tx = start[0] + back[0] * step + side[0] * across
        ty = start[1] + back[1] * step + side[1] * across
        tz = start[2] + max(0.0, lift * (1 - 2 * t))
        for ox in (0, 1):
            if grid.get(round(tx) + ox, round(ty), round(tz)) == EMPTY:
                grid.set(round(tx) + ox, round(ty), round(tz), label)


def add_head(grid: VoxelGrid, center: tuple[float, float, float], forward: tuple[float, float],
             side: tuple[float, float], head: float, body: int, skin: int) -> None:
    """A head with a pointed pink snout, a red eye on each side and two round pink ears."""
    hx, hy, hz = center
    fx, fy = forward
    sx, sy = side
    fill(grid, hx, hy, hz, head, body)
    fill(grid, hx + fx * head * 0.9, hy + fy * head * 0.9, hz - 0.5, head * 0.6, body)
    fill(grid, hx + fx * head * 1.6, hy + fy * head * 1.6, hz - 0.7, 1.0, skin)
    for flank in (-1, 1):
        ex, ey = hx + fx * head * 0.5 + sx * flank * head * 0.75, hy + fy * head * 0.5 + sy * flank * head * 0.75
        grid.set(round(ex), round(ey), round(hz + 0.8), EYE_LABEL)
        fill(grid, hx - fx * 0.5 + sx * flank * head * 0.7, hy - fy * 0.5 + sy * flank * head * 0.7, hz + head, 1.4, skin)


def add_rat(grid: VoxelGrid, index: int, rat: tuple[float, float, float, float, float]) -> None:
    """A rat on all fours: an ellipsoid body along its heading, the head ahead of it, the tail behind."""
    x, y, z, heading, size = rat
    fx, fy = math.cos(math.radians(heading)), math.sin(math.radians(heading))
    sx, sy = -fy, fx
    body, skin = RAT_LABELS[index], SKIN_LABELS[index]
    bl, bw, bh = (value * size for value in BODY)
    head = HEAD * size
    ellipsoid(grid, (x, y, z + bh), (bl, bw, bh), ((fx, fy), (sx, sy)), body)
    add_head(grid, (x + fx * (bl + head * 0.4), y + fy * (bl + head * 0.4), z + bh + 0.5), (fx, fy), (sx, sy), head,
             body, skin)
    add_tail(grid, index, (x - fx * bl, y - fy * bl, z), (-fx, -fy), (sx, sy), bh * 0.8, skin)


def add_standing_rat(grid: VoxelGrid, index: int) -> None:
    """A rat up on its hind legs, facing the camera: an upright body, the head on top with its snout toward us, two
    pink forepaws held in front of the chest, its hind feet and its tail lying behind it on the door."""
    x, y, size = STANDING_RAT
    z = BEAM_HEIGHT
    body, skin = RAT_LABELS[index], SKIN_LABELS[index]
    height = 4.6 * size
    ellipsoid(grid, (x, y, z + height), (2.7 * size, 2.4 * size, height), ((1, 0), (0, 1)), body)
    # Hind feet poking out in front
    for flank in (-1, 1):
        fill(grid, x + flank * 2.0 * size, y - 2.6 * size, z + 0.5, 1.0, skin)
    # A smaller head than a full grown rat's, set back over the body: from the high camera, a big one hides the chest
    head = HEAD * 1.25
    hz = z + 2 * height + head * 0.2
    add_head(grid, (x, y + 1, hz), (0, -1), (1, 0), head, body, skin)
    # Facing us, its eyes sit on the front of the face rather than on its sides
    for flank in (-1, 1):
        for dy in range(0, 3):
            grid.set(round(x + flank * 1.4), round(y + 1 - head * 0.8 + dy), round(hz + 1), EYE_LABEL)
    for flank in (-1, 1):
        fill(grid, x + flank * 1.8, y - 2.4 * size, z + height * 1.3, 1.1, skin)
    add_tail(grid, index, (x, y + 3 * size, z), (0.4, 1), (1, 0), 0, skin)


def build_model() -> VoxelGrid:
    grid = VoxelGrid(half_x=72)
    outer = HALF_SIZE
    # The pit floor, one voxel deep, under the open door's half; the shut door covers the other half
    grid.box(0, INNER, -INNER, INNER, 0, 1, PIT_LABEL)
    front, back, left, right = BEAM_LABELS
    grid.box(-outer, outer, -outer, -INNER, 0, BEAM_HEIGHT, front)
    grid.box(-outer, outer, INNER, outer, 0, BEAM_HEIGHT, back)
    grid.box(-outer, -INNER, -INNER, INNER, 0, BEAM_HEIGHT - 1, left)
    grid.box(INNER, outer, -INNER, INNER, 0, BEAM_HEIGHT - 1, right)

    # The shut door: planks from the seam to the left beam, lying flush with the frame
    for z in range(BEAM_HEIGHT - PLANK_THICKNESS, BEAM_HEIGHT):
        for y in range(-INNER - 2, INNER + 2):
            for x in range(-INNER, -1):
                label = plank_label(SHUT_LABELS, -1 - (x + 0.5), y + 0.5)
                if label:
                    grid.set(x, y, z, label)
    # Its ring on a plate, lying on the planks
    cx, cy = RING_CENTER
    grid.box(cx - PLATE_HALF, cx + PLATE_HALF, cy - PLATE_HALF, cy + PLATE_HALF, BEAM_HEIGHT, BEAM_HEIGHT + 1, PLATE)
    for y in range(cy - 16, cy):
        for x in range(cx - 8, cx + 8):
            distance = math.hypot(x + 0.5 - cx, y + 0.5 - (cy - RING_RADII[1] + 1))
            if RING_RADII[0] <= distance < RING_RADII[1]:
                grid.box(x, x + 1, y, y + 1, BEAM_HEIGHT, BEAM_HEIGHT + 2, RING)

    # The open door
    for z in range(0, 60):
        for x in range(INNER - 12, 72):
            u, w = to_open_door(x + 0.5, z + 0.5)
            if u < -1 or u > DOOR_WIDTH + 1 or w < -12 or w > 1:
                continue
            for y in range(-INNER - 2, INNER + 2):
                label = open_door_label(u, y + 0.5, w)
                if label:
                    grid.set(x, y, z, label)

    for index, rat in enumerate(RATS):
        add_rat(grid, index, rat)
    add_standing_rat(grid, len(RATS))
    return grid


def crack(label: int, other: int) -> tuple[int, int, int, int] | None:
    """Ink between parts: planks, beams, battens and rats, but not against the pit or an eye."""
    if label == other or PIT_LABEL in (label, other) or EYE_LABEL in (label, other):
        return None
    if label >= 10 or other >= 10:
        return OUTLINE
    return None


def wood_step(hit: Hit, base: int, along: int, across: int) -> int:
    """Grain: 1px streaks along the plank, one step lower or higher."""
    streak = noise(across, hit.label, 7)
    run = noise(across, along // 6, hit.label, 8)
    if streak < 0.2 and run < 0.7:
        base -= 1
    elif streak > 0.86 and run > 0.3:
        base += 1
    return base


def lit_step(hit: Hit, base: int) -> int:
    light = hit.light(hit.normal())
    if light > 0.6:
        return base + 1
    if light < 0.15:
        return base - 1
    return base


def shade(hit: Hit) -> tuple[int, int, int, int]:
    if hit.label == PIT_LABEL:
        # The open door's side lets a little light in along the right beam
        return PIT[1] if hit.mx > INNER - 6 else PIT[0]

    if hit.label == EYE_LABEL:
        return EYE
    if hit.label in RAT_LABELS:
        return FUR[max(0, min(3, lit_step(hit, 2 if hit.neighbor(0, 0, 1) == EMPTY else 1)))]
    if hit.label in SKIN_LABELS:
        return SKIN[1] if hit.light(hit.normal()) > 0.3 else SKIN[0]

    if hit.label in (NAIL, PLATE, RING):
        return IRON[max(0, min(3, lit_step(hit, {NAIL: 2, PLATE: 1, RING: 2}[hit.label])))]

    if hit.label in BEAM_LABELS:
        along = hit.mx if hit.label in BEAM_LABELS[:2] else hit.my
        across = (hit.my if hit.label in BEAM_LABELS[:2] else hit.mx) * 3 + hit.z
        if hit.neighbor(0, 0, 1) == EMPTY:
            base = 4
        elif hit.neighbor(0, -1, 0) == EMPTY or hit.neighbor(-1, 0, 0) == EMPTY:
            base = 3
        else:
            base = 1
        return WOOD[max(0, min(4, wood_step(hit, base, along, across)))]

    if hit.label in SHUT_LABELS:
        # Lies in the light: a lit top, its plank ends one step down
        base = 4 if hit.neighbor(0, 0, 1) == EMPTY else 2
        if hit.neighbor(0, 0, 1) == EMPTY and noise(hit.my // 3, hit.label, 4) < 0.35:
            base = 3
        return WOOD[max(0, min(4, wood_step(hit, base, hit.my, hit.mx * 2)))]

    # The open door, leaning out: its underside faces up and left, toward the light, its battens one step lower
    u, _ = to_open_door(hit.mx + 0.5, hit.z + 0.5)
    facing = hit.neighbor(-1, 0, 0) == EMPTY or hit.neighbor(0, 0, 1) == EMPTY
    base = 3 if facing else 1
    if hit.label in BATTEN_LABELS:
        return WOOD[max(0, min(4, wood_step(hit, base - 1, round(u), hit.my * 2)))]
    for center, half in BATTENS:
        if 0 <= center - half - hit.my < 2 and facing:
            base -= 1
    return WOOD[max(0, min(4, wood_step(hit, base, hit.my, round(u) * 2)))]


def ground_shadow(x: float, y: float) -> float:
    """Normalized distance to the square shadow of the frame, the strip under the open door, or a rat's blob."""
    half = HALF_SIZE + SHADOW_MARGIN
    distance = max(abs(x - SHADOW_OFFSET[0]), abs(y - SHADOW_OFFSET[1])) / half
    door = max(abs(x - (DOOR_SHADOW[0] + DOOR_SHADOW[1]) / 2) / ((DOOR_SHADOW[1] - DOOR_SHADOW[0]) / 2),
               abs(y - SHADOW_OFFSET[1]) / half)
    distance = min(distance, door)
    for rx, ry, rz, _, _ in RATS:
        if rz == 0:
            distance = min(distance, ((x - rx) / RAT_SHADOW[0]) ** 2 + ((y - ry + 1) / RAT_SHADOW[1]) ** 2)
    return distance


def main() -> None:
    grid = build_model()
    sprite = render(grid, 0, WIDTH, HEIGHT, ORIGIN_Y, shade, SHADOW_RADII, SHADOW_JITTER, shadow_shape=ground_shadow)
    outline(sprite, crack, depth_gap=6, depth_width=1)
    write_png(OUTPUT, sprite.pixels)
    print(f"wrote {OUTPUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
