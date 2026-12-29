// The backdrop of every screen: a pixel art landscape, a sky over a horizon with far mountains, a castle, a forest and
// a river, over a meadow. It is drawn once, in a small canvas, and scaled up without smoothing so its pixels stay hard.
// The same seed always gives the same landscape.
//
// The sky, the scenery (everything from the mountains down, transparent over the sky) and the castle's flag poles are
// painted once. The drifting clouds, the flying birds and the castle's flags are drawn each frame between and over
// them, so the clouds pass behind the mountains and the castle.
//
// The canvas is taller than one screen: GROUND_EXTRA more rows of meadow sit under the first screen. The shop shows
// the landscape from its first row (a high horizon over the meadow where its grids stand); the battle's tall grid
// is a view from above that starts at the top of the screen, so it shows the landscape GROUND_EXTRA rows lower, the
// horizon above the screen and the grid entirely on the meadow. The renderer scrolls between the two.

export const LANDSCAPE_WIDTH = 400;
export const LANDSCAPE_HEIGHT = 225;
export const GROUND_EXTRA = 56;
export const LANDSCAPE_FULL_HEIGHT = LANDSCAPE_HEIGHT + GROUND_EXTRA;
// The horizon, from the top.
const HORIZON = 50;

type Rgb = [number, number, number];

const hex = (color: string): Rgb => [
	Number.parseInt(color.slice(1, 3), 16),
	Number.parseInt(color.slice(3, 5), 16),
	Number.parseInt(color.slice(5, 7), 16),
];

const SKY = ["#1d5cb0", "#2467bb", "#2f74c6", "#3f84d1", "#5596db", "#6faae4", "#8cbfeb", "#a9d3f1"];
const CLOUD = { light: "#ffffff", mid: "#e3eefa", shade: "#bcd3ea" };
const FAR_MOUNTAIN = { body: "#8da7cc", light: "#a9c0de", shade: "#7690b8", snow: "#f2f7ff" };
const NEAR_MOUNTAIN = { body: "#6f8fb4", light: "#89a7c8", shade: "#5b7aa0", snow: "#e6eef9" };
const FOREST = ["#2f6b3d", "#265a34", "#3c7c47"];
const GRASS = { base: "#66cc66", dark: "#5bbd5d", light: "#74d874", tuft: "#3f9f55", far: "#7bd97a" };
const WATER = { body: "#3f98dc", light: "#8fd0f4", deep: "#2d7dc0", bank: "#2f7d3d", sand: "#d8c28a" };
const STONE = { body: "#c4ccd8", light: "#e1e7ef", shade: "#9aa5b8", roof: "#b44a3c", window: "#ffd870" };

function seeded(seed: number) {
	let state = seed >>> 0;
	return () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let t = state;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

class Pixels {
	readonly data: ImageData;
	constructor(
		readonly width: number,
		readonly height: number,
	) {
		this.data = new ImageData(width, height);
	}

	set(x: number, y: number, color: Rgb | string) {
		x = Math.round(x);
		y = Math.round(y);
		if (x < 0 || y < 0 || x >= this.width || y >= this.height) return;
		const [r, g, b] = typeof color === "string" ? hex(color) : color;
		const at = (y * this.width + x) * 4;
		this.data.data[at] = r;
		this.data.data[at + 1] = g;
		this.data.data[at + 2] = b;
		this.data.data[at + 3] = 255;
	}

	rect(x: number, y: number, width: number, height: number, color: string) {
		for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) this.set(x + i, y + j, color);
	}
}

// A checkerboard between two colors where a band meets the next one, the way pixel art fakes a gradient.
function drawSky(pixels: Pixels) {
	const rows = HORIZON;
	for (let y = 0; y < rows; y++) {
		const position = (y / rows) * (SKY.length - 1);
		const band = Math.floor(position);
		const next = Math.min(SKY.length - 1, band + 1);
		const fraction = position - band;
		for (let x = 0; x < pixels.width; x++) {
			const dithered = fraction > 0.82 || (fraction > 0.62 && (x + y) % 2 === 0);
			pixels.set(x, y, SKY[dithered ? next : band]!);
		}
	}
}

function cloud(pixels: Pixels, x: number, y: number, size: number) {
	// Rounded lumps on a flat base: rows of a growing then shrinking width.
	const rows = [0.45, 0.8, 1, 1, 0.9].map((width) => Math.round(width * size));
	rows.forEach((width, row) => {
		const left = x + Math.round((size - width) / 2);
		for (let i = 0; i < width; i++) {
			const edge = i < 2 || i >= width - 2;
			const color = row === rows.length - 1 ? CLOUD.shade : row === 0 || edge ? CLOUD.mid : CLOUD.light;
			pixels.set(left + i, y + row, color);
		}
	});
}

type Peak = { at: number; height: number; width: number };

