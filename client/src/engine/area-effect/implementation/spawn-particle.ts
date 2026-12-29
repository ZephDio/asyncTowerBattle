import { Derive } from "@ddd-ts/traits";
import { GridPosition, ScreenPosition } from "../../../shared/position";
import { BattleArmyHooks } from "../../army/battle/battle-army";
import { TDrawable } from "../../../shared/traits/render/drawable";
import { TRenderable } from "../../../shared/traits/render/renderable";
import { DrawPriority } from "../../../shared/traits/render/image-drawable";

// Ticks a spark takes to cross from its source to its target (a bit over 0.35 s at 32 ticks per second), and the ticks
// it stays after arriving, as a flash.
export const SPARK_TRAVEL_TICKS = 12;
const SPARK_FLASH_TICKS = 3;
const TRAIL_STEPS = 6;
const TRAIL_STEP = 0.04;
const SPARK_GREEN = "#6ee04a";

// A green pixel spark sent from a piece to a point, to show the piece at work (a barrack sending its unit to the
// castle's door). Only a visual: it touches no unit and no random number, and is not saved.
export class SpawnParticle extends Derive(TDrawable, TRenderable) {
	type = "spawn-particle" as const;
	drawPriority = DrawPriority.FlyingGridElement;
	clock = 0;
	position: GridPosition;
	private readonly dx: number;
	private readonly dy: number;

	constructor(
		public readonly from: GridPosition,
		public readonly to: GridPosition,
		public hooks: Pick<BattleArmyHooks, "removeAreaEffect">,
	) {
		super({});
		this.position = from.clone();
		this.dx = to.x - from.x;
		this.dy = to.y - from.y;
	}

	// How far along the way the spark is, from 0 to 1, slowing down as it arrives.
	get progress() {
		const linear = Math.min(1, this.clock / SPARK_TRAVEL_TICKS);
		return 1 - (1 - linear) ** 2;
	}

	tick() {
		if (this.clock++ >= SPARK_TRAVEL_TICKS + SPARK_FLASH_TICKS) {
			this.hooks.removeAreaEffect(this);
			return;
		}
		const progress = this.progress;
		this.position = new GridPosition({ x: this.from.x + this.dx * progress, y: this.from.y + this.dy * progress });
	}

	private square(context: CanvasRenderingContext2D, x: number, y: number, side: number) {
		context.fillRect(Math.round(x - side / 2), Math.round(y - side / 2), side, side);
	}

	draw(context: CanvasRenderingContext2D, position: ScreenPosition, scale: number): void {
		const head = this.getCanvasPosition(context, position);
		const pixel = Math.max(2, Math.round(((context.canvas.width / 100) * 0.36 * scale) / 2) * 2);
		const arrived = this.clock > SPARK_TRAVEL_TICKS;
		const smoothing = context.imageSmoothingEnabled;
		context.imageSmoothingEnabled = false;
		context.globalAlpha = 1;
		const glowing = context.globalCompositeOperation;
		context.globalCompositeOperation = "lighter";
		if (!arrived) {
			const unit = (context.canvas.width / 100) * scale;
			for (let step = TRAIL_STEPS; step >= 1; step--) {
				const back = Math.min(step * TRAIL_STEP, this.progress);
				const fade = 1 - step / (TRAIL_STEPS + 1);
				const x = head.x - this.dx * back * unit;
				const y = head.y + this.dy * back * unit;
				context.fillStyle = SPARK_GREEN;
				context.globalAlpha = 0.15 * fade;
				this.square(context, x, y, pixel * 1.5);
				context.globalAlpha = 0.75 * fade;
				this.square(context, x, y, Math.max(2, Math.round(pixel * (0.4 + fade))));
			}
		}
		const flash = this.clock <= 2 || arrived;
		if (flash) {
			const age = arrived ? this.clock - SPARK_TRAVEL_TICKS : 3 - this.clock;
			context.globalAlpha = Math.max(0, 1 - age / (SPARK_FLASH_TICKS + 1));
			context.fillStyle = SPARK_GREEN;
			const reach = pixel * (1 + age);
			for (const [ox, oy] of [
				[1, 0],
				[-1, 0],
				[0, 1],
				[0, -1],
			] as const) {
				this.square(context, head.x + ox * reach, head.y + oy * reach, pixel);
			}
			context.globalAlpha = 1;
		}
		if (!arrived || this.clock === SPARK_TRAVEL_TICKS + 1) {
			context.fillStyle = SPARK_GREEN;
			for (const [side, alpha] of [
				[3.5, 0.12],
				[2.5, 0.25],
				[1.6, 0.4],
			] as const) {
				context.globalAlpha = alpha;
				this.square(context, head.x, head.y, pixel * side);
			}
			context.globalAlpha = 1;
			this.square(context, head.x, head.y, pixel * 2);
			context.fillStyle = "#d8ffc0";
			this.square(context, head.x, head.y, pixel);
		}
		context.globalCompositeOperation = glowing;
		context.globalAlpha = 1;
		context.imageSmoothingEnabled = smoothing;
	}
}
