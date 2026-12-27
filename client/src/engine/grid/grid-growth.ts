import { ArmyGrid } from "./grid";

const GROW_MS = 750;

export type GridShape = { width: number; height: number; cellSize: number };

const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

// The army grid grows between two rounds: it has already got its new size and cells, but is drawn as it was, then
// stretches to its new look. The old and the new grid share their top left corner, so the new grid is drawn scaled
// from that corner, as big as its cells were (the cells shrink as the grid grows), through a window that starts as
// wide as the old grid and opens up to the new one. The grid first slides back to its place, as the old grid.
export class GridGrowth {
	private startedAt: number | null = null;

	constructor(
		private readonly before: GridShape,
		private readonly grid: ArmyGrid,
	) {}

	// Called once the grid is back in its place.
	start(now = performance.now()) {
		this.startedAt = now;
	}

	// 0 while the grid slides back, then 0 to 1 with an ease.
	progress(now = performance.now()) {
		if (this.startedAt === null) return 0;
		return easeInOut(Math.min(1, Math.max(0, (now - this.startedAt) / GROW_MS)));
	}

	isOver(now = performance.now()) {
		return this.startedAt !== null && now - this.startedAt >= GROW_MS;
	}

	// The context transform drawing the grid and what belongs to it at `now`.
	transform(now = performance.now()) {
		const progress = this.progress(now);
		const { grid, before } = this;
		return (context: CanvasRenderingContext2D) => {
			const unit = context.canvas.width / 100;
			const corner = grid.bottomLeftCornerPosition;
			const mix = (from: number, to: number) => from + (to - from) * progress;
			// Under the window's right edge the grid is cut; above and left of it, the castle hangs out of the grid.
			const right = (corner.x + mix(before.width * before.cellSize, grid.width * grid.cellSize)) * unit;
			const bottom = context.canvas.height - (corner.y - 1) * unit;
			context.beginPath();
			context.rect(0, 0, right, bottom);
			context.clip();
			const pivot = { x: corner.x * unit, y: context.canvas.height - (corner.y + grid.height * grid.cellSize) * unit };
			const scale = mix(before.cellSize / grid.cellSize, 1);
			context.translate(pivot.x, pivot.y);
			context.scale(scale, scale);
			context.translate(-pivot.x, -pivot.y);
		};
	}
}
