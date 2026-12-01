import { Derive } from "@ddd-ts/traits";
import { Totem } from "../totem";
import { HTSynergy } from "../../../../../shared/traits/engine/synergy";
import { BattleGrid } from "../../../../grid/battle-grid";
import { BattleArmyHooks } from "../../../../army/battle/battle-army";
import { Cell } from "../../../../../shared/position";
import { RecruitBattleStart } from "../../../../../shared/traits/engine/battle-start";
import { BoardOrientation } from "../../../../../shared/traits/engine/core/board-orientation";
import { FletcheryBlueprint } from "../../blueprint/implementation/fletchery-blueprint";
import { BattleFletchery } from "../../battle/implementation/battle-fletchery";

export class Fletchery extends Derive(Totem, HTSynergy, RecruitBattleStart) {
	constructor(
		public cell: Cell,
		public blueprint: FletcheryBlueprint = new FletcheryBlueprint({}),
	) {
		super({
			descriptor: blueprint,
			tagHolder: blueprint,
			rarityHolder: blueprint,
			imageDrawable: blueprint,
			hitboxHolder: blueprint,
			synergy: blueprint,
		});
	}

	toAllied(grid: BattleGrid, hooks: BattleArmyHooks) {
		const position = grid.cellToGrid(this.cell);
		return new BattleFletchery(this, hooks, position, this.cell, BoardOrientation.Normal);
	}

	toEnemy(grid: BattleGrid, hooks: BattleArmyHooks) {
		const cell = BattleGrid.flip(grid, this.cell);
		const position = grid.cellToGrid(cell);
		return new BattleFletchery(this, hooks, position, cell, BoardOrientation.Mirrored);
	}

	get position() {
		return this.cell;
	}
}
