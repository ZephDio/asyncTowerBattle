import { Cell } from "../../../shared/position";
import { runRandom } from "../../../shared/run-random";
import { BasicPathTile } from "../../tile/recruit/implementation/basic-tile";
import { PathFactory } from "./path-fixtures";

// The start path has as many tiles as the fixed one, so the first rounds are as long as ever, only shaped differently.
export const START_PATH_LENGTH = 18;
export const START_PATH_SIZE = { width: 8, height: 6 };

const STEPS = [
	{ x: 1, y: 0 },
	{ x: -1, y: 0 },
	{ x: 0, y: 1 },
	{ x: 0, y: -1 },
];

const shuffled = <T>(items: T[], random: () => number) => {
	const result = [...items];
	for (let i = result.length - 1; i > 0; i--) {
		const j = Math.floor(random() * (i + 1));
		[result[i], result[j]] = [result[j]!, result[i]!];
	}
	return result;
};

// A random walk of exactly `length` cells from the door (width-1, height-1) to the castle end (0, height-1), as a list
// of {x, y}. No cell is used twice and no cell touches the walk but through its previous and next cells, so every tile
// keeps exactly two neighbors and the path never links with itself by accident (docs/path.md).
export const startPathCells = (runSeed: number, length = START_PATH_LENGTH, size = START_PATH_SIZE) => {
	const random = runRandom(runSeed, "start-path");
	const { width, height } = size;
	const door = { x: width - 1, y: height - 1 };
	const end = { x: 0, y: height - 1 };
	const key = (x: number, y: number) => y * width + x;
	const used = new Set<number>([key(door.x, door.y)]);
	const walk = [door];
	let budget = 200_000;

	const touching = (x: number, y: number, from: { x: number; y: number }) =>
		STEPS.some((step) => {
			const nx = x + step.x;
			const ny = y + step.y;
			return used.has(key(nx, ny)) && !(nx === from.x && ny === from.y);
		});

	const extend = (): boolean => {
		const last = walk[walk.length - 1]!;
		if (walk.length === length) return last.x === end.x && last.y === end.y;
		if (budget-- <= 0) return false;
		const remaining = length - walk.length;
		for (const step of shuffled(STEPS, random)) {
			const x = last.x + step.x;
			const y = last.y + step.y;
			if (x < 0 || y < 0 || x >= width || y >= height || used.has(key(x, y))) continue;
			const isEnd = x === end.x && y === end.y;
			if (isEnd !== (remaining === 1)) continue;
			if (Math.abs(x - end.x) + Math.abs(y - end.y) > remaining - 1) continue;
			if (touching(x, y, last)) continue;
			used.add(key(x, y));
			walk.push({ x, y });
			if (extend()) return true;
			walk.pop();
			used.delete(key(x, y));
		}
		return false;
	};

	return extend() ? walk : undefined;
};

// The tiles of the start path of a run, drawn from its seed. Falls back on the fixed path if no walk fits.
export const startPathTiles = (runSeed: number) => {
	const cells = startPathCells(runSeed);
	if (!cells) return PathFactory.default;
	// the walk goes from the door to the castle, the tiles are listed from the castle side
	return cells.reverse().map((cell) => new BasicPathTile(new Cell(cell)));
};
