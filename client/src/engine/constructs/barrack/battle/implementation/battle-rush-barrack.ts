import { Cell, GridPosition } from "../../../../../shared/position";
import { AnyUnit } from "../../../../units/recruit/unit";
import { BattleArmyHooks } from "../../../../army/battle/battle-army";
import { Derive } from "@ddd-ts/traits";
import { HTSynergy } from "../../../../../shared/traits/engine/synergy";
import { BattleStartTrigger } from "../../../../../shared/traits/engine/battle-start";
import { barrackNameCastSpeedPercent } from "../../barrack-name-synergy";
import { BattleBarrack } from "../battle-barrack";
import { RushBarrack } from "../../recruit/implementation/rush-barrack";
import { BoardOrientation } from "../../../../../shared/traits/engine/core/board-orientation";
import { PermanentBuff } from "../../../../army/battle/permanent-buff";

// Summons like the basic barrack at its faster cast speed, and every unit it summons eats more: a permanent buff
// on its food upkeep (paid every 2 seconds) for as long as it lives.
export class RushBattleBarrack extends Derive(BattleBarrack, HTSynergy, BattleStartTrigger) {
	castCost: number;

	constructor(
		public readonly barrack: RushBarrack,
		public readonly position: GridPosition,
		public readonly cell: Cell,
		public readonly hooks: BattleArmyHooks,
		public readonly unitRecruit: AnyUnit | null,
		override orientation: BoardOrientation,
	) {
		super({
			casterRecruit: barrack,
			imageDrawable: barrack,
			maxHealth: barrack.stats.health,
			castleDamage: barrack.stats.castleDamage,
			projectileDamage: barrack.stats.projectileDamage,
			movementSpeed: barrack.stats.speed,
			castSpeed: barrack.stats.castSpeed,
			attackSpeed: barrack.stats.attackSpeed,
			foodCost: barrack.stats.foodConsumptionOnCast,
			onDeath: () => {},
			hitboxHolder: barrack,
			descriptor: barrack,
			tagHolder: barrack,
			rarityHolder: barrack,
			synergy: barrack,
			battleStartRecruit: barrack,
		});
		this.castCost = this.bondedUnit.stats.summonTime;
		this.gridShape = barrack.gridShape;
		this.summonedUpkeep = new PermanentBuff(hooks, null, "foodCost", barrack.blueprint.extraFoodPerUnit);
	}

	readonly summonedUpkeep: PermanentBuff;

	onBattleStart(): void {
		const neighbors = this.hooks.gridHooks.getRelativeNeighborsInArmy(
			this.cell,
			this.patternEffect.getRelativeCells(this.orientation),
		);
		this.stats.basePercentStat.castSpeed += barrackNameCastSpeedPercent(this.barrack.description.name, neighbors);
	}

	onCastResolve(): void {
		const path = this.hooks.getEnemyPath();
		const spawnPoint = this.hooks.getAlliedCastle().spawnPosition.clone();
		const unit = this.bondedUnit.toBattle(spawnPoint, path, this.hooks);
		this.summonedUpkeep.target(unit);
		this.hooks.addUnits(unit, this);
		this.launchSpawnParticle(spawnPoint);
		this.finishCast();
	}
}
