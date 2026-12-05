// Loaded first: the engine modules run into the grid <-> render traits import cycle otherwise.
import "../../match-maker/board-serializer";
import { GridPosition } from "../../../shared/position";
import { Explosion } from "./explosion";
import type { BattleArmyHooks } from "../../army/battle/battle-army";
import type { AnyBattleUnit } from "../../units/battle/battle-unit";

const enemy = () => ({ takeHit: jest.fn() }) as unknown as AnyBattleUnit & { takeHit: jest.Mock };

const explode = (enemies: (AnyBattleUnit & { takeHit: jest.Mock })[], onExplode?: (hit: AnyBattleUnit[]) => void) => {
	const removed: unknown[] = [];
	const hooks = {
		searchEnemyInArea: () => enemies,
		removeAreaEffect: (effect: unknown) => removed.push(effect),
	} as unknown as BattleArmyHooks;
	const explosion = new Explosion({ width: 10, height: 10 }, new GridPosition({ x: 0, y: 0 }), 7, hooks, onExplode);
	let ticks = 0;
	while (removed.length === 0 && ticks < 100) {
		explosion.tick();
		ticks++;
	}
	return removed;
};

describe("Explosion", () => {
	it("hits every enemy in its area once, and tells who it hit", () => {
		const enemies = [enemy(), enemy(), enemy()];
		const told: AnyBattleUnit[][] = [];

		explode(enemies, (hit) => told.push(hit));

		for (const hit of enemies) {
			expect(hit.takeHit).toHaveBeenCalledTimes(1);
			expect(hit.takeHit).toHaveBeenCalledWith(7);
		}
		expect(told).toEqual([enemies]);
	});

	it("goes off without anyone to tell", () => {
		expect(explode([enemy()])).toHaveLength(1);
	});
});
