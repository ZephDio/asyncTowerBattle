import { Derive } from "@ddd-ts/traits";
import { TGridDrawable } from "../../../shared/traits/render/grid-renderable";
import { TGrid } from "../tgrid";
import { Cell, ScreenPosition } from "../../../shared/position";
import { SynergyEffectHud } from "../grid-effects/synergy-effect";
import { HoverEffect } from "../grid-effects/hover-effect";
import { AnyRecruit } from "../../../shared/traits/engine/recruit";
import { TRenderable } from "../../../shared/traits/render/renderable";
import { ArmyGrid } from "../grid";

// Where the reserve grid opens: over the right of the army grid and the left of the shop, above the reserve tab.
export const RESERVE_POSITION = new ScreenPosition({ x: 58.5, y: 22.2 });

export class Inventory extends Derive(TRenderable, TGrid, TGridDrawable) {
	tiles: Map<string, AnyRecruit> = new Map();
	hoverEffect: HoverEffect[] = [];
	synergiesEffects: SynergyEffectHud[] = [];
	// Smaller cells than the standard size so the six rows fit between the bottom of the screen and the descriptor
	constructor(
		screenPosition: ScreenPosition = RESERVE_POSITION,
		width: number = 5,
		height: number = 6,
		cellSize: number = 4.3,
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
			// A large piece held at the edge covers cells off the grid: they get no hover effect.
			for (const cell of cells) {
				if (cell.x < 0 || cell.y < 0 || cell.x >= this.width || cell.y >= this.height) continue;
				this.hoverEffect.push(new HoverEffect(cell, this));
			}
		}
	}

	getRecruits() {
		return [...this.tiles.values()];
	}
}
