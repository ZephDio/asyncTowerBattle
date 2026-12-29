import { Derive } from "@ddd-ts/traits";
import { HitBox } from "../hitbox/hitboxe";
import { Rectangle } from "../hitbox/shapes/rectangle";
import { TCollider } from "../traits/engine/core/TCollider";
import { TDrawable } from "../traits/render/drawable";
import { ScreenPosition } from "../position";
import { TRenderable } from "../traits/render/renderable";
import { THitbox } from "../traits/engine/core/THitbox";
import { HudElementResources } from "../../renderer/resources/hud-element.resources";
import { IconResources } from "../../renderer/resources/icons.resources";
import { BELL_LENGTH, at, BELL_TOP, BellPhysics, ROPE_LENGTH } from "../../engine/shop/bell/bell-physics";
import { REFRESH_COST } from "../../engine/shop/refresh-cost";

// Where the bell hangs: the hook at the end of the bracket that sticks out of the SHOP sign's top right corner.
export const BELL_PIVOT = { x: 88.4, y: 51.8 };
// Screen units per art pixel of the bell and its bracket (the army banner's), and of the tag (the price signs').
const ART_PIXEL = 0.24;
const TAG_PIXEL = 0.168;
// Where the arm's hook is in its sprite, in art pixels (scripts/generate-ring-bell.py).
const ARM_HOOK = { x: 35, y: 5 };
const BELL_SPRITE = { width: 19, height: 15 };
const CLAPPER_SPRITE = { width: 5, height: 19 };
// The tag hangs under the bracket, left of the bell.
const TAG_CENTER = { x: 83.7, y: 50.3 };
const TAG_BOARD = 13;
const TAG_FACE = { top: 2, bottom: 11 };
const TAG_ICON = 9;
const TAG_COIN = 8;
const TAG_PADDING = 1;
const TAG_GAP = 1;
const ANGLE_STEP = 0.05;
const ROPE_LIGHT = "#d6b06e";
const ROPE_DARK = "#8c6236";
const DENIED_MS = 600;
const RING_MS = 350;