// A mountain per peak: its left slope is lit and its right one shaded, with a ragged edge, a snow cap with a ragged
// lower edge on the tall ones, and a few strata lines.
function mountain(pixels: Pixels, random: () => number, peak: Peak, palette: typeof FAR_MOUNTAIN, foot: number) {
	const half = peak.width / 2;
	const jitter = Array.from({ length: peak.height + 1 }, () => Math.round((random() - 0.5) * 3));
	for (let row = 0; row < peak.height; row++) {
		const y = foot - peak.height + row;
		const spread = Math.round((row / peak.height) * half) + 1;
		const edge = jitter[row]!;
		const snow = peak.height >= 16 && row < peak.height * 0.34 + (jitter[(row * 3) % jitter.length]! % 2);
		for (let x = -spread - edge; x <= spread + edge; x++) {
			const lit = x < 0 || (x === 0 && row % 2 === 0);
			let color = lit ? palette.body : palette.shade;
			if (lit && (x + row) % 9 === 0 && row > 5) color = palette.light;
			if (!lit && (x + row) % 8 === 0 && row > 5) color = palette.body;
			if (snow) color = lit ? palette.snow : palette.light;
			pixels.set(peak.at + x, y, color);
		}
	}
}

function ridge(pixels: Pixels, random: () => number, palette: typeof FAR_MOUNTAIN, peaks: Peak[], foot: number) {
	// The foothills joining the peaks: a low rolling base.
	let value = 4;
	for (let x = 0; x < pixels.width; x++) {
		value = Math.max(2, Math.min(7, value + (random() - 0.5) * 1.4));
		for (let y = foot - Math.round(value); y < foot; y++) {
			pixels.set(x, y, y === foot - Math.round(value) ? palette.light : palette.body);
		}
	}
	for (const peak of peaks) mountain(pixels, random, peak, palette, foot);
}

function forest(pixels: Pixels, random: () => number, y: number) {
	// A line of round treetops.
	let x = -4;
	while (x < pixels.width) {
		const radius = 3 + Math.floor(random() * 3);
		const color = FOREST[Math.floor(random() * FOREST.length)]!;
		for (let j = -radius; j <= radius; j++) {
			for (let i = -radius; i <= radius; i++) {
				if (i * i + j * j > radius * radius + 1) continue;
				const shade = i + j > radius * 0.6 ? FOREST[1]! : j < -radius * 0.4 ? FOREST[2]! : color;
				pixels.set(x + i, y - radius + j, shade);
			}
		}
		x += radius + 1 + Math.floor(random() * 3);
	}
	pixels.rect(0, y - 1, pixels.width, 4, FOREST[1]!);
}

// The top of a flag pole: the flag hangs from it, drawn each frame.
type Flag = { x: number; y: number };

function castle(pixels: Pixels, x: number, ground: number, flags: Flag[]) {
	const tower = (left: number, width: number, height: number, roof: boolean) => {
		pixels.rect(left, ground - height, width, height, STONE.body);
		pixels.rect(left, ground - height, 1, height, STONE.light);
		pixels.rect(left + width - 1, ground - height, 1, height, STONE.shade);
		if (roof) {
			for (let r = 0; r < width / 2 + 1; r++) {
				pixels.rect(left - 1 + r, ground - height - r - 1, width + 2 - 2 * r, 1, STONE.roof);
			}
			pixels.rect(left + Math.floor(width / 2), ground - height - width / 2 - 4, 1, 3, "#5b4a3a");
			flags.push({ x: left + Math.floor(width / 2) + 1, y: ground - height - width / 2 - 4 });
		} else {
			for (let i = 0; i < width; i += 2) pixels.rect(left + i, ground - height - 1, 1, 1, STONE.body);
		}
		pixels.rect(left + Math.floor(width / 2), ground - height + 4, 1, 2, STONE.window);
	};
	pixels.rect(x - 14, ground - 9, 28, 9, STONE.body);
	pixels.rect(x - 14, ground - 9, 28, 1, STONE.light);
	for (let i = 0; i < 28; i += 3) pixels.rect(x - 14 + i, ground - 11, 2, 2, STONE.body);
	pixels.rect(x - 2, ground - 6, 4, 6, "#4b4f66");
	tower(x - 19, 7, 20, true);
	tower(x + 12, 7, 17, true);
	tower(x - 5, 10, 25, false);
	tower(x - 3, 6, 31, true);
}

function smallTower(pixels: Pixels, x: number, ground: number) {
	pixels.rect(x, ground - 14, 6, 14, STONE.body);
	pixels.rect(x, ground - 14, 1, 14, STONE.light);
	pixels.rect(x + 5, ground - 14, 1, 14, STONE.shade);
	for (let r = 0; r < 4; r++) pixels.rect(x - 1 + r, ground - 15 - r, 8 - 2 * r, 1, STONE.roof);
	pixels.rect(x + 2, ground - 9, 1, 2, STONE.window);
}

