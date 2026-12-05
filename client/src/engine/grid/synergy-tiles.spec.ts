// Loaded first: the piece modules run into the engine's grid <-> render traits import cycle otherwise.
import "../match-maker/board-serializer";
import { Cell } from "../../shared/position";
import { BoardOrientation } from "../../shared/traits/engine/core/board-orientation";
import { MortarBlueprint } from "../constructs/tower/blueprint/implementation/mortar-blueprint";
import { Rock } from "../environment/rock";
import { ArmyGrid } from "./grid";

const at = (x: number, y: number) => new Cell({ x, y });

// The Mortar's stars, from a Mortar anchored on (2, 2): (2, 3), (3, 3), (1, 2) and (4, 2).
const lit = (grid: ArmyGrid, onEmptyCells: boolean) => {
	const { patternEffect } = new MortarBlueprint({});
	grid.setSynergiesTiles(
		at(2, 2),
		patternEffect.getRelativeCells(BoardOrientation.Normal),
		patternEffect.patternCondition,
		onEmptyCells,
	);
	return grid.synergiesEffects.map(({ cell, isActivated }) => `${cell.x},${cell.y}:${isActivated}`);
};

describe("ArmyGrid.setSynergiesTiles on empty cells", () => {
	it("lights the stars on empty cells of the grid when the pattern counts them", () => {
		expect(lit(new ArmyGrid(), true)).toEqual(["2,3:true", "3,3:true", "1,2:true", "4,2:true"]);
	});

	it("leaves a star grey when something is on its cell", () => {
		const grid = new ArmyGrid();
		grid.setElement(new Rock(at(3, 3)));

		expect(lit(grid, true)).toEqual(["2,3:true", "3,3:false", "1,2:true", "4,2:true"]);
	});

	it("leaves a star grey out of the grid, even when it is empty", () => {
		const { patternEffect } = new MortarBlueprint({});
		const grid = new ArmyGrid();

		grid.setSynergiesTiles(
			at(0, 0),
			patternEffect.getRelativeCells(BoardOrientation.Normal),
			patternEffect.patternCondition,
			true,
		);

		expect(grid.synergiesEffects.map(({ cell, isActivated }) => `${cell.x},${cell.y}:${isActivated}`)).toEqual([
			"0,1:true",
			"1,1:true",
			"-1,0:false",
			"2,0:true",
		]);
	});

	it("leaves empty stars grey for a pattern that doesn't count them", () => {
		expect(lit(new ArmyGrid(), false)).toEqual(["2,3:false", "3,3:false", "1,2:false", "4,2:false"]);
	});
});
