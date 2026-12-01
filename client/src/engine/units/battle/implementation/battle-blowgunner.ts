import { Derive } from "@ddd-ts/traits";
import { GridPosition } from "../../../../shared/position";
import { BattleArmyHooks } from "../../../army/battle/battle-army";
import { BattlePath } from "../../../path/battle/battle-path";
import { PathFinder } from "../../../battle/path-finder";
import { TBattleUnit } from "../battle-unit";
import { Cast, Caster } from "../../../../shared/traits/engine/cast";
import { secondsToFrame } from "../../../../shared/seconds";
import { Blowgunner } from "../../recruit/implementation/blowgunner";
import { BattlePoisonDart } from "../../../projectile/battle/implementation/battle-poison-dart";
import { UnitResources } from "../../../../renderer/resources/unit.resources";

// Blows a poison dart straight down the board on each cast, like the Elf's arrow.
export class BattleBlowgunner extends Derive(TBattleUnit, Caster) {
	override idleSheet = UnitResources.blowgunnerSheet;
	pathFinder: PathFinder;

	constructor(
		private readonly recruit: Blowgunner,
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
			movementSpeed: recruit.stats.speed,
			attackSpeed: recruit.stats.attackSpeed,
			castSpeed: recruit.stats.castSpeed,
			foodCost: recruit.stats.foodConsumption,
			onDeath: () => this.hooks.removeUnit(this),
			hitboxHolder: recruit,
			descriptor: recruit,
			tagHolder: recruit,
			rarityHolder: recruit,
		});
		this.pathFinder = new PathFinder(enemyPath.getNodes());
	}

	blowDart() {
		const vector = this.hooks.gridHooks.getRelativeDirection().below;
		this.hooks.addProjectile(
			new BattlePoisonDart(
				this.recruit.blueprint.getProjectile(),
				this.position.clone(),
				this.hooks,
				this.stats.projectileDamage,
				secondsToFrame(this.recruit.blueprint.poisonSeconds),
				vector,
			),
			this,
		);
		this.finishCast();
	}

	casts(): void {
		this.castInProgress = new Cast(this, this.blowDart.bind(this));
	}

	override tick() {
		super.tick();
		this.tickCast();
	}
}