function windmill(pixels: Pixels, x: number, ground: number) {
	pixels.rect(x, ground - 9, 5, 9, "#d9c9a3");
	pixels.rect(x, ground - 9, 1, 9, "#efe3c4");
	pixels.rect(x + 4, ground - 9, 1, 9, "#b6a47e");
	for (let r = 0; r < 3; r++) pixels.rect(x - 1 + r, ground - 12 + r, 7 - 2 * r, 1, "#8a4b3a");
	// Four sails, each two pixels wide
	const hub = { x: x + 2, y: ground - 9 };
	for (let i = 1; i <= 7; i++) {
		for (const [dx, dy, color] of [
			[-1, -1, "#f4efe2"],
			[1, 1, "#f4efe2"],
			[1, -1, "#cbbd9c"],
			[-1, 1, "#cbbd9c"],
		] as const) {
			pixels.set(hub.x + dx * i, hub.y + dy * i, color);
			if (i > 2) pixels.set(hub.x + dx * i + (dy < 0 ? 0 : dx), hub.y + dy * i + (dy < 0 ? -dx : 0), color);
		}
	}
	pixels.set(hub.x, hub.y, "#5b4a3a");
}

function meadow(pixels: Pixels, random: () => number) {
	const { width } = pixels;
	const height = LANDSCAPE_HEIGHT;
	for (let y = HORIZON; y < pixels.height; y++) {
		const depth = (y - HORIZON) / (height - HORIZON);
		for (let x = 0; x < width; x++) {
			// Far rows are paler; broad bands of a darker green, and a light dither between them.
			let color = depth < 0.08 ? GRASS.far : GRASS.base;
			const band = Math.floor(y / 6);
			if (band % 3 === 0 && (x + y) % 2 === 0 && depth > 0.08) color = GRASS.dark;
			if (band % 5 === 2 && (x * 3 + y) % 7 === 0) color = GRASS.light;
			pixels.set(x, y, color);
		}
	}
	// Soft patches of a lighter and a darker green, in blocks of four pixels.
	for (let patch = 0; patch < 70; patch++) {
		const cx = Math.floor(random() * width);
		const cy = HORIZON + 6 + Math.floor(random() * (height - HORIZON - 6));
		const radius = 3 + Math.floor(random() * 6);
		const color = random() < 0.5 ? GRASS.light : GRASS.dark;
		for (let j = -radius / 2; j <= radius / 2; j++) {
			for (let i = -radius; i <= radius; i++) {
				if ((i * i) / (radius * radius) + (j * j) / ((radius * radius) / 4) <= 1 && (i + j) % 4 !== 0) {
					pixels.set(cx + i, cy + j, color);
				}
			}
		}
	}
	// Tufts: little V shapes of blades, bigger near the bottom.
	for (let i = 0; i < 150; i++) {
		const y = HORIZON + 4 + Math.floor(random() * (height - HORIZON - 5));
		const x = Math.floor(random() * width);
		const size = 1 + Math.floor(((y - HORIZON) / (height - HORIZON)) * 3);
		for (let k = 0; k <= size; k++) {
			pixels.set(x - k, y - k, GRASS.tuft);
			pixels.set(x + k, y - k, GRASS.tuft);
		}
		pixels.set(x, y, GRASS.tuft);
	}
	// Flowers
	const petals = ["#fff4dc", "#ffd23f", "#f08ab4", "#b79cf0"];
	for (let i = 0; i < 60; i++) {
		const y = HORIZON + 6 + Math.floor(random() * (height - HORIZON - 8));
		const x = Math.floor(random() * width);
		pixels.set(x, y, petals[Math.floor(random() * petals.length)]!);
	}
}

// Bushes and stones dotted over the meadow, a little bigger toward the viewer.
function props(pixels: Pixels, random: () => number) {
	const { width } = pixels;
	const height = LANDSCAPE_HEIGHT;
	for (let i = 0; i < 26; i++) {
		const y = HORIZON + 8 + Math.floor(random() * (height - HORIZON - 12));
		const x = Math.floor(random() * width);
		const radius = 2 + Math.floor(((y - HORIZON) / (height - HORIZON)) * 3);
		const shadow = GRASS.dark;
		for (let k = -radius - 1; k <= radius + 1; k++) pixels.set(x + k, y + 1, shadow);
		for (let j = -radius; j <= 0; j++) {
			for (let k = -radius; k <= radius; k++) {
				if (k * k + j * j > radius * radius) continue;
				pixels.set(
					x + k,
					y + j,
					j < -radius * 0.45 && k < 1 ? FOREST[2]! : k + j > radius * 0.5 ? FOREST[1]! : FOREST[0]!,
				);
			}
		}
		if (random() < 0.5) pixels.set(x + 1, y - Math.floor(radius / 2), "#f08ab4");
	}
	for (let i = 0; i < 14; i++) {
		const y = HORIZON + 10 + Math.floor(random() * (height - HORIZON - 14));
		const x = Math.floor(random() * width);
		pixels.rect(x, y, 4, 2, "#9aa5b8");
		pixels.rect(x, y, 3, 1, "#c4ccd8");
		pixels.rect(x + 1, y + 2, 4, 1, GRASS.dark);
	}
}

