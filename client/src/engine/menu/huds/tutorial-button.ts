import { Derive } from "@ddd-ts/traits";
import { TRenderable } from "../../../shared/traits/render/renderable";
import { GridPosition, ScreenPosition } from "../../../shared/position";
import { PercentToReal } from "../../../renderer/implementation/canvas-renderer";
import { DrawPriority } from "../../../shared/traits/render/image-drawable";
import { THitbox } from "../../../shared/traits/engine/core/THitbox";
import { HitBox } from "../../../shared/hitbox/hitboxe";
import { Rectangle } from "../../../shared/hitbox/shapes/rectangle";
import { TCollider } from "../../../shared/traits/engine/core/TCollider";

// Starts the scripted tutorial run (not the help scroll of `TutorialPanelHud`).
export class TutorialButton extends Derive(
	TCollider,
	THitbox(new HitBox([[new Rectangle({ width: 22, height: 7 }), new GridPosition({ x: 0, y: 0 })]])),
	TRenderable,
) {
	override drawPriority = DrawPriority.HUD;
	size = { width: 22, height: 7 };
	position: ScreenPosition;
	// `x` is the button's center in percent of the screen width.
	constructor(x = 50) {
		super({});
		this.position = PercentToReal(new GridPosition({ x, y: 38 }));
	}
	draw(context: CanvasRenderingContext2D, position: ScreenPosition, scale: number) {
		const canvasSize = this.getCanvasSize(context, this.size.width, this.size.height, scale);
		const center = this.getCanvasPosition(context, position);
		const left = center.x - canvasSize.width / 2;
		const top = center.y - canvasSize.height / 2;
		const border = canvasSize.height * 0.08;
		context.fillStyle = "#172634";
		context.fillRect(left, top, canvasSize.width, canvasSize.height);
		context.fillStyle = "#e8d9a8";
		context.fillRect(left + border, top + border, canvasSize.width - 2 * border, canvasSize.height - 2 * border);
		context.fillStyle = "#172634";
		context.font = `${canvasSize.height * 0.4}px title`;
		context.textAlign = "center";
		context.fillText("Tutorial", center.x, center.y + canvasSize.height * 0.14);
	}
}
