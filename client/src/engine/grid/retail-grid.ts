import { Derive } from "@ddd-ts/traits";
import { TGridDrawable } from "../../shared/traits/render/grid-renderable";
import { STANDARD_CELL_SIZE, TGrid } from "./tgrid";
import { HoverEffect } from "./grid-effects/hover-effect";
import { SynergyEffectHud } from "./grid-effects/synergy-effect";
import { Cell, GridPosition, ScreenPosition } from "../../shared/position";
import { Buyable } from "../shop/retail/buyable";
import { TRenderable } from "../../shared/traits/render/renderable";
import { ArmyGrid } from "./grid";
import { drawFence } from "../../shared/traits/render/fence";
import { Plot, drawConstructionSites } from "../../shared/traits/render/construction-site";

// Cells trimmed off the grid's sides to get the fenced field (negative: the field reaches past the grid). It fills the
// space between the shop sign and the start button, above the army grid; the bottom row's prices stand clear of the
// front fence and a two-cell-tall offer in the top row clear of the back fence.
// Cells the offers stand above the middle of their area, as the price sign hangs under them.
const ROW_LIFT = 0.15;
const FIELD_TRIM = { left: 0.06, right: 0.06, top: -0.15, bottom: -0.3 };
// The price sign of each offer, in cells around its slot's center (x right, y down): what a building site must not
// spread over.
const SIGN = { halfWidth: 0.55, top: 0.58, bottom: 1.15 };
// Art pixels per cell of the fence and the building sites, as on the grass.
const ART_PIXELS_PER_CELL = 48;
// The most room an offer takes around its slot's center, in cells, so it stays clear of the other slots, their price
// signs and the fence. An offer whose footprint is bigger is drawn smaller, with its site, to fit SHRUNK_BOX: a little
// less, so two shrunk neighbors keep some grass between them.
const OFFER_BOX = { width: 3, height: 2 };
const SHRUNK_BOX = { width: 3.2, height: 2.55 };

// The bounding box of a footprint, in cells.
function extent(cells: Cell[]) {
	const xs = cells.map((cell) => cell.x);
	const ys = cells.map((cell) => cell.y);
	return { columns: Math.max(...xs) - Math.min(...xs) + 1, rows: Math.max(...ys) - Math.min(...ys) + 1 };
}

// How much an offer with this footprint is shrunk to fit its slot: 1 when it already fits.
export function offerScale(cells: Cell[]) {
	const { columns, rows } = extent(cells);
	if (columns <= OFFER_BOX.width && rows <= OFFER_BOX.height) return 1;
	return Math.min(SHRUNK_BOX.width / columns, SHRUNK_BOX.height / rows);
}

type Site = { cells: Cell[]; scale: number };

export class RetailGrid extends Derive(TRenderable, TGrid, TGridDrawable) {
	override hoverEffect: HoverEffect[] | null;
	tiles: Map<string, Buyable> = new Map();
	synergiesEffects: SynergyEffectHud[] = [];

	constructor(
		// The cells where the shop lays its offers: each one keeps its building site, even once sold.
		public slots: Cell[],
		screenPosition = new ScreenPosition({ x: 81.8, y: 22.7 }),
		width: number = 7,
		height: number = 8,
		cellSize: number = 4.7,
	) {
		super({ width, height, cellSize, position: screenPosition });
	}

	// The footprint of the offer laid on each slot and its scale, kept while it is held and once it is sold, until the
	// next draw.
	private sites = new Map<string, Site>();

	// The slots are laid out evenly over the field: it is cut into as many equal areas as there are columns and rows of
	// slots, and each offer, sign and site is centered in the area of its slot. Every offer is placed from here.
	override cellToGrid(cell: Cell) {
		const columns = [...new Set(this.slots.map((slot) => slot.x))].sort((a, b) => a - b);
		const rows = [...new Set(this.slots.map((slot) => slot.y))].sort((a, b) => a - b);
		const column = Math.max(0, columns.indexOf(cell.x));
		const row = Math.max(0, rows.indexOf(cell.y));
		const fieldWidth = this.width - FIELD_TRIM.left - FIELD_TRIM.right;
		const fieldHeight = this.height - FIELD_TRIM.top - FIELD_TRIM.bottom;
		return new GridPosition({
			x: (FIELD_TRIM.left + ((column + 0.5) * fieldWidth) / columns.length) * STANDARD_CELL_SIZE,
			y: (FIELD_TRIM.bottom + ROW_LIFT + ((row + 0.5) * fieldHeight) / rows.length) * STANDARD_CELL_SIZE,
		});
	}

