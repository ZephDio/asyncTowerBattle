// Loaded first: the engine modules run into the grid <-> render traits import cycle otherwise.
import "../../match-maker/board-serializer";
import { ArmyBuff } from "./army-buff";
import { BattleArmy } from "./battle-army";
import type { AnyBattleUnit } from "../../units/battle/battle-unit";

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
