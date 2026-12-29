// Loaded first: the engine modules run into the grid <-> render traits import cycle otherwise.
import "../../match-maker/board-serializer";
import { ArmyBuff, gainAt } from "./army-buff";
import { BattleArmy } from "./battle-army";
import type { AnyBattleUnit } from "../../units/battle/battle-unit";
import type { AnyBattleBarrack } from "../../constructs/barrack/battle/battle-barrack";
import { Cell, GridPosition } from "../../../shared/position";
import { GridShape } from "../../../shared/traits/engine/core/grid-element";
import { BoardOrientation } from "../../../shared/traits/engine/core/board-orientation";
import { BuffPopup } from "../../area-effect/implementation/buff-popup";
import { SpawnParticle } from "../../area-effect/implementation/spawn-particle";

const unit = () =>
	({
		initArmyBuffs: () => {},
		addFurry: () => {},
		applyBuff: () => {},
		onStoneShieldBlock: () => {},
	}) as unknown as AnyBattleUnit;

const noop = (() => undefined) as never;

const army = () => {
	const armyBuff = new ArmyBuff();
	const battleArmy = new BattleArmy(
		{ getHooks: () => ({}) } as never,
		noop,
		noop,
		noop,
		noop,
		() => 0,
		() => ({ clock: 0 }),
		noop,
		noop,
		noop,
		undefined as never,
		undefined as never,
		armyBuff.getHooks(),
		armyBuff.getHooks(),
		undefined as never,
		undefined as never,
	);
	battleArmy.armyBuff = armyBuff;
	return battleArmy;
};

describe("BattleArmy unit added listeners", () => {
	it("tells every listener about each unit that joins, once", () => {
		const battleArmy = army();
		const first: AnyBattleUnit[] = [];
		const second: AnyBattleUnit[] = [];
		battleArmy.onUnitAdded((added) => first.push(added));
		battleArmy.onUnitAdded((added) => second.push(added));
		const joining = unit();

		battleArmy.addUnit(joining, undefined);

		expect(first).toEqual([joining]);
		expect(second).toEqual([joining]);
	});

	it("only tells about the units that join after the listener", () => {
		const battleArmy = army();
		const early = unit();
		battleArmy.addUnit(early, undefined);
		const added: AnyBattleUnit[] = [];

		battleArmy.onUnitAdded((joining) => added.push(joining));
		const late = unit();
		battleArmy.addUnit(late, undefined);

		expect(added).toEqual([late]);
	});

	it("has the unit in the army when the listener is told", () => {
		const battleArmy = army();
		let inArmy = false;
		battleArmy.onUnitAdded((joining) => {
			inArmy = battleArmy.units.has(joining);
		});

		battleArmy.addUnit(unit(), undefined);

		expect(inArmy).toBe(true);
	});

	it("exposes the listener registration in the army hooks", () => {
		const battleArmy = army();
		const added: AnyBattleUnit[] = [];
		battleArmy.getHooks().onUnitAdded((joining) => added.push(joining));
		const joining = unit();

		battleArmy.addUnit(joining, undefined);

		expect(added).toEqual([joining]);
	});
});

describe("BattleArmy stone shield block listeners", () => {
	it("tells its listeners each time a stone shield of one of its units blocks a hit", () => {
		const battleArmy = army();
		const unitListeners: Array<() => void> = [];
		const shielded = {
			...unit(),
			onStoneShieldBlock: (listener: () => void) => unitListeners.push(listener),
		} as unknown as AnyBattleUnit;
		let blocks = 0;
		battleArmy.getHooks().onAlliedStoneShieldBlock(() => blocks++);

		battleArmy.addUnit(shielded, undefined);
		for (const listener of unitListeners) listener();
		for (const listener of unitListeners) listener();

		expect(blocks).toBe(2);
	});
});

describe("BattleArmy unit death listeners", () => {
	it("tells about each unit that dies, once, and not about the ones reaching the castle", () => {
		const battleArmy = army();
		const dead: AnyBattleUnit[] = [];
		battleArmy.onUnitDeath((unit) => dead.push(unit));
		const dying = unit();
		const arriving = unit();
		battleArmy.addUnit(dying, undefined);
		battleArmy.addUnit(arriving, undefined);

		battleArmy.removeUnit(dying);
		battleArmy.removeUnit(dying);
		battleArmy.removeUnit(arriving, "castle");

		expect(dead).toEqual([dying]);
	});
});

