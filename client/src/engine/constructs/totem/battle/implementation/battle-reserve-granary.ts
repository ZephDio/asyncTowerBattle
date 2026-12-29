import { Derive } from "@ddd-ts/traits";
import { BattleArmyHooks } from "../../../../army/battle/battle-army";
import { Buff, TowerBuff, UnitBuff } from "../../../../army/battle/army-buff";
import { Cell, GridPosition } from "../../../../../shared/position";
import { BattleStartTrigger } from "../../../../../shared/traits/engine/battle-start";
import { BoardOrientation } from "../../../../../shared/traits/engine/core/board-orientation";
import { BattleTotem } from "../battle-totem";
import { ReserveGranary } from "../../recruit/implementation/reserve-granary";

const UNIT_BUFFS: UnitBuff[] = ["movement-speed", "vitality"];
const TOWER_BUFFS: TowerBuff[] = ["projectile-damage", "cast-speed"];
const BUFFS: Buff[] = [...UNIT_BUFFS, ...TOWER_BUFFS];

// Makes the enemy's hunger hurt more, and rewards its army the first time the enemy can't feed its own.
export class BattleReserveGranary extends Derive(BattleTotem, BattleStartTrigger) {
	// The enemy's famine pays only once.
	hasRewarded = false;

	constructor(
		public granary: ReserveGranary,
		readonly hooks: BattleArmyHooks,
		public readonly position: GridPosition,
		public readonly cell: Cell,
		override orientation: BoardOrientation,
	) {
		super({
			battleStartRecruit: granary,
			imageDrawable: granary,
			hitboxHolder: granary,
			descriptor: granary,
			tagHolder: granary,
			rarityHolder: granary,
		});
		this.gridShape = granary.gridShape;
	}

	onBattleStart() {
		const { blueprint } = this.granary;
		this.hooks.enemyArmyBuffHooks.addHungerDamagePercent(blueprint.hungerDamagePercent);
		// Each enemy unit that dies (not one reaching the castle) moves food from the enemy to this army
		this.hooks.onEnemyUnitDeath(() => {
			this.hooks.alliedFoodHooks.addFood(blueprint.foodPerEnemyDeath, this);
			this.hooks.enemyFoodHooks.removeFood(blueprint.foodPerEnemyDeath);
		});
	}

	tick() {
		if (this.hasRewarded || !this.hooks.enemyFoodHooks.hasHitFamine()) return;
		this.hasRewarded = true;
		for (let i = 0; i < this.granary.blueprint.famineBuffs; i++) {
			this.giveRandomBuff();
		}
	}

	// One stack of a buff drawn from the four army buffs, on the battle's seeded random.
	giveRandomBuff() {
		const buff = BUFFS[Math.floor(this.hooks.random() * BUFFS.length)];
		if (!buff) return;
		const hooks = this.hooks.alliedArmyBuffHooks;
		if (buff === "movement-speed" || buff === "vitality") hooks.addUnitBuff(buff, 1, this);
		else hooks.addTowerBuff(buff, 1, this);
	}
}
