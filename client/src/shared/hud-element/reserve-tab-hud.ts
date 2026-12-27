import { Derive } from "@ddd-ts/traits";
import { ScreenPosition } from "../position";
import { TDrawable } from "../traits/render/drawable";
import { DrawPriority } from "../traits/render/image-drawable";
import { TRenderable } from "../traits/render/renderable";
import { drawWoodSign } from "../traits/render/wood-sign";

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

	draw(context: CanvasRenderingContext2D, position: ScreenPosition): void {
		const center = this.getCanvasPosition(context, position);
		const size = this.getCanvasSize(context, this.size.width, this.size.height);
		drawWoodSign(context, center, size, this.getCanvasSize(context, 1, 1).width, "RESERVE");
	}
}