describe("BattleArmy buff removal", () => {
	const recording = () => {
		const calls: string[] = [];
		const battleUnit = {
			...unit(),
			applyBuff: (buff: string, amount: number) => calls.push(`+${amount} ${buff}`),
			removeBuff: (buff: string, amount: number) => calls.push(`-${amount} ${buff}`),
		} as unknown as AnyBattleUnit;
		return { calls, battleUnit };
	};

	it("takes the stacks off the counter and off the units already on the board", () => {
		const battleArmy = army();
		const { calls, battleUnit } = recording();
		battleArmy.addUnit(battleUnit, undefined);
		battleArmy.alliedArmyBuffHooks.addUnitBuff("vitality", 3);

		const removed = battleArmy.alliedArmyBuffHooks.removeUnitBuff("vitality", 2);

		expect(removed).toBe(2);
		expect(battleArmy.alliedArmyBuffHooks.getUnitBuff("vitality")).toBe(1);
		expect(calls).toEqual(["+3 vitality", "-2 vitality"]);
	});

	it("never removes more than the army holds, from the units either", () => {
		const battleArmy = army();
		const { calls, battleUnit } = recording();
		battleArmy.addUnit(battleUnit, undefined);
		battleArmy.alliedArmyBuffHooks.addUnitBuff("movement-speed", 1);

		const removed = battleArmy.alliedArmyBuffHooks.removeUnitBuff("movement-speed", 5);

		expect(removed).toBe(1);
		expect(battleArmy.alliedArmyBuffHooks.getUnitBuff("movement-speed")).toBe(0);
		expect(calls).toEqual(["+1 movement-speed", "-1 movement-speed"]);
	});

	it("touches no unit when there is nothing to remove", () => {
		const battleArmy = army();
		const { calls, battleUnit } = recording();
		battleArmy.addUnit(battleUnit, undefined);

		expect(battleArmy.alliedArmyBuffHooks.removeUnitBuff("vitality", 2)).toBe(0);

		expect(calls).toEqual([]);
	});

	it("starts the units that join afterwards with the stacks left", () => {
		const battleArmy = army();
		battleArmy.alliedArmyBuffHooks.addUnitBuff("vitality", 3);
		battleArmy.alliedArmyBuffHooks.removeUnitBuff("vitality", 1);
		const initialised: unknown[] = [];

		battleArmy.addUnit({ ...unit(), initArmyBuffs: (buffs: unknown) => initialised.push(buffs) } as never, undefined);

		expect(initialised).toEqual([[["vitality", 2]]]);
	});

	it("removes tower stacks from the counter and from the towers on the board", () => {
		const battleArmy = army();
		const calls: string[] = [];
		battleArmy.towers = [
			{
				applyBuff: (buff: string, amount: number) => calls.push(`+${amount} ${buff}`),
				removeBuff: (buff: string, amount: number) => calls.push(`-${amount} ${buff}`),
			},
		] as never;
		battleArmy.alliedArmyBuffHooks.addTowerBuff("projectile-damage", 3);

		expect(battleArmy.alliedArmyBuffHooks.removeTowerBuff("projectile-damage", 2)).toBe(2);

		expect(battleArmy.alliedArmyBuffHooks.getTowerBuff("projectile-damage")).toBe(1);
		expect(calls).toEqual(["+3 projectile-damage", "-2 projectile-damage"]);
	});
});

const building = () => ({ position: new GridPosition({ x: 10, y: 20 }) });

