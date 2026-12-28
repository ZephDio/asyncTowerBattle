// Loaded first: the piece modules run into the engine's grid <-> render traits import cycle otherwise.
import "../match-maker/board-serializer";
import { ArmyFactory } from "../army/army-fixtures";
import { GameMode } from "../game-mode";
import { MatchMaker } from "../match-maker/match-maker";
import { Faction } from "../menu/main-menu";
import { openShopGuard } from "../shop/shop-guard";
import { demoTutorial } from "./demo-tutorial";
import { TutorialMode } from "./tutorial-mode";
import { TutorialRun } from "./tutorial-run";

class PlainMode extends GameMode {
	matchMaker(): MatchMaker {
		throw new Error("no opponents");
	}
}

describe("the base game mode", () => {
	it("saves, counts defeats, ends on the resume screen and leaves the shop open", () => {
		const mode = new PlainMode();
		expect([mode.saves, mode.countsDefeats, mode.endsWithResume]).toEqual([true, true, true]);
		expect(mode.shopGuard).toBe(openShopGuard);
		expect(mode.shopGuard.permit({ type: "refresh" })).toBe(true);
		expect(mode.shopGuard.offers(1, [], 0)).toBeUndefined();
	});
});

describe("the tutorial mode", () => {
	const mode = () => new TutorialMode(new TutorialRun(demoTutorial));

	it("is never saved, never counted and goes straight back to the menu", () => {
		const tutorial = mode();
		expect([tutorial.saves, tutorial.countsDefeats, tutorial.endsWithResume]).toEqual([false, false, false]);
	});

	it("starts on the same seed and the fixed path every time", () => {
		const tutorial = mode();
		expect(tutorial.seed()).toBe(tutorial.seed());
		const cells = () =>
			tutorial
				.startingArmy(Faction.Dwarf)
				.pathTiles.map((tile) => `${tile.cell.x},${tile.cell.y}`)
				.join(" ");
		expect(cells()).toBe(cells());
	});

	it("sets the gold of the script instead of adding an income", () => {
		const army = ArmyFactory.default(Faction.Dwarf);
		const tutorial = mode();
		tutorial.collectGold(army, 3);
		expect(army.goldEconomy.golds.amount).toBe(65);
		tutorial.collectGold(army, 1);
		expect(army.goldEconomy.golds.amount).toBe(50);
	});

	it("ends the run after the last scripted round", () => {
		const tutorial = mode();
		expect(tutorial.isRunOver(5, 2)).toBe(false);
		expect(tutorial.isRunOver(5, 3)).toBe(true);
	});

	it("guards the shop with the script: locks, scripted offers and the steps' events", () => {
		const tutorial = mode();
		expect(tutorial.shopGuard.permit({ type: "refresh" })).toBe(false);
		expect(tutorial.run.deniedAt).not.toBeNull();
		tutorial.roundStarted(2);
		expect(tutorial.run.currentRound).toBe(2);
		tutorial.shopLeft();
		tutorial.battleEnded();
		expect(tutorial.run.stepIndex).toBe(0);
	});
});
