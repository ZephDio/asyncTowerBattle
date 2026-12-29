import { GridPosition } from "../../../position";
import { STANDARD_CELL_SIZE } from "../../../../engine/grid/grid-scale";
import { GridShape } from "../../engine/core/grid-element";
import { BoardOrientation } from "../../engine/core/board-orientation";

// Where the cast circle sits, from the center of a piece: the top edge of a single cell, as on the towers.
export const TOWER_CASTER_HUD_OFFSET = { x: 0, y: 2.5 };

const extent = (shape: GridShape, orientation: BoardOrientation) => {
	const cells = shape.getVectorialCells(orientation);
	const xs = cells.map((cell) => cell.x);
	const ys = cells.map((cell) => cell.y);
	return {
		halfWidth: ((Math.max(...xs) - Math.min(...xs) + 1) * STANDARD_CELL_SIZE) / 2,
		halfHeight: ((Math.max(...ys) - Math.min(...ys) + 1) * STANDARD_CELL_SIZE) / 2,
	};
};

// The circle centered on the top edge of the piece's footprint (a multi-cell piece is taller than a tower).
export const topCenterHud = (shape: GridShape, orientation: BoardOrientation) =>
	new GridPosition({ x: 0, y: extent(shape, orientation).halfHeight + 0.05 });

// The circle on the top right corner of the footprint, beside what is drawn above the piece's center.
export const topRightHud = (shape: GridShape, orientation: BoardOrientation) => {
	const { halfWidth, halfHeight } = extent(shape, orientation);
	return new GridPosition({ x: halfWidth, y: halfHeight + 0.05 });
};
