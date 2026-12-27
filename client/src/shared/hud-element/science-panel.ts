import { Derive, ImplementsTrait } from "@ddd-ts/traits";
import { Army } from "../../engine/army/army";
import { ScienceGrid } from "../../engine/grid/science-grid";
import { blueprintsRequiring, crossedBlueprintsRequiring } from "../../engine/shop/retail/retail-filler";
import { Cell, GridPosition, ScreenPosition } from "../position";
import { Science, requiredSciencesOf } from "../traits/engine/science";
import { TDrawable } from "../traits/render/drawable";
import { DrawPriority } from "../traits/render/image-drawable";
import { TRenderable } from "../traits/render/renderable";
import { HudElementResources } from "../../renderer/resources/hud-element.resources";
import { IconResources } from "../../renderer/resources/icons.resources";
import { HudTooltip } from "./battle/army-resume/hud-tooltip";

export const SCIENCE_NAMES: Record<Science, string> = {
	[Science.Elf]: "Elf",
	[Science.Dwarf]: "Dwarf",
	[Science.Witchcraft]: "Witchcraft",
	[Science.Trap]: "Trap",
	[Science.Plague]: "Plague",
};

// Screen units. The scroll covers the army grid and the START button, and leaves the army banner with its seals visible,
// to open another science, and the top right corner free for the descriptor of a piece.
const CENTER = new ScreenPosition({ x: 44.5, y: 28.1 });
const SIZE = { width: 61, height: 50.7 };
// The pieces stand on an invisible grid under the title, every GAP cells so their pattern and target cells show.
const GRID = { width: 13, height: 9, cellSize: 3.8, center: new ScreenPosition({ x: 44.5, y: 23.35 }) };
const GAP = 4;
const PER_ROW = 3;
const INK = "#161c2e";
// The crossed science area under the pieces: one framed package for each combination of sciences, on the grid's bottom
// row. The frame wraps its pieces, so it is as wide as they are many, and the seals of the other sciences the pieces
// need sit on its top left corner.
const CROSSED_ROW = 0;
const CROSSED_STEP = 3;
// How far, in cells, the frame stands from the outer pieces' centers, and the free cells left between two frames.
const FRAME_PAD = 1.1;
const FRAME_GAP = 3 - 2 * FRAME_PAD + 0.6;
const SEAL_SIZE = 3.4;
// The big badge left of the title, and the gap between them, in screen units.
const BADGE_SIZE = 5.25;
const BADGE_GAP = 1.2;
// Screen units the grid rises when the scroll has a crossed area.
const BOTTOM_MARGIN = 2.5;
const FRAME_BROWN = "#7a4a24";
const FRAME_LIGHT = "#c28a4a";
const FRAME_STUD = "#e8c25a";

// A science's scroll, opened from its seal on the ribbon: every piece it unlocks in the shop,
// laid on an invisible grid where hovering a piece describes it and shows its pattern and target cells.
// A frame around a crossed group, in screen units: its center and half sizes, and the seals on its top left corner.
type CrossedFrame = { center: ScreenPosition; halfWidth: number; halfHeight: number; seals: Science[] };

export class SciencePanel extends Derive(TRenderable, TDrawable) {
	drawPriority = DrawPriority.Menu;
	position = CENTER;
	readonly grid: ScienceGrid;
	// The seals of the other sciences each crossed group needs, with the screen position to draw them at.
	private crossedFrames: CrossedFrame[] = [];
	private sealHover: { science: Science; center: ScreenPosition } | null = null;

	constructor(
		readonly science: Science,
		private army: Army,
	) {
		super({});
		const blueprints = blueprintsRequiring(science);
		const crossed = crossedBlueprintsRequiring(science);
		// With crossed packages the whole grid stands a little higher, so the frames keep a margin above the scroll's
		// bottom roll.
		const center = GRID.center.clone();
		if (crossed.length > 0) center.y += BOTTOM_MARGIN;
		this.grid = new ScienceGrid(GRID.width, GRID.height, center, GRID.cellSize);
		const rows = Math.ceil(blueprints.length / PER_ROW);
		// The pieces rise one cell when a crossed area takes the bottom of the scroll.
		const lift = crossed.length > 0 ? 1 : 0;
		blueprints.forEach((blueprint, index) => {
			const row = Math.floor(index / PER_ROW);
			const inRow = Math.min(PER_ROW, blueprints.length - row * PER_ROW);
			const cell = new Cell({
				x: Math.floor(GRID.width / 2) + Math.round((index % PER_ROW) - (inRow - 1) / 2) * GAP,
				y: Math.floor(GRID.height / 2) + lift + Math.round((rows - 1) / 2 - row) * GAP,
			});
			this.grid.setElement(blueprint.toRecruit(cell));
		});
		this.layCrossed(crossed);
	}