// The river's course, from under the forest: [x, y, half width] in landscape pixels. It leaves the horizon behind the
// castle tree on the left, swings right of the army banner, comes back to the left edge, then sweeps down to the
// bottom, widening.
const RIVER_COURSE: [number, number, number][] = [
	[4, 46, 1],
	[5, 54, 1.2],
	[22, 72, 3],
	[36, 88, 4.5],
	[22, 122, 6],
	[5, 144, 8],
	[9, 164, 10],
	[32, 194, 14],
	[60, 219, 18],
	[86, 237, 24],
	[84, 247, 24],
	[66, 262, 22],
	[44, 277, 22],
	[22, 294, 24],
];

// A Catmull-Rom curve through the course, sampled finely.
function riverSamples() {
	const points = [RIVER_COURSE[0]!, ...RIVER_COURSE, RIVER_COURSE[RIVER_COURSE.length - 1]!];
	const samples: { x: number; y: number; half: number }[] = [];
	for (let i = 1; i < points.length - 2; i++) {
		const [p0, p1, p2, p3] = [points[i - 1]!, points[i]!, points[i + 1]!, points[i + 2]!];
		for (let s = 0; s < 1; s += 0.02) {
			const at = (k: number) =>
				0.5 *
				(2 * p1[k]! +
					(-p0[k]! + p2[k]!) * s +
					(2 * p0[k]! - 5 * p1[k]! + 4 * p2[k]! - p3[k]!) * s * s +
					(-p0[k]! + 3 * p1[k]! - 3 * p2[k]! + p3[k]!) * s * s * s);
			samples.push({ x: at(0), y: at(1), half: Math.max(0.8, at(2)) });
		}
	}
	return samples;
}

function river(pixels: Pixels, first: () => number) {
	const { width, height } = pixels;
	const water = new Uint8Array(width * height);
	for (const { x, y, half } of riverSamples()) {
		for (let j = -1; j <= 1; j++) {
			for (let i = Math.floor(-half); i <= Math.ceil(half); i++) {
				const px = Math.round(x + i);
				const py = Math.round(y) + j;
				if (px >= 0 && px < width && py >= HORIZON && py < height) water[py * width + px] = 1;
			}
		}
	}
	const isWater = (x: number, y: number) => x >= 0 && x < width && y >= 0 && y < height && water[y * width + x] === 1;
	// The rows under the first screen draw from their own random, so the first screen is the same with or without them.
	const lower = seeded(5);
	for (let y = HORIZON; y < height; y++) {
		const random = y < LANDSCAPE_HEIGHT ? first : lower;
		for (let x = 0; x < width; x++) {
			if (!isWater(x, y)) continue;
			const edgeLeft = !isWater(x - 1, y);
			const edgeRight = !isWater(x + 1, y);
			random();
			pixels.set(x, y, edgeLeft || !isWater(x - 2, y) ? WATER.deep : WATER.body);
			if (edgeLeft) pixels.set(x - 1, y, y % 2 === 0 ? WATER.sand : WATER.bank);
			if (edgeRight) pixels.set(x + 1, y, y % 2 === 0 ? WATER.sand : WATER.bank);
			if (edgeLeft) pixels.set(x - 2, y, GRASS.dark);
			if (edgeRight) pixels.set(x + 2, y, GRASS.dark);
		}
	}
}

const ROCK = { body: "#aab3c2", light: "#d4dae4", shade: "#7d8799", dark: "#5f6779" };
const REED = { stem: "#2f7a3c", light: "#58b95a", head: "#6b4a2b", headLight: "#a07448" };
const WOOD = { body: "#9a6a38", light: "#c18f55", shade: "#6b4624", dark: "#4a2f18" };

function stone(pixels: Pixels, x: number, y: number, size: number) {
	pixels.rect(x - 1, y + 1, size + 2, 1, GRASS.dark);
	for (let row = 0; row < size; row++) {
		const inset = row === 0 || row === size - 1 ? 1 : 0;
		for (let i = inset; i < size + 1 - inset; i++) {
			const color = row === 0 ? ROCK.light : i > size - 1 || row === size - 1 ? ROCK.shade : ROCK.body;
			pixels.set(x + i, y - size + 1 + row, color);
		}
	}
	pixels.set(x, y - size + 1, ROCK.light);
}

