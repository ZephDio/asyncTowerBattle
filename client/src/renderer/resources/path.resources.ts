import { STANDARD_CELL_SIZE } from "../../engine/grid/tgrid";
import { createImage } from "../../shared/image";
import { Resource } from "./tower.resources";

// `straight` connects up and down, `turn` connects up and right; they are rotated to match the path.
export type PathResource = Resource & {
	straight: HTMLImageElement;
	turn: HTMLImageElement;
};

const pathResource = (name: string): PathResource => {
	const straight = createImage(`/resources/path/${name}-straight.png`);
	return {
		size: {
			width: STANDARD_CELL_SIZE,
			height: STANDARD_CELL_SIZE,
		},
		// A lone tile, as in the shop or in hand, is a straight piece.
		image: straight,
		straight,
		turn: createImage(`/resources/path/${name}-turn.png`),
	};
};

// The tiles at the locked ends of the path: stone bricks on the up arm, which leads to the enemy half or into the
// castle, fading into dirt. They are drawn unrotated, so there is a turn image for each side the path can leave on.
export type LockedPathResource = {
	straight: HTMLImageElement;
	turnLeft: HTMLImageElement;
	turnRight: HTMLImageElement;
};

const lockedPathResource = (name: string): LockedPathResource => ({
	straight: createImage(`/resources/path/${name}-straight.png`),
	turnLeft: createImage(`/resources/path/${name}-turn-left.png`),
	turnRight: createImage(`/resources/path/${name}-turn-right.png`),
});

// With a painted arrow showing where the enemy units come in.
export const DoorPathResources = lockedPathResource("door");
export const CastleEntryPathResources = lockedPathResource("castle-entry");

export class PathResources {
	static normal = pathResource("normal");
	static slowing = pathResource("slowing");
	static trap = pathResource("trap");
}

// The Crow Cage has an image for each way the path crosses its tile, drawn upright rather than turned: its poles stand
// beside the path (see scripts/generate-crow-cage.py). The images are one cell wide and centered on the cell. `cage`
// is where the middle of the cage is drawn, in grid units from the cell center (image pixels from the script's
// output): a caught unit is drawn there.
const CROW_CAGE_IMAGE = { width: 128, height: 160 };
const crowCagePixels = (x: number, y: number) => ({
	x: (STANDARD_CELL_SIZE * x) / CROW_CAGE_IMAGE.width,
	y: (STANDARD_CELL_SIZE * y) / CROW_CAGE_IMAGE.width,
});
export type CrowCageImage = { image: HTMLImageElement; cage: { x: number; y: number } };
export const CrowCageResources = {
	size: {
		width: STANDARD_CELL_SIZE,
		height: (STANDARD_CELL_SIZE * CROW_CAGE_IMAGE.height) / CROW_CAGE_IMAGE.width,
	},
	vertical: { image: createImage("/resources/path/crow-cage-vertical.png"), cage: crowCagePixels(0, 19) },
	// Paths running left and right, and turns joining up and right, or down and left
	turnRising: { image: createImage("/resources/path/crow-cage-turn-rising.png"), cage: crowCagePixels(2, 26) },
	// Turns joining up and left, or down and right
	turnFalling: { image: createImage("/resources/path/crow-cage-turn-falling.png"), cage: crowCagePixels(-2, 26) },
};
