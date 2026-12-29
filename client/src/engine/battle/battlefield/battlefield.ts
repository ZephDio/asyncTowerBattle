import { Army } from "../../army/army";
import { AnyBattleUnit } from "../../units/battle/battle-unit";
import { BattleArmy } from "../../army/battle/battle-army";
import { Battle } from "../battle";
import { Physic } from "../../../shared/physic";
import { HitBox } from "../../../shared/hitbox/hitboxe";
import { Cell, GridPosition } from "../../../shared/position";
import { BattleGrid } from "../../grid/battle-grid";
import { AnyBattleBarrack } from "../../constructs/barrack/battle/battle-barrack";
import { BattlePath } from "../../path/battle/battle-path";
import { ArmyBuff } from "../../army/battle/army-buff";
import { AnyBattleConstruct } from "../../constructs/construct";
import { BattleLog } from "../../battle-log/battle-log";

export type SearchTarget = Battlefield["searchAlliedUnitTarget"] | Battlefield["searchEnemyUnitTarget"];
export type SearchAreaForUnit = Battlefield["searchAlliesInArea"] | Battlefield["searchEnemiesInArea"];
export type SearchAreaForConstruct =
	| Battlefield["searchAlliesConstructInArea"]
	| Battlefield["searchEnemiesConstructInArea"];
export class Battlefield {
	public alliedArmy: BattleArmy;
	public enemyArmy: BattleArmy;
	public grid: BattleGrid;
	private enemyCastleFell = false;
	private alliedCastleFell = false;

	constructor(
		alliedArmy: Army,
		enemyArmy: Army,
		public onBattleOver: Battle["handleBattleOver"],
		public random: () => number,
		public timer: { clock: number },
		public log: BattleLog = new BattleLog(),
	) {
		const { alliedBattleArmy, enemyBattleArmy, battleGrid } = this.init(alliedArmy, enemyArmy);
		this.alliedArmy = alliedBattleArmy;
		this.enemyArmy = enemyBattleArmy;
		this.grid = battleGrid;
	}