function reeds(pixels: Pixels, x: number, y: number, count: number, random: () => number) {
	for (let i = 0; i < count; i++) {
		const stem = x + i * 2 - count;
		const tall = 4 + Math.floor(random() * 4);
		for (let k = 0; k < tall; k++) pixels.set(stem + (k > tall - 3 ? 1 : 0), y - k, k % 2 ? REED.stem : REED.light);
		if (random() < 0.6) {
			pixels.rect(stem + 1, y - tall - 2, 1, 3, REED.head);
			pixels.set(stem + 1, y - tall - 2, REED.headLight);
		}
	}
}

function lily(pixels: Pixels, x: number, y: number, flower: boolean) {
	pixels.rect(x - 1, y, 4, 1, REED.stem);
	pixels.rect(x, y - 1, 2, 1, REED.light);
	pixels.rect(x, y + 1, 2, 1, "#256a33");
	pixels.set(x + 2, y, WATER.body);
	if (flower) pixels.set(x, y - 1, "#f6a6c8");
}

// Stones, reeds and lily pads along the river: the banks are read from its course.
function riverside(pixels: Pixels, random: () => number, from = HORIZON + 6, to = LANDSCAPE_HEIGHT - 3) {
	const samples = riverSamples().filter((sample) => sample.y > from && sample.y < to);
	samples.forEach((sample, index) => {
		if (index % 11 === 0 && random() < 0.8) {
			const side = random() < 0.5 ? -1 : 1;
			const x = Math.round(sample.x + side * (sample.half + 4 + random() * 3));
			const y = Math.round(sample.y);
			stone(pixels, x, y, 2 + Math.floor(random() * 3));
			if (random() < 0.5) stone(pixels, x + side * 4, y + 2, 2);
		}
		if (index % 17 === 5) {
			const side = random() < 0.5 ? -1 : 1;
			reeds(
				pixels,
				Math.round(sample.x + side * (sample.half + 2)),
				Math.round(sample.y) + 1,
				2 + Math.floor(random() * 3),
				random,
			);
		}
		if (sample.half > 7 && index % 13 === 3) {
			lily(pixels, Math.round(sample.x + (random() - 0.5) * sample.half * 1.2), Math.round(sample.y), random() < 0.4);
		}
	});
}

// A fisherman sitting at the end of the dock, with a straw hat, a rod and a line to a bobber on the water. `facing` is
// -1 toward the left and 1 toward the right.
type Brush = { rect(x: number, y: number, width: number, height: number, color: string): void };

type Fisherman = { x: number; y: number; facing: -1 | 1 };

// Drawn each frame. Idle: he breathes (hat and head sink a pixel now and then), the rod tip sways with the line and
// the bobber riding it, ripples spread round the bobber, and every few seconds a fish nibbles and drags it under.
function fisherman(brush: Brush, { x, y, facing }: Fisherman, seconds: number) {
	const at = (dx: number) => x + facing * dx;
	const left = (a: number, b: number) => Math.min(at(a), at(b));
	const sink = Math.sin(seconds * 1.3) > 0.55 ? 1 : 0;
	const sway = Math.round(Math.sin(seconds * 1.1) * 0.5 + 0.5);
	const nibble = wrap(seconds, 7);
	const dip = nibble > 5.5 && nibble < 6.4 ? 1 + Math.round(Math.sin(nibble * 25)) : 0;
	const bob = Math.round(Math.sin(seconds * 2.2) * 0.5 + 0.5);
	brush.rect(left(0, 2), y - 5 + sink, 3, 2, "#e8c76a");
	brush.rect(left(-1, 3), y - 4 + sink, 5, 1, "#c9a449");
	brush.rect(left(1, 2), y - 3 + sink, 2, 2 - sink, "#f1c9a0");
	brush.rect(left(0, 2), y - 1, 3, 3, "#c0463c");
	brush.rect(left(0, 3), y + 2, 4, 1, "#3d4a78");
	brush.rect(at(3), y + 3, 1, 1, "#3d4a78");
	let tip = y - 3;
	for (let i = 0; i < 9; i++) {
		const bend = i >= 6 ? Math.round(sway * ((i - 5) / 3)) : 0;
		tip = y - 3 - Math.floor(i / 2) + bend;
		brush.rect(at(3 + i), tip, 1, 1, "#5a3d22");
	}
	const water = y + 2;
	const bobber = water + bob + dip;
	brush.rect(at(11), tip + 1, 1, Math.max(1, bobber - tip - 1), "#e9eef5");
	brush.rect(at(11), bobber, 1, 1, "#e04b3c");
	brush.rect(at(11), bobber + 1, 1, 1, "#fff4dc");
	const ring = Math.floor(seconds * 1.5) % 2;
	brush.rect(at(11 - 2 - ring), water + 2, 2 + 2 * ring + 1, 1, "#8fd0f4");
	if (dip) brush.rect(at(11 - 1), water + 3, 3, 1, "#8fd0f4");
}

