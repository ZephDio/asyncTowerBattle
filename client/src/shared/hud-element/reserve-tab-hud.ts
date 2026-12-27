import { Derive } from "@ddd-ts/traits";
import { ScreenPosition } from "../position";
import { TDrawable } from "../traits/render/drawable";
import { DrawPriority } from "../traits/render/image-drawable";
import { TRenderable } from "../traits/render/renderable";
import { drawWoodSign } from "../traits/render/wood-sign";

const SHAKE_SECONDS = 0.5;

// The sign under the army grid that opens the reserve while the mouse is over it (see ShopPhase.updateReserve).
export class ReserveTabHud extends Derive(TDrawable, TRenderable) {
	// Under the piece in the player's hand, so a piece dragged over the reserve is not drawn under its frame.
	drawPriority = DrawPriority.CarpetStyleGridElement;
	position = new ScreenPosition({ x: 58.5, y: 4.8 });
	readonly size = { width: 11, height: 4.4 };

	contains(point: ScreenPosition) {
		return (
			Math.abs(point.x - this.position.x) <= this.size.width / 2 &&
			Math.abs(point.y - this.position.y) <= this.size.height / 2
		);
	}

	// A piece landed in the reserve: the tab shakes for a moment (`startedAt` in performance.now() time).
	private shakeStartedAt: number | null = null;

	shake(startedAt = performance.now()) {
		this.shakeStartedAt = startedAt;
	}

	// The tab's offset and size boost at `now`, a damped wobble.
	private shaking(now: number) {
		if (this.shakeStartedAt === null) return { x: 0, y: 0, boost: 1 };
		const t = (now - this.shakeStartedAt) / 1000;
		if (t < 0 || t > SHAKE_SECONDS) return { x: 0, y: 0, boost: 1 };
		const decay = Math.exp(-5 * t);
		const wave = Math.sin(t * Math.PI * 2 * 11);
		return { x: wave * 0.7 * decay, y: Math.abs(wave) * 0.25 * decay, boost: 1 + 0.12 * decay };
	}

	draw(context: CanvasRenderingContext2D, position: ScreenPosition): void {
		const shake = this.shaking(performance.now());
		const center = this.getCanvasPosition(context, position.add(new ScreenPosition({ x: shake.x, y: shake.y })));
		const size = this.getCanvasSize(context, this.size.width, this.size.height, shake.boost);
		const unit = this.getCanvasSize(context, 1, 1).width;
		drawWoodSign(context, center, size, unit, "RESERVE", 0.58, size.width - 2.6 * unit);
	}
}
