import { Derive } from "@ddd-ts/traits";
import { ScreenPosition } from "../position";
import { TDrawable } from "../traits/render/drawable";
import { DrawPriority } from "../traits/render/image-drawable";
import { TRenderable } from "../traits/render/renderable";
import { drawWoodPanel } from "../traits/render/wood-panel";
import { drawWoodSign } from "../traits/render/wood-sign";

// The posts under the sign: the width of their planks, their length below the sign, and how far from its sides they
// stand, in screen units.
const LEG_WIDTH = 0.8;
const LEG_LENGTH = 3.4;
const LEG_INSET = 3.2;

export class ShopSignHud extends Derive(TDrawable, TRenderable) {
	drawPriority = DrawPriority.HUD;
	position = new ScreenPosition({ x: 72.7, y: 49.2 });

	readonly size = { width: 13, height: 6.4 };

	contains(point: ScreenPosition) {
		return (
			Math.abs(point.x - this.position.x) <= this.size.width / 2 &&
			Math.abs(point.y - this.position.y) <= this.size.height / 2
		);
	}

	draw(context: CanvasRenderingContext2D, position: ScreenPosition): void {
		const center = this.getCanvasPosition(context, position);
		const size = this.getCanvasSize(context, this.size.width, this.size.height);
		const unit = this.getCanvasSize(context, 1, 1).width;
		this.drawFeet(context, center, size, unit);
		drawWoodSign(context, center, size, unit, "SHOP");
	}

	// Two posts under the sign, down to the shop's fence, as if the sign stood in the ground: drawn first, so the sign
	// covers their tops.
	private drawFeet(
		context: CanvasRenderingContext2D,
		center: { x: number; y: number },
		size: { width: number; height: number },
		unit: number,
	) {
		const artPixel = Math.max(1, Math.round(unit * 0.2));
		const inner = LEG_WIDTH * unit;
		const length = LEG_LENGTH * unit;
		const top = center.y + size.height / 2 - 0.4 * unit;
		for (const side of [-1, 1]) {
			const left = center.x + side * (size.width / 2 - LEG_INSET * unit) - inner / 2;
			context.save();
			context.fillStyle = "rgba(20,50,25,0.45)";
			context.beginPath();
			context.ellipse(left + inner / 2, top + length + 0.7 * unit, 2.2 * unit, 0.55 * unit, 0, 0, Math.PI * 2);
			context.fill();
			context.restore();
			drawWoodPanel(context, left, top, inner, length, artPixel);
		}
	}
}