// A wooden dock jutting into the river from its right bank, with posts, a fisherman at its end and a few lily pads.
function dock(pixels: Pixels, random: () => number, y: number, fishermen: Fisherman[]) {
	const sample = riverSamples().reduce((best, s) => (Math.abs(s.y - y) < Math.abs(best.y - y) ? s : best));
	const bank = Math.round(sample.x + sample.half + 3);
	const end = Math.round(sample.x + sample.half * 0.3);
	for (let x = end; x <= bank; x++) {
		pixels.rect(x, y - 2, 1, 3, x % 3 === 0 ? WOOD.shade : WOOD.body);
		pixels.set(x, y - 2, WOOD.light);
	}
	for (const post of [end, Math.round((end + bank) / 2), bank]) {
		pixels.rect(post, y + 1, 1, 4, WOOD.dark);
		pixels.set(post, y + 1, WOOD.shade);
	}
	fishermen.push({ x: end + 2, y: y - 2, facing: -1 });
	lily(pixels, end - 3, y + 3, true);
	lily(pixels, end + 4, y + 5, false);
	reeds(pixels, bank + 4, y + 3, 3, random);
	stone(pixels, bank + 8, y + 1, 3);
}

// The meadow under the first screen, seen only in battle: the same patches, tufts, flowers, bushes and stones, drawn
// from their own random, with the river running on.
function lowerMeadow(pixels: Pixels) {
	const random = seeded(11);
	const { width, height } = pixels;
	const rows = height - LANDSCAPE_HEIGHT;
	for (let patch = 0; patch < 24; patch++) {
		const cx = Math.floor(random() * width);
		const cy = LANDSCAPE_HEIGHT + Math.floor(random() * rows);
		const radius = 3 + Math.floor(random() * 6);
		const color = random() < 0.5 ? GRASS.light : GRASS.dark;
		for (let j = -radius / 2; j <= radius / 2; j++) {
			for (let i = -radius; i <= radius; i++) {
				if ((i * i) / (radius * radius) + (j * j) / ((radius * radius) / 4) <= 1 && (i + j) % 4 !== 0) {
					pixels.set(cx + i, cy + j, color);
				}
			}
		}
	}
	for (let i = 0; i < 52; i++) {
		const y = LANDSCAPE_HEIGHT + Math.floor(random() * rows);
		const x = Math.floor(random() * width);
		for (let k = 0; k <= 4; k++) {
			pixels.set(x - k, y - k, GRASS.tuft);
			pixels.set(x + k, y - k, GRASS.tuft);
		}
		pixels.set(x, y, GRASS.tuft);
	}
	const petals = ["#fff4dc", "#ffd23f", "#f08ab4", "#b79cf0"];
	for (let i = 0; i < 20; i++) {
		pixels.set(
			Math.floor(random() * width),
			LANDSCAPE_HEIGHT + Math.floor(random() * rows),
			petals[Math.floor(random() * petals.length)]!,
		);
	}
	for (let i = 0; i < 9; i++) {
		const y = LANDSCAPE_HEIGHT + 6 + Math.floor(random() * (rows - 8));
		const x = Math.floor(random() * width);
		for (let k = -5; k <= 5; k++) pixels.set(x + k, y + 1, GRASS.dark);
		for (let j = -4; j <= 0; j++) {
			for (let k = -4; k <= 4; k++) {
				if (k * k + j * j > 16) continue;
				pixels.set(x + k, y + j, j < -2 && k < 1 ? FOREST[2]! : k + j > 2 ? FOREST[1]! : FOREST[0]!);
			}
		}
	}
	for (let i = 0; i < 5; i++) {
		const y = LANDSCAPE_HEIGHT + 6 + Math.floor(random() * (rows - 8));
		const x = Math.floor(random() * width);
		pixels.rect(x, y, 4, 2, "#9aa5b8");
		pixels.rect(x, y, 3, 1, "#c4ccd8");
		pixels.rect(x + 1, y + 2, 4, 1, GRASS.dark);
	}
}

const BIRD_COLOR = "#2b3d63";
// Wing beats: wings up, level, down, level.
const BIRD_FRAMES: [number, number][][] = [
	[[0, 0], [1, 1], [2, 1], [3, 1], [4, 0]],
	[[0, 1], [1, 1], [2, 0], [3, 1], [4, 1]],
	[[0, 2], [1, 1], [2, 1], [3, 1], [4, 2]],
	[[0, 1], [1, 1], [2, 0], [3, 1], [4, 1]],
];
const BIRD_SPEED = 14;
const BIRD_FLAPS_PER_SECOND = 5;
const BIRD_SPAN = LANDSCAPE_WIDTH + 40;
const BIRDS = [
	{ x: 120, y: 16, phase: 0 },
	{ x: 132, y: 21, phase: 2 },
	{ x: 300, y: 30, phase: 1 },
];

