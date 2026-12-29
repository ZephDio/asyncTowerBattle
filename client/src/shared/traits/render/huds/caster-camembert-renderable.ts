import { Subtrait } from "@ddd-ts/traits";
import { GridPosition } from "../../../position";
import { Caster } from "../../engine/cast";
import { CasterCamembert } from "../../../hud-element/caster-camembert";
import { TOWER_CASTER_HUD_OFFSET } from "./caster-hud-placement";
import { THudRenderable } from "./hud-renderable";

export const TCasterHudRenderable = Subtrait([THudRenderable, Caster], (base) => {
	abstract class ICasterRenderable extends base {
		casterCamembert = new CasterCamembert(this);
		/** Where the circle sits, from the piece's position: over a tower by default. */
		casterHudPosition(): GridPosition {
			return new GridPosition(TOWER_CASTER_HUD_OFFSET);
		}
		override huds() {
			if (this.castInProgress) {
				return [
					...super.huds(),
					{
						hud: this.casterCamembert,
						position: this.casterHudPosition(),
					},
				];
			}
			return [...super.huds()];
		}
	}
	return ICasterRenderable;
});
