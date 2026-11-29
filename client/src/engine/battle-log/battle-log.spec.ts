// Loaded first: the piece modules run into the engine's grid <-> render traits import cycle otherwise.
import "../match-maker/board-serializer";
import { ArmyFactory } from "../army/army-fixtures";
import { Battlefield } from "../battle/battlefield/battlefield";
import { LocalMatchMaker } from "../match-maker/local-match-maker";
import { Faction } from "../menu/main-menu";
import { Cell } from "../../shared/position";
import { ForestCabin } from "../constructs/tower/recruit/implementation/forest-cabin";
import { ArmyBattleLog, BATTLE_METRICS, BattleLog } from "./battle-log";

const MAX_TICKS = 40000;

// A real battle between the default elf army with a forest cabin and the first round's opponent, stepped as `Battle` does.
const fight = (log = new BattleLog()) => {
	const verdicts: string[] = [];
	const timer = { clock: 0 };
	const army = ArmyFactory.default(Faction.Elf);
	army.grid.setElement(new ForestCabin(new Cell({ x: 1, y: 3 })));
	const battlefield = new Battlefield(
		army,
		LocalMatchMaker.board(1).army,
		(verdict) => verdicts.push(verdict),
		() => 0.5,
		timer,
		log,
	);
	battlefield.triggerBattleStartEffects();
	while (verdicts.length === 0 && timer.clock < MAX_TICKS) {
		battlefield.tick();
		timer.clock++;
	}
	return { battlefield, verdicts, log, timer };
};

describe("ArmyBattleLog", () => {
	it("keeps each entry as an amount and the tick it happened at, and the total of a metric", () => {
		const log = new ArmyBattleLog();
		log.add("castleDamage", 4, 2.5);
		log.add("castleDamage", 9, 1);
		log.add("towerShot", 9);

		expect(log.metric("castleDamage").entries).toEqual([
			{ amount: 2.5, tick: 4 },
			{ amount: 1, tick: 9 },
		]);
		expect(log.total("castleDamage")).toBe(3.5);
		expect(log.metric("towerShot").entries).toEqual([{ amount: 1, tick: 9 }]);
		expect(log.total("unitDie")).toBe(0);
	});
});

describe("MetricLog.cumulative", () => {
	it("gives the running total at the end of each tick window, from 0", () => {
		const log = new ArmyBattleLog();
		log.add("unitSpawn", 0);
		log.add("unitSpawn", 10, 2);
		log.add("unitSpawn", 25);
		log.add("unitSpawn", 40, 4);

		expect(log.metric("unitSpawn").cumulative(4, 40)).toEqual([0, 3, 3, 4, 8]);
	});
});

describe("the battle log of a battle", () => {
	const { battlefield, verdicts, log, timer } = fight();

	it("ends the battle", () => {
		expect(verdicts).toHaveLength(1);
	});

	it("logs the shots of the towers, for each army", () => {
		expect(log.allied.total("towerShot")).toBeGreaterThan(0);
		expect(log.enemy.total("towerShot")).toBeGreaterThan(0);
	});

	it("logs every unit that joined an army, and every unit that died or still stands", () => {
		for (const [side, army] of [
			["allied", battlefield.alliedArmy],
			["enemy", battlefield.enemyArmy],
		] as const) {
			const spawned = log[side].total("unitSpawn");
			expect(spawned).toBeGreaterThan(0);
			expect(spawned).toBeGreaterThanOrEqual(log[side].total("unitDie") + army.units.size);
		}
		expect(log.enemy.total("unitDie")).toBeGreaterThan(0);
	});

	it("logs the damage dealt to the enemy castle, never more than its health", () => {
		const { alliedArmy, enemyArmy } = battlefield;
		const fallen = verdicts[0] === "Victory" ? enemyArmy.castle : alliedArmy.castle;
		const dealer = verdicts[0] === "Victory" ? "allied" : "enemy";
		expect(log[dealer].total("castleDamage")).toBeGreaterThan(0);
		expect(fallen.stats.health).toBeLessThanOrEqual(0);
		expect(log[dealer].total("castleDamage")).toBeCloseTo(fallen.stats.maxHealth);
	});

	it("stamps the entries with the battle clock, in order", () => {
		for (const side of [log.allied, log.enemy]) {
			for (const metric of BATTLE_METRICS) {
				const ticks = side.metric(metric).entries.map((entry) => entry.tick);
				expect(ticks).toEqual([...ticks].sort((a, b) => a - b));
				for (const tick of ticks) expect(tick).toBeLessThanOrEqual(timer.clock);
			}
		}
	});

	it("is the same in a second battle, and does not change how it ends", () => {
		const again = fight();
		expect(again.verdicts).toEqual(verdicts);
		expect(again.timer.clock).toBe(timer.clock);
		for (const side of ["allied", "enemy"] as const) {
			for (const metric of BATTLE_METRICS) {
				expect(again.log[side].metric(metric).entries).toEqual(log[side].metric(metric).entries);
			}
		}
	});
});
