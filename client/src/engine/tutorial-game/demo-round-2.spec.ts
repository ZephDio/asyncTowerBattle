// Loaded first: the piece modules run into the engine's grid <-> render traits import cycle otherwise.
import "../match-maker/board-serializer";
import { BattleRandomSeed } from "../battle/battle-random-seed";
import { Battlefield } from "../battle/battlefield/battlefield";
import { Cell } from "../../shared/position";
import { enemyBoard, round2Board } from "./demo-tutorial";

const fight = (round: 2 | 3) => {
	const verdicts: string[] = [];
	const timer = { clock: 0 };
	const allied = round2Board(round === 2 ? 0 : 2);
	const enemy = enemyBoard(round);
	allied.setRound(round);
	enemy.setRound(round);
	const seed = new BattleRandomSeed(42);
	const battlefield = new Battlefield(
		allied,
		enemy,
		(verdict) => verdicts.push(verdict),
		() => seed.random(),
		timer,
	);
	battlefield.triggerBattleStartEffects();
	while (verdicts.length === 0 && timer.clock < 32 * 120) {
		timer.clock++;
		battlefield.tick();
	}
	return { verdict: verdicts[0], seconds: timer.clock / 32 };
};

describe("the round 2 battle of the demo tutorial", () => {
	it("is lost to the enemy's two Corn Fields: the player starves first", () => {
		const result = fight(2);
		expect(result.verdict).toBe("Defeat");
	});
});

describe("the enemy boards of the demo tutorial", () => {
	it("keeps its barracks in the middle of its board, away from the row where the boards meet", () => {
		const grid = enemyBoard(2).grid;
		expect(grid.getElement(new Cell({ x: 3, y: 3 }))).toBeDefined();
		expect(grid.getElement(new Cell({ x: 3, y: 6 }))).toBeUndefined();
	});

	it("copies the round 2 board for round 3 with a Powder Magazine and the new rock", () => {
		const round2 = enemyBoard(2).grid;
		const round3 = enemyBoard(3).grid;
		expect(round2.getElement(new Cell({ x: 1, y: 3 }))).toBeUndefined();
		expect(round3.getElement(new Cell({ x: 1, y: 3 }))).toBeDefined();
		expect(round3.getElement(new Cell({ x: 3, y: 5 }))).toBeDefined();
		expect(round3.getElement(new Cell({ x: 3, y: 3 }))).toBeDefined();
	});
});
