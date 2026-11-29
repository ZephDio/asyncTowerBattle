// Loaded first: the piece modules run into the engine's grid <-> render traits import cycle otherwise.
import "../../../match-maker/board-serializer";
import { Cell, GridPosition } from "../../../../shared/position";
import { Science } from "../../../../shared/traits/engine/science";
import { Stats } from "../../../stats/stats";
import { Rooted } from "../../../stats/status/rooted";
import { Caster } from "../../../../shared/traits/engine/cast";
import { Ent } from "../../recruit/implementation/ent";
import { RetailFiller } from "../../../shop/retail/retail-filler";
import { EntBlueprint } from "../../blueprint/implementation/ent-blueprint";
import { secondsToFrame } from "../../../../shared/seconds";
import type { BattleArmyHooks } from "../../../army/battle/battle-army";
import type { BattlePath } from "../../../path/battle/battle-path";

class Building {
	static [Caster.symbol] = true;
	stats = new Stats(100, 0, 0, 0, 0, 0, 0, 0, () => {});
	castSpeed = 1;
	constructor(public distanceSqrd: number) {}
	addCondition(condition: Rooted) {
		this.stats.addCondition(condition);
	}
}

const setup = (buildings: Building[], forests = 0) => {
	const hooks = {
		searchEnemyConstructsInArea: (_: GridPosition, criteria: (b: Building, d: number) => boolean) =>
			[...buildings].sort((a, b) => a.distanceSqrd - b.distanceSqrd).find((b) => criteria(b, b.distanceSqrd)) ?? null,
		removeUnit: () => {},
		countAlliedWithTag: (tag: string) => (tag === "Forest" ? forests : 0),
	} as unknown as BattleArmyHooks;
	const path = { getNodes: () => [] } as unknown as BattlePath;
	return new Ent(new Cell({ x: 0, y: 0 })).toBattle(new GridPosition({ x: 0, y: 0 }), path, hooks);
};

describe("Ent", () => {
	it("recruits in 5 s and is offered only with the Elf science", () => {
		const blueprint = new EntBlueprint({});
		expect(blueprint.stats.summonTime).toBe(secondsToFrame(5));
		expect(blueprint.requiredScience).toBe(Science.Elf);
		const offered = (sciences: ReadonlySet<Science>) =>
			new RetailFiller(1, Math.random, sciences).candidates().some((c) => c.blueprint instanceof EntBlueprint);
		expect(offered(new Set([Science.Elf]))).toBe(true);
		expect(offered(new Set())).toBe(false);
	});

	it("is a Kinfolk unit with 30 health, plus 3 base max health per Forest owned", () => {
		const blueprint = new EntBlueprint({});
		expect(blueprint.tags).toContain("Kinfolk");
		expect(blueprint.stats.health).toBe(30);
		const ent = setup([], 4);
		expect(ent.stats.base.maxHealth).toBe(42);
		expect(ent.stats.maxHealth).toBe(42);
		ent.stats.basePercentStat.maxHealth += 50;
		expect(ent.stats.maxHealth).toBe(63);
	});

	it("roots the nearest building that is not rooted yet", () => {
		const near = new Building(1);
		const far = new Building(100);
		near.addCondition(new Rooted());
		const ent = setup([near, far]);
		ent.root();
		expect(far.stats.conditions.has("rooted")).toBe(true);
		expect(near.stats.conditions.get("rooted")?.duration).toBe(new Rooted().duration);
	});

	it("holds the cast when every building in range is rooted", () => {
		const only = new Building(1);
		only.addCondition(new Rooted());
		const ent = setup([only]);
		ent.casts();
		ent.root();
		expect(ent.castInProgress).not.toBeNull();
		expect(only.stats.conditions.get("rooted")?.duration).toBe(new Rooted().duration);
	});
});
