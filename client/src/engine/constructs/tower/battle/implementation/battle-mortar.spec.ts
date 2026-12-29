// Loaded first: the tower modules run into the engine's grid <-> render traits import cycle otherwise.
import "../../../../match-maker/board-serializer";
import { Cell, GridPosition } from "../../../../../shared/position";
import { BoardOrientation } from "../../../../../shared/traits/engine/core/board-orientation";
import { Rarity } from "../../../../../shared/traits/engine/rarity";
import { castSpeedFromSeconds } from "../../../../../shared/seconds";
import { BattleRocket } from "../../../../projectile/battle/implementation/battle-rocket";
import { BattleMortar } from "./battle-mortar";
import { Mortar } from "../../recruit/implementation/mortar";
import { MortarBlueprint } from "../../blueprint/implementation/mortar-blueprint";
import type { BattleArmyHooks } from "../../../../army/battle/battle-army";
import type { AnyBattleUnit } from "../../../../units/battle/battle-unit";

const at = (x: number, y: number) => new Cell({ x, y });
const cells = (list: Cell[]) => list.map(({ x, y }) => [x, y]);

const unitOn = (cell: Cell) =>
	({
		position: new GridPosition({ x: cell.x, y: cell.y }),
		isAlive: () => true,
	}) as unknown as AnyBattleUnit;

const setup = (
	units: AnyBattleUnit[],
	fed = true,
	board = new Map<string, object>(),
	isInArmy = (_cell: Cell) => true,
) => {
	const projectiles: unknown[] = [];
	const consumeFood = jest.fn(() => fed);
	const addTowerBuff = jest.fn();
	const hooks = {
		gridHooks: {
			getCell: (position: GridPosition) => at(position.x, position.y),
			isInArmy,
			getRelativeNeighborsInArmy: (cell: Cell, relatives: Cell[]) =>
				relatives.map((relative) => board.get(`${cell.x + relative.x},${cell.y + relative.y}`)),
		},
		searchTarget: (_position: GridPosition, criteria: (unit: AnyBattleUnit) => boolean) =>
			units.find((unit) => criteria(unit)) ?? null,
		alliedFoodHooks: { consumeFood },
		alliedArmyBuffHooks: { addTowerBuff },
		addProjectile: (projectile: unknown) => projectiles.push(projectile),
		log: () => {},
	} as unknown as BattleArmyHooks;
	const mortar = new Mortar(at(2, 3));
	const tower = new BattleMortar(mortar, hooks, mortar.position, mortar.cell, BoardOrientation.Normal);
	return { tower, projectiles, consumeFood, addTowerBuff };
};

describe("Mortar", () => {
	const blueprint = new MortarBlueprint({});

	it("is a Rare tower at 15 gold shelling 7 damage every 2 s for 3.5 food", () => {
		expect(blueprint.rarity).toBe(Rarity.Rare);
		expect(blueprint.price).toBe(15);
		expect(blueprint.stats.projectileDamage).toBe(7);
		expect(blueprint.stats.castSpeed).toBeCloseTo(castSpeedFromSeconds(2));
		expect(blueprint.stats.foodConsumptionOnCast).toBe(3.5);
		expect(blueprint.tags).toEqual(expect.arrayContaining(["Tower"]));
	});

	it("is two cells side by side, with four stars around them and a target cell under each (xssx / soos / xddx)", () => {
		expect(cells(new Mortar(at(0, 0)).gridShape.cells)).toEqual([
			[0, 0],
			[1, 0],
		]);
		expect(cells(blueprint.patternEffect.relativeCells)).toEqual([
			[0, 1],
			[1, 1],
			[-1, 0],
			[2, 0],
		]);
		expect(cells(blueprint.targetZone.relativeCells)).toEqual([
			[0, -1],
			[1, -1],
		]);
	});

	it("shells an enemy standing under either cell", () => {
		for (const [x, y] of [
			[2, 2],
			[3, 2],
		] as const) {
			const { tower, projectiles } = setup([unitOn(at(x, y))]);

			tower.onCastResolve();

			expect(projectiles).toHaveLength(1);
		}
	});

	it("shells the enemy standing in its target cell, for the food of a cast", () => {
		const { tower, projectiles, consumeFood } = setup([unitOn(at(3, 2))]);

		tower.onCastResolve();

		expect(consumeFood).toHaveBeenCalledWith(3.5);
		expect(projectiles).toHaveLength(1);
		expect(projectiles[0]).toBeInstanceOf(BattleRocket);
		expect((projectiles[0] as BattleRocket).damage).toBe(7);
	});

	it("waits while no enemy is in its target cells, without spending food", () => {
		const { tower, projectiles, consumeFood } = setup([unitOn(at(1, 2)), unitOn(at(4, 2)), unitOn(at(3, 3))]);

		tower.onCastResolve();

		expect(projectiles).toHaveLength(0);
		expect(consumeFood).not.toHaveBeenCalled();
	});

	it("doesn't shell when the army can't pay", () => {
		const { tower, projectiles } = setup([unitOn(at(3, 2))], false);

		tower.onCastResolve();

		expect(projectiles).toHaveLength(0);
	});

	describe("empty stars", () => {
		// The tower stands on (2, 3): its stars are (2, 4), (3, 4), (1, 3) and (4, 3).
		const castSpeedWith = (occupied: [number, number][]) => {
			const board = new Map<string, object>(occupied.map(([x, y]) => [`${x},${y}`, {}]));
			const { tower } = setup([], true, board);
			tower.onBattleStart();
			return tower.stats.castSpeed;
		};
		const base = castSpeedFromSeconds(2);

		it("each speed the cast up by 5%", () => {
			expect(castSpeedWith([])).toBeCloseTo(base * 1.2);
		});

		it("an occupied star doesn't", () => {
			expect(castSpeedWith([[2, 4]])).toBeCloseTo(base * 1.15);
			expect(castSpeedWith([[2, 4], [3, 4], [1, 3], [4, 3]])).toBeCloseTo(base);
		});

		it("a star out of the board doesn't, empty or not", () => {
			// The board stops at x = 3: the star on (4, 3) is out of it.
			const { tower } = setup([], true, new Map(), (cell) => cell.x <= 3);

			tower.onBattleStart();

			expect(tower.stats.castSpeed).toBeCloseTo(base * 1.15);
		});

		it("a piece over several stars hides each one of them", () => {
			const shared = {};
			const board = new Map<string, object>([
				["2,4", shared],
				["3,4", shared],
			]);
			const { tower } = setup([], true, board);

			tower.onBattleStart();

			expect(tower.stats.castSpeed).toBeCloseTo(base * 1.1);
		});
	});

	describe("cast speed buff", () => {
		const explodeOn = (hits: number) => {
			const { tower, projectiles, addTowerBuff } = setup([unitOn(at(3, 2))]);
			tower.onCastResolve();
			const rocket = projectiles[0] as BattleRocket;
			rocket.onExplode?.(Array.from({ length: hits }, () => unitOn(at(3, 2))));
			return addTowerBuff;
		};

		it("is gained when the shell hits 4 units", () => {
			expect(explodeOn(4)).toHaveBeenCalledWith("cast-speed", 1, expect.anything());
		});

		it("is gained once per shell, whatever the units it hits above 4", () => {
			expect(explodeOn(7)).toHaveBeenCalledTimes(1);
		});

		it("is not gained under 4 units", () => {
			expect(explodeOn(3)).not.toHaveBeenCalled();
			expect(explodeOn(0)).not.toHaveBeenCalled();
		});
	});
});
