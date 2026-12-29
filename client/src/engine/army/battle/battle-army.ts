import { AnyBattleProjectile } from "../../projectile/battle/battle-projectile";
import { AnyBattleTower } from "../../constructs/tower/battle/battle-tower";
import { SearchAreaForUnit, SearchAreaForConstruct, SearchTarget } from "../../battle/battlefield/battlefield";
import { SpawnParticle } from "../../area-effect/implementation/spawn-particle";
import { BuffPopup, PopupKind } from "../../area-effect/implementation/buff-popup";
import { AreaEffect } from "../../area-effect/area-effect";
import { GridHooks } from "../../grid/battle-grid";
import { BattlePath } from "../../path/battle/battle-path";
import { AnyBattleBarrack } from "../../constructs/barrack/battle/battle-barrack";
import { AnyBattleUnit } from "../../units/battle/battle-unit";
import { HitBox } from "../../../shared/hitbox/hitboxe";
import { GridPosition } from "../../../shared/position";
import { AnyBattleTile } from "../../tile/battle/battle-tile";
import { AnyBattleTotem } from "../../constructs/totem/battle/battle-totem";
import { BattleFoodEconomy, FoodHooks } from "../../food/battle-food-economy";
import { ArmyBuff, ArmyBuffHooks, Buff, BuffSource } from "./army-buff";
import { EconomyHooks } from "../../gold/army-gold-economy";
import { ImplementsTrait, implementsTrait } from "@ddd-ts/traits";
import { BattleStartTrigger } from "../../../shared/traits/engine/battle-start";
import { TokenUnit } from "../../../shared/traits/engine/token-unit";
import { Furry } from "./furry";
import type { Stats } from "../../stats/stats";
import { AnyBattleCastle } from "../../castle/battle";
import { SpawnQueue } from "./spawn-queue";
import { Tag, hasTag } from "../../../shared/traits/engine/tags/tagged";
import { TEnvironmentElement } from "../../environment/environment";
import { ArmyBattleLog, BattleMetric } from "../../battle-log/battle-log";

export type BattleArmyHooks = {
	random: () => number;
	timer: () => { clock: number };
	addUnits: BattleArmy["enqueueUnit"];
	getDefaultUnit: BattleArmy["getDefaultUnit"];
	removeUnit: BattleArmy["removeUnit"];
	log: BattleArmy["record"];
	addProjectile: BattleArmy["addProjectile"];
	removeProjectile: BattleArmy["removeProjectile"];
	addAreaEffect: BattleArmy["addAreaEffect"];
	removeAreaEffect: BattleArmy["removeAreaEffect"];
	searchTarget: BattleArmy["searchTarget"];
	searchEnemyInArea: BattleArmy["searchEnemyInArea"];
	searchAlliesInArea: BattleArmy["searchAlliesInArea"];
	getEnemyPath: BattleArmy["getEnemyPath"];
	searchEnemyConstructsInArea: BattleArmy["searchEnemyConstructsInArea"];
	searchAlliesConstructsInArea: BattleArmy["searchAlliesConstructsInArea"];
	getEnemyCastle: BattleArmy["getEnemyCastle"];
	getAlliedUnits: () => AnyBattleUnit[];
	getEnemyUnits: () => AnyBattleUnit[];
	getAlliedCastle: () => AnyBattleCastle;
	countAlliedWithTag: (tag: Tag) => number;
	triggerFurry: () => void;
	// Shows a popup over a building for what it gives the army (a buff, food, castle health).
	showGain: (kind: PopupKind, amount: number, source: BuffSource) => void;
	onEnemyCastleHit: (listener: () => void) => void;
	onUnitAdded: (listener: (unit: AnyBattleUnit) => void) => void;
	onEnemyUnitDeath: (listener: (unit: AnyBattleUnit) => void) => void;
	onAlliedStoneShieldBlock: (listener: () => void) => void;
	notifyEnemyCastleHit: () => void;
	alliedArmyBuffHooks: ArmyBuffHooks;
	enemyArmyBuffHooks: ArmyBuffHooks;
	alliedFoodHooks: FoodHooks;
	enemyFoodHooks: FoodHooks;
	gridHooks: GridHooks;
	alliedEconomyHooks: EconomyHooks;
	enemyEconomyHooks: EconomyHooks;
};

// The flat projectile damage the army gives its units goes only to the ones that fire projectiles.
const giveProjectileDamage = (piece: { stats: Stats }, amount: number) => {
	if (amount !== 0 && piece.stats.hasProjectileDamage()) piece.stats.addFlat("projectileDamage", amount);
};

