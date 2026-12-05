import { implementsTrait, ImplementsTrait, Trait } from "@ddd-ts/traits";
import { Status } from "../../shared/traits/engine/status";
import { ArmyBuffPercent, Buff } from "../army/battle/army-buff";
import { TDrawable } from "../../shared/traits/render/drawable";

export const HaveStats = Trait((base) => {
	abstract class HaveStats extends base {
		stats: Stats;
		addCondition(condition: ImplementsTrait<typeof Status>) {
			this.stats.addCondition(condition);
		}

		addBoon(boon: ImplementsTrait<typeof Status>) {
			this.stats.addBoon(boon);
		}

		initArmyBuffs(buffs: [Buff, number][]) {
			this.stats.applyArmyBuffs(buffs);
		}

		applyBuff(buff: Buff, amount: number) {
			this.stats.applyArmyBuffs([[buff, amount]]);
		}

		removeBuff(buff: Buff, amount: number) {
			this.stats.removeArmyBuffs([[buff, amount]]);
		}

		removeCondition(condition: ImplementsTrait<typeof Status>) {
			this.stats.removeCondition(condition);
		}

		removeBoon(boon: ImplementsTrait<typeof Status>) {
			this.stats.removeBoon(boon);
		}

		private stoneShieldBlockListeners: Array<() => void> = [];

		// Called each time a stone shield blocks a hit to this element.
		onStoneShieldBlock(listener: () => void) {
			this.stoneShieldBlockListeners.push(listener);
		}

		takeHit(hitDamage: number) {
			const stoneShield = this.stats.getStoneShieldBoon();
			if (stoneShield) {
				this.stats.removeBoon(stoneShield);
				for (const listener of [...this.stoneShieldBlockListeners]) listener();
				return;
			}
			this.stats.takeDamage(hitDamage);
		}

		heal(amount: number) {
			this.stats.heal(amount);
		}

		die() {
			this.stats.die();
		}

		addFurry(amount: number) {
			this.stats.addMaxHealth(amount, true);
			this.stats.basePercentStat.movementSpeed += amount;
		}

		getRenderableStatus() {
			return this.stats.getRenderableStatus();
		}

		constructor(props: {
			maxHealth: number;
			castleDamage: number;
			projectileDamage: number;
			movementSpeed: number;
			attackSpeed: number;
			castSpeed: number;
			foodCost: number;
			onDeath: () => void;
		}) {
			super(props);
			this.stats = new Stats(
				props.maxHealth,
				props.castleDamage,
				props.projectileDamage,
				props.movementSpeed,
				props.castSpeed,
				props.attackSpeed,
				props.foodCost,
				props.onDeath,
			);
		}
	}
	return HaveStats;
});

// The stats that take flat bonuses and percent modifiers.
export type FlatStat = "castleDamage" | "projectileDamage" | "movementSpeed" | "maxHealth" | "foodCost" | "castSpeed";

// The stats whose keyed modifiers add up when positive and multiply when negative. Max health has its own healing logic.
export type ModifiableStat = Exclude<FlatStat, "maxHealth">;
const MODIFIABLE_STATS: ModifiableStat[] = [
	"castleDamage",
	"projectileDamage",
	"movementSpeed",
	"foodCost",
	"castSpeed",
];

export class Stats {
	private _health: number;
	private _maxHealth: number;
	private _castleDamage: number;
	private _projectileDamage: number;
	private _movementSpeed: number;
	private _foodCost: number;
	private _castSpeed: number;
	private _attackSpeed: number;

	public basePercentStat = {
		castleDamage: 100,
		projectileDamage: 100,
		movementSpeed: 100,
		maxHealth: 100,
		foodCost: 100,
		castSpeed: 100,
	};

	// Flat bonuses, added to the base value before the percent modifiers: (base + flat) * percent.
	public flatStat: Record<FlatStat, number> = {
		castleDamage: 0,
		projectileDamage: 0,
		movementSpeed: 0,
		maxHealth: 0,
		foodCost: 0,
		castSpeed: 0,
	};

	// Percent modifiers by source. Increases add up with basePercentStat, reductions each multiply the stat.
	private modifiers = Object.fromEntries(MODIFIABLE_STATS.map((stat) => [stat, new Map<string, number>()])) as Record<
		ModifiableStat,
		Map<string, number>
	>;

	public conditions: Map<string, ImplementsTrait<typeof Status>> = new Map();
	public boons: Map<string, ImplementsTrait<typeof Status>> = new Map();

	constructor(
		maxHealth: number,
		castleDamage: number,
		projectileDamage: number,
		speed: number,
		castSpeed: number,
		attackSpeed: number,
		foodCost: number,
		public onDeath: () => void,
	) {
		this._health = maxHealth;
		this._maxHealth = maxHealth;
		this._castleDamage = castleDamage;
		this._projectileDamage = projectileDamage;
		this._movementSpeed = speed;
		this._castSpeed = castSpeed;
		this._attackSpeed = attackSpeed;
		this._foodCost = foodCost;
	}

	applyArmyBuffs(buffs: [Buff, number][]) {
		buffs.forEach(([buff, stacks]) => this.shiftArmyBuff(buff, stacks * ArmyBuffPercent[buff]));
	}

	// The reverse of applyArmyBuffs for the same stacks. The army only removes stacks it gave, so every other source
	// (flat bonuses, furry, modifiers) is left as it is: each stat is recomputed from its parts.
	removeArmyBuffs(buffs: [Buff, number][]) {
		buffs.forEach(([buff, stacks]) => this.shiftArmyBuff(buff, -stacks * ArmyBuffPercent[buff]));
	}