// Pixels per second, slow: a cloud takes minutes to cross the sky, the bigger and nearer ones a little faster.
const CLOUDS = [
	{ x: 40, y: 10, size: 22, speed: 2.2 },
	{ x: 150, y: 24, size: 14, speed: 1.4 },
	{ x: 250, y: 8, size: 26, speed: 2.6 },
	{ x: 330, y: 22, size: 16, speed: 1.6 },
	{ x: 90, y: 34, size: 10, speed: 1.1 },
];

const FLAG_COLOR = "#d94a3c";
const FLAG_SHADE = "#a8352b";
const FLAG_LENGTH = 4;

// The glint pattern repeats every WATER_PERIOD pixels along the river; the loop is four periods of frames long so a
// pixel that moves one pixel per frame, per two, per three or per four of them all come back to where they began.
const WATER_PERIOD = 11;
const WATER_FRAMES = WATER_PERIOD * 4;
const WATER_FRAMES_PER_SECOND = 5.6;

type WaterFrame = { canvas: HTMLCanvasElement; x: number; y: number };

// Experimental. The river's open water drawn each frame as a set of overlays: light glints and dark dither flowing
// along the river's course, only over pixels that are plain water in the finished scenery (not banks, lilies, the
// dock). Each water pixel is placed by its distance along the course and across it, from its nearest sample.
function waterFrames(scenery: Pixels): WaterFrame[] {
	const [bodyR, bodyG, bodyB] = hex(WATER.body);
	const mix = (a: number, b: number) => (((a * 374761393 + b * 668265263) ^ (a << 7)) >>> 3) & 1;
	const samples = riverSamples();
	const along: number[] = [0];
	for (let i = 1; i < samples.length; i++) {
		along.push(along[i - 1]! + Math.hypot(samples[i]!.x - samples[i - 1]!.x, samples[i]!.y - samples[i - 1]!.y));
	}
	const cells: { x: number; y: number; u: number; v: number; speed: number }[] = [];
	const data = scenery.data.data;
	for (let y = HORIZON; y < scenery.height; y++) {
		for (let x = 0; x < scenery.width; x++) {
			const at = (y * scenery.width + x) * 4;
			if (data[at] !== bodyR || data[at + 1] !== bodyG || data[at + 2] !== bodyB) continue;
			let nearest = 0;
			let best = Number.POSITIVE_INFINITY;
			samples.forEach((sample, i) => {
				const distance = (sample.x - x) ** 2 + (sample.y - y) ** 2;
				if (distance < best) {
					best = distance;
					nearest = i;
				}
			});
			const before = samples[Math.max(0, nearest - 1)]!;
			const after = samples[Math.min(samples.length - 1, nearest + 1)]!;
			const length = Math.hypot(after.x - before.x, after.y - before.y) || 1;
			const tx = (after.x - before.x) / length;
			const ty = (after.y - before.y) / length;
			const sample = samples[nearest]!;
			const dx = x - sample.x;
			const dy = y - sample.y;
			cells.push({ x, y, u: Math.round(along[nearest]! + dx * tx + dy * ty), v: Math.round(dx * -ty + dy * tx),
				speed: Math.max(1, Math.min(4, Math.round(1 + ((y - HORIZON) / (LANDSCAPE_HEIGHT - HORIZON)) * 3))),
			});
		}
	}
	const left = Math.min(...cells.map((cell) => cell.x));
	const top = Math.min(...cells.map((cell) => cell.y));
	const width = Math.max(...cells.map((cell) => cell.x)) - left + 1;
	const height = Math.max(...cells.map((cell) => cell.y)) - top + 1;
	return Array.from({ length: WATER_FRAMES }, (_, frame) => {
		const overlay = new Pixels(width, height);
		for (const { x, y, u, v, speed } of cells) {
			const key = wrap(u - Math.floor((frame * speed) / 4), WATER_PERIOD);
			const across = wrap(v, WATER_PERIOD);
			if ((across * 5 + key * 3 + mix(across, key)) % WATER_PERIOD === 0) overlay.set(x - left, y - top, WATER.light);
			else if ((across * 3 + key * 2 + 5 + mix(key, across)) % WATER_PERIOD === 0) {
				overlay.set(x - left, y - top, WATER.deep);
			}
		}
		return { canvas: paintCanvas(overlay), x: left, y: top };
	});
}

const wrap = (value: number, span: number) => ((value % span) + span) % span;

function paintCanvas(pixels: Pixels) {
	const canvas = document.createElement("canvas");
	canvas.width = pixels.width;
	canvas.height = pixels.height;
	canvas.getContext("2d")!.putImageData(pixels.data, 0, 0);
	return canvas;
}

export class Landscape {
	private readonly frame: HTMLCanvasElement;
	private readonly clouds: HTMLCanvasElement[];