export class BattleArmy {
	units: Map<AnyBattleUnit, AnyBattleBarrack> = new Map();
	areaEffects: Map<AreaEffect, any> = new Map();
	path: BattlePath;
	castle: AnyBattleCastle;
	barracks: AnyBattleBarrack[];
	projectiles: Map<AnyBattleProjectile, any> = new Map();
	towers: AnyBattleTower[];
	tiles: AnyBattleTile[];

	armyBuff: ArmyBuff;
	totems: AnyBattleTotem[];
	furry: Furry;
	private enemyCastleHitListeners: Array<() => void> = [];
	private unitAddedListeners: Array<(unit: AnyBattleUnit) => void> = [];
	private unitDeathListeners: Array<(unit: AnyBattleUnit) => void> = [];
	private stoneShieldBlockListeners: Array<() => void> = [];
	private spawnQueue = new SpawnQueue(this.addUnit.bind(this));

	constructor(
		public foodEconomy: BattleFoodEconomy,
		public searchTarget: SearchTarget,
		public searchEnemyInArea: SearchAreaForUnit,
		public searchEnemyConstructsInArea: SearchAreaForConstruct,
		public searchAlliesConstructsInArea: SearchAreaForConstruct,
		public random: () => number,
		public getTimer: () => { clock: number },
		public getEnemyPath: () => BattlePath,
		public getEnemyCastle: () => AnyBattleCastle,
		public getDefaultUnit: () => ImplementsTrait<typeof TokenUnit>,
		public enemyFoodHooks: FoodHooks,
		public gridHooks: GridHooks,
		public alliedArmyBuffHooks: ArmyBuffHooks,
		public enemyArmyBuffHooks: ArmyBuffHooks,

		public alliedGoldEconomyHooks: EconomyHooks,

		public enemyGoldEconomyHooks: EconomyHooks,
		public getEnemyUnits: () => AnyBattleUnit[] = () => [],
		public log: ArmyBattleLog = new ArmyBattleLog(),
		// Subscribes to the deaths of the other army's units (its `onUnitDeath`), set by the Battlefield.
		public onEnemyUnitDeath: (listener: (unit: AnyBattleUnit) => void) => void = () => {},
		// Colors its gain popups.
		public side: "allied" | "enemy" = "allied",
	) {
		this.surchargeBuffHooks();
		this.furry = new Furry(0, 0, this.getTimer);
	}

	surchargeBuffHooks() {
		const defaultUnitHook = this.alliedArmyBuffHooks.addUnitBuff;
		this.alliedArmyBuffHooks.addUnitBuff = (buff, amount, source) => {
			this.addUnitBuffs(buff, amount);
			defaultUnitHook(buff, amount);
			this.showBuffPopup(buff, amount ?? 1, source);
		};

		const defaultRemoveUnitHook = this.alliedArmyBuffHooks.removeUnitBuff;
		this.alliedArmyBuffHooks.removeUnitBuff = (buff, amount) => {
			const removed = defaultRemoveUnitHook(buff, amount);
			this.removeUnitBuffs(buff, removed);
			return removed;
		};

		const defaultTowerHook = this.alliedArmyBuffHooks.addTowerBuff;
		this.alliedArmyBuffHooks.addTowerBuff = (buff, amount, source) => {
			this.addTowerBuffs(buff, amount);
			defaultTowerHook(buff, amount);
			this.showBuffPopup(buff, amount ?? 1, source);
		};

		const defaultRemoveTowerHook = this.alliedArmyBuffHooks.removeTowerBuff;
		this.alliedArmyBuffHooks.removeTowerBuff = (buff, amount) => {
			const removed = defaultRemoveTowerHook(buff, amount);
			this.removeTowerBuffs(buff, removed);
			return removed;
		};

		const defaultUnitProjectileHook = this.alliedArmyBuffHooks.addUnitProjectileDamage;
		this.alliedArmyBuffHooks.addUnitProjectileDamage = (amount) => {
			for (const unit of this.units.keys()) giveProjectileDamage(unit, amount);
			defaultUnitProjectileHook(amount);
		};
	}

	// A spark from a barrack to where its unit spawns: visual only, whichever barrack produced the unit.
	private sendSpawnSpark(unit: AnyBattleUnit, source: unknown) {
		const barrack = this.barracks.find((candidate) => candidate === source);
		if (!barrack) return;
		const from = barrack.gridShape.getCenterPosition(barrack.cell, barrack.orientation);
		this.addAreaEffect(new SpawnParticle(from, unit.position.clone(), this), barrack);
	}

