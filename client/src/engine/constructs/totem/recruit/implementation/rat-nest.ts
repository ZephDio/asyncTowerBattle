import { Derive } from "@ddd-ts/traits";
import { Totem } from "../totem";
import { BattleGrid } from "../../../../grid/battle-grid";
import { BattleArmyHooks } from "../../../../army/battle/battle-army";
import { Cell } from "../../../../../shared/position";
import { HTSynergy } from "../../../../../shared/traits/engine/synergy";
import { HTGrantsScience } from "../../../../../shared/traits/engine/science";
import { RecruitBattleStart } from "../../../../../shared/traits/engine/battle-start";
import { RecruitCaster } from "../../../../../shared/traits/engine/cast";
import { HTBaseStats } from "../../../../stats/base-stats";
import { BoardOrientation } from "../../../../../shared/traits/engine/core/board-orientation";
import { RatNestBlueprint } from "../../blueprint/implementation/rat-nest-blueprint";
import { BattleRatNest } from "../../battle/implementation/battle-rat-nest";

export class RatNest extends Derive(Totem, HTSynergy, HTGrantsScience, RecruitBattleStart, RecruitCaster, HTBaseStats) {
	constructor(
		public cell: Cell,
		public blueprint: RatNestBlueprint = new RatNestBlueprint({}),
	) {
		super({
			descriptor: blueprint,
			tagHolder: blueprint,
			rarityHolder: blueprint,
			imageDrawable: blueprint,
			hitboxHolder: blueprint,
			statsHolder: blueprint,
			synergy: blueprint,
			scienceHolder: blueprint,
		});
	}

	toAllied(grid: BattleGrid, hooks: BattleArmyHooks) {
		const position = grid.cellToGrid(this.cell);
		return new BattleRatNest(this, hooks, position, this.cell, BoardOrientation.Normal);
	}

	toEnemy(grid: BattleGrid, hooks: BattleArmyHooks) {
		const cell = BattleGrid.flip(grid, this.cell);
		const position = grid.cellToGrid(cell);
		return new BattleRatNest(this, hooks, position, cell, BoardOrientation.Mirrored);
	}

	get position() {
		return this.cell;
	}
}