	init(
		alliedArmy: Army,
		enemyArmy: Army,
	): { alliedBattleArmy: BattleArmy; enemyBattleArmy: BattleArmy; battleGrid: BattleGrid } {
		const grid = BattleGrid.fuse(alliedArmy.grid, enemyArmy.grid);
		const alliedArmyBuff = new ArmyBuff();
		const alliedArmyBuffHooks = alliedArmyBuff.getHooks();
		const enemyArmyBuff = new ArmyBuff();
		const enemyArmyBuffHooks = enemyArmyBuff.getHooks();

		const alliedFoodEconomy = alliedArmy.foodEconomy.toBattle(() => this.timer);
		const enemyFoodEconomy = enemyArmy.foodEconomy.toBattle(() => this.timer);

		const enemyBattleCastle = enemyArmy.castle.toEnemy(
			grid,
			() => {
				this.enemyCastleFell = true;
			},
			enemyFoodEconomy.getHooks(),
		);
		const alliedBattleCastle = alliedArmy.castle.toAllied(
			grid,
			() => {
				this.alliedCastleFell = true;
			},
			alliedFoodEconomy.getHooks(),
		);

		const alliedBattlePath = BattlePath.toAllied(grid, alliedArmy.path, alliedBattleCastle, enemyBattleCastle);
		const enemyBattlePath = BattlePath.toEnemy(grid, enemyArmy.path, enemyBattleCastle, alliedBattleCastle);
		const alliedBattleArmy = new BattleArmy(
			alliedFoodEconomy,
			this.searchAlliedUnitTarget.bind(this),
			this.searchEnemiesInArea.bind(this),
			this.searchEnemiesConstructInArea.bind(this),
			this.searchAlliesConstructInArea.bind(this),
			this.random.bind(this),
			() => this.timer,
			() => enemyBattlePath,
			() => enemyBattleCastle,
			() => alliedArmy.defaultUnit,
			enemyFoodEconomy.getHooks(),
			grid.getAlliedHooks(),
			alliedArmyBuffHooks,
			enemyArmyBuffHooks,
			alliedArmy.getEconomyHooks(),
			enemyArmy.getEconomyHooks(),
			(): AnyBattleUnit[] => [...enemyBattleArmy.units.keys()],
			this.log.allied,
			(listener) => enemyBattleArmy.onUnitDeath(listener),
		);
		const enemyBattleArmy = new BattleArmy(
			enemyFoodEconomy,
			this.searchEnemyUnitTarget.bind(this),
			this.searchAlliesInArea.bind(this),
			this.searchAlliesConstructInArea.bind(this),
			this.searchEnemiesConstructInArea.bind(this),
			this.random.bind(this),
			() => this.timer,
			() => alliedBattlePath,
			() => alliedBattleCastle,
			() => enemyArmy.defaultUnit,
			alliedFoodEconomy.getHooks(),
			grid.getEnemyHooks(),
			enemyArmyBuffHooks,
			alliedArmyBuffHooks,
			enemyArmy.getEconomyHooks(),
			alliedArmy.getEconomyHooks(),
			(): AnyBattleUnit[] => [...alliedBattleArmy.units.keys()],
			this.log.enemy,
			(listener) => alliedBattleArmy.onUnitDeath(listener),
			"enemy",
		);
		alliedArmy.refreshPathConnections();
		enemyArmy.refreshPathConnections();
		const alliedBattleTiles = alliedArmy.pathTiles.map((pathTile) => {
			const battleTile = pathTile.toAllied(grid, alliedBattleArmy.getHooks());
			battleTile.setPathConnections(pathTile.pathConnections);
			return battleTile;
		});
		// The enemy half is rotated by PI, which flips every connection.
		const enemyBattleTiles = enemyArmy.pathTiles.map((pathTile) => {
			const battleTile = pathTile.toEnemy(grid, enemyBattleArmy.getHooks());
			battleTile.setPathConnections(pathTile.pathConnections.map((offset) => new Cell({ x: -offset.x, y: -offset.y })));
			return battleTile;
		});

		const enemyBattleTowers = enemyArmy.towers.map((tower) => tower.toEnemy(grid, enemyBattleArmy.getHooks()));
		const alliedBattleTowers = alliedArmy.towers.map((tower) => tower.toAllied(grid, alliedBattleArmy.getHooks()));
		const enemyBattleBarracks = enemyArmy.barracks
			.map((barrack) => barrack.toEnemy(grid, enemyBattleArmy.getHooks()))
			.filter((b): b is AnyBattleBarrack => b !== undefined);
		const alliedBattleBarrack = alliedArmy.barracks
			.map((barrack) => barrack.toAllied(grid, alliedBattleArmy.getHooks()))
			.filter((b): b is AnyBattleBarrack => b !== undefined);
		const alliedBattleTotem = alliedArmy.totems.map((totem) => totem.toAllied(grid, alliedBattleArmy.getHooks()));
		const enemyBattleTotem = enemyArmy.totems.map((totem) => totem.toEnemy(grid, enemyBattleArmy.getHooks()));
		alliedBattleCastle.initHooks(alliedBattleArmy.getHooks());
		enemyBattleCastle.initHooks(enemyBattleArmy.getHooks());

		alliedBattleArmy.init(
			alliedBattleCastle,
			alliedBattlePath,
			alliedBattleTowers,
			alliedBattleBarrack,
			alliedBattleTiles,
			alliedBattleTotem,
			alliedArmyBuff,
		);
		enemyBattleArmy.init(
			enemyBattleCastle,
			enemyBattlePath,
			enemyBattleTowers,
			enemyBattleBarracks,
			enemyBattleTiles,
			enemyBattleTotem,
			enemyArmyBuff,
		);
		alliedBattleArmy.environment = [...alliedArmy.environment];
		enemyBattleArmy.environment = enemyArmy.environment.map((element) => element.toEnemy(grid));
		grid.initElements(alliedBattleArmy, enemyBattleArmy, [
			...alliedBattleArmy.environment,
			...enemyBattleArmy.environment,
		]);
		return {
			alliedBattleArmy: alliedBattleArmy,
			enemyBattleArmy: enemyBattleArmy,
			battleGrid: grid,
		};
	}

	tick() {
		this.tickBarracks();
		this.tickSpawnQueues();
		this.tickProjectiles();
		this.tickUnits();
		this.tickTowers();
		this.tickTotems();
		this.tickAreaEffects();
		this.tickPathTiles();
		this.tickCastles();
		this.enemyArmy.furry.tick();
		this.alliedArmy.furry.tick();
		this.resolveBattleEnd();
	}

	// Castles falling in the same tick is a win: the verdict waits for the end of the tick.
	private resolveBattleEnd() {
		if (this.enemyCastleFell) this.onBattleOver("Victory");
		else if (this.alliedCastleFell) this.onBattleOver("Defeat");
		else return;
		this.enemyCastleFell = false;
		this.alliedCastleFell = false;
	}

	searchEnemiesInArea(areaPosition: GridPosition, hitbox: HitBox): AnyBattleUnit[] {
		const found: AnyBattleUnit[] = [];
		for (const enemyUnit of this.enemyArmy.units.keys()) {
			if (!enemyUnit.stats.isCaged && enemyUnit.intersects(areaPosition, hitbox)) {
				found.push(enemyUnit);
			}
		}
		return found;
	}

	searchAlliesInArea(areaPosition: GridPosition, hitbox: HitBox): AnyBattleUnit[] {
		const found: AnyBattleUnit[] = [];
		for (const alliedUnit of this.alliedArmy.units.keys()) {
			if (!alliedUnit.stats.isCaged && alliedUnit.intersects(areaPosition, hitbox)) {
				found.push(alliedUnit);
			}
		}
		return found;
	}

