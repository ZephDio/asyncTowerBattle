// Loaded first: the piece modules run into the engine's grid <-> render traits import cycle otherwise.
import "../../../match-maker/board-serializer";
import { Cell, GridPosition } from "../../../../shared/position";
import { Rarity } from "../../../../shared/traits/engine/rarity";
import { Science, requiredSciencesOf } from "../../../../shared/traits/engine/science";
import type { BattleArmyHooks } from "../../../army/battle/battle-army";
import { Stats } from "../../../stats/stats";
import { Caged } from "../../../stats/status/caged";
import { CrowCage } from "../../recruit/implementation/crow-cage";

const makeUnit = () => {
	const stats = new Stats(10, 1, 1, 1, 1, 1, 1, () => {});
	return {
		stats,
		setSize: () => {},
		move: () => {},
		addCondition: (condition: Caged) => stats.addCondition(condition),
		isAlive: () => stats.health > 0,
	};
};

const setup = (stepping: ReturnType<typeof makeUnit>[]) => {
	const hooks = {
		// What the battlefield does: caged units are out of reach.
		searchEnemyInArea: () => stepping.filter((unit) => !unit.stats.isCaged),
	} as unknown as BattleArmyHooks;
	const cage = new CrowCage(new Cell({ x: 1, y: 1 })).toBattle(
		new Cell({ x: 1, y: 1 }),
		new GridPosition({ x: 1, y: 1 }),
		hooks,
	);
	return { cage };
};

describe("Crow Cage", () => {
	it("is a Rare trap that needs the Plague and Trap sciences", () => {
		const { blueprint } = new CrowCage(new Cell({ x: 0, y: 0 }));
		expect(blueprint.rarity).toBe(Rarity.Rare);
		expect(requiredSciencesOf(blueprint)).toEqual([Science.Plague, Science.Trap]);
	});

	it("cages the first unit walking in, and only that one", () => {
		const [first, second] = [makeUnit(), makeUnit()] as const;
		const { cage } = setup([first, second]);
		cage.tick();
		cage.tick();
		expect(first.stats.isCaged).toBe(true);
		expect(second.stats.isCaged).toBe(false);
		expect(first.stats.canMove()).toBe(false);
	});

	it("makes the prisoner immune to damage but not to hunger", () => {
		const unit = makeUnit();
		setup([unit]).cage.tick();
		unit.stats.takeDamage(5);
		expect(unit.stats.health).toBe(10);
		unit.stats.takeHungerDamage(3);
		expect(unit.stats.health).toBe(7);
	});

	it("opens one second after the prisoner dies and takes the next unit", () => {
		const [first, second] = [makeUnit(), makeUnit()] as const;
		const { cage } = setup([first, second]);
		cage.tick();
		first.stats.die();
		cage.tick();
		expect(second.stats.isCaged).toBe(false);
		for (let i = 0; i < cage.rearmDelay - 1; i++) cage.tick();
		expect(second.stats.isCaged).toBe(false);
		cage.tick();
		expect(second.stats.isCaged).toBe(true);
	});
});
