import { Derive } from "@ddd-ts/traits";
import { Totem } from "../totem";
import { BattleGrid } from "../../../../grid/battle-grid";
import { BattleArmyHooks } from "../../../../army/battle/battle-army";
import { Cell } from "../../../../../shared/position";
import { GridShape } from "../../../../../shared/traits/engine/core/grid-element";
import { BoardOrientation } from "../../../../../shared/traits/engine/core/board-orientation";
import { RecruitBattleStart } from "../../../../../shared/traits/engine/battle-start";
import { ReserveGranaryBlueprint } from "../../blueprint/implementation/reserve-granary-blueprint";
import { BattleReserveGranary } from "../../battle/implementation/battle-reserve-granary";

export class ReserveGranary extends Derive(Totem, RecruitBattleStart) {
	// ooo, anchored on the left cell
	override gridShape: GridShape = new GridShape([
		new Cell({ x: 0, y: 0 }),
		new Cell({ x: 1, y: 0 }),
		new Cell({ x: 2, y: 0 }),
	]);

	constructor(
		public cell: Cell,
		public blueprint: ReserveGranaryBlueprint = new ReserveGranaryBlueprint({}),
	) {
		super({
			descriptor: blueprint,
			tagHolder: blueprint,
			rarityHolder: blueprint,
			imageDrawable: blueprint,
			hitboxHolder: blueprint,
		});
	}

	// The image is drawn on the middle of the footprint, not on its anchor cell
	toAllied(_grid: BattleGrid, hooks: BattleArmyHooks) {
		const position = this.gridShape.getCenterPosition(this.cell);
		return new BattleReserveGranary(this, hooks, position, this.cell, BoardOrientation.Normal);
	}

	toEnemy(grid: BattleGrid, hooks: BattleArmyHooks) {
		const cell = BattleGrid.flip(grid, this.cell);
		const position = this.gridShape.getCenterPosition(cell, BoardOrientation.Mirrored);
		return new BattleReserveGranary(this, hooks, position, cell, BoardOrientation.Mirrored);
	}

	get position() {
		return this.gridShape.getCenterPosition(this.cell);
	}
}
