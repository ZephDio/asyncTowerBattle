import { TCrowCageShape } from "../../crow-cage-shape";
import { Derive } from "@ddd-ts/traits";
import { Cell, GridPosition } from "../../../../shared/position";
import { BattleArmyHooks } from "../../../army/battle/battle-army";
import { Trap } from "../trap";
import { CrowCageBlueprint } from "../../blueprint/implementation/crow-cage-blueprint";
import { BattleCrowCage } from "../../battle/implementation/battle-crow-cage";

export class CrowCage extends Derive(Trap, TCrowCageShape) {
	constructor(
		public cell: Cell,
		public blueprint: CrowCageBlueprint = new CrowCageBlueprint({}),
	) {
		super({
			hitboxHolder: blueprint,
			imageDrawable: blueprint,
			descriptor: blueprint,
			tagHolder: blueprint,
			rarityHolder: blueprint,
		});
	}

	toBattle(cell: Cell, position: GridPosition, hooks: BattleArmyHooks) {
		return new BattleCrowCage(this, cell, position, hooks);
	}
}
