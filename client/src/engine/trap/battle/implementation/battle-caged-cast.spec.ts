// Loaded first: the piece modules run into the engine's grid <-> render traits import cycle otherwise.
import "../../../match-maker/board-serializer";
import { GridPosition, Cell } from "../../../../shared/position";
import { PlagueDoctor } from "../../../units/recruit/implementation/plague-doctor";
import { BattlePlagueDoctor } from "../../../units/battle/implementation/battle-plague-doctor";
import { Caged } from "../../../stats/status/caged";
import type { BattleArmyHooks } from "../../../army/battle/battle-army";
import type { BattlePath } from "../../../path/battle/battle-path";

describe("Caged unit", () => {
	it("can't cast", () => {
		const hooks = {
			random: () => 0,
			getEnemyUnits: () => [],
			removeUnit: () => {},
			enemyFoodHooks: { hasHitFamine: () => false, onFamine: () => {} },
		} as unknown as BattleArmyHooks;
		const path = { getNodes: () => [new GridPosition({ x: 0, y: 0 })] } as unknown as BattlePath;
		const doctor = new BattlePlagueDoctor(
			new PlagueDoctor(new Cell({ x: 0, y: 0 })),
			new GridPosition({ x: 0, y: 0 }),
			path,
			hooks,
		);
		doctor.stats.addCondition(new Caged({ stats: doctor.stats }));
		doctor.tickCast();
		expect(doctor.castInProgress).toBeNull();
	});
});
