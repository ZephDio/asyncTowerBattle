import { Derive } from "@ddd-ts/traits";
import { TDrawable } from "../../../shared/traits/render/drawable";
import { TRenderable } from "../../../shared/traits/render/renderable";
import { DrawPriority } from "../../../shared/traits/render/image-drawable";
import { GridPosition, ScreenPosition } from "../../../shared/position";
import { PercentToReal } from "../../../renderer/implementation/canvas-renderer";
import { THitbox } from "../../../shared/traits/engine/core/THitbox";
import { HitBox } from "../../../shared/hitbox/hitboxe";
import { Rectangle } from "../../../shared/hitbox/shapes/rectangle";
import { TCollider } from "../../../shared/traits/engine/core/TCollider";
import { HudElementResources } from "../../../renderer/resources/hud-element.resources";

export class HideHud extends Derive(
	TCollider,
	THitbox(new HitBox([[new Rectangle({ width: 15.5, height: 9.5 }), new GridPosition({ x: 0, y: 0 })]])),
	TDrawable,
	TRenderable,
) {
	constructor(
		public hiddenState: { hidden: boolean },
		public position: ScreenPosition = PercentToReal({ x: 10, y: 78.2 }),
	) {
		super({});
	}
	size = { width: 15.5, height: 9.5 };
	drawPriority = DrawPriority.HUD;
	background = HudElementResources.startGame.image;

	draw(context: CanvasRenderingContext2D, position: ScreenPosition, scale: number): void {
		const canvasSize = this.getCanvasSize(context, this.size.width, this.size.height, scale);
		const canvasPosition = this.getCanvasPosition(context, position);
		this.drawImage(context, canvasSize, canvasPosition, this.background);

		context.fillStyle = "white";
		context.font = `${canvasSize.height * 0.22}px title`;
		context.textAlign = "center";
		context.fillText("Hide", canvasPosition.x, canvasPosition.y);
	}
}
