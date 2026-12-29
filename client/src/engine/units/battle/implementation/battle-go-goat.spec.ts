// Loaded first: the piece modules run into the engine's grid <-> render traits import cycle otherwise.
import "../../../match-maker/board-serializer";
import { Cell, GridPosition } from "../../../../shared/position";
import { ArmyBuff } from "../../../army/battle/army-buff";
import { GoGoat } from "../../recruit/implementation/go-goat";
import type { BattleArmyHooks } from "../../../army/battle/battle-army";
import type { BattlePath } from "../../../path/battle/battle-path";

describe("Go-Goat", () => {
	it("shows its movement speed buff at the door of the castle it hits", () => {
		const buffs = new ArmyBuff();
		const gains: { position?: GridPosition }[] = [];
		const alliedArmyBuffHooks = buffs.getHooks();
		alliedArmyBuffHooks.addUnitBuff = (_buff, _amount, source) => void gains.push({ position: source?.position });
		const hooks = {
			alliedArmyBuffHooks,
			removeUnit: () => {},
			log: () => {},
			notifyEnemyCastleHit: () => {},
		} as unknown as BattleArmyHooks;
		const door = new GridPosition({ x: 100, y: 12 });
		const path = {
			getNodes: () => [],
			alliedCastle: { stats: { health: 10 }, takeHit: () => {}, doorPosition: door },
		} as unknown as BattlePath;
		const goat = new GoGoat(new Cell({ x: 0, y: 0 })).toBattle(new GridPosition({ x: 90, y: 12 }), path, hooks);

		goat.attackCastle();

		expect(gains).toEqual([{ position: door }]);
		expect(gains[0]?.position).not.toBe(door);
	});
});