	private alliedFoodHooks(): FoodHooks {
		const hooks = this.foodEconomy.getHooks();
		const addFood = hooks.addFood;
		hooks.addFood = (amount, source) => {
			addFood(amount);
			this.showBuffPopup("food", amount, source);
		};
		return hooks;
	}

	private buffPopups = new WeakMap<BuffSource, BuffPopup>();
	private placedPopups = new Map<string, BuffPopup>();

	// Shows what a building or a unit gives over its place. What is given while the popup is still showing joins it.
	private showBuffPopup(buff: PopupKind, amount: number, source?: BuffSource) {
		if (!source || amount <= 0) return;
		const open = source.joinKey === undefined ? this.buffPopups.get(source) : this.placedPopups.get(source.joinKey);
		if (open && this.areaEffects.has(open)) {
			open.add(buff, amount);
			return;
		}
		const popup = new BuffPopup(source.position, this, this.side);
		popup.add(buff, amount);
		if (source.joinKey === undefined) this.buffPopups.set(source, popup);
		else this.placedPopups.set(source.joinKey, popup);
		this.addAreaEffect(popup, source);
	}

	// The environment pieces (the trees) of this army's half of the board, set by the Battlefield.
	environment: ImplementsTrait<typeof TEnvironmentElement>[] = [];

	init(
		castle: AnyBattleCastle,
		path: BattlePath,
		towers: AnyBattleTower[],
		barracks: AnyBattleBarrack[],
		tiles: AnyBattleTile[],
		totems: AnyBattleTotem[],
		armyBuff: ArmyBuff,
	) {
		this.castle = castle;
		this.path = path;
		this.towers = towers;
		this.barracks = barracks;
		this.tiles = tiles;
		this.totems = totems;
		this.armyBuff = armyBuff;
	}

	triggerBattleStartEffects() {
		for (const element of [...this.towers, ...this.totems, ...this.barracks, this.castle]) {
			if (implementsTrait(element, BattleStartTrigger)) {
				element.onBattleStart();
			}
		}
	}

	onEnemyCastleHit(listener: () => void) {
		this.enemyCastleHitListeners.push(listener);
	}

	// Called for every unit that joins the army from now on.
	onUnitAdded(listener: (unit: AnyBattleUnit) => void) {
		this.unitAddedListeners.push(listener);
	}

	// Called for each of this army's units that dies, not for the ones that leave by reaching the castle.
	onUnitDeath(listener: (unit: AnyBattleUnit) => void) {
		this.unitDeathListeners.push(listener);
	}

	// Called each time a stone shield blocks a hit to one of this army's units.
	onStoneShieldBlock(listener: () => void) {
		this.stoneShieldBlockListeners.push(listener);
	}

	notifyStoneShieldBlock() {
		for (const listener of [...this.stoneShieldBlockListeners]) listener();
	}

	notifyEnemyCastleHit() {
		for (const listener of [...this.enemyCastleHitListeners]) listener();
	}

	addFurryBuff(unit: AnyBattleUnit) {
		unit.addFurry(this.furry.getFurry());
	}

	addUnitBuffs(buffs: Buff, amount: number = 1) {
		[...this.units.keys()].forEach((unit: AnyBattleUnit) => {
			unit.applyBuff(buffs, amount);
		});
	}

	addTowerBuffs(buffs: Buff, amount: number = 1) {
		this.towers.forEach((tower) => {
			tower.applyBuff(buffs, amount);
		});
	}

	// `amount` is what the army's counter really lost, so the units never lose more than they were given.
	removeUnitBuffs(buffs: Buff, amount: number) {
		if (amount <= 0) return;
		[...this.units.keys()].forEach((unit: AnyBattleUnit) => {
			unit.removeBuff(buffs, amount);
		});
	}

	removeTowerBuffs(buffs: Buff, amount: number) {
		if (amount <= 0) return;
		this.towers.forEach((tower) => {
			tower.removeBuff(buffs, amount);
		});
	}

	// Units added through the hooks wait in the spawn queue, which makes them join with `addUnit` a few ticks apart.
	enqueueUnit(entityRecruit: AnyBattleUnit, source: any) {
		this.sendSpawnSpark(entityRecruit, source);
		this.spawnQueue.enqueue(entityRecruit, source);
	}

	tickSpawnQueue() {
		this.spawnQueue.tick();
	}

