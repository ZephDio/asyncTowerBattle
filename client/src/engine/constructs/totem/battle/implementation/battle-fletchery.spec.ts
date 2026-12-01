// Loaded first: the piece modules run into the engine's grid <-> render traits import cycle otherwise.
import "../../../../match-maker/board-serializer";
import { Derive } from "@ddd-ts/traits";
import { Tagged, type Tag } from "../../../../../shared/traits/engine/tags/tagged";
import { Cell, GridPosition } from "../../../../../shared/position";
import { ArmyBuff } from "../../../../army/battle/army-buff";
import { BattleArmy } from "../../../../army/battle/battle-army";
import { HaveStats } from "../../../../stats/stats";
import { Rarity } from "../../../../../shared/traits/engine/rarity";
import { Science } from "../../../../../shared/traits/engine/science";
import { Fletchery } from "../../recruit/implementation/fletchery";
import type { BattleArmyHooks } from "../../../../army/battle/battle-army";

// A tagged piece with real stats: NaN projectile damage means it fires no projectile.
class FakePiece extends Derive(Tagged, HaveStats) {
	constructor(projectileDamage: number, tags: Tag[] = []) {
		super({
			maxHealth: 10,
			castleDamage: 1,
			projectileDamage,
			movementSpeed: 1,
			attackSpeed: 1,
			castSpeed: 1,
			foodCost: 0,
			onDeath: () => {},
		});
		this.tags = tags;
	}
}

const grid = { cellToGrid: (cell: Cell) => new GridPosition({ x: cell.x, y: cell.y }) };

// A fletchery with `star` on its star cell.
const setup = (star?: FakePiece) => {
	const buffs = new ArmyBuff();
	const hooks = {
		alliedArmyBuffHooks: buffs.getHooks(),
		gridHooks: { getRelativeNeighborsInArmy: () => [star] },
	} as unknown as BattleArmyHooks;
	const fletchery = new Fletchery(new Cell({ x: 0, y: 0 })).toAllied(grid as never, hooks);
	return { fletchery, buffs };
};

const blueprint = new Fletchery(new Cell({ x: 0, y: 0 })).blueprint;

describe("Fletchery", () => {
	it("is a Rare at 20 gold that needs the Elf science", () => {
		expect(blueprint.rarity).toBe(Rarity.Rare);
		expect(blueprint.price).toBe(20);
		expect(blueprint.requiredScience).toBe(Science.Elf);
	});

	it("has one star, on its right", () => {
		expect(blueprint.patternEffect.relativeCells.map(({ x, y }) => ({ x, y }))).toEqual([{ x: 1, y: 0 }]);
	});

	it("adds 1 projectile damage to the army at battle start, and stacks", () => {
		const { fletchery, buffs } = setup();
		fletchery.onBattleStart();
		expect(buffs.getHooks().getUnitProjectileDamage()).toBe(1);
		fletchery.onBattleStart();
		expect(buffs.unitProjectileDamage).toBe(2);
	});

	it("gives the tower on its star +10% cast speed", () => {
		const tower = new FakePiece(3, ["Tower"]);
		const { fletchery } = setup(tower);
		fletchery.onBattleStart();
		expect(tower.stats.castSpeed).toBeCloseTo(1.1);
	});

	it("leaves a non-tower on its star alone", () => {
		const totem = new FakePiece(Number.NaN, ["Totem"]);
		const { fletchery } = setup(totem);
		fletchery.onBattleStart();
		expect(totem.stats.castSpeed).toBe(1);
	});
});

describe("Army projectile damage", () => {
	// A battle army with only its buff hooks; the rest is never read here.
	const army = () => {
		const buffs = new ArmyBuff();
		const args = Array(18).fill(undefined);
		args[12] = buffs.getHooks();
		args[13] = new ArmyBuff().getHooks();
		const battleArmy = new BattleArmy(...(args as ConstructorParameters<typeof BattleArmy>));
		battleArmy.armyBuff = buffs;
		battleArmy.record = () => {};
		return battleArmy;
	};

	it("goes to the units that fire projectiles, already there or joining later, never to towers", () => {
		const battleArmy = army();
		const shooter = new FakePiece(2, ["Tower"]);
		const shooterless = new FakePiece(Number.NaN, ["Tower"]);
		battleArmy.towers = [shooter, shooterless] as never;

		const early = new FakePiece(1);
		battleArmy.addUnit(early as never, null);
		battleArmy.alliedArmyBuffHooks.addUnitProjectileDamage(1);
		const late = new FakePiece(1);
		const melee = new FakePiece(Number.NaN);
		battleArmy.addUnit(late as never, null);
		battleArmy.addUnit(melee as never, null);

		expect(shooter.stats.projectileDamage).toBe(2);
		expect(shooterless.stats.projectileDamage).toBeNaN();
		expect(early.stats.projectileDamage).toBe(2);
		expect(late.stats.projectileDamage).toBe(2);
		expect(melee.stats.projectileDamage).toBeNaN();
		expect(battleArmy.alliedArmyBuffHooks.getUnitProjectileDamage()).toBe(1);
	});
});
