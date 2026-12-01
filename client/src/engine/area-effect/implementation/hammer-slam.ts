import { Derive } from "@ddd-ts/traits";
import { GridPosition, ScreenPosition } from "../../../shared/position";
import { BattleArmyHooks } from "../../army/battle/battle-army";
import { TDrawable } from "../../../shared/traits/render/drawable";
import { TRenderable } from "../../../shared/traits/render/renderable";
import { DrawPriority } from "../../../shared/traits/render/image-drawable";
import { STANDARD_CELL_SIZE } from "../../grid/tgrid";

const SLAM_TICKS = 12;

// The dust ring of the Stone Hammer's slam on the cell it hits. Purely visual: the tower deals the damage.
export class HammerSlam extends Derive(TDrawable, TRenderable) {
	type = "hammer-slam" as const;
	drawPriority = DrawPriority.GroundEffect;
	clock = 0;

	constructor(
		public readonly position: GridPosition,
		private readonly hooks: BattleArmyHooks,
	) {
		super({});
	}

	tick() {
		this.clock++;
		if (this.clock >= SLAM_TICKS) this.hooks.removeAreaEffect(this);
	}

	draw(context: CanvasRenderingContext2D, position: ScreenPosition, scale: number): void {
		const progress = this.clock / SLAM_TICKS;
		const unit = this.getCanvasSize(context, 1, 0, scale).width;
		const center = this.getCanvasPosition(context, position);
		const radius = STANDARD_CELL_SIZE * (0.2 + 0.4 * progress) * unit;
		context.save();
		context.globalAlpha = 1 - progress;
		context.strokeStyle = "rgb(150, 125, 95)";
		context.fillStyle = "rgba(120, 100, 80, 0.35)";
		context.lineWidth = STANDARD_CELL_SIZE * 0.08 * unit;
		context.beginPath();
		context.ellipse(center.x, center.y, radius, radius * 0.6, 0, 0, Math.PI * 2);
		context.fill();
		context.stroke();
		context.restore();
	}
}
