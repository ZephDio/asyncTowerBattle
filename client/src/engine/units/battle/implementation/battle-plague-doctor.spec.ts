// Loaded first: the piece modules run into the engine's grid <-> render traits import cycle otherwise.
import "../../../match-maker/board-serializer";
import { Cell, GridPosition } from "../../../../shared/position";
import { Rarity } from "../../../../shared/traits/engine/rarity";
import { PlagueDoctor } from "../../recruit/implementation/plague-doctor";
import { BattlePlagueDoctor } from "./battle-plague-doctor";
import type { BattleArmyHooks } from "../../../army/battle/battle-army";
import type { BattlePath } from "../../../path/battle/battle-path";
import type { AnyBattleUnit } from "../battle-unit";

const spawn = (enemies: Array<{ isAlive: () => boolean; starve: () => void }> = [], famineHit = false) => {
	const famineListeners: Array<() => void> = [];
	const hooks = {
		random: () => 0,
		getEnemyUnits: () => enemies as unknown as AnyBattleUnit[],
		removeUnit: () => {},
		enemyFoodHooks: { hasHitFamine: () => famineHit, onFamine: (l: () => void) => famineListeners.push(l) },
	} as unknown as BattleArmyHooks;
	const path = { getNodes: () => [new GridPosition({ x: 0, y: 0 })] } as unknown as BattlePath;
	const doctor = new BattlePlagueDoctor(new PlagueDoctor(new Cell({ x: 0, y: 0 })), new GridPosition({ x: 0, y: 0 }), path, hooks);
	return { doctor, famine: () => famineListeners.forEach((l) => l()) };
};

describe("Plague Doctor", () => {
	it("is a 15 gold Epic Kinfolk unit", () => {
		const { blueprint } = new PlagueDoctor(new Cell({ x: 0, y: 0 }));
		expect(blueprint.rarity).toBe(Rarity.Epic);
		expect(blueprint.price).toBe(15);
		expect(blueprint.tags).toContain("Kinfolk");
		expect(blueprint.stats.health).toBe(20);
		expect(blueprint.stats.speed).toBe(2);
		expect(blueprint.stats.foodConsumption).toBe(1.5);
		expect(blueprint.stats.castleDamage).toBe(1);
	});

	it("starves a living enemy unit on cast", () => {
		const starved: string[] = [];
		const dead = { isAlive: () => false, starve: () => starved.push("dead") };
		const alive = { isAlive: () => true, starve: () => starved.push("alive") };
		spawn([dead, alive]).doctor.starveEnemy();
		expect(starved).toEqual(["alive"]);
	});

	it("gains 1 castle damage once when the enemy hits a famine", () => {
		const { doctor, famine } = spawn();
		expect(doctor.stats.castleDamage).toBe(1);
		famine();
		famine();
		expect(doctor.stats.castleDamage).toBe(2);
	});

	it("gains it on its first tick when the famine came before it spawned", () => {
		const { doctor } = spawn([], true);
		doctor.tick();
		doctor.tick();
		expect(doctor.stats.castleDamage).toBe(2);
	});
});