	// Moves the percent a buff adds to its stat. A positive percent in max health comes with as much health (see
	// addPercentMaxHealth); a negative one keeps the current health, capped to the new max health.
	private shiftArmyBuff(buff: Buff, percent: number) {
		switch (buff) {
			case "movement-speed":
				this.basePercentStat.movementSpeed += percent;
				break;
			case "cast-speed":
				this.basePercentStat.castSpeed += percent;
				break;
			case "vitality":
				if (percent >= 0) this.addMaxHealth(percent, true);
				else this.removePercentMaxHealth(-percent);
				break;
			case "projectile-damage":
				this.basePercentStat.projectileDamage += percent;
				break;
		}
	}

	hasProjectileDamage() {
		return !Number.isNaN(this._projectileDamage);
	}

	// Values before any percent modifier, used to tell buffed stats from debuffed ones.
	get base() {
		return {
			maxHealth: this._maxHealth,
			castleDamage: this._castleDamage,
			projectileDamage: this._projectileDamage,
			movementSpeed: this._movementSpeed,
			castSpeed: this._castSpeed,
			foodCost: this._foodCost,
		};
	}

	get health() {
		return this._health;
	}

	// The base value plus the flat bonuses, before any percent modifier.
	private flatValue(stat: FlatStat) {
		return this.base[stat] + this.flatStat[stat];
	}

	setModifier(stat: ModifiableStat, source: string, percent: number) {
		this.modifiers[stat].set(source, percent);
	}

	clearModifier(stat: ModifiableStat, source: string) {
		this.modifiers[stat].delete(source);
	}

	private percentOf(stat: FlatStat) {
		let added = this.basePercentStat[stat];
		let factor = 1;
		if (stat !== "maxHealth") {
			for (const percent of this.modifiers[stat].values()) {
				if (percent >= 0) added += percent;
				else factor *= Math.max(0, 1 + percent / 100);
			}
		}
		return Math.max(0, added / 100) * factor;
	}

	private boosted(stat: FlatStat) {
		return this.flatValue(stat) * this.percentOf(stat);
	}

	get maxHealth() {
		return this.boosted("maxHealth");
	}

	// Damage a unit deals to the enemy castle when it arrives.
	get castleDamage() {
		return this.boosted("castleDamage");
	}

	// Damage of the projectiles and area effects a piece fires. Independent from castleDamage.
	get projectileDamage() {
		return this.boosted("projectileDamage");
	}

	get movementSpeed() {
		return this.boosted("movementSpeed");
	}

	get castSpeed() {
		return this.boosted("castSpeed");
	}

	get attackSpeed() {
		return this._attackSpeed;
	}

	get foodCost() {
		return this.boosted("foodCost");
	}

	// A permanent flat bonus, applied before the percent modifiers. More max health comes with as much health.
	addFlat(stat: FlatStat, amount: number) {
		const before = this.maxHealth;
		this.flatStat[stat] += amount;
		this._health += this.maxHealth - before;
	}

	// A caged unit is immune to every damage but its hunger (see takeHungerDamage).
	get isCaged() {
		return this.conditions.has("caged");
	}

	takeDamage(damage: number) {
		if (this.isCaged) return;
		this.takeHungerDamage(damage);
	}

	// Damage nothing protects from: what a unit takes when the army can't feed it, caged or not.
	takeHungerDamage(damage: number) {
		this._health -= damage;
		if (this._health <= 0) {
			this.onDeath();
		}
	}

	getStoneShieldBoon() {
		return this.boons.get("stoneShield");
	}

	addMaxHealth(amount: number, percent: boolean = false) {
		if (!percent) return this.addFlat("maxHealth", amount);
		this.addPercentMaxHealth(amount);
	}

	// A percent of the base max health plus its flat bonuses, with as much health.
	private addPercentMaxHealth(amount: number) {
		this.basePercentStat.maxHealth += amount;
		this._health += amount * (this.flatValue("maxHealth") / 100);
	}

	// Takes a percent off the max health: the current health stays unless it is above the new max health.
	private removePercentMaxHealth(amount: number) {
		this.basePercentStat.maxHealth -= amount;
		this._health = Math.min(this._health, this.maxHealth);
	}

	heal(amount: number) {
		this._health = Math.min(this.maxHealth, this._health + amount);
	}

	die() {
		this._health = 0;
		this.onDeath();
	}

	canMove() {
		return !this.conditions.has("stunned") && !this.isCaged;
	}

	removeCondition(condition: ImplementsTrait<typeof Status>) {
		condition.onRemove();
		this.conditions.delete(condition.key);
	}

	removeBoon(boon: ImplementsTrait<typeof Status>) {
		boon.onRemove();
		this.boons.delete(boon.key);
	}

	addCondition(condition: ImplementsTrait<typeof Status>) {
		condition.setStats(this);
		const alreadyAffected = this.conditions.get(condition.key);
		if (alreadyAffected) {
			alreadyAffected.stack(condition);
			return;
		}
		this.conditions.set(condition.key, condition);
	}

	addBoon(boon: ImplementsTrait<typeof Status>) {
		boon.setStats(this);
		const alreadyAffected = this.boons.get(boon.key);
		if (alreadyAffected) {
			alreadyAffected.stack(boon);
			return;
		}
		this.boons.set(boon.key, boon);
	}

	getRenderableStatus() {
		return [...this.conditions.values(), ...this.boons.values()].filter((status) => {
			return implementsTrait(status, TDrawable);
		});
	}

	tick() {
		this.conditions.forEach((status) => {
			status.tick();
		});
		this.boons.forEach((status) => {
			status.tick();
		});
	}
}
