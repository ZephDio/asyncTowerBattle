// Loaded first: the piece modules run into the engine's grid <-> render traits import cycle otherwise.
import "../../../../match-maker/board-serializer";
import { Cell, GridPosition } from "../../../../../shared/position";
import { Rarity } from "../../../../../shared/traits/engine/rarity";
import { Science, grantedSciencesOf, requiredScienceOf } from "../../../../../shared/traits/engine/science";
import { castSpeedFromSeconds } from "../../../../../shared/seconds";
import { BattleFoodEconomy } from "../../../../food/battle-food-economy";
import { RatNest } from "../../recruit/implementation/rat-nest";
import { Windmill } from "../../recruit/implementation/windmill";
import { Cauldron } from "../../recruit/implementation/cauldron";
import type { BattleArmyHooks } from "../../../../army/battle/battle-army";

const grid = { cellToGrid: (cell: Cell) => new GridPosition({ x: cell.x, y: cell.y }) };
const food = () => new Windmill(new Cell({ x: 0, y: 0 }));
const other = () => new Cauldron(new Cell({ x: 0, y: 0 }));

// A rat nest with `stars` on its star cells, between two food economies.
const setup = (stars: unknown[], enemyFood = 50) => {
	const timer = () => ({ clock: 0 });
	const allied = new BattleFoodEconomy(100, timer);
	allied.food = 10;
	const enemy = new BattleFoodEconomy(100, timer);
	enemy.food = enemyFood;
	const hooks = {
		alliedFoodHooks: allied.getHooks(),
		enemyFoodHooks: enemy.getHooks(),
		gridHooks: { getRelativeNeighborsInArmy: () => stars },
	} as unknown as BattleArmyHooks;
	const nest = new RatNest(new Cell({ x: 0, y: 0 })).toAllied(grid as never, hooks);
	nest.onBattleStart();
	return { nest, allied, enemy };
};

const blueprint = new RatNest(new Cell({ x: 0, y: 0 })).blueprint;

describe("Rat Nest", () => {
	it("is a Rare one-cell totem at 20 gold, casting every 4 s, that grants the Plague science", () => {
		expect(blueprint.rarity).toBe(Rarity.Rare);
		expect(blueprint.price).toBe(20);
		expect(blueprint.stats.castSpeed).toBe(castSpeedFromSeconds(4));
		expect(requiredScienceOf(blueprint)).toBeUndefined();
		expect(grantedSciencesOf(new RatNest(new Cell({ x: 0, y: 0 })))).toEqual([Science.Plague]);
	});

	it("has its 8 stars all around it", () => {
		expect(blueprint.patternEffect.relativeCells).toHaveLength(8);
		expect(blueprint.patternEffect.relativeCells.every(({ x, y }) => Math.max(Math.abs(x), Math.abs(y)) === 1)).toBe(
			true,
		);
	});

	it("removes 5 food from the enemy and gives none to its army", () => {
		const { nest, allied, enemy } = setup([]);
		nest.onCastResolve();
		expect(enemy.getFood()).toBe(45);
		expect(allied.getFood()).toBe(10);
	});

	it("removes 0.5 more per Food monument on its stars, each counted once", () => {
		const { nest, allied, enemy } = setup([food(), food(), food(), other(), undefined]);
		nest.onCastResolve();
		expect(enemy.getFood()).toBeCloseTo(43.5);
		expect(allied.getFood()).toBe(10);

		const big = food();
		expect(setup([big, big]).nest.removedFood).toBeCloseTo(5.5);
	});

	it("stops at 0 enemy food", () => {
		const { nest, allied, enemy } = setup([], 2);
		nest.onCastResolve();
		expect(enemy.getFood()).toBe(0);
		expect(allied.getFood()).toBe(10);
	});
});
