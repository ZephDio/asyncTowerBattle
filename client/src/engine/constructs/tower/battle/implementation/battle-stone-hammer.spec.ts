// Loaded first: the tower modules run into the engine's grid <-> render traits import cycle otherwise.
import "../../../../match-maker/board-serializer";
import { Cell, GridPosition } from "../../../../../shared/position";
import { BoardOrientation } from "../../../../../shared/traits/engine/core/board-orientation";
import { Rarity } from "../../../../../shared/traits/engine/rarity";
import { Science } from "../../../../../shared/traits/engine/science";
import { castSpeedFromSeconds, secondsToFrame } from "../../../../../shared/seconds";
import { Forest } from "../../../../environment/forest";
import { Rock } from "../../../../environment/rock";
import { BattleGrid } from "../../../../grid/battle-grid";
import { STANDARD_CELL_SIZE } from "../../../../grid/tgrid";
import { Stunned } from "../../../../stats/status/stunned";
import { HammerSlam } from "../../../../area-effect/implementation/hammer-slam";
import { BattleStoneHammer } from "./battle-stone-hammer";
import { StoneHammer } from "../../recruit/implementation/stone-hammer";
import { StoneHammerBlueprint } from "../../blueprint/implementation/stone-hammer-blueprint";
import type { BattleArmyHooks } from "../../../../army/battle/battle-army";
import type { AnyBattleUnit } from "../../../../units/battle/battle-unit";

const grid = { width: 10, height: 10, cellToGrid: (cell: Cell) => new GridPosition({ x: cell.x, y: cell.y }) };
const at = (x: number, y: number) => new Cell({ x, y });
const cells = (list: Cell[]) => list.map(({ x, y }) => [x, y]);

type FakeUnit = AnyBattleUnit & { cell: Cell; conditions: unknown[]; takeHit: jest.Mock };
const unitOn = (cell: Cell, alive = true) => {
	const conditions: unknown[] = [];
	return {
		cell,
		conditions,
		position: new GridPosition({ x: cell.x, y: cell.y }),
		isAlive: () => alive,
		takeHit: jest.fn(),
		addCondition: (condition: unknown) => conditions.push(condition),
	} as unknown as FakeUnit;
};

const setup = (elements: { cell: Cell; element: object }[], units: FakeUnit[] = []) => {
	const board = new Map(elements.map(({ cell, element }) => [`${cell.x},${cell.y}`, element]));
	const effects: unknown[] = [];
	const consumeFood = jest.fn(() => true);
	const shieldBlockListeners: Array<() => void> = [];
	const blockShield = () => {
		for (const listener of shieldBlockListeners) listener();
	};
	const hooks = {
		gridHooks: {
			getRelativeNeighborsInArmy: (cell: Cell, relatives: Cell[]) =>
				relatives.map((relative) => board.get(`${cell.x + relative.x},${cell.y + relative.y}`)),
			getCell: (position: GridPosition) => at(position.x, position.y),
			getRealPosition: (cell: Cell) => new GridPosition({ x: cell.x, y: cell.y }),
		},
		searchTarget: (_position: GridPosition, criteria: (unit: AnyBattleUnit) => boolean) =>
			units.find((unit) => criteria(unit)) ?? null,
		alliedFoodHooks: { consumeFood },
		addAreaEffect: (effect: unknown) => effects.push(effect),
		onAlliedStoneShieldBlock: (listener: () => void) => shieldBlockListeners.push(listener),
		log: () => {},
	} as unknown as BattleArmyHooks;
	return { hooks, effects, consumeFood, blockShield };
};

