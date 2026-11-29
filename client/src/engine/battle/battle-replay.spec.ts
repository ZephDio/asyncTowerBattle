// Loaded first: the piece modules run into the engine's grid <-> render traits import cycle otherwise.
import "../match-maker/board-serializer";
import { Cell } from "../../shared/position";
import { ArmyFactory } from "../army/army-fixtures";
import { BATTLE_METRICS } from "../battle-log/battle-log";
import { ForestCabin } from "../constructs/tower/recruit/implementation/forest-cabin";
import { LocalMatchMaker } from "../match-maker/local-match-maker";
import { Faction } from "../menu/main-menu";
import { Battle } from "./battle";
import { BattleRandomSeed } from "./battle-random-seed";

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

describe("replaying a battle", () => {
	const { battle, verdicts } = playedBattle();
	const end = battle.timer.clock;

	it("stops at the asked tick, waiting with its speed at 0", () => {
		const replay = battle.replay(Math.floor(end / 2), () => {});

		expect(replay.timer.clock).toBe(Math.floor(end / 2));
		expect(replay.isOver).toBe(false);
		expect(replay.gameSpeed).toBe(0);
		expect(replay.speedCursor.getSpeed()).toBe(0);
		replay.stop();
	});

	it("plays what happened in the battle up to there", () => {
		const tick = Math.floor(end / 2);
		const replay = battle.replay(tick, () => {});

		expect(entriesUpTo(replay, tick)).toEqual(entriesUpTo(battle, tick));
		replay.stop();
	});

	it("ends as the battle did, on the same tick, and leaves the battle's own log alone", () => {
		const before = entriesUpTo(battle, end);
		const replayVerdicts: string[] = [];
		const replay = battle.replay(end - 1, (verdict) => replayVerdicts.push(verdict));
		replay.runUntil(Number.POSITIVE_INFINITY);

		expect(replayVerdicts).toEqual(verdicts);
		expect(replay.timer.clock).toBe(end);
		expect(entriesUpTo(battle, end)).toEqual(before);
	});
});