describe("BattleArmy gain popups", () => {
	const popups = (battleArmy: BattleArmy) => [...battleArmy.areaEffects.keys()].filter((e) => e instanceof BuffPopup);

	it("shows what a building gives, and ignores no source and empty amounts", () => {
		const battleArmy = army();
		const source = building();

		battleArmy.getHooks().alliedArmyBuffHooks.addUnitBuff("vitality", 2, source);
		battleArmy.getHooks().alliedArmyBuffHooks.addUnitBuff("vitality", 1);
		battleArmy.getHooks().alliedArmyBuffHooks.addUnitBuff("vitality", 0, building());

		expect(popups(battleArmy)).toHaveLength(1);
		expect((popups(battleArmy)[0] as BuffPopup).gains).toEqual([{ kind: "vitality", amount: 2 }]);
	});

	it("joins what a building gives while its popup shows, and starts a new one once it is gone", () => {
		const battleArmy = army();
		battleArmy.towers = [];
		const source = building();
		const hooks = battleArmy.getHooks();

		hooks.alliedArmyBuffHooks.addUnitBuff("vitality", 2, source);
		hooks.alliedArmyBuffHooks.addTowerBuff("cast-speed", 1, source);
		hooks.showGain("castle-health", 3, source);

		const [popup] = popups(battleArmy) as BuffPopup[];
		expect(popups(battleArmy)).toHaveLength(1);
		expect(popup?.gains.map((gain) => gain.kind)).toEqual(["vitality", "cast-speed", "castle-health"]);

		battleArmy.removeAreaEffect(popup as BuffPopup);
		hooks.alliedArmyBuffHooks.addUnitBuff("vitality", 1, source);
		expect(popups(battleArmy)).toHaveLength(1);
		expect(popups(battleArmy)[0]).not.toBe(popup);
	});
});

describe("BattleArmy unit gain popups", () => {
	const popups = (battleArmy: BattleArmy) => [...battleArmy.areaEffects.keys()].filter((e) => e instanceof BuffPopup);

	it("shows a unit's gain where it was, even once the unit moved on", () => {
		const battleArmy = army();
		const walker = new GridPosition({ x: 10, y: 20 });

		battleArmy.getHooks().alliedArmyBuffHooks.addUnitBuff("vitality", 1, gainAt(walker));
		walker.x = 80;

		const [popup] = popups(battleArmy) as BuffPopup[];
		expect(popup?.position.x).toBe(10);
	});

	it("joins the gains of the same cell and keeps the other cells apart", () => {
		const battleArmy = army();
		const hooks = battleArmy.getHooks().alliedArmyBuffHooks;

		hooks.addUnitBuff("vitality", 1, gainAt(new GridPosition({ x: 10, y: 20 })));
		hooks.addUnitBuff("vitality", 1, gainAt(new GridPosition({ x: 10.5, y: 20 })));
		hooks.addUnitBuff("vitality", 1, gainAt(new GridPosition({ x: 60, y: 20 })));

		const shown = popups(battleArmy) as BuffPopup[];
		expect(shown.map((popup) => popup.gains)).toEqual([
			[{ kind: "vitality", amount: 2 }],
			[{ kind: "vitality", amount: 1 }],
		]);
	});

	it("leaves the buffs and the popups of an enemy army to its own side color", () => {
		const battleArmy = army();
		battleArmy.side = "enemy";
		battleArmy.getHooks().alliedArmyBuffHooks.addUnitBuff("vitality", 1, gainAt(new GridPosition({ x: 10, y: 20 })));
		expect((popups(battleArmy)[0] as BuffPopup).side).toBe("enemy");
	});
});

describe("BattleArmy spawn spark", () => {
	const barrackAt = (cell: Cell) =>
		({ cell, orientation: BoardOrientation.Normal, gridShape: new GridShape() }) as unknown as AnyBattleBarrack;
	const unitAt = (position: GridPosition) => ({ ...unit(), position }) as unknown as AnyBattleUnit;
	const sparks = (battleArmy: BattleArmy) =>
		[...battleArmy.areaEffects.keys()].filter((e) => e instanceof SpawnParticle);

	it("goes from a barrack to where its unit spawns", () => {
		const battleArmy = army();
		const barrack = barrackAt(new Cell({ x: 2, y: 3 }));
		battleArmy.barracks = [barrack];
		const spawn = new GridPosition({ x: 40, y: 27 });

		battleArmy.enqueueUnit(unitAt(spawn), barrack);

		const [spark] = sparks(battleArmy) as SpawnParticle[];
		expect(sparks(battleArmy)).toHaveLength(1);
		expect(spark?.from).toEqual(barrack.gridShape.getCenterPosition(barrack.cell, barrack.orientation));
		expect(spark?.to).toEqual(spawn);
	});

	it("is not sent for a unit that no barrack of the army produced", () => {
		const battleArmy = army();
		battleArmy.barracks = [barrackAt(new Cell({ x: 2, y: 3 }))];

		battleArmy.enqueueUnit(unitAt(new GridPosition({ x: 1, y: 1 })), { some: "totem" });

		expect(sparks(battleArmy)).toHaveLength(0);
	});
});