	// Groups the crossed pieces by the other sciences they need, each group a seal for each of those sciences over
	// its pieces, the groups side by side from the left.
	private layCrossed(crossed: ReturnType<typeof crossedBlueprintsRequiring>) {
		const groups = new Map<string, { others: Science[]; blueprints: typeof crossed }>();
		for (const blueprint of crossed) {
			const others = requiredSciencesOf(blueprint).filter((required) => required !== this.science);
			const key = others.join();
			const group = groups.get(key) ?? { others, blueprints: [] };
			group.blueprints.push(blueprint);
			groups.set(key, group);
		}
		let x = 1;
		for (const { others, blueprints } of groups.values()) {
			blueprints.forEach((blueprint, index) => {
				this.grid.setElement(blueprint.toRecruit(new Cell({ x: x + index * CROSSED_STEP, y: CROSSED_ROW })));
			});
			const span = (blueprints.length - 1) * CROSSED_STEP;
			const first = this.grid.gridToScreenPosition(this.grid.cellToGrid(new Cell({ x, y: CROSSED_ROW })));
			this.crossedFrames.push({
				center: new ScreenPosition({ x: first.x + (span * GRID.cellSize) / 2, y: first.y }),
				halfWidth: ((span + 2 * FRAME_PAD) * GRID.cellSize) / 2,
				halfHeight: FRAME_PAD * GRID.cellSize,
				seals: others,
			});
			x += span + Math.ceil(2 * FRAME_PAD + FRAME_GAP);
		}
	}

	contains(point: ScreenPosition) {
		return Math.abs(point.x - CENTER.x) <= SIZE.width / 2 && Math.abs(point.y - CENTER.y) <= SIZE.height / 2;
	}

	// The piece under `point`, if any.
	elementAt(point: ScreenPosition) {
		const cell = this.grid.gridPositionToCell(this.grid.screenToGridPosition(point));
		return cell ? this.grid.getElement(cell) : undefined;
	}

	// The center, in screen units, of the seal at `index` on a frame's top left corner, as drawn.
	private sealCenter(frame: CrossedFrame, index: number) {
		return new ScreenPosition({
			x: frame.center.x - frame.halfWidth - SEAL_SIZE * 0.35 + index * SEAL_SIZE * 0.8 + SEAL_SIZE / 2,
			y: frame.center.y + frame.halfHeight + SEAL_SIZE * 0.35 - SEAL_SIZE / 2,
		});
	}

	// Points at the seal of another science under `point`, if any: its name then shows in a small tooltip.
	hoverSeal(point: ScreenPosition) {
		this.sealHover = null;
		for (const frame of this.crossedFrames) {
			frame.seals.forEach((science, index) => {
				const center = this.sealCenter(frame, index);
				if (Math.abs(point.x - center.x) <= SEAL_SIZE / 2 && Math.abs(point.y - center.y) <= SEAL_SIZE / 2) {
					this.sealHover = { science, center };
				}
			});
		}
	}

	get tooltip(): HudTooltip | null {
		if (!this.sealHover) return null;
		const { science, center } = this.sealHover;
		return new HudTooltip(center, SEAL_SIZE / 2, "right", () => [`${SCIENCE_NAMES[science]} science`]);
	}

	clearHover() {
		this.sealHover = null;
		this.grid.clearSynergiesTiles();
		this.grid.setOveredTile(null);
	}