describe("StoneHammer", () => {
	const blueprint = new StoneHammerBlueprint({});

	it("is a Rare Dwarf tower at 20 gold slamming 20 damage every 3.2 s for 6 food", () => {
		expect(blueprint.rarity).toBe(Rarity.Rare);
		expect(blueprint.price).toBe(20);
		expect(blueprint.requiredScience).toBe(Science.Dwarf);
		expect(blueprint.stats.projectileDamage).toBe(20);
		expect(blueprint.stats.castSpeed).toBeCloseTo(castSpeedFromSeconds(3.2));
		expect(blueprint.stats.foodConsumptionOnCast).toBe(6);
		expect(blueprint.tags).toEqual(expect.arrayContaining(["Tower"]));
	});

	it("is two pillars apart (sodos): it hits the cell between them, its stars at both ends", () => {
		expect(cells(new StoneHammer(at(0, 0)).gridShape.cells)).toEqual([
			[0, 0],
			[2, 0],
		]);
		expect(cells(blueprint.targetZone.relativeCells)).toEqual([[1, 0]]);
		expect(cells(blueprint.patternEffect.getRelativeCells(BoardOrientation.Normal))).toEqual([
			[-1, 0],
			[3, 0],
		]);
	});

	it("is drawn and positioned over the middle cell, on both boards", () => {
		const recruit = new StoneHammer(at(3, 3));
		const ally = recruit.toAllied(grid as never, setup([]).hooks);
		const enemy = recruit.toEnemy(grid as never, setup([]).hooks);
		const flipped = BattleGrid.flip(grid as never, at(3, 3));
		expect(enemy.cell).toEqual(flipped);
		// The middle cell is one cell right of the anchor on the ally board, one cell left of it on the opponent's
		const centerOf = (cell: Cell) => [(cell.x + 0.5) * STANDARD_CELL_SIZE, (cell.y + 0.5) * STANDARD_CELL_SIZE];
		expect([ally.position.x, ally.position.y]).toEqual(centerOf(at(4, 3)));
		expect([enemy.position.x, enemy.position.y]).toEqual(centerOf(at(flipped.x - 1, flipped.y)));
	});

	it.each([
		["nothing", [], false],
		["a rock", [{ cell: at(2, 3), element: new Rock(at(2, 3)) }], true],
		["a rock on the right star", [{ cell: at(6, 3), element: new Rock(at(6, 3)) }], true],
		["a forest", [{ cell: at(2, 3), element: new Forest(at(2, 3)) }], false],
	])("stuns with %s on its stars: %s", (_name, elements, stuns) => {
		const normal = new StoneHammer(at(3, 3)).toAllied(grid as never, setup(elements).hooks) as BattleStoneHammer;
		normal.onBattleStart();
		expect(normal.stuns).toBe(stuns);

		const turned = elements.map(({ cell, element }) => ({ cell: BattleGrid.flip(grid as never, cell), element }));
		const mirrored = new StoneHammer(at(3, 3)).toEnemy(grid as never, setup(turned).hooks) as BattleStoneHammer;
		mirrored.onBattleStart();
		expect(mirrored.stuns).toBe(stuns);
	});

	it("gains 0.1 damage each time a stone shield of its army blocks a hit, once the battle started", () => {
		const target = unitOn(at(4, 3));
		const { hooks, blockShield } = setup([], [target]);
		const hammer = new StoneHammer(at(3, 3)).toAllied(grid as never, hooks) as BattleStoneHammer;
		blockShield();
		hammer.onBattleStart();
		blockShield();
		blockShield();
		blockShield();
		expect(hammer.stats.projectileDamage).toBeCloseTo(20.3);
		hammer.onCastResolve();
		expect(target.takeHit.mock.calls[0]?.[0]).toBeCloseTo(20.3);
	});

	it("plays its slam animation from the cast that slams, then rests", () => {
		const { hooks } = setup([], [unitOn(at(4, 3))]);
		const hammer = new StoneHammer(at(3, 3)).toAllied(grid as never, hooks) as BattleStoneHammer;
		expect(hammer.slamTicks).toBeNull();
		hammer.onCastResolve();
		expect(hammer.slamTicks).toBe(0);
		for (let tick = 0; tick < 40; tick++) hammer.tick();
		expect(hammer.slamTicks).toBeNull();
	});

	it("waits until an enemy stands between its pillars", () => {
		const elsewhere = unitOn(at(3, 3));
		const { hooks, consumeFood } = setup([], [elsewhere, unitOn(at(4, 4))]);
		const hammer = new StoneHammer(at(3, 3)).toAllied(grid as never, hooks) as BattleStoneHammer;
		hammer.onCastResolve();
		expect(consumeFood).not.toHaveBeenCalled();
		expect(elsewhere.takeHit).not.toHaveBeenCalled();
	});

	it("slams every living enemy on the middle cell, and stuns them for 1 s with a mountain on a star", () => {
		const first = unitOn(at(4, 3));
		const second = unitOn(at(4, 3));
		const dead = unitOn(at(4, 3), false);
		const aside = unitOn(at(5, 3));
		const { hooks, effects, consumeFood } = setup([{ cell: at(2, 3), element: new Rock(at(2, 3)) }], [
			first,
			dead,
			aside,
			second,
		]);
		const hammer = new StoneHammer(at(3, 3)).toAllied(grid as never, hooks) as BattleStoneHammer;
		hammer.onBattleStart();
		hammer.onCastResolve();

		expect(consumeFood).toHaveBeenCalledWith(6);
		for (const unit of [first, second]) {
			expect(unit.takeHit).toHaveBeenCalledWith(20);
			expect(unit.conditions).toHaveLength(1);
			expect(unit.conditions[0]).toBeInstanceOf(Stunned);
			expect((unit.conditions[0] as Stunned).duration).toBe(secondsToFrame(1));
		}
		expect(dead.takeHit).not.toHaveBeenCalled();
		expect(aside.takeHit).not.toHaveBeenCalled();
		expect(effects).toHaveLength(1);
		expect(effects[0]).toBeInstanceOf(HammerSlam);
		expect((effects[0] as HammerSlam).position).toEqual(new GridPosition({ x: 4, y: 3 }));
	});

	it("slams the mirrored middle cell on the opponent's board, without stunning when no mountain is on its stars", () => {
		const flipped = BattleGrid.flip(grid as never, at(3, 3));
		const target = unitOn(at(flipped.x - 1, flipped.y));
		const { hooks } = setup([], [target]);
		const hammer = new StoneHammer(at(3, 3)).toEnemy(grid as never, hooks) as BattleStoneHammer;
		hammer.onBattleStart();
		hammer.onCastResolve();
		expect(target.takeHit).toHaveBeenCalledWith(20);
		expect(target.conditions).toHaveLength(0);
	});
});
