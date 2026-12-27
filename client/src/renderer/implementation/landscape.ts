// The backdrop of every screen: a pixel art landscape, a sky over a horizon with far mountains, a castle, a forest and
// a river, over a meadow. It is drawn once, in a small canvas, and scaled up without smoothing so its pixels stay hard.
// The same seed always gives the same landscape.

export const LANDSCAPE_WIDTH = 400;
export const LANDSCAPE_HEIGHT = 225;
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
const GRASS = { base: "#43a34c", dark: "#37913f", light: "#58b95a", tuft: "#1f7a4a", far: "#5fae56" };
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

function castle(pixels: Pixels, x: number, ground: number) {
	const tower = (left: number, width: number, height: number, roof: boolean) => {
		pixels.rect(left, ground - height, width, height, STONE.body);
		pixels.rect(left, ground - height, 1, height, STONE.light);
		pixels.rect(left + width - 1, ground - height, 1, height, STONE.shade);
		if (roof) {
			for (let r = 0; r < width / 2 + 1; r++) {
				pixels.rect(left - 1 + r, ground - height - r - 1, width + 2 - 2 * r, 1, STONE.roof);
			}
			pixels.rect(left + Math.floor(width / 2), ground - height - width / 2 - 4, 1, 3, "#5b4a3a");
			pixels.rect(left + Math.floor(width / 2) + 1, ground - height - width / 2 - 4, 3, 2, "#d94a3c");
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
	for (let r = 0; r < 4; r++) pixels.rect(x - 1 + r, ground - 18 + r, 8 - 2 * r, 1, STONE.roof);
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
	const { width, height } = pixels;
	for (let y = HORIZON; y < height; y++) {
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
	const { width, height } = pixels;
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

function river(pixels: Pixels, random: () => number) {
	const { height } = pixels;
	// From the foot of the mountains, widening and winding a little toward the viewer, in the gap between the army grid
	// and the shop.
	const left: number[] = [];
	const right: number[] = [];
	for (let y = HORIZON; y < height; y++) {
		const depth = (y - HORIZON) / (height - HORIZON);
		const centerX = 249 + Math.sin(depth * 5.2 + 0.6) * (2 + depth * 5) + depth * 3;
		const half = 1.5 + depth * depth * 2.5 + depth * 2;
		left.push(Math.round(centerX - half));
		right.push(Math.round(centerX + half));
	}
	left.forEach((from, row) => {
		const y = HORIZON + row;
		const to = right[row]!;
		pixels.set(from - 1, y, WATER.bank);
		pixels.set(from - 2, y, GRASS.dark);
		pixels.set(to + 1, y, WATER.bank);
		pixels.set(to + 2, y, GRASS.dark);
		if (row % 2 === 0) {
			pixels.set(from - 1, y, WATER.sand);
			pixels.set(to + 1, y, WATER.sand);
		}
		for (let x = from; x <= to; x++) {
			const ripple = (x * 5 + y * 3 + Math.floor(random() * 2)) % 11 === 0;
			pixels.set(x, y, ripple ? WATER.light : x < from + 2 ? WATER.deep : WATER.body);
		}
	});
}

function bird(pixels: Pixels, x: number, y: number) {
	pixels.set(x, y, "#2b3d63");
	pixels.set(x + 1, y + 1, "#2b3d63");
	pixels.set(x + 2, y, "#2b3d63");
	pixels.set(x + 3, y + 1, "#2b3d63");
	pixels.set(x + 4, y, "#2b3d63");
}

export function paintLandscape(seed = 7): HTMLCanvasElement {
	const random = seeded(seed);
	const pixels = new Pixels(LANDSCAPE_WIDTH, LANDSCAPE_HEIGHT);
	drawSky(pixels);
	cloud(pixels, 40, 10, 22);
	cloud(pixels, 150, 24, 14);
	cloud(pixels, 250, 8, 26);
	cloud(pixels, 330, 22, 16);
	cloud(pixels, 90, 34, 10);
	bird(pixels, 120, 16);
	bird(pixels, 132, 21);
	bird(pixels, 300, 30);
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
	castle(pixels, 305, HORIZON - 1);
	smallTower(pixels, 56, HORIZON - 1);
	windmill(pixels, 372, HORIZON - 1);
	forest(pixels, random, HORIZON + 1);
	props(pixels, random);
	river(pixels, random);
	const canvas = document.createElement("canvas");
	canvas.width = pixels.width;
	canvas.height = pixels.height;
	canvas.getContext("2d")!.putImageData(pixels.data, 0, 0);
	return canvas;
}