	draw(context: CanvasRenderingContext2D): void {
		const unit = this.getCanvasSize(context, 1, 1).width;
		const p = Math.max(2, Math.round(unit * 0.16));
		const columns = Math.round((SIZE.width * unit) / p);
		const rows = Math.round((SIZE.height * unit) / p);
		const center = this.getCanvasPosition(context, CENTER);
		const left = Math.round(center.x - (columns * p) / 2);
		const top = Math.round(center.y - (rows * p) / 2);
		context.save();
		context.globalAlpha = 1;
		HudTooltip.drawScroll(context, left, top, columns, rows, p);
		context.fillStyle = INK;
		context.textAlign = "center";
		context.textBaseline = "middle";
		context.font = `${3 * unit}px title`;
		const title = `${SCIENCE_NAMES[this.science]} science`;
		context.fillText(title, center.x, top + 6 * unit);
		// The science's badge, big, on the title's left.
		const badge = BADGE_SIZE * unit;
		const titleLeft = center.x - context.measureText(title).width / 2;
		context.imageSmoothingEnabled = false;
		context.drawImage(
			IconResources.scienceStamps[this.science].image,
			Math.round(titleLeft - BADGE_GAP * unit - badge),
			Math.round(top + 6 * unit - badge / 2),
			badge,
			badge,
		);
		context.font = `${1.6 * unit}px text`;
		context.fillText("You now have access via the shop to:", center.x, top + 9.5 * unit);
		if (this.grid.getElements().length === 0) {
			context.fillText("It unlocks nothing yet", center.x, center.y + 2 * unit);
		}
		context.imageSmoothingEnabled = false;
		this.crossedFrames.forEach((frame) => this.drawFrame(context, frame, unit, p));
		context.restore();
		// The hover effect leaves the context translucent, which the descriptor drawn after the scroll must not inherit.
		context.save();
		this.drawGrid(context);
		context.restore();
	}

	// A package's frame: a wooden band between ink lines over a faint tint, studs on three corners and the seals of the
	// other sciences it needs on the fourth, the top left one, overlapping the band.
	private drawFrame(context: CanvasRenderingContext2D, frame: CrossedFrame, unit: number, p: number) {
		const center = this.getCanvasPosition(context, frame.center);
		const width = Math.round((frame.halfWidth * 2 * unit) / p) * p;
		const height = Math.round((frame.halfHeight * 2 * unit) / p) * p;
		const left = Math.round(center.x - width / 2);
		const top = Math.round(center.y - height / 2);
		const ring = (inset: number, thickness: number, color: string) => {
			context.fillStyle = color;
			const x = left + inset * p;
			const y = top + inset * p;
			const w = width - 2 * inset * p;
			const h = height - 2 * inset * p;
			context.fillRect(x, y, w, thickness * p);
			context.fillRect(x, y + h - thickness * p, w, thickness * p);
			context.fillRect(x, y, thickness * p, h);
			context.fillRect(x + w - thickness * p, y, thickness * p, h);
		};
		context.fillStyle = "rgba(22, 28, 46, 0.07)";
		context.fillRect(left, top, width, height);
		ring(0, 1, INK);
		ring(1, 2, FRAME_BROWN);
		ring(1, 1, FRAME_LIGHT);
		ring(3, 1, INK);
		context.fillStyle = FRAME_STUD;
		for (const [x, y] of [
			[width - 3 * p, 0],
			[0, height - 3 * p],
			[width - 3 * p, height - 3 * p],
		] as const) {
			context.fillRect(left + x, top + y, 3 * p, 3 * p);
			context.fillStyle = INK;
			context.strokeStyle = INK;
			context.strokeRect(left + x + p / 2, top + y + p / 2, 2 * p, 2 * p);
			context.fillStyle = FRAME_STUD;
		}
		const seal = SEAL_SIZE * unit;
		// A green halo behind the seals of the sciences the army holds, a red one behind those it lacks.
		const held = this.army.sciences;
		frame.seals.forEach((science, index) => {
			const x = Math.round(left - seal * 0.35 + index * seal * 0.8);
			const y = Math.round(top - seal * 0.35);
			// The pixel ring of the ribbon's pinned seal, 20 art pixels around the 16 pixel stamp.
			const ring = seal * (20 / 16);
			const { haloHeld, haloMissing } = HudElementResources.scienceRibbon;
			const halo = held.has(science) ? haloHeld : haloMissing;
			const ringLeft = Math.round(x + seal / 2 - ring / 2);
			const ringTop = Math.round(y + seal / 2 - ring / 2);
			context.drawImage(halo.image, ringLeft, ringTop, ring, ring);
			context.drawImage(IconResources.scienceStamps[science].image, x, y, seal, seal);
		});
	}

	// The pieces and their hover effects, ordered as the renderer orders a grid's drawables.
	private drawGrid(context: CanvasRenderingContext2D) {
		const height = (drawable: ImplementsTrait<typeof TRenderable>) => {
			const position = drawable.position;
			return position instanceof Cell ? this.grid.cellToGrid(position).y : (position as GridPosition).y;
		};
		this.grid
			.getDrawables()
			.sort((a, b) => height(b) - height(a))
			.sort((a, b) => a.drawPriority - b.drawPriority)
			.forEach((drawable) => drawable.render(context, this.grid));
	}
}
