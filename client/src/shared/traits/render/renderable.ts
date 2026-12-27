import { ImplementsTrait, Subtrait, implementsTrait } from "@ddd-ts/traits";
import { TDrawable } from "./drawable";
import { Cell, GridPosition, ScreenPosition } from "../../position";
import { STANDARD_CELL_SIZE, TGrid } from "../../../engine/grid/tgrid";
import { TSizable } from "../engine/core/sizable";
import { Appearance, appearanceOf } from "./appearance";

const HOVERED_FILTER = "brightness(1.25)";

export function drawHovered(context: CanvasRenderingContext2D, hovered: boolean, draw: () => void) {
	if (!hovered) return draw();
	context.save();
	context.filter = HOVERED_FILTER;
	draw();
	context.restore();
}

export const TRenderable = Subtrait([TDrawable], (base) => {
	abstract class IRenderable extends base {
		abstract get position(): ScreenPosition | GridPosition | Cell;

		render(context: CanvasRenderingContext2D, grid?: ImplementsTrait<typeof TGrid>) {
			drawHovered(context, !!grid?.isHovered(this), () => this.renderPlain(context, grid));
		}

		// An appearing piece grows from its base, which stays on the ground, with a ring spreading under it.
		private drawAppearing(
			context: CanvasRenderingContext2D,
			position: ScreenPosition,
			scale: number,
			appearance: Appearance,
		) {
			const now = performance.now();
			const factor = appearance.factor(now);
			if (factor <= 0) return;
			const size = (this as { drawable?: { size?: { width: number; height: number } } }).drawable?.size;
			const height = (size?.height ?? 0) * scale;
			const width = (size?.width ?? 0) * scale;
			const base = this.getCanvasPosition(context, position.add(new ScreenPosition({ x: 0, y: -height / 2 })));
			const progress = appearance.progress(now);
			context.save();
			context.globalAlpha = 1 - progress;
			context.strokeStyle = "#fff4dc";
			context.lineWidth = Math.max(2, this.getCanvasSize(context, 0.35, 0).width);
			context.beginPath();
			context.ellipse(
				base.x,
				base.y,
				this.getCanvasSize(context, width * 0.35 + progress * width * 0.45, 0).width,
				this.getCanvasSize(context, width * 0.12 + progress * width * 0.16, 0).width,
				0,
				0,
				Math.PI * 2,
			);
			context.stroke();
			context.restore();
			this.draw(context, position.add(new ScreenPosition({ x: 0, y: (-(1 - factor) * height) / 2 })), scale * factor);
		}

		private renderPlain(context: CanvasRenderingContext2D, grid?: ImplementsTrait<typeof TGrid>) {
			let elementScale = implementsTrait(this, TSizable) ? this.sizeScale : 1;
			if (this.position instanceof Cell) {
				if (!grid) {
					throw new Error("Grid is required to render");
				}
				const gridPosition = grid.cellToGrid(this.position);
				let screenPosition = grid.gridToScreenPosition(gridPosition);
				const scale = (grid.cellSize / STANDARD_CELL_SIZE) * elementScale;
				const appearance = appearanceOf(this);
				if (!appearance || appearance.isOver(performance.now())) return this.draw(context, screenPosition, scale);
				return this.drawAppearing(context, screenPosition, scale, appearance);
			}
			if (this.position instanceof GridPosition) {
				if (!grid) {
					throw new Error("Grid is required to render");
				}
				const scale = (grid.cellSize / STANDARD_CELL_SIZE) * elementScale;
				const screenPosition = grid.gridToScreenPosition(this.position);
				return this.draw(context, screenPosition, scale);
			}
			if (this.position instanceof ScreenPosition) {
				return this.draw(context, this.position, 1);
			}
		}
	}
	return IRenderable;
});