// The shop's reroll button: a golden bell hung from a bracket on the SHOP sign, with a rope and a price tag. The bell,
// its clapper and its rope are drawn where `bell` has them, snapped to whole art pixels. `pressedAt` is when it last
// rang (the ding marks show for a moment) and `deniedAt` when a ring was refused (the tag shakes and goes red); both
// are performance.now() times.
export class RefreshBellHud extends Derive(
	TCollider,
	THitbox(new HitBox([[new Rectangle({ width: 4.6, height: 3.6 }), new ScreenPosition({ x: 0, y: 0 })]])),
	TDrawable,
	TRenderable,
) {
	drawPriority: 5;

	constructor(
		public bell: BellPhysics = new BellPhysics(BELL_PIVOT),
		public pressedAt: number | null = null,
		public deniedAt: number | null = null,
	) {
		super({});
	}

	public type = "bell";
	// The bell's body at rest, for what points at it.
	public position = new ScreenPosition({ x: BELL_PIVOT.x, y: BELL_PIVOT.y - (BELL_TOP + BELL_LENGTH) / 2 });
	size = { width: 4.6, height: BELL_LENGTH - BELL_TOP };

	// Where the rope's end hangs at rest.
	get restRopeEnd() {
		return new ScreenPosition({ x: BELL_PIVOT.x, y: BELL_PIVOT.y - BELL_LENGTH - ROPE_LENGTH });
	}

	override contains(point: { x: number; y: number }) {
		return this.bell.bodyContains(point) || this.bell.ropeContains(point);
	}

	draw(context: CanvasRenderingContext2D, _position: ScreenPosition): void {
		const parts = HudElementResources.ringBell;
		const refresh = parts.refresh;
		if (![parts.arm, parts.bell, parts.clapper, parts.knob, refresh].every((i) => i.complete && i.naturalWidth > 0))
			return;
		const now = performance.now();
		const unit = this.getCanvasSize(context, 1, 1).width;
		const p = Math.max(1, Math.round(unit * ART_PIXEL));
		context.save();
		context.globalAlpha = 1;
		context.imageSmoothingEnabled = false;
		this.drawArm(context, parts.arm, p);
		this.drawTag(context, unit, now);
		this.drawRope(context, parts.knob, p);
		this.drawSwinging(context, parts.clapper, this.bell.clapper, CLAPPER_SPRITE, p);
		this.drawSwinging(context, parts.bell, this.bell.angle, BELL_SPRITE, p);
		this.drawDing(context, p, now);
		context.restore();
	}

	private drawArm(context: CanvasRenderingContext2D, arm: HTMLImageElement, p: number) {
		const hook = this.getCanvasPosition(context, new ScreenPosition(BELL_PIVOT));
		context.drawImage(
			arm,
			Math.round(hook.x - ARM_HOOK.x * p),
			Math.round(hook.y - ARM_HOOK.y * p),
			arm.width * p,
			arm.height * p,
		);
	}

	// A sprite hung from the hook, turned by `angle` in steps of a few degrees so its pixels stay crisp.
	private drawSwinging(
		context: CanvasRenderingContext2D,
		image: HTMLImageElement,
		angle: number,
		sprite: { width: number; height: number },
		p: number,
	) {
		const hook = this.getCanvasPosition(context, new ScreenPosition(BELL_PIVOT));
		context.save();
		context.translate(Math.round(hook.x), Math.round(hook.y));
		context.rotate(-Math.round(angle / ANGLE_STEP) * ANGLE_STEP);
		context.drawImage(image, Math.round(-(sprite.width / 2) * p), 0, sprite.width * p, sprite.height * p);
		context.restore();
	}

	private drawRope(context: CanvasRenderingContext2D, knob: HTMLImageElement, p: number) {
		const rope = this.bell.rope;
		const width = context.canvas.width / 100;
		const toX = (x: number) => Math.round((x * width) / p) * p;
		const toY = (y: number) => Math.round((context.canvas.height - y * width) / p) * p;
		let step = 0;
		for (let i = 1; i < rope.length; i++) {
			const x0 = toX(at(rope, i - 1).x);
			const y0 = toY(at(rope, i - 1).y);
			const x1 = toX(at(rope, i).x);
			const y1 = toY(at(rope, i).y);
			const count = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) / p;
			for (let k = 0; k < Math.max(1, count); k++) {
				const t = count === 0 ? 0 : k / count;
				context.fillStyle = (step++ >> 1) & 1 ? ROPE_DARK : ROPE_LIGHT;
				context.fillRect(
					Math.round((x0 + (x1 - x0) * t) / p) * p - p / 2,
					Math.round((y0 + (y1 - y0) * t) / p) * p,
					p,
					p,
				);
			}
		}
		const end = at(rope, rope.length - 1);
		context.drawImage(
			knob,
			toX(end.x) - Math.floor(knob.width / 2) * p - p / 2,
			toY(end.y),
			knob.width * p,
			knob.height * p,
		);
	}

	// The price tag hangs by two strings under the bracket, in the price signs' wood, with the refresh icon, the cost
	// and the coin. A refused ring shakes it and turns the cost red.
	private drawTag(context: CanvasRenderingContext2D, unit: number, now: number) {
		const { left, middle, right } = HudElementResources.priceSign;
		const coin = IconResources.gold.image;
		const icon = HudElementResources.ringBell.refresh;
		if (![left, middle, right, coin].every((image) => image.complete && image.naturalWidth > 0)) return;
		const denied = this.deniedAt !== null && now - this.deniedAt < DENIED_MS;
		const shake = denied
			? Math.sin((now - (this.deniedAt as number)) * 0.06) * (1 - (now - (this.deniedAt as number)) / DENIED_MS)
			: 0;
		const center = this.getCanvasPosition(context, new ScreenPosition(TAG_CENTER));
		const p = Math.max(1, Math.round(unit * TAG_PIXEL));
		context.font = `${(TAG_FACE.bottom - TAG_FACE.top + 1) * p}px title`;
		const text = REFRESH_COST.toString();
		const textWidth = Math.ceil(context.measureText(text).width / p);
		const inner = TAG_PADDING + TAG_ICON + TAG_GAP + textWidth + TAG_GAP + TAG_COIN + TAG_PADDING;
		const width = (left.width + inner + right.width) * p;
		const x = Math.round(center.x - width / 2 + shake * 0.5 * unit);
		const y = Math.round(center.y - (TAG_BOARD * p) / 2);
		const string = Math.max(1, Math.round(p / 2));
		context.fillStyle = ROPE_DARK;
		const hookY = this.getCanvasPosition(context, new ScreenPosition({ x: 0, y: BELL_PIVOT.y })).y;
		for (const at of [x + 2 * p, x + width - 3 * p]) context.fillRect(at, hookY, string, y - hookY);
		context.drawImage(left, 0, 0, left.width, TAG_BOARD, x, y, left.width * p, TAG_BOARD * p);
		context.drawImage(middle, 0, 0, middle.width, TAG_BOARD, x + left.width * p, y, inner * p, TAG_BOARD * p);
		context.drawImage(
			right,
			0,
			0,
			right.width,
			TAG_BOARD,
			x + (left.width + inner) * p,
			y,
			right.width * p,
			TAG_BOARD * p,
		);
		const faceMiddle = y + ((TAG_FACE.top + TAG_FACE.bottom) / 2) * p;
		const iconX = x + (left.width + TAG_PADDING) * p;
		context.drawImage(icon, iconX, faceMiddle - (TAG_ICON * p) / 2, TAG_ICON * p, TAG_ICON * p);
		context.textAlign = "left";
		context.textBaseline = "middle";
		context.fillStyle = denied ? "#ff7a66" : "#ffe5ad";
		const textX = iconX + (TAG_ICON + TAG_GAP) * p;
		context.fillText(text, textX, faceMiddle + p);
		context.drawImage(
			coin,
			textX + (textWidth + TAG_GAP) * p,
			faceMiddle - (TAG_COIN * p) / 2,
			TAG_COIN * p,
			TAG_COIN * p,
		);
	}

	// Little marks flying off both sides of the bell for a moment after it rings.
	private drawDing(context: CanvasRenderingContext2D, p: number, now: number) {
		if (this.pressedAt === null || now - this.pressedAt > RING_MS) return;
		const progress = (now - this.pressedAt) / RING_MS;
		const mid = this.getCanvasPosition(
			context,
			new ScreenPosition(this.bell.axisPoint((BELL_TOP + BELL_LENGTH) / 2, this.bell.angle)),
		);
		const reach = Math.round(5 + progress * 4) * p;
		context.fillStyle = "#fff4b0";
		for (const side of [-1, 1]) {
			const x = Math.round(mid.x + side * (BELL_SPRITE.width / 2) * p + side * reach - p);
			for (let row = -2; row <= 2; row++) {
				const bend = Math.abs(row) === 2 ? 0 : 1;
				context.fillRect(x + side * bend * p, Math.round(mid.y) + row * p * 2, p, p * 2);
			}
		}
	}
}
