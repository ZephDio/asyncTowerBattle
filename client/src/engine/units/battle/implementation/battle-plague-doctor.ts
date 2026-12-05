import { Derive } from "@ddd-ts/traits";
import { TBattleUnit } from "../battle-unit";
import { Cast, Caster } from "../../../../shared/traits/engine/cast";
import { PlagueDoctor } from "../../recruit/implementation/plague-doctor";
import { GridPosition } from "../../../../shared/position";
import { BattlePath } from "../../../path/battle/battle-path";
import { PathFinder } from "../../../battle/path-finder";
import { BattleArmyHooks } from "../../../army/battle/battle-army";
import { UnitResources } from "../../../../renderer/resources/unit.resources";

// Starves a random enemy unit on each cast, and bites harder at the castle once the enemy army hits a famine.
export class BattlePlagueDoctor extends Derive(TBattleUnit, Caster) {
	override idleSheet = UnitResources.plagueDoctorSheet;
	pathFinder: PathFinder;
	private famineBonusGiven = false;

	constructor(
		private readonly recruit: PlagueDoctor,
		public position: GridPosition,
		public enemyPath: BattlePath,
		public hooks: BattleArmyHooks,
	) {
		super({
			casterRecruit: recruit,
			imageDrawable: recruit,
			maxHealth: recruit.stats.health,
			castleDamage: recruit.stats.castleDamage,
			projectileDamage: recruit.stats.projectileDamage,
			attackSpeed: recruit.stats.attackSpeed,
			movementSpeed: recruit.stats.speed,
			castSpeed: recruit.stats.castSpeed,
			foodCost: recruit.stats.foodConsumption,
			onDeath: () => this.hooks.removeUnit(this),
			hitboxHolder: recruit,
			descriptor: recruit,
			tagHolder: recruit,
			rarityHolder: recruit,
		});
		this.pathFinder = new PathFinder(enemyPath.getNodes());
		this.hooks.enemyFoodHooks.onFamine(() => this.giveFamineBonus());
	}

	// Once per unit, whether the famine came before it spawned or after.
	private giveFamineBonus() {
		if (this.famineBonusGiven) return;
		this.famineBonusGiven = true;
		this.stats.addFlat("castleDamage", this.recruit.blueprint.famineCastleDamage);
	}

	starveEnemy() {
		const targets = this.hooks.getEnemyUnits().filter((unit) => unit.isAlive());
		const target = targets[Math.floor(this.hooks.random() * targets.length)];
		target?.starve();
		this.finishCast();
	}

	casts() {
		this.castInProgress = new Cast(this, this.starveEnemy.bind(this));
	}

	override tick(): void {
		if (this.hooks.enemyFoodHooks.hasHitFamine()) this.giveFamineBonus();
		super.tick();
		this.tickCast();
	}
}
