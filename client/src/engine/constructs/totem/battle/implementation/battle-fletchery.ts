import { Derive, ImplementsTrait, implementsTrait } from "@ddd-ts/traits";
import { BattleArmyHooks } from "../../../../army/battle/battle-army";
import { Cell, GridPosition } from "../../../../../shared/position";
import { BattleTotem } from "../battle-totem";
import { HTSynergy } from "../../../../../shared/traits/engine/synergy";
import { BattleStartTrigger } from "../../../../../shared/traits/engine/battle-start";
import { BoardOrientation } from "../../../../../shared/traits/engine/core/board-orientation";
import { HaveStats } from "../../../../stats/stats";
import { Fletchery } from "../../recruit/implementation/fletchery";

// At battle start: +1 flat projectile damage to the army's units (see ArmyBuff.unitProjectileDamage),
// and the tower on its star casts faster.
export class BattleFletchery extends Derive(BattleTotem, HTSynergy, BattleStartTrigger) {
	constructor(
		public fletchery: Fletchery,
		readonly hooks: BattleArmyHooks,
		public readonly position: GridPosition,
		public readonly cell: Cell,
		override orientation: BoardOrientation,
	) {
		super({
			synergy: fletchery,
			tagHolder: fletchery,
			rarityHolder: fletchery,
			imageDrawable: fletchery,
			hitboxHolder: fletchery,
			battleStartRecruit: fletchery,
			descriptor: fletchery,
		});
		this.gridShape = fletchery.gridShape;
	}

	onBattleStart() {
		const { blueprint } = this.fletchery;
		this.hooks.alliedArmyBuffHooks.addUnitProjectileDamage(blueprint.projectileDamage);
		for (const tower of this.starTowers()) tower.stats.basePercentStat.castSpeed += blueprint.towerCastSpeedPercent;
	}

	private starTowers() {
		const neighbors = this.hooks.gridHooks.getRelativeNeighborsInArmy(
			this.cell,
			this.patternEffect.getRelativeCells(this.orientation),
		);
		return neighbors.filter(
			(element): element is NonNullable<typeof element> & ImplementsTrait<typeof HaveStats> =>
				this.patternEffect.patternCondition(element) && !!element && implementsTrait(element, HaveStats),
		);
	}

	tick() {}
}
