import { ImplementsTrait, Subtrait, Trait } from "@ddd-ts/traits";

export class BaseStats {
	private _health: number;
	private _speed: number;
	private _castSpeed: number;
	private _castleDamage: number;
	private _projectileDamage: number;
	private _foodConsumptionOnCast: number;
	private _foodConsumption: number;
	private _summonTime: number;
	private _attackSpeed: number;

	constructor(
		health: number,
		speed: number,
		attackSpeed: number,
		castSpeed: number,
		castleDamage: number,
		projectileDamage: number,
		foodConsumptionOnCast: number,
		foodConsumption: number,
		summonTime: number,
	) {
		this._health = health;
		this._speed = speed;
		this._attackSpeed = attackSpeed;
		this._castSpeed = castSpeed;
		this._castleDamage = castleDamage;
		this._projectileDamage = projectileDamage;
		this._foodConsumptionOnCast = foodConsumptionOnCast;
		this._foodConsumption = foodConsumption;
		this._summonTime = summonTime;
	}

	get health() {
		return this._health;
	}

	get speed() {
		return this._speed;
	}

	get attackSpeed() {
		return this._attackSpeed;
	}

	get castSpeed() {
		return this._castSpeed;
	}

	get castleDamage() {
		return this._castleDamage;
	}

	get projectileDamage() {
		return this._projectileDamage;
	}

	get foodConsumptionOnCast() {
		return this._foodConsumptionOnCast;
	}

	get foodConsumption() {
		return this._foodConsumption;
	}

	get summonTime() {
		return this._summonTime;
	}

	hasCastleDamage() {
		return !Number.isNaN(this.castleDamage);
	}

	hasProjectileDamage() {
		return !Number.isNaN(this.projectileDamage);
	}
}

export type BaseStatsProps = {
	health: number;
	speed: number;
	attackSpeed: number;
	castSpeed: number;
	castleDamage: number;
	projectileDamage: number;
	foodConsumptionOnCast: number;
	foodConsumption: number;
	summonTime: number;
};

export const TBaseStats = (baseStat: BaseStatsProps) =>
	Trait((base) => {
		abstract class BaseStatsTrait extends base {
			stats: BaseStats = new BaseStats(
				baseStat.health,
				baseStat.speed,
				baseStat.attackSpeed,
				baseStat.castSpeed,
				baseStat.castleDamage,
				baseStat.projectileDamage,
				baseStat.foodConsumptionOnCast,
				baseStat.foodConsumption,
				baseStat.summonTime,
			);
		}
		return BaseStatsTrait;
	});

export const HTBaseStats = Subtrait([TBaseStats({} as BaseStatsProps)], (base, param) => {
	return class BaseStatsTrait extends base {
		declare stats: BaseStats;
		constructor(props: { statsHolder: ImplementsTrait<ReturnType<typeof TBaseStats>> } & typeof param) {
			super(props);
			this.stats = props.statsHolder.stats;
		}
	};
});
