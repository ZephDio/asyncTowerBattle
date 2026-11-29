import { ImplementsTrait, Subtrait, implementsTrait } from "@ddd-ts/traits";
import { HaveStats } from "../../../../engine/stats/stats";
import { STANDARD_CELL_SIZE } from "../../../../engine/grid/grid-scale";
import { Cell, GridPosition } from "../../../position";
import { GridElement } from "../../engine/core/grid-element";
import { THudRenderable } from "./hud-renderable";
import { TDrawable } from "../drawable";

export const TStatsRenderable = Subtrait([THudRenderable, HaveStats], (base) => {
	abstract class IStatsRenderable extends base {
		override huds(): { hud: ImplementsTrait<typeof TDrawable>; position: GridPosition }[] {
			const renderableStatus = this.stats.getRenderableStatus();
			// A building's position is the centre of its footprint, so each cell sits at its offset from that centre.
			const centre = implementsTrait(this, GridElement)
				? this.gridShape.getCenterOffset(this.orientation)
				: { x: 0, y: 0 };
			const cells = implementsTrait(this, GridElement)
				? this.gridShape.getVectorialCells(this.orientation)
				: [new Cell({ x: 0, y: 0 })];
			const status = renderableStatus.flatMap((status) =>
				(status.perCell ? cells : [new Cell({ x: centre.x, y: centre.y })]).map((cell) => ({
					hud: status,
					position: new GridPosition({
						x: (cell.x - centre.x) * STANDARD_CELL_SIZE,
						y: (cell.y - centre.y) * STANDARD_CELL_SIZE,
					}),
				})),
			);
			return [...super.huds(), ...status];
		}
	}
	return IStatsRenderable;
});
