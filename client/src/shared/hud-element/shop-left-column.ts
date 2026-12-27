import { ArmyGrid, armyGridCenter } from "../../engine/grid/grid";

export const OUTLINE = "#1d1d1c";
export const TEXT = "#fff4dc";

// How far the ArmyHud hangs below the grid's top edge, to clear the tree, which overhangs the grid's top left corner.
export const TOP_DROP = 3.9;
// The room kept between the panel and the screen's left and bottom edges and the grid.
const COLUMN_MARGIN = 1.5;

// The area the ArmyHud fills: from the screen's left and bottom edges to the grid's resting left edge and just under
// the tree. The grid's left edge never moves (see armyGridCenter), so the area is the same every round. The room left
// to the screen's left and bottom edges and to the grid is the grid's own room under it.
export const columnLayout = (grid: ArmyGrid) => {
	const rest = armyGridCenter(grid);
	const right = rest.x - (grid.width * grid.cellSize) / 2 - COLUMN_MARGIN;
	const top = rest.y + (grid.height * grid.cellSize) / 2 - TOP_DROP;
	return { left: COLUMN_MARGIN, right, top, bottom: COLUMN_MARGIN };
};