	// An offer takes only its slot's cell (a Buyable is one cell, whatever its piece's footprint) and is found by its
	// drawn box (offerAt). It is shrunk if its footprint is too big for its slot, and its site recorded.
	override setElement(buyable: Buyable) {
		const cells = buyable.entity.gridShape.getVectorialCells(buyable.entity.orientation);
		const scale = offerScale(cells);
		buyable.sizeScale = scale;
		super.setElement(buyable);
		this.sites.set(ArmyGrid.posToString(buyable.cell), { cells, scale });
	}

	// The offer drawn at this grid position: its footprint's box or its image, whichever is bigger, around where it is
	// drawn (the top row stands higher than its cells).
	offerAt(position: GridPosition): Buyable | undefined {
		for (const buyable of new Set(this.tiles.values())) {
			const { columns, rows } = extent(buyable.entity.gridShape.getVectorialCells(buyable.entity.orientation));
			const scale = buyable.sizeScale;
			const halfWidth = (Math.max(columns * STANDARD_CELL_SIZE, buyable.drawable.size.width) * scale) / 2;
			const halfHeight = (Math.max(rows * STANDARD_CELL_SIZE, buyable.drawable.size.height) * scale) / 2;
			const center = this.cellToGrid(buyable.cell);
			if (Math.abs(position.x - center.x) <= halfWidth && Math.abs(position.y - center.y) <= halfHeight) {
				return buyable;
			}
		}
		return undefined;
	}

	clearOffers() {
		this.tiles.clear();
		this.sites.clear();
	}

	getBuyables() {
		return [...this.tiles.values()];
	}

	// A building site on each slot, in the footprint of the offer laid there at the offer's scale, drawn like it
	// centered on its cell. A slot that got no offer has a one-cell site.
	plots(position: { x: number; y: number }, tileSize: number): Plot[] {
		return this.slots.map((slot) => {
			const { cells, scale } = this.sites.get(ArmyGrid.posToString(slot)) ?? {
				cells: [new Cell({ x: 0, y: 0 })],
				scale: 1,
			};
			const anchor = this.cellToGrid(slot);
			const center = {
				x: position.x + (anchor.x / STANDARD_CELL_SIZE) * tileSize,
				y: position.y - (anchor.y / STANDARD_CELL_SIZE) * tileSize,
			};
			const sign = this.sites.has(ArmyGrid.posToString(slot))
				? {
						left: center.x - SIGN.halfWidth * tileSize,
						right: center.x + SIGN.halfWidth * tileSize,
						top: center.y + SIGN.top * tileSize,
						bottom: center.y + SIGN.bottom * tileSize,
					}
				: undefined;
			return { cells, center, sign, scale };
		});
	}

	// A fenced field of grass, like the army grid's, with a building site under each offer.
	override render(context: CanvasRenderingContext2D): void {
		context.globalAlpha = 1;
		const position = this.getCanvasPosition(context, this.position);
		const tileSize = this.getCanvasSize(context, this.cellSize, this.cellSize).width;
		// The field is smaller than the grid: the padding shrinks, the cells (so the item spacing) stay.
		// The canvas position is the bottom left corner: the area goes up from it
		const left = position.x + FIELD_TRIM.left * tileSize;
		const top = position.y - (this.height - FIELD_TRIM.top) * tileSize;
		const width = (this.width - FIELD_TRIM.left - FIELD_TRIM.right) * tileSize;
		const height = (this.height - FIELD_TRIM.top - FIELD_TRIM.bottom) * tileSize;

		context.save();
		context.beginPath();
		context.rect(left, top, width, height);
		context.clip();
		context.fillStyle = "#6C6";
		context.fillRect(left, top, width, height);
		this.drawGrass(context, position, tileSize);
		drawConstructionSites(context, this.plots(position, tileSize), tileSize, {
			left,
			top,
			right: left + width,
			bottom: top + height,
		});
		context.restore();
		drawFence(context, left, top, width, height, tileSize / ART_PIXELS_PER_CELL);
	}
}
