import { Cell } from "../../../../../shared/position";
import { BattleArmyHooks } from "../../../../army/battle/battle-army";
import { Tower } from "../tower";
import { AnyBattleTower } from "../../battle/battle-tower";
import { BattleGrid } from "../../../../grid/battle-grid";
import { Derive } from "@ddd-ts/traits";
import { StoneHammerBlueprint } from "../../blueprint/implementation/stone-hammer-blueprint";
import { GridShape } from "../../../../../shared/traits/engine/core/grid-element";
import { BattleStoneHammer } from "../../battle/implementation/battle-stone-hammer";
import { BoardOrientation } from "../../../../../shared/traits/engine/core/board-orientation";
import { HTSynergy } from "../../../../../shared/traits/engine/synergy";
import { RecruitBattleStart } from "../../../../../shared/traits/engine/battle-start";

export class StoneHammer extends Derive(Tower, HTSynergy, RecruitBattleStart) {
	// Two pillars that don't touch: the anchor on the left, the other one two cells to its right. The cell between
	// them stays free, so a path can run under the hammer.
	override gridShape: GridShape = new GridShape([new Cell({ x: 0, y: 0 }), new Cell({ x: 2, y: 0 })]);
	constructor(
		public cell: Cell,
		public tower: StoneHammerBlueprint = new StoneHammerBlueprint({}),
	) {
		super({
			imageDrawable: tower,
			hitboxHolder: tower,
			descriptor: tower,
			statsHolder: tower,
			tagHolder: tower,
			rarityHolder: tower,
			targeting: tower,
			synergy: tower,
		});
	}

	toAllied(_grid: BattleGrid, hooks: BattleArmyHooks): AnyBattleTower {
		const position = this.gridShape.getCenterPosition(this.cell);
		return new BattleStoneHammer(this, hooks, position, this.cell, BoardOrientation.Normal);
	}

	toEnemy(grid: BattleGrid, hooks: BattleArmyHooks): AnyBattleTower {
		const cell = BattleGrid.flip(grid, this.cell);
		const position = this.gridShape.getCenterPosition(cell, BoardOrientation.Mirrored);
		return new BattleStoneHammer(this, hooks, position, cell, BoardOrientation.Mirrored);
	}

	get position() {
		return this.gridShape.getCenterPosition(this.cell);
	}
}
