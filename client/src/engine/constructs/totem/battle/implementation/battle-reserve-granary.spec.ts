// Loaded first: the piece modules run into the engine's grid <-> render traits import cycle otherwise.
import "../../../../match-maker/board-serializer";
import { Cell, GridPosition } from "../../../../../shared/position";
import { Rarity } from "../../../../../shared/traits/engine/rarity";
import { Science, requiredSciencesOf } from "../../../../../shared/traits/engine/science";
import { ArmyBuff } from "../../../../army/battle/army-buff";
import { BattleFoodEconomy } from "../../../../food/battle-food-economy";
import { ReserveGranary } from "../../recruit/implementation/reserve-granary";
import type { BattleArmyHooks } from "../../../../army/battle/battle-army";

const grid = { cellToGrid: (cell: Cell) => new GridPosition({ x: cell.x, y: cell.y }) };

// A granary between two armies, their food and buffs being the real ones. `killEnemy` fires the enemy's unit deaths.
const setup = () => {
	const timer = { clock: 0 };
	const alliedFood = new BattleFoodEconomy(100, () => timer);
	alliedFood.food = 50;
	const enemyFood = new BattleFoodEconomy(100, () => timer);
	enemyFood.food = 50;
	const deathListeners: Array<() => void> = [];
	const alliedBuff = new ArmyBuff();
	const enemyBuff = new ArmyBuff();
	const hooks = {
		alliedFoodHooks: alliedFood.getHooks(),
		enemyFoodHooks: enemyFood.getHooks(),
		onEnemyUnitDeath: (listener: () => void) => deathListeners.push(listener),
		alliedArmyBuffHooks: alliedBuff.getHooks(),
		enemyArmyBuffHooks: enemyBuff.getHooks(),
		random: () => 0,
	} as unknown as BattleArmyHooks;
	const granary = new ReserveGranary(new Cell({ x: 0, y: 0 })).toAllied(grid as never, hooks);
	granary.onBattleStart();
	const killEnemy = () => {
		for (const listener of deathListeners) listener();
	};
	return { granary, alliedFood, enemyFood, alliedBuff, enemyBuff, killEnemy };
};

const totalBuffs = (buff: ArmyBuff) =>
	[...buff.getUnitArmyBuffs(), ...buff.getTowerArmyBuffs()].reduce((total, [, amount]) => total + amount, 0);

describe("Reserve Granary", () => {
	const { blueprint } = new ReserveGranary(new Cell({ x: 0, y: 0 }));

	it("is a Legendary three-cell totem that needs the Plague science", () => {
		expect(blueprint.rarity).toBe(Rarity.Legendary);
		expect(requiredSciencesOf(blueprint)).toEqual([Science.Plague]);
		expect(blueprint.hitbox.hitShapes).toHaveLength(3);
		expect(new ReserveGranary(new Cell({ x: 0, y: 0 })).gridShape.cells).toHaveLength(3);
	});

	it("adds 30% to the hunger damage of the enemy army only", () => {
		const { enemyBuff, alliedBuff } = setup();
		expect(enemyBuff.hungerDamagePercent).toBe(30);
		expect(alliedBuff.hungerDamagePercent).toBe(0);
	});

	it("moves 1 food from the enemy to its army for each enemy unit that dies", () => {
		const { alliedFood, enemyFood, killEnemy } = setup();
		killEnemy();
		killEnemy();
		expect(alliedFood.getFood()).toBe(52);
		expect(enemyFood.getFood()).toBe(48);
	});

	it("gives 15 buffs, once, when the enemy first hits famine", () => {
		const { granary, enemyFood, alliedBuff } = setup();
		granary.tick();
		expect(totalBuffs(alliedBuff)).toBe(0);

		enemyFood.food = 0;
		enemyFood.consumeFood(1);
		granary.tick();
		expect(totalBuffs(alliedBuff)).toBe(15);

		granary.tick();
		expect(totalBuffs(alliedBuff)).toBe(15);
	});
});