	searchAlliesConstructInArea(
		position: GridPosition,
		criteria: (enemyUnit: AnyBattleConstruct, distanceSqrd: number) => boolean,
	): AnyBattleConstruct | null {
		let bestTarget: [AnyBattleConstruct | null, number] = [null, Infinity];
		for (const construct of [...this.alliedArmy.towers, ...this.alliedArmy.barracks, ...this.alliedArmy.totems]) {
			const distanceSqrd = Physic.getDistanceSqrd(position, this.grid.cellToGrid(construct.cell));
			if (criteria(construct, distanceSqrd)) {
				if (distanceSqrd < bestTarget[1]) {
					bestTarget = [construct, distanceSqrd];
				}
			}
		}
		return bestTarget[0];
	}

	searchEnemiesConstructInArea(
		position: GridPosition,
		criteria: (enemyUnit: AnyBattleConstruct, distanceSqrd: number) => boolean,
	): AnyBattleConstruct | null {
		let bestTarget: [AnyBattleConstruct | null, number] = [null, Infinity];
		for (const construct of [...this.enemyArmy.towers, ...this.enemyArmy.barracks, ...this.enemyArmy.totems]) {
			const distanceSqrd = Physic.getDistanceSqrd(position, this.grid.cellToGrid(construct.cell));
			if (criteria(construct, distanceSqrd)) {
				if (distanceSqrd < bestTarget[1]) {
					bestTarget = [construct, distanceSqrd];
				}
			}
		}
		return bestTarget[0];
	}

	searchAlliedUnitTarget(
		position: GridPosition,
		criteria: (enemyUnit: AnyBattleUnit, distanceSqrd: number) => boolean,
	) {
		let bestTarget: [AnyBattleUnit | null, number] = [null, Infinity];
		for (const enemyUnit of [...this.enemyArmy.units.keys()]) {
			if (enemyUnit.stats.isCaged) continue;
			const distanceSqrd = Physic.getDistanceSqrd(position, enemyUnit.position);
			if (criteria(enemyUnit, distanceSqrd)) {
				if (distanceSqrd < bestTarget[1]) {
					bestTarget = [enemyUnit, distanceSqrd];
				}
			}
		}
		return bestTarget[0];
	}

	searchEnemyUnitTarget(position: GridPosition, criteria: (enemyUnit: AnyBattleUnit, distanceSqrd: number) => boolean) {
		let bestTarget: [AnyBattleUnit | null, number] = [null, Infinity];
		for (const enemyUnit of [...this.alliedArmy.units.keys()]) {
			if (enemyUnit.stats.isCaged) continue;
			const distanceSqrd = Physic.getDistanceSqrd(position, enemyUnit.position);
			if (criteria(enemyUnit, distanceSqrd)) {
				if (distanceSqrd < bestTarget[1]) {
					bestTarget = [enemyUnit, distanceSqrd];
				}
			}
		}
		return bestTarget[0];
	}

	triggerBattleStartEffects() {
		this.alliedArmy.triggerBattleStartEffects();
		this.enemyArmy.triggerBattleStartEffects();
	}

	tickTowers() {
		for (const tower of this.alliedArmy.towers) {
			tower.tick();
		}
		for (const tower of this.enemyArmy.towers) {
			tower.tick();
		}
	}

	tickCastles() {
		this.alliedArmy.castle.tick();
		this.enemyArmy.castle.tick();
	}

	tickTotems() {
		for (const totem of this.alliedArmy.totems) {
			totem.tick();
		}
		for (const totem of this.enemyArmy.totems) {
			totem.tick();
		}
	}

	tickBarracks() {
		for (const barrack of this.alliedArmy.barracks) {
			barrack.tick();
		}
		for (const barrack of this.enemyArmy.barracks) {
			barrack.tick();
		}
	}

	// Right after the barracks, so a unit cast into an idle queue still joins on the frame it was cast.
	tickSpawnQueues() {
		this.alliedArmy.tickSpawnQueue();
		this.enemyArmy.tickSpawnQueue();
	}

	tickPathTiles() {
		for (const tile of this.alliedArmy.tiles) {
			tile.tick();
		}
		for (const tile of this.enemyArmy.tiles) {
			tile.tick();
		}
	}

	tickUnits() {
		for (const unit of this.alliedArmy.units.keys()) {
			unit.tick();
		}
		for (const unit of this.enemyArmy.units.keys()) {
			unit.tick();
		}
	}

	tickProjectiles() {
		for (const projectile of this.alliedArmy.projectiles.keys()) {
			projectile.tick();
		}
		for (const projectile of this.enemyArmy.projectiles.keys()) {
			projectile.tick();
		}
	}

	tickAreaEffects() {
		for (const areaEffect of this.alliedArmy.areaEffects.keys()) {
			areaEffect.tick();
		}
		for (const areaEffect of this.enemyArmy.areaEffects.keys()) {
			areaEffect.tick();
		}
	}

	get units() {
		return [...this.alliedArmy.units.keys(), ...this.enemyArmy.units.keys()];
	}

	get projectiles() {
		return [...this.alliedArmy.projectiles.keys(), ...this.enemyArmy.projectiles.keys()];
	}

	get areaEffects() {
		return [...this.alliedArmy.areaEffects.keys(), ...this.enemyArmy.areaEffects.keys()];
	}

	get environment() {
		return this.grid;
	}
}
