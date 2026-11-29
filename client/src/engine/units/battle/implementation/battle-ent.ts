import { GridPosition } from "../../../../shared/position";
import { BattleArmyHooks } from "../../../army/battle/battle-army";
import { BattlePath } from "../../../path/battle/battle-path";
import { PathFinder } from "../../../battle/path-finder";
import { Derive, implementsTrait } from "@ddd-ts/traits";
import { TBattleUnit } from "../battle-unit";
import { Cast, Caster } from "../../../../shared/traits/engine/cast";
import { Ent } from "../../recruit/implementation/ent";
import { AnyBattleConstruct } from "../../../constructs/construct";
import { Rooted } from "../../../stats/status/rooted";
import { UnitResources } from "../../../../renderer/resources/unit.resources";

// Max health the Ent gains per Forest piece of its army, added to its base max health.
const FOREST_MAX_HEALTH = 3;

export class BattleEnt extends Derive(TBattleUnit, Caster) {
	override idleSheet = UnitResources.entSheet;
	pathFinder: PathFinder;

	constructor(
		recruit: Ent,
		public position: GridPosition,
		public enemyPath: BattlePath,
		public hooks: BattleArmyHooks,
	) {
		super({
			casterRecruit: recruit,
			imageDrawable: recruit,
			maxHealth: recruit.stats.health + FOREST_MAX_HEALTH * hooks.countAlliedWithTag("Forest"),
			castleDamage: recruit.stats.castleDamage,
			projectileDamage: recruit.stats.projectileDamage,
			movementSpeed: recruit.stats.speed,
			attackSpeed: recruit.stats.attackSpeed,
			castSpeed: recruit.stats.castSpeed,
			foodCost: recruit.stats.foodConsumption,
			range: recruit.stats.range,
			onDeath: () => this.hooks.removeUnit(this),
			hitboxHolder: recruit,
			descriptor: recruit,
			tagHolder: recruit,
			rarityHolder: recruit,
		});
		this.pathFinder = new PathFinder(enemyPath.getNodes());
	}

	root() {
		const selectTargetCriteria = (construct: AnyBattleConstruct, distanceSqrd: number) => {
			return implementsTrait(construct, Caster) && distanceSqrd < 30 * 30 && !construct.stats.conditions.has("rooted");
		};
		const target = this.hooks.searchEnemyConstructsInArea(this.position, selectTargetCriteria);
		if (target && implementsTrait(target, Caster)) {
			target.addCondition(new Rooted());
			this.finishCast();
		}
	}

	casts() {
		this.castInProgress = new Cast(this, this.root.bind(this));
	}

	override tick() {
		super.tick();
		this.tickCast();
	}
}
