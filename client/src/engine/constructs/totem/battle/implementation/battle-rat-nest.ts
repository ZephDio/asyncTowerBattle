import { Derive } from "@ddd-ts/traits";
import { BattleArmyHooks } from "../../../../army/battle/battle-army";
import { Cell, GridPosition } from "../../../../../shared/position";
import { CasterTotem } from "../battle-totem";
import { HTSynergy } from "../../../../../shared/traits/engine/synergy";
import { BattleStartTrigger } from "../../../../../shared/traits/engine/battle-start";
import { Cast } from "../../../../../shared/traits/engine/cast";
import { BoardOrientation } from "../../../../../shared/traits/engine/core/board-orientation";
import { RatNest } from "../../recruit/implementation/rat-nest";

// Every cast removes food from the enemy army.
export class BattleRatNest extends Derive(CasterTotem, HTSynergy, BattleStartTrigger) {
	// Food each cast removes, raised at battle start by the Food monuments on its stars.
	removedFood: number;

	constructor(
		public ratNest: RatNest,
		readonly hooks: BattleArmyHooks,
		public readonly position: GridPosition,
		public readonly cell: Cell,
		override orientation: BoardOrientation,
	) {
		super({
			synergy: ratNest,
			tagHolder: ratNest,
			rarityHolder: ratNest,
			imageDrawable: ratNest,
			hitboxHolder: ratNest,
			battleStartRecruit: ratNest,
			casterRecruit: ratNest,
			maxHealth: ratNest.stats.health,
			castleDamage: ratNest.stats.castleDamage,
			projectileDamage: ratNest.stats.projectileDamage,
			attackSpeed: ratNest.stats.attackSpeed,
			movementSpeed: ratNest.stats.speed,
			castSpeed: ratNest.stats.castSpeed,
			foodCost: ratNest.stats.foodConsumptionOnCast,
			onDeath: () => {},
			descriptor: ratNest,
		});
		this.gridShape = ratNest.gridShape;
		this.removedFood = ratNest.blueprint.removedFood;
	}

	onBattleStart() {
		const { blueprint } = this.ratNest;
		const stars = this.hooks.gridHooks.getRelativeNeighborsInArmy(
			this.cell,
			this.patternEffect.getRelativeCells(this.orientation),
		);
		// A monument covering several stars counts once.
		const foodMonuments = new Set(stars.filter((star) => this.patternEffect.patternCondition(star))).size;
		this.removedFood = blueprint.removedFood + blueprint.removedFoodPerFoodMonument * foodMonuments;
	}

	tick() {
		this.stats.tick();
		this.tickCast();
	}

	casts() {
		this.castInProgress = new Cast(this, this.onCastResolve.bind(this));
	}

	onCastResolve() {
		this.hooks.enemyFoodHooks.removeFood(this.removedFood);
		this.finishCast();
	}
}
