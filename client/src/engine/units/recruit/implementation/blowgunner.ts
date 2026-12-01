import { Derive } from "@ddd-ts/traits";
import { Cell, GridPosition } from "../../../../shared/position";
import { BattleArmyHooks } from "../../../army/battle/battle-army";
import { BattlePath } from "../../../path/battle/battle-path";
import { Unit } from "../unit";
import { BlowgunnerBlueprint } from "../../blueprint/implementation/blowgunner-blueprint";
import { RecruitCaster } from "../../../../shared/traits/engine/cast";
import { BattleBlowgunner } from "../../battle/implementation/battle-blowgunner";

export class Blowgunner extends Derive(Unit, RecruitCaster) {
	constructor(
		public cell: Cell,
		public blueprint: BlowgunnerBlueprint = new BlowgunnerBlueprint({}),
	) {
		super({
			imageDrawable: blueprint,
			hitboxHolder: blueprint,
			descriptor: blueprint,
			statsHolder: blueprint,
			tagHolder: blueprint,
			rarityHolder: blueprint,
		});
	}

	get position() {
		return this.cell;
	}

	toBattle(position: GridPosition, path: BattlePath, hooks: BattleArmyHooks) {
		return new BattleBlowgunner(this, position, path, hooks);
	}
}
