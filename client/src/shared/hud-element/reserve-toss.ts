import { Derive, ImplementsTrait, implementsTrait } from "@ddd-ts/traits";
import { ScreenPosition } from "../position";
import { TDrawable } from "../traits/render/drawable";
import { DrawPriority } from "../traits/render/image-drawable";
import { TRenderable } from "../traits/render/renderable";

const SHRINK_MS = 280;
const FLIGHT_MS = 520;
// How high above the higher end of the flight the arc peaks, and the ball's biggest radius, in screen units.
const ARC_HEIGHT = 12;
const BALL_RADIUS = 1;

const easeOut = (t: number) => 1 - (1 - t) ** 2;
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

// A piece that goes into the reserve while the reserve is closed, such as the ones a big building is dropped over:
// it shrinks into a small white ball where it stood, and the ball flies to the reserve tab in an arc.
export class ReserveToss extends Derive(TDrawable, TRenderable) {
	drawPriority = DrawPriority.Menu;
	landed = false;

	// `piece` is drawn at `position` and `scale` as the grid drew it. `startedAt` is in performance.now() time.
	constructor(
		private piece: ImplementsTrait<typeof TDrawable>,
		public position: ScreenPosition,
		private scale: number,
		private target: ScreenPosition,
		readonly startedAt: number,
	) {
		super({});
	}

	// Whether the ball has reached the tab at `now`.
	isOver(now: number) {
		return now - this.startedAt >= SHRINK_MS + FLIGHT_MS;
	}

	private ball(context: CanvasRenderingContext2D, center: ScreenPosition, radius: number) {
		const at = this.getCanvasPosition(context, center);
		const { width } = this.getCanvasSize(context, radius * 2, 0);
		context.save();
		context.globalAlpha = 1;
		context.shadowColor = "rgba(255,255,255,0.9)";
		context.shadowBlur = width;
		context.fillStyle = "#fff";
		context.beginPath();
		context.arc(at.x, at.y, width / 2, 0, Math.PI * 2);
		context.fill();
		context.restore();
	}

	draw(context: CanvasRenderingContext2D): void {
		const elapsed = performance.now() - this.startedAt;
		if (elapsed < 0 || elapsed >= SHRINK_MS + FLIGHT_MS) return;
		if (elapsed < SHRINK_MS) {
			const t = easeOut(elapsed / SHRINK_MS);
			context.save();
			context.globalAlpha = 1 - t * 0.5;
			this.piece.draw(context, this.position, Math.max(0.01, this.scale * (1 - t)));
			context.restore();
			this.ball(context, this.position, BALL_RADIUS * t);
			return;
		}
		const t = easeInOut((elapsed - SHRINK_MS) / FLIGHT_MS);
		const from = this.position;
		const to = this.target;
		const peak = new ScreenPosition({ x: (from.x + to.x) / 2, y: Math.max(from.y, to.y) + ARC_HEIGHT });
		const mix = (a: number, b: number, k: number) => a + (b - a) * k;
		const at = new ScreenPosition({
			x: mix(mix(from.x, peak.x, t), mix(peak.x, to.x, t), t),
			y: mix(mix(from.y, peak.y, t), mix(peak.y, to.y, t), t),
		});
		this.ball(context, at, BALL_RADIUS * (1 - 0.35 * t));
	}
}

export const canToss = (piece: object): piece is ImplementsTrait<typeof TDrawable> => implementsTrait(piece, TDrawable);
