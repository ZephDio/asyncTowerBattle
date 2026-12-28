// Loaded first: the piece modules run into the engine's grid <-> render traits import cycle otherwise.
import "../match-maker/board-serializer";
import { ArmyFactory } from "../army/army-fixtures";
import { GameMode } from "../game-mode";
import { MatchMaker } from "../match-maker/match-maker";
import { Faction } from "../menu/main-menu";
import { openShopGuard } from "../shop/shop-guard";
import { demoTutorial } from "./demo-tutorial";
import { TutorialMode } from "./tutorial-mode";
import { PathFactory } from "../path/army/path-fixtures";
import { ScreenPosition } from "../../shared/position";
import { tutorialQuitButton } from "./tutorial-hud";
import { TutorialMatchMaker } from "./tutorial-scripted";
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

	it("starts on a fixed seed and on the fixed path around the grid, not a drawn one", () => {
		const tutorial = mode();
		expect(tutorial.seed()).toBe(1);
		const cells = (tiles: { cell: { x: number; y: number } }[]) => tiles.map((tile) => `${tile.cell.x},${tile.cell.y}`);
		expect(cells(tutorial.startingArmy(Faction.Dwarf).pathTiles)).toEqual(cells(PathFactory.default));
	});

	it("matches the player against the script's opponents, never the server's", () => {
		expect(mode().matchMaker()).toBeInstanceOf(TutorialMatchMaker);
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

	it("guards the shop with the script: locks, and the steps' events from the shop and the game", () => {
		const tutorial = mode();
		expect(tutorial.shopGuard.permit({ type: "refresh" })).toBe(false);
		expect(tutorial.run.deniedAt).not.toBeNull();

		tutorial.roundStarted(2);
		expect(tutorial.run.currentRound).toBe(2);

		tutorial.run.stepIndex = demoTutorial.steps.findIndex((step) => step.id === "start-battle");
		tutorial.shopLeft();
		expect(tutorial.run.step?.id).toBe("battle");
		tutorial.battleEnded();
		expect(tutorial.run.step?.id).not.toBe("battle");
	});

	it("leaves for the menu from the Quit button in a battle or its summary, and takes no other click without an interrupt", () => {
		const quits: number[] = [];
		const tutorial = new TutorialMode(new TutorialRun(demoTutorial), () => {
			quits.push(1);
		});
		expect(tutorial.interceptInput("down", new ScreenPosition({ x: 50, y: 28 }))).toBe(false);
		expect(quits).toEqual([]);
		expect(tutorial.interceptInput("down", tutorialQuitButton.position)).toBe(true);
		expect(quits).toEqual([1]);
	});
});
