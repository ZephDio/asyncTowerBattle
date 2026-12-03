// Loaded first: the piece modules run into the engine's grid <-> render traits import cycle otherwise.
import { ArmyBuff } from "../../army/battle/army-buff";
import "../../match-maker/board-serializer";
import { GridPosition } from "../../../shared/position";
import { BattleFoodEconomy } from "../../food/battle-food-economy";
import { UnitRecruitFixture } from "../../units/recruit/unit-fixtures";
import type { BattleArmyHooks } from "../../army/battle/battle-army";
import { Caged } from "./caged";

// A battle unit of an army with plenty of food, far from its goal.
const summon = (armyBuff = new ArmyBuff()) => {
	const food = new BattleFoodEconomy(1000, () => ({ clock: 0 }));
	const far = new GridPosition({ x: 1000, y: 0 });
	const hooks = {
		alliedEconomyHooks: { getEconomy: () => ({ amount: 0 }) },
		alliedFoodHooks: food.getHooks(),
		alliedArmyBuffHooks: armyBuff.getHooks(),
		removeUnit: () => {},
	} as unknown as BattleArmyHooks;
	const unit = UnitRecruitFixture.dragon.toBattle(
		new GridPosition({ x: 0, y: 0 }),
		{ getNodes: () => [far], alliedCastle: {} } as never,
		hooks,
	);
	return { unit, food };
};

describe("Hunger damage", () => {
	it("is raised by the army's hunger damage percent on a hungry unit", () => {
		const armyBuff = new ArmyBuff();
		armyBuff.addHungerDamagePercent(30);
		const { unit } = summon(armyBuff);
		unit.addCondition(new Caged({}));
		const health = unit.stats.health;

		for (let tick = 0; tick < 64 * 2; tick++) unit.tick();

		// Hunger damage 2 then 4, each +30%
		expect(unit.stats.health).toBeCloseTo(health - 6 * 1.3);
	});
});

describe("Caged", () => {
	it("starves a caged unit even when the army has food, the hunger damage growing by 2 each meal", () => {
		const { unit, food } = summon();
		unit.addCondition(new Caged({}));
		const health = unit.stats.health;

		for (let tick = 0; tick < 64 * 2; tick++) unit.tick();

		expect(food.getFood()).toBe(1000);
		// Hunger damage 2 then 4 (the first meal is at tick 64)
		expect(unit.stats.health).toBeCloseTo(health - 6);
	});

	it("keeps a caged unit in place", () => {
		const { unit } = summon();
		unit.addCondition(new Caged({}));
		const x = unit.position.x;

		for (let tick = 0; tick < 10; tick++) unit.tick();

		expect(unit.position.x).toBe(x);
	});
});