	addUnit(entityRecruit: AnyBattleUnit, source: any) {
		entityRecruit.initArmyBuffs(this.armyBuff.getUnitArmyBuffs());
		giveProjectileDamage(entityRecruit, this.armyBuff.unitProjectileDamage);
		this.addFurryBuff(entityRecruit);
		this.units.set(entityRecruit, source);
		entityRecruit.onStoneShieldBlock(() => this.notifyStoneShieldBlock());
		this.record("unitSpawn");
		for (const listener of [...this.unitAddedListeners]) listener(entityRecruit);
	}

	// A unit that reaches the castle leaves with `reason` "castle": it did not die.
	removeUnit(entityRecruit: AnyBattleUnit, reason: "death" | "castle" = "death") {
		if (!this.units.delete(entityRecruit) || reason !== "death") return;
		this.record("unitDie");
		for (const listener of [...this.unitDeathListeners]) listener(entityRecruit);
	}

	// Adds to this army's battle log, at the current battle tick.
	record(metric: BattleMetric, amount = 1) {
		this.log.add(metric, this.getTimer().clock, amount);
	}

	addProjectile(projectile: AnyBattleProjectile, source: any) {
		this.projectiles.set(projectile, source);
	}

	removeProjectile(projectile: AnyBattleProjectile) {
		this.projectiles.delete(projectile);
	}

	addAreaEffect(areaEffect: AreaEffect, source: any) {
		this.areaEffects.set(areaEffect, source);
	}

	removeAreaEffect(areaEffect: AreaEffect) {
		this.areaEffects.delete(areaEffect);
	}

	searchAlliesInArea(areaPosition: GridPosition, hitbox: HitBox): AnyBattleUnit[] {
		const found: AnyBattleUnit[] = [];
		for (const alliedUnit of this.units.keys()) {
			if (alliedUnit.collides(hitbox, areaPosition)) {
				found.push(alliedUnit);
			}
		}
		return found;
	}

	countWithTag(tag: Tag) {
		return [...this.towers, ...this.barracks, ...this.totems, ...this.environment].filter((element) =>
			hasTag(element, tag),
		).length;
	}

	getHooks(): BattleArmyHooks {
		return {
			random: this.random.bind(this),
			timer: this.getTimer.bind(this),
			addUnits: this.enqueueUnit.bind(this),
			getDefaultUnit: this.getDefaultUnit.bind(this),
			removeUnit: this.removeUnit.bind(this),
			log: this.record.bind(this),
			addProjectile: this.addProjectile.bind(this),
			removeProjectile: this.removeProjectile.bind(this),
			addAreaEffect: this.addAreaEffect.bind(this),
			removeAreaEffect: this.removeAreaEffect.bind(this),
			searchTarget: this.searchTarget.bind(this),
			searchEnemyInArea: this.searchEnemyInArea.bind(this),
			searchAlliesInArea: this.searchAlliesInArea.bind(this),
			searchEnemyConstructsInArea: this.searchEnemyConstructsInArea.bind(this),
			searchAlliesConstructsInArea: this.searchAlliesConstructsInArea.bind(this),
			getEnemyPath: this.getEnemyPath.bind(this),
			getEnemyCastle: this.getEnemyCastle.bind(this),
			getAlliedCastle: () => this.castle,
			countAlliedWithTag: (tag) => this.countWithTag(tag),
			getAlliedUnits: () => [...this.units.keys()],
			getEnemyUnits: () => this.getEnemyUnits(),
			triggerFurry: () => this.furry.increaseFurry(),
			showGain: (kind, amount, source) => this.showBuffPopup(kind, amount, source),
			onEnemyCastleHit: this.onEnemyCastleHit.bind(this),
			onUnitAdded: this.onUnitAdded.bind(this),
			onEnemyUnitDeath: (listener) => this.onEnemyUnitDeath(listener),
			onAlliedStoneShieldBlock: this.onStoneShieldBlock.bind(this),
			notifyEnemyCastleHit: this.notifyEnemyCastleHit.bind(this),
			alliedArmyBuffHooks: this.alliedArmyBuffHooks,
			enemyArmyBuffHooks: this.enemyArmyBuffHooks,
			alliedFoodHooks: this.alliedFoodHooks(),
			enemyFoodHooks: this.enemyFoodHooks,
			gridHooks: this.gridHooks,
			alliedEconomyHooks: this.alliedGoldEconomyHooks,
			enemyEconomyHooks: this.enemyGoldEconomyHooks,
		};
	}
}
