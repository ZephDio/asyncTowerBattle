import { Derive } from "@ddd-ts/traits";
import { Unit } from "../unit";
import { HTBaseStats } from "../../../stats/base-stats";
import { Cell, GridPosition } from "../../../../shared/position";
import { PlagueDoctorBlueprint } from "../../blueprint/implementation/plague-doctor-blueprint";
import { BattlePath } from "../../../path/battle/battle-path";
import { BattleArmyHooks } from "../../../army/battle/battle-army";
import { RecruitCaster } from "../../../../shared/traits/engine/cast";
import { BattlePlagueDoctor } from "../../battle/implementation/battle-plague-doctor";

export class PlagueDoctor extends Derive(Unit, HTBaseStats, RecruitCaster) {
	constructor(
		public cell: Cell,
		public blueprint: PlagueDoctorBlueprint = new PlagueDoctorBlueprint({}),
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
		return new BattlePlagueDoctor(this, position, path, hooks);
	}
}
