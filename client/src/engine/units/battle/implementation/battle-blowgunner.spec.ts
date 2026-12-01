// Loaded first: the piece modules run into the engine's grid <-> render traits import cycle otherwise.
import "../../../match-maker/board-serializer";
import { Cell, GridPosition } from "../../../../shared/position";
import { ArmyBuff } from "../../../army/battle/army-buff";
import { Rarity } from "../../../../shared/traits/engine/rarity";
import { Stats } from "../../../stats/stats";
import { Poisoned } from "../../../area-effect/implementation/poison-ground";
import { secondsToFrame } from "../../../../shared/seconds";
import { Blowgunner } from "../../recruit/implementation/blowgunner";
import { BattlePoisonDart } from "../../../projectile/battle/implementation/battle-poison-dart";
import type { BattleArmyHooks } from "../../../army/battle/battle-army";
import type { AnyBattleUnit } from "../battle-unit";

class Enemy {
	stats = new Stats(100, 0, 0, 0, 0, 0, 0, () => {});
	hits: number[] = [];
	takeHit(damage: number) {
		this.hits.push(damage);
	}
	addCondition(condition: Poisoned) {
		this.stats.addCondition(condition);
	}
}

const dartAt = (enemies: Enemy[]) => {
	const removed: unknown[] = [];
	const hooks = {
		alliedArmyBuffHooks: new ArmyBuff().getHooks(),
		searchEnemyInArea: () => enemies as unknown as AnyBattleUnit[],
		removeProjectile: (projectile: unknown) => removed.push(projectile),
		gridHooks: { getBoundaries: () => ({ maxX: 100, maxY: 100 }) },
	} as unknown as BattleArmyHooks;
	const { blueprint } = new Blowgunner(new Cell({ x: 0, y: 0 }));
	const dart = new BattlePoisonDart(
		blueprint.getProjectile(),
		new GridPosition({ x: 50, y: 50 }),
		hooks,
		blueprint.stats.projectileDamage,
		secondsToFrame(blueprint.poisonSeconds),
		new GridPosition({ x: 0, y: -1 }),
	);
	return { dart, removed };
};

describe("Blowgunner", () => {
	it("is a 20 gold Epic Forest Kinfolk unit", () => {
		const { blueprint } = new Blowgunner(new Cell({ x: 0, y: 0 }));
		expect(blueprint.rarity).toBe(Rarity.Epic);
		expect(blueprint.price).toBe(20);
		expect(blueprint.tags).toEqual(expect.arrayContaining(["Forest", "Kinfolk"]));
		expect(blueprint.stats.health).toBe(20);
		expect(blueprint.stats.projectileDamage).toBe(2);
		expect(blueprint.stats.foodConsumption).toBe(3);
	});

	it("blows darts that deal 2 damage and poison the first enemy they touch for 1 s", () => {
		const first = new Enemy();
		const second = new Enemy();
		const { dart, removed } = dartAt([first, second]);
		dart.tick();
		expect(first.hits).toEqual([2]);
		expect(second.hits).toEqual([]);
		const poison = first.stats.conditions.get("poisoned") as Poisoned | undefined;
		expect(poison?.duration).toBe(secondsToFrame(1));
		expect(removed).toEqual([dart]);
	});

	it("flies on while it touches nothing", () => {
		const { dart, removed } = dartAt([]);
		dart.tick();
		expect(removed).toEqual([]);
	});
});
