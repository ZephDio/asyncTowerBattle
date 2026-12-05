import { ImplementsTrait } from "@ddd-ts/traits";
import { GridElement } from "../../shared/traits/engine/core/grid-element";
import { Cell } from "../../shared/position";
import { BoardOrientation, orientCell } from "../../shared/traits/engine/core/board-orientation";

export class PatternEffect {
	constructor(
		public relativeCells: Cell[],
		public patternCondition: (gridElement: ImplementsTrait<typeof GridElement> | undefined) => boolean,
		// Whether the condition is also asked about a star on an empty cell of the grid, which it is not by default:
		// most conditions look for a piece, so an empty cell never lights up.
		public onEmptyCells = false,
	) {}

	getRelativeCells(orientation: BoardOrientation) {
		return this.relativeCells.map((cell) => orientCell(cell, orientation));
	}
}
