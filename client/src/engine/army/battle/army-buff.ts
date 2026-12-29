import type { GridPosition } from "../../../shared/position";
import { STANDARD_CELL_SIZE } from "../../grid/grid-scale";

export type ArmyBuffHooks = {
	addUnitBuff: ArmyBuff["addUnitBuff"];
	getUnitBuff: UnitArmyBuff["getBuff"];
	getUnitBuffs: ArmyBuff["getUnitArmyBuffs"];
	removeUnitBuff: ArmyBuff["removeUnitBuff"];
	addTowerBuff: ArmyBuff["addTowerBuff"];
	removeTowerBuff: ArmyBuff["removeTowerBuff"];
	getTowerBuff: TowerArmyBuff["getBuff"];
	getTowerBuffs: ArmyBuff["getTowerArmyBuffs"];
	addPoisonDamagePercent: ArmyBuff["addPoisonDamagePercent"];
	getPoisonDamagePercent: () => number;
	addHungerDamagePercent: ArmyBuff["addHungerDamagePercent"];
	getHungerDamagePercent: () => number;
	addUnitProjectileDamage: ArmyBuff["addUnitProjectileDamage"];
	getUnitProjectileDamage: () => number;
};
export type Buff = UnitBuff | TowerBuff;

// What gives the army something: the popup rises from its position. A building passes itself. A unit moves and may
// leave the battle, so it passes `gainAt`: a copy of the place, which is where the popup stays.
// Gains of the same cell (a `joinKey`) join the same popup while it shows.
export type BuffSource = { position: GridPosition; joinKey?: string };

export const gainAt = (position: GridPosition): BuffSource => {
	const place = position.clone();
	return {
		position: place,
		joinKey: `${Math.floor(place.x / STANDARD_CELL_SIZE)},${Math.floor(place.y / STANDARD_CELL_SIZE)}`,
	};
};
export type UnitBuff = "movement-speed" | "vitality";
export type TowerBuff = "projectile-damage" | "cast-speed";

// The percent each stack of a buff adds to the stat (Stats.applyArmyBuffs). The unit and tower "cast-speed" buffs
// share this entry's value, but each applies only to its own side: tower buffs reach only towers, unit buffs only units.
export const ArmyBuffPercent: Record<Buff, number> = {
	"movement-speed": 2,
	"cast-speed": 2,
	vitality: 3,
	"projectile-damage": 4,
};

export class ArmyBuff {
	unitArmyBuff: UnitArmyBuff = new UnitArmyBuff();
	towerArmyBuff: TowerArmyBuff = new TowerArmyBuff();
	// Percent added to the damage of the army's poison effects (the Cauldron).
	poisonDamagePercent = 0;

	// Percent added to the hunger damage the army's units take when it can't feed them. The enemy's Reserve Granary
	// raises it, so it is read by the army's own units.
	hungerDamagePercent = 0;

	// Flat damage added to the projectiles the army's units fire (the Fletchery); towers don't get it.
	// BattleArmy gives it to the units that fire projectiles, including the ones that join later.
	unitProjectileDamage = 0;

	addPoisonDamagePercent(percent: number) {
		this.poisonDamagePercent += percent;
	}

	addHungerDamagePercent(percent: number) {
		this.hungerDamagePercent += percent;
	}

	addUnitProjectileDamage(amount: number) {
		this.unitProjectileDamage += amount;
	}

	// `source` is the building that gives the buff, for the popup that shows it (BattleArmy's hooks read it).
	addUnitBuff(buff: UnitBuff, amount = 1, _source?: BuffSource) {
		this.unitArmyBuff.addBuff(buff, amount);
	}

	addTowerBuff(buff: TowerBuff, amount = 1, _source?: BuffSource) {
		this.towerArmyBuff.addBuff(buff, amount);
	}

	// Removes up to `amount` stacks (never more than the army holds) and returns how many it removed.
	removeUnitBuff(buff: UnitBuff, amount = 1) {
		return this.unitArmyBuff.removeBuff(buff, amount);
	}

	removeTowerBuff(buff: TowerBuff, amount = 1) {
		return this.towerArmyBuff.removeBuff(buff, amount);
	}

	getUnitArmyBuffs() {
		return this.unitArmyBuff.getBuffs();
	}

	getTowerArmyBuffs() {
		return this.towerArmyBuff.getBuffs();
	}

	getHooks(): ArmyBuffHooks {
		return {
			addUnitBuff: this.addUnitBuff.bind(this),
			getUnitBuff: (ub: UnitBuff) => this.unitArmyBuff.getBuff(ub),
			getUnitBuffs: this.unitArmyBuff.getBuffs.bind(this),
			removeUnitBuff: this.removeUnitBuff.bind(this),
			addTowerBuff: this.addTowerBuff.bind(this),
			removeTowerBuff: this.removeTowerBuff.bind(this),
			getTowerBuff: (tb: TowerBuff) => this.towerArmyBuff.getBuff(tb),
			getTowerBuffs: this.towerArmyBuff.getBuffs.bind(this),
			addPoisonDamagePercent: this.addPoisonDamagePercent.bind(this),
			getPoisonDamagePercent: () => this.poisonDamagePercent,
			addHungerDamagePercent: this.addHungerDamagePercent.bind(this),
			getHungerDamagePercent: () => this.hungerDamagePercent,
			addUnitProjectileDamage: this.addUnitProjectileDamage.bind(this),
			getUnitProjectileDamage: () => this.unitProjectileDamage,
		};
	}
}

export class UnitArmyBuff {
	buffs: Map<UnitBuff, number> = new Map();

	addBuff(buff: UnitBuff, amount = 1) {
		this.buffs.set(buff, (this.buffs.get(buff) ?? 0) + amount);
	}

	// Removes up to `amount` stacks, never below 0, and returns the number actually removed.
	removeBuff(buff: UnitBuff, amount = 1) {
		const removed = Math.min(Math.max(amount, 0), this.getBuff(buff));
		if (removed === 0) return 0;
		const left = this.getBuff(buff) - removed;
		if (left > 0) this.buffs.set(buff, left);
		else this.buffs.delete(buff);
		return removed;
	}

	getBuffs(): [UnitBuff, number][] {
		return [...this.buffs.entries()];
	}
	getBuff(buff: UnitBuff) {
		return this.buffs.get(buff) ?? 0;
	}
}

export class TowerArmyBuff {
	buffs: Map<TowerBuff, number> = new Map();

	addBuff(buff: TowerBuff, amount = 1) {
		this.buffs.set(buff, (this.buffs.get(buff) ?? 0) + amount);
	}

	// Removes up to `amount` stacks, never below 0, and returns the number actually removed.
	removeBuff(buff: TowerBuff, amount = 1) {
		const removed = Math.min(Math.max(amount, 0), this.getBuff(buff));
		if (removed === 0) return 0;
		const left = this.getBuff(buff) - removed;
		if (left > 0) this.buffs.set(buff, left);
		else this.buffs.delete(buff);
		return removed;
	}

	getBuffs(): [TowerBuff, number][] {
		return [...this.buffs.entries()];
	}
	getBuff(buff: TowerBuff) {
		return this.buffs.get(buff) ?? 0;
	}
}
