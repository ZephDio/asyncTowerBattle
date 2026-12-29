import { Derive } from "@ddd-ts/traits";
import { BattleArmyHooks } from "../../../../army/battle/battle-army";
import { Cell, GridPosition } from "../../../../../shared/position";
import { BattleTower } from "../battle-tower";
import { BoardOrientation } from "../../../../../shared/traits/engine/core/board-orientation";
import { BattleStartTrigger } from "../../../../../shared/traits/engine/battle-start";
import { AnyBattleUnit } from "../../../../units/battle/battle-unit";
import { Mortar } from "../../recruit/implementation/mortar";
import { Rocket } from "../../../../projectile/blueprint/implementation/rocket";
import { BattleRocket } from "../../../../projectile/battle/implementation/battle-rocket";

export class BattleMortar extends Derive(BattleTower, BattleStartTrigger) {
	constructor(
		private readonly recruit: Mortar,
		hooks: BattleArmyHooks,
		public readonly position: GridPosition,
		public readonly cell: Cell,
		orientation: BoardOrientation,
	) {
		super({
			recruit,
			orientation,
			hooks,
			casterRecruit: recruit,
			battleStartRecruit: recruit,
			imageDrawable: recruit,
			maxHealth: recruit.stats.health,
			castleDamage: recruit.stats.castleDamage,
			projectileDamage: recruit.stats.projectileDamage,
			movementSpeed: recruit.stats.speed,
			castSpeed: recruit.stats.castSpeed,
			attackSpeed: recruit.stats.attackSpeed,
			foodCost: recruit.stats.foodConsumptionOnCast,
			onDeath: () => {},
			hitboxHolder: recruit,
			descriptor: recruit,
			tagHolder: recruit,
			rarityHolder: recruit,
		});
	}

	// Each star on the board with nothing on it speeds the cast up. The stars are read one at a time: a piece covering
	// several of them is only reported on the first one when they are read together.
	onBattleStart(): void {
		const { gridHooks } = this.hooks;
		const empty = this.recruit.tower.patternEffect
			.getRelativeCells(this.orientation)
			.filter(
				(star) =>
					gridHooks.isInArmy(this.cell.add(star)) && !gridHooks.getRelativeNeighborsInArmy(this.cell, [star])[0],
			);
		this.stats.basePercentStat.castSpeed += empty.length * this.recruit.tower.castSpeedPercentPerEmptyStar;
	}

	private isEnemyInTargetZone(enemyUnit: AnyBattleUnit) {
		return enemyUnit.isAlive() && this.isInTargetZone(this.hooks.gridHooks.getCell(enemyUnit.position));
	}

	// Called when the shell goes off: the army gains a tower cast speed stack if it hit enough units.
	private onExplode(hit: AnyBattleUnit[]) {
		if (hit.length < this.recruit.tower.unitsForBuff) return;
		this.hooks.alliedArmyBuffHooks.addTowerBuff("cast-speed", 1, this);
	}

	private shoot(target: AnyBattleUnit) {
		const start = new GridPosition({ x: this.position.x, y: this.position.y });
		this.hooks.addProjectile(
			new BattleRocket(new Rocket(), start, this.hooks, target, this.stats.projectileDamage, this.onExplode.bind(this)),
			this,
		);
	}

	// Waits, with the cast ready, until an enemy walks into its target cell, then shells it
	onCastResolve(): void {
		const target = this.hooks.searchTarget(this.position, this.isEnemyInTargetZone.bind(this));
		if (!target) return;
		const sucess = this.hooks.alliedFoodHooks.consumeFood(this.stats.foodCost);
		if (sucess) this.shoot(target);
		this.finishCast(sucess);
	}
}
