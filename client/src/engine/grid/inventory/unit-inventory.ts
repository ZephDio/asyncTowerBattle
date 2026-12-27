import { Derive } from "@ddd-ts/traits";
import { TGridDrawable } from "../../../shared/traits/render/grid-renderable";
import { TGrid } from "../tgrid";
import { Cell, ScreenPosition } from "../../../shared/position";
import { SynergyEffectHud } from "../grid-effects/synergy-effect";
import { HoverEffect } from "../grid-effects/hover-effect";
import { AnyRecruit } from "../../../shared/traits/engine/recruit";
import { TRenderable } from "../../../shared/traits/render/renderable";
import { ArmyGrid } from "../grid";

// The reserve is not shown for now, and neither is the science ribbon that hangs beside it: it rests off the screen
// until the new layout gives it a place.
const RESERVE_POSITION = new ScreenPosition({ x: 200, y: 20 });

export class Inventory extends Derive(TRenderable, TGrid, TGridDrawable) {
	tiles: Map<string, AnyRecruit> = new Map();
	hoverEffect: HoverEffect[] = [];
	synergiesEffects: SynergyEffectHud[] = [];
	// Smaller cells than the standard size so the six rows fit between the bottom of the screen and the descriptor
	constructor(
		screenPosition: ScreenPosition = RESERVE_POSITION,
		width: number = 5,
		height: number = 6,
		cellSize: number = 4.1,
	) {
		super({ cellSize, height, width, position: screenPosition });
	}

	getNextValidPosition(recruit: AnyRecruit, isTaken = (cell: Cell) => this.getElement(cell) !== undefined) {
		const cells = recruit.gridShape.getVectorialCells();
		for (let y = 0; y < this.height; y++) {
			for (let x = 0; x < this.width; x++) {
				const cell = new Cell({ x, y });
				let valid = true;
				for (const cellOffset of cells) {
					const cellInShape = cell.add(cellOffset);
					if (cellInShape.x >= this.width || cellInShape.y >= this.height) {
						valid = false;
						break;
					}
					if (cellInShape.x < 0 || cellInShape.y < 0) {
						valid = false;
						break;
					}
					if (isTaken(cellInShape)) {
						valid = false;
						break;
					}
				}
				if (valid) {
					return cell;
				}
			}
		}
		return undefined;
	}
	hasRoomFor(recruit: AnyRecruit) {
		return this.getNextValidPosition(recruit) !== undefined;
	}

	// Whether the recruits all fit at once, after the freed elements leave the inventory and the taken cells fill.
	hasRoomForAll(recruits: AnyRecruit[], freed: AnyRecruit[] = [], taken: Cell[] = []) {
		const occupied = new Set<string>();
		this.tiles.forEach((element, key) => {
			if (!freed.includes(element)) occupied.add(key);
		});
		taken.forEach((cell) => occupied.add(ArmyGrid.posToString(cell)));
		for (const recruit of recruits) {
			const freeCell = this.getNextValidPosition(recruit, (cell) => occupied.has(ArmyGrid.posToString(cell)));
			if (!freeCell) return false;
			recruit.gridShape
				.getVectorialCells()
				.forEach((offset) => occupied.add(ArmyGrid.posToString(freeCell.add(offset))));
		}
		return true;
	}

	add(recruit: AnyRecruit) {
		const freeCell = this.getNextValidPosition(recruit);
		if (!freeCell) throw new Error("No free cell in inventory");
		recruit.cell = freeCell.clone();
		this.setElement(recruit);
	}

	setOveredTile(cells: Cell[] | null) {
		this.hoverEffect = [];
		this.hovered = [];
		if (cells && cells.length > 0) {
			for (const cell of cells) {
				this.hoverEffect.push(new HoverEffect(cell, this));
			}
		}
	}

	getRecruits() {
		return [...this.tiles.values()];
	}
}
