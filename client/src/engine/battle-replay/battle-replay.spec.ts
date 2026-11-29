// Loaded first: the piece modules run into the engine's grid <-> render traits import cycle otherwise.
import "../match-maker/board-serializer";
import { Cell } from "../../shared/position";
import { ArmyFactory } from "../army/army-fixtures";
import { BATTLE_METRICS } from "../battle-log/battle-log";
import { BattleSummary } from "../battle-summary/battle-summary";
import { ForestCabin } from "../constructs/tower/recruit/implementation/forest-cabin";
import { LocalMatchMaker } from "../match-maker/local-match-maker";
import { Faction } from "../menu/main-menu";
import { Battle } from "../battle/battle";
import { BattleRandomSeed } from "../battle/battle-random-seed";
import { BattleReplay } from "./battle-replay";

// A real battle, run to its end without waiting, as the tick loop would.
const playedBattle = () => {
	const army = ArmyFactory.default(Faction.Elf);
	army.grid.setElement(new ForestCabin(new Cell({ x: 1, y: 3 })));
	const opponent = LocalMatchMaker.board(1);
	const verdicts: string[] = [];
	const battle = new Battle(
		army,
		opponent.army,
		new BattleRandomSeed(opponent.randomSeed),
		(verdict) => verdicts.push(verdict),
		() => {},
		{ allied: "Ally", enemy: "Foe" },
	);
	battle.battlefield.triggerBattleStartEffects();
	battle.runUntil(Number.POSITIVE_INFINITY);
	return { battle, verdicts };
};

const entriesUpTo = (battle: Battle, tick: number) =>
	(["allied", "enemy"] as const).flatMap((side) =>
		BATTLE_METRICS.map((metric) => battle.log[side].metric(metric).entries.filter((entry) => entry.tick <= tick)),
	);

describe("a battle replay", () => {
	const { battle, verdicts } = playedBattle();
	const end = battle.timer.clock;
	const half = Math.floor(end / 2);

	it("runs the battle only up to the tick it shows, and waits there with the speed at 0", () => {
		const replay = new BattleReplay(battle);
		replay.seek(half);

		expect(replay.tick).toBe(half);
		expect(replay.battle.isOver).toBe(false);
		expect(replay.battle.gameSpeed).toBe(0);
		replay.stop();
	});

	it("shows the battle as it happened, going forward or back", () => {
		const replay = new BattleReplay(battle);
		replay.seek(half);
		expect(entriesUpTo(replay.battle, half)).toEqual(entriesUpTo(battle, half));

		replay.seek(end - 1);
		expect(entriesUpTo(replay.battle, end - 1)).toEqual(entriesUpTo(battle, end - 1));

		replay.seek(10);
		expect(replay.tick).toBe(10);
		expect(entriesUpTo(replay.battle, 10)).toEqual(entriesUpTo(battle, 10));
		replay.stop();
	});

	it("leaves the battle's verdict and log alone when it plays to the end", () => {
		const before = entriesUpTo(battle, end);
		const replay = new BattleReplay(battle);
		replay.seek(end + 100);

		expect(replay.battle.isOver).toBe(true);
		expect(verdicts).toHaveLength(1);
		expect(entriesUpTo(battle, end)).toEqual(before);
	});
});

describe("replaying from the summary", () => {
	it("keeps the summary and its open battle log over the replayed board", () => {
		const { battle } = playedBattle();
		const summary = new BattleSummary(battle, "Victory", () => {}, 3);
		summary.toggleLogs();
		summary.replayAt(Math.floor(battle.timer.clock / 2));

		expect(summary.battleVerdict.logsState.open).toBe(true);
		expect(summary.shownBattle).toBe(summary.replay?.battle);
		expect(summary.getDrawables().renderables).toContain(summary.battleVerdict);
		expect(summary.battle).toBe(battle);
		summary.quitSummary();
	});
});
