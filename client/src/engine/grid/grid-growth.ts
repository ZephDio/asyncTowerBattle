import { ArmyGrid } from "./grid";

// A new row or column pops in this long, and the next one starts this long after it.
const POP_MS = 340;
const STAGGER_MS = 80;
// A growth whose slide never reached its end (so never started) gives up after this long, so the shop is not blocked.
const GIVE_UP_MS = 4000;

export type GridShape = { width: number; height: number; cellSize: number };

const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const easeOutBack = (t: number) => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2;

type Pass = (context: CanvasRenderingContext2D) => void;

// The army grid grows between two rounds: it has already got its new size and cells, but is drawn as it was, without
// its new rows and columns. It slides back to its place while zooming out to its new cell size, then the new columns
// and rows pop in one after the other with a flash. The old and the new grid share their top left corner, and the new
// rows are added at the bottom, the new columns at the right.
//
// The grid is drawn in several passes, each through its own window: one for the old cells, and one for each new row
// or column once it has started.
export class GridGrowth {
	private startedAt: number | null = null;
	private readonly createdAt = performance.now();
	private slide = 0;

	constructor(
		private readonly before: GridShape,
		private readonly grid: ArmyGrid,
	) {}

	// How far the grid is on its way back, 0 to 1, while it slides.
	setSlide(progress: number) {
		this.slide = Math.min(1, Math.max(0, progress));
	}

	// Called once the grid is back in its place: the new rows and columns start popping in.
	start(now = performance.now()) {
		this.slide = 1;
		this.startedAt = now;
	}

	// New columns from left to right, then the new rows from the top of the new rows down.
	private get strips() {
		const { before, grid } = this;
		const columns = Array.from({ length: Math.max(0, grid.width - before.width) }, (_, i) => ({
			kind: "column" as const,
			index: before.width + i,
		}));
		const rows = Array.from({ length: Math.max(0, grid.height - before.height) }, (_, i) => ({
			kind: "row" as const,
			index: before.height + i,
		}));
		return [...columns, ...rows];
	}

	isOver(now = performance.now()) {
		if (this.startedAt === null) return now - this.createdAt >= GIVE_UP_MS;
		return now - this.startedAt >= Math.max(0, this.strips.length - 1) * STAGGER_MS + POP_MS;
	}

	// The context transforms to draw the grid with at `now`, one for each pass.
	passes(now = performance.now()): Pass[] {
		const { before, grid } = this;
		const slideScale = 1 + (before.cellSize / grid.cellSize - 1) * (1 - easeInOut(this.slide));
		const old: Pass = (context) => {
			const area = this.area(context);
			const right = area.x(area.corner.x + before.width * grid.cellSize * slideScale);
			const bottom = area.y(area.top - before.height * grid.cellSize * slideScale) + area.unit;
			context.beginPath();
			context.rect(0, 0, right, bottom);
			context.clip();
			this.scaleAbout(context, area.x(area.corner.x), area.y(area.top), slideScale);
		};
		if (this.startedAt === null) return [old];
		const started = this.startedAt;
		const strips = this.strips.flatMap((strip, index): Pass[] => {
			const progress = Math.min(1, (now - started - index * STAGGER_MS) / POP_MS);
			// A row or column that has not started yet is not there.
			if (progress <= 0) return [];
			return [
				(context) => {
					const area = this.area(context);
					const size = grid.cellSize;
					const left = strip.kind === "column" ? area.corner.x + strip.index * size : area.corner.x;
					const width = strip.kind === "column" ? size : before.width * size;
					const top = strip.kind === "column" ? area.top : area.top - strip.index * size;
					const height = strip.kind === "column" ? grid.height * size : size;
					const rect = { x: area.x(left), y: area.y(top), width: width * area.unit, height: height * area.unit };
					const center = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
					const scale = 0.35 + 0.65 * easeOutBack(progress);
					const shown = Math.min(1, scale);
					context.beginPath();
					context.rect(
						center.x - (rect.width * shown) / 2,
						center.y - (rect.height * shown) / 2,
						rect.width * shown,
						rect.height * shown,
					);
					context.clip();
					context.filter = `brightness(${1 + 0.9 * (1 - progress) ** 2})`;
					this.scaleAbout(context, center.x, center.y, scale);
				},
			];
		});
		return [old, ...strips];
	}

	// What a pass needs of the canvas: units to pixels and the grid's final corner and top, in screen units.
	private area(context: CanvasRenderingContext2D) {
		const unit = context.canvas.width / 100;
		const corner = this.grid.bottomLeftCornerPosition;
		return {
			unit,
			corner,
			top: corner.y + this.grid.height * this.grid.cellSize,
			x: (value: number) => value * unit,
			y: (value: number) => context.canvas.height - value * unit,
		};
	}

	private scaleAbout(context: CanvasRenderingContext2D, x: number, y: number, scale: number) {
		context.translate(x, y);
		context.scale(scale, scale);
		context.translate(-x, -y);
	}
}
