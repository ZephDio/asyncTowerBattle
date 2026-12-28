import { armyGridSize } from "../grid/grid-sizes";
import { PathFactory } from "../path/army/path-fixtures";
import { RETAIL_SLOTS } from "../shop/retail/retail";
import { TutorialCell, TutorialScript } from "./tutorial-script";

const key = ([x, y]: TutorialCell) => `${x},${y}`;

// The start path (`PathFactory.default`, drawn for the 8x6 grid of round 1) where it stands in the grid of `round`: a
// taller grid grows at the top, which pushes the pieces up, and a wider one adds path tiles on the top row.
const pathCellsOf = (round: number) => {
	const base = armyGridSize(1);
	const size = armyGridSize(round);
	const cells = new Set(PathFactory.default.map((tile) => key([tile.cell.x, tile.cell.y + size.height - base.height])));
	for (let x = base.width; x < size.width; x++) cells.add(key([x, size.height - 1]));
	return cells;
};

// The board a run starts on, which a script is checked against: the grid size of each round and the cells of the start
// path in it. The tutorial starts on the fixed path around the grid.
export type StartBoard = {
	gridSize(round: number): { width: number; height: number };
	pathCells(round: number): Set<string>;
};

export const fixedStartBoard: StartBoard = { gridSize: armyGridSize, pathCells: pathCellsOf };

// Every mistake of a script, as readable lines: an empty list is a valid script. A round's board is the grid of that
// round with the start path in it.
export const scriptProblems = (script: TutorialScript, board: StartBoard = fixedStartBoard): string[] => {
	const problems: string[] = [];
	const cell = (where: string, value: TutorialCell, round = 1) => {
		const size = board.gridSize(round);
		const [x, y] = value;
		if (x < 0 || y < 0 || x >= size.width || y >= size.height)
			problems.push(`${where}: cell (${x}, ${y}) is outside the ${size.width}x${size.height} grid of round ${round}`);
	};
	const slot = (where: string, value: number) => {
		if (!Number.isInteger(value) || value < 0 || value >= RETAIL_SLOTS.length)
			problems.push(`${where}: offer slot ${value} does not exist (0 to ${RETAIL_SLOTS.length - 1})`);
	};

	if (script.rounds.length === 0) problems.push("the script has no round");
	if (script.steps.length === 0) problems.push("the script has no step");
	script.rounds.forEach((round, index) => {
		const where = `round ${index + 1}`;
		if (round.offers.length !== RETAIL_SLOTS.length)
			problems.push(`${where}: ${round.offers.length} offers, the shop has ${RETAIL_SLOTS.length} slots`);
		if (round.gold < 0) problems.push(`${where}: negative gold`);
		round.refreshes?.forEach((offers, press) => {
			if (offers.length !== RETAIL_SLOTS.length)
				problems.push(
					`${where} refresh ${press + 1}: ${offers.length} offers, the shop has ${RETAIL_SLOTS.length} slots`,
				);
		});
		const used = new Set<string>();
		const pathCells = board.pathCells(index + 1);
		for (const [what, cells] of [
			["tree", round.trees],
			["rock", round.rocks],
		] as const) {
			for (const value of cells) {
				cell(`${where} ${what}`, value, index + 1);
				if (pathCells.has(key(value)))
					problems.push(`${where} ${what}: (${value[0]}, ${value[1]}) is on the start path`);
				if (used.has(key(value))) problems.push(`${where} ${what}: (${value[0]}, ${value[1]}) is already taken`);
				used.add(key(value));
			}
		}
	});

	const ids = new Set<string>();
	const bought = (round: TutorialScript["rounds"][number], value: number) =>
		[round.offers, ...(round.refreshes ?? [])].some((offers) => offers[value] != null);
	script.steps.forEach((step, index) => {
		const where = `step ${index + 1} "${step.id}"`;
		if (ids.has(step.id)) problems.push(`${where}: duplicate step id`);
		ids.add(step.id);
		if (step.message.trim() === "") problems.push(`${where}: empty message`);
		const round = step.round ?? 1;
		if (step.round !== undefined && (step.round < 1 || step.round > script.rounds.length))
			problems.push(`${where}: round ${step.round} is not in the script`);
		step.highlight?.cells?.forEach((value) => cell(`${where} highlight`, value, round));
		step.highlight?.offers?.forEach((value) => slot(`${where} highlight`, value));
		if (step.allow?.drop !== "any") step.allow?.drop?.forEach((value) => cell(`${where} drop`, value, round));
		step.allow?.buy?.forEach((value) => {
			slot(`${where} buy`, value);
			if (!script.rounds.some((round) => bought(round, value)))
				problems.push(`${where} buy: no round offers slot ${value}`);
		});
		const until = step.until;
		if (until.type === "bought") slot(`${where} until`, until.slot);
		if (until.type === "boughtAll") until.slots.forEach((value) => slot(`${where} until`, value));
		if (until.type === "placed") cell(`${where} until`, until.cell, round);
		if (until.type === "synergyOn") cell(`${where} until`, until.placed, round);
	});
	const interruptIds = new Set<string>();
	for (const interrupt of script.interrupts ?? []) {
		const where = `interrupt "${interrupt.id}"`;
		if (interruptIds.has(interrupt.id)) problems.push(`${where}: duplicate interrupt id`);
		interruptIds.add(interrupt.id);
		if (interrupt.message.trim() === "") problems.push(`${where}: empty message`);
		if (interrupt.round < 1 || interrupt.round > script.rounds.length)
			problems.push(`${where}: round ${interrupt.round} is not in the script`);
	}
	return problems;
};

export const validateScript = (script: TutorialScript, board: StartBoard = fixedStartBoard) => {
	const problems = scriptProblems(script, board);
	if (problems.length > 0) throw new Error(`Invalid tutorial "${script.name}":\n- ${problems.join("\n- ")}`);
};