	constructor(
		private readonly sky: HTMLCanvasElement,
		private readonly scenery: HTMLCanvasElement,
		private readonly flags: Flag[],
		private readonly fishermen: Fisherman[],
		private readonly water: WaterFrame[],
	) {
		this.frame = document.createElement("canvas");
		this.frame.width = LANDSCAPE_WIDTH;
		this.frame.height = LANDSCAPE_FULL_HEIGHT;
		this.clouds = CLOUDS.map(({ size }) => {
			const pixels = new Pixels(size, 5);
			cloud(pixels, 0, 0, size);
			return paintCanvas(pixels);
		});
	}

	// The whole landscape at `seconds` (any clock: it only moves things).
	draw(seconds: number): HTMLCanvasElement {
		const context = this.frame.getContext("2d")!;
		context.drawImage(this.sky, 0, 0);
		CLOUDS.forEach(({ x, y, size, speed }, index) => {
			const span = LANDSCAPE_WIDTH + size;
			context.drawImage(this.clouds[index]!, Math.round(wrap(x + size + speed * seconds, span) - size), y);
		});
		context.drawImage(this.scenery, 0, 0);
		const water = this.water[Math.floor(seconds * WATER_FRAMES_PER_SECOND) % WATER_FRAMES]!;
		context.drawImage(water.canvas, water.x, water.y);
		context.fillStyle = BIRD_COLOR;
		for (const { x, y, phase } of BIRDS) {
			const left = Math.round(wrap(x + BIRD_SPEED * seconds + 10, BIRD_SPAN) - 10);
			const frame = BIRD_FRAMES[(Math.floor(seconds * BIRD_FLAPS_PER_SECOND) + phase) % BIRD_FRAMES.length]!;
			const bob = Math.round(Math.sin(seconds * 0.8 + phase) * 1.5);
			for (const [dx, dy] of frame) context.fillRect(left + dx, y + bob + dy, 1, 1);
		}
		for (const flag of this.flags) this.drawFlag(context, flag, seconds);
		const brush: Brush = {
			rect: (rx, ry, width, height, color) => {
				context.fillStyle = color;
				context.fillRect(rx, ry, width, height);
			},
		};
		for (const man of this.fishermen) fisherman(brush, man, seconds);
		return this.frame;
	}

	// A two-row flag streaming right from its pole, a wave running down it that grows away from the pole.
	private drawFlag(context: CanvasRenderingContext2D, { x, y }: Flag, seconds: number) {
		const gust = 0.75 + 0.25 * Math.sin(seconds * 0.7 + x);
		for (let i = 0; i < FLAG_LENGTH; i++) {
			const wave = Math.round(Math.sin(seconds * 6 - i * 1.3 + x) * (i / (FLAG_LENGTH - 1)) * 1.2 * gust);
			context.fillStyle = FLAG_COLOR;
			context.fillRect(x + i, y + wave, 1, 1);
			context.fillStyle = FLAG_SHADE;
			context.fillRect(x + i, y + wave + 1, 1, 1);
		}
	}
}

export function paintLandscape(seed = 7): Landscape {
	const random = seeded(seed);
	const skyPixels = new Pixels(LANDSCAPE_WIDTH, LANDSCAPE_FULL_HEIGHT);
	drawSky(skyPixels);
	const pixels = new Pixels(LANDSCAPE_WIDTH, LANDSCAPE_FULL_HEIGHT);
	const flags: Flag[] = [];
	const fishermen: Fisherman[] = [];
	meadow(pixels, random);
	ridge(
		pixels,
		random,
		FAR_MOUNTAIN,
		[
			{ at: 18, height: 20, width: 46 },
			{ at: 70, height: 17, width: 38 },
			{ at: 128, height: 24, width: 52 },
			{ at: 345, height: 22, width: 56 },
			{ at: 392, height: 16, width: 34 },
		],
		HORIZON,
	);
	ridge(
		pixels,
		random,
		NEAR_MOUNTAIN,
		[
			{ at: 36, height: 13, width: 40 },
			{ at: 100, height: 10, width: 36 },
			{ at: 176, height: 22, width: 60 },
			{ at: 238, height: 31, width: 76 },
			{ at: 290, height: 15, width: 44 },
			{ at: 384, height: 12, width: 36 },
		],
		HORIZON,
	);
	castle(pixels, 150, HORIZON - 1, flags);
	smallTower(pixels, 56, HORIZON - 1);
	windmill(pixels, 372, HORIZON - 1);
	props(pixels, random);
	lowerMeadow(pixels);
	river(pixels, random);
	riverside(pixels, random);
	riverside(pixels, seeded(21), LANDSCAPE_HEIGHT - 3, pixels.height - 3);
	dock(pixels, random, 213, fishermen);
	forest(pixels, random, HORIZON + 1);
	return new Landscape(paintCanvas(skyPixels), paintCanvas(pixels), flags, fishermen, waterFrames(pixels));
}
