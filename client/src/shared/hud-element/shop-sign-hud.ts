import { Derive } from "@ddd-ts/traits";
import { ScreenPosition } from "../position";
import { TDrawable } from "../traits/render/drawable";
import { DrawPriority } from "../traits/render/image-drawable";
import { TRenderable } from "../traits/render/renderable";
import { drawWoodSign } from "../traits/render/wood-sign";

// The posts under the sign: the width of their planks, their length below the sign, and how far from its sides they
// stand, in screen units.
const LEG_WIDTH = 1.4;
const LEG_LENGTH = 3.4;
const LEG_INSET = 3.2;
const STICK = { body: "#8a5a2c", light: "#b98550", shade: "#5e3b1c", grain: "#6e4622" };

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
		drawWoodSign(context, center, size, unit, "SHOP");
	}
}

// The two posts under the sign, down to the shop's fence, as if the sign stood in the ground. They are drawn before the
// grids, so the fence stands in front of them, and the sign covers their tops.
export class ShopSignFeetHud extends Derive(TDrawable, TRenderable) {
	drawPriority = DrawPriority.BackGroundScreen;

	constructor(private sign: ShopSignHud) {
		super({});
	}

	get position() {
		return this.sign.position;
	}

	draw(context: CanvasRenderingContext2D, position: ScreenPosition): void {
		const center = this.getCanvasPosition(context, position);
		const size = this.getCanvasSize(context, this.sign.size.width, this.sign.size.height);
		this.drawFeet(context, center, size, this.getCanvasSize(context, 1, 1).width);
	}

	// A plain stick: a lit left edge, a shaded right one and a few grain lines, in whole art pixels.
	private drawStick(
		context: CanvasRenderingContext2D,
		left: number,
		top: number,
		width: number,
		length: number,
		artPixel: number,
	) {
		const x = Math.round(left / artPixel) * artPixel;
		const y = Math.round(top);
		const w = Math.max(2, Math.round(width / artPixel)) * artPixel;
		const h = Math.round(length);
		context.save();
		context.imageSmoothingEnabled = false;
		context.fillStyle = STICK.body;
		context.fillRect(x, y, w, h);
		context.fillStyle = STICK.light;
		context.fillRect(x, y, artPixel, h);
		context.fillStyle = STICK.shade;
		context.fillRect(x + w - artPixel, y, artPixel, h);
		context.fillStyle = STICK.grain;
		for (let row = 3; row * artPixel < h - artPixel; row += 4) {
			context.fillRect(x + artPixel * (row % 8 === 3 ? 1 : 0) + artPixel, y + row * artPixel, artPixel, artPixel * 2);
		}
		context.restore();
	}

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
			this.drawStick(context, left, top, inner, length + 0.7 * unit, artPixel);
		}
	}
}
