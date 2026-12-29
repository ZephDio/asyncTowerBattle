import "../grid/grid";
import { Cell } from "../../shared/position";
import { Faction } from "../menu/main-menu";
import { ArmyFactory } from "../army/army-fixtures";
import { ArmyGrid } from "../grid/grid";
import { armyGridSize } from "../grid/grid-sizes";
import { Forest } from "../environment/forest";
import { Rock } from "../environment/rock";
import { demoTutorial } from "./demo-tutorial";
import { BasicBarrackBlueprint } from "../constructs/barrack/blueprint/implementation/basic-barrack-blueprint";
import { RushBarrackBlueprint } from "../constructs/barrack/blueprint/implementation/rush-barrack-blueprint";
import { BoardOrientation } from "../../shared/traits/engine/core/board-orientation";
import { BasicTileBlueprint } from "../tile/blueprint/implementation/basic-path-blueprint";
import { implementsTrait } from "@ddd-ts/traits";
import { TRecruit } from "../../shared/traits/engine/recruit";
import { TutorialMode } from "./tutorial-mode";
import { ScriptedEnvironment, TutorialMatchMaker } from "./tutorial-scripted";
import { TutorialRun, activeStarCells } from "./tutorial-run";
import { scriptProblems, validateScript } from "./validate-script";
import { TutorialScript } from "./tutorial-script";

const slots = [0, 1, 2, 3, 4, 5].map(
	(i) => new Cell({ x: [1, 5][i % 2] as number, y: [5, 3, 1][Math.floor(i / 2)] as number }),
);

describe("demo tutorial script", () => {
	it("is valid", () => {
		expect(scriptProblems(demoTutorial)).toEqual([]);
	});

	it("explains each mistake of a broken script", () => {
		const broken: TutorialScript = {
			...demoTutorial,
			steps: [
				{ id: "a", message: "x", allow: { buy: [9], drop: [[20, 1]] }, until: { type: "placed", cell: [0, 9] } },
				{ id: "a", message: " ", until: { type: "next" } },
			],
			rounds: [{ ...demoTutorial.rounds[0]!, offers: [], rocks: [[0, 0]] }],
		};
		expect(() => validateScript(broken)).toThrow(
			/offers, the shop has 6 slots[\s\S]*on the start path[\s\S]*duplicate step id/,
		);
	});
});

describe("TutorialRun", () => {
	const run = () => new TutorialRun(demoTutorial);

	it("locks everything not listed by the step", () => {
		const tutorial = run();
		expect(tutorial.allows({ type: "buy", slot: 0 })).toBe(false);
		tutorial.emit({ type: "next" });
		tutorial.emit({ type: "next" });
		expect(tutorial.step?.id).toBe("place-tower");
		expect(tutorial.allows({ type: "buy", slot: 0 })).toBe(true);
		expect(tutorial.allows({ type: "buy", slot: 1 })).toBe(false);
		expect(tutorial.allows({ type: "drop", cells: [new Cell({ x: 2, y: 1 })], path: false })).toBe(true);
		expect(tutorial.allows({ type: "drop", cells: [new Cell({ x: 3, y: 1 })], path: false })).toBe(false);
		expect(tutorial.allows({ type: "refresh" })).toBe(false);
		expect(tutorial.allows({ type: "startBattle" })).toBe(false);
		expect(tutorial.deniedAt).toBeNull();
		expect(tutorial.permit({ type: "refresh" })).toBe(false);
		expect(tutorial.deniedAt).not.toBeNull();
	});

	it("moves on only for the event or board state the step waits for", () => {
		const tutorial = run();
		tutorial.emit({ type: "battleEnd" });
		expect(tutorial.step?.id).toBe("castle");
		tutorial.emit({ type: "next" });
		tutorial.emit({ type: "next" });
		const army = ArmyFactory.default(Faction.Dwarf);
		tutorial.update(army);
		expect(tutorial.step?.id).toBe("place-tower");
		army.grid.setElement(
			demoTutorial.rounds[0]!.offers[0]
				? new demoTutorial.rounds[0]!.offers[0]!({}).toRecruit(new Cell({ x: 2, y: 1 }))
				: (undefined as never),
		);
		tutorial.update(army);
		expect(tutorial.step?.id).toBe("place-barrack");
		tutorial.emit({ type: "bought", slot: 2 });
		expect(tutorial.step?.id).toBe("place-barrack");
	});

	it("holds a step of round 2 back until the round 2 shop opens", () => {
		const tutorial = run();
		tutorial.stepIndex = demoTutorial.steps.findIndex((step) => step.id === "stars-intro");
		expect(tutorial.step).toBeNull();
		expect(tutorial.message).toBe("");
		expect(tutorial.isComplete).toBe(false);
		tutorial.currentRound = 2;
		expect(tutorial.step?.id).toBe("stars-intro");
	});

	it("needs every cell of a piece's footprint to be allowed", () => {
		const tutorial = run();
		tutorial.stepIndex = demoTutorial.steps.findIndex((step) => step.id === "place-rush");
		tutorial.currentRound = 2;
		const cell = (x: number) => new Cell({ x, y: 6 });
		expect(tutorial.allows({ type: "drop", cells: [cell(4), cell(5)], path: false })).toBe(true);
		expect(tutorial.allows({ type: "drop", cells: [cell(3), cell(4)], path: false })).toBe(false);
	});

	it("lets a click anywhere continue, half a second after the step appeared", () => {
		const tutorial = run();
		const shownAt = performance.now();
		expect(tutorial.step?.id).toBe("castle");
		expect(tutorial.canContinue(shownAt + 100)).toBe(false);
		expect(tutorial.canContinue(shownAt + 600)).toBe(true);
		tutorial.emit({ type: "next" });
		expect(tutorial.canContinue(performance.now() + 100)).toBe(false);
	});

	it("moves on when the piece in hand lights a gold star next to the first barrack", () => {
		const tutorial = run();
		tutorial.currentRound = 2;
		tutorial.stepIndex = demoTutorial.steps.findIndex((step) => step.id === "place-rush");
		const army = ArmyFactory.default(Faction.Dwarf);
		army.grid.grow(armyGridSize(2));
		army.grid.setElement(new BasicBarrackBlueprint({}).toRecruit(new Cell({ x: 3, y: 6 })));
		const rush = new RushBarrackBlueprint({});
		const lightStars = (cell: Cell) =>
			army.grid.setSynergiesTiles(
				cell,
				rush.patternEffect.getRelativeCells(BoardOrientation.Normal),
				rush.patternCondition,
			);

		lightStars(new Cell({ x: 1, y: 4 }));
		tutorial.update(army, true);
		expect(tutorial.step?.id).toBe("place-rush");

		lightStars(new Cell({ x: 4, y: 6 }));
		tutorial.update(army, false);
		expect(tutorial.step?.id).toBe("place-rush");
		tutorial.update(army, true);
		expect(tutorial.step?.id).toBe("gold-star");
		expect(activeStarCells(army).map((cell) => [cell.x, cell.y])).toEqual([[3, 6]]);
	});

	it("pins the gold star where it lit, whatever the mouse does, until the step is over", () => {
		const tutorial = run();
		const mode = new TutorialMode(tutorial);
		tutorial.currentRound = 2;
		tutorial.stepIndex = demoTutorial.steps.findIndex((step) => step.id === "place-rush");
		const army = ArmyFactory.default(Faction.Dwarf);
		army.grid.grow(armyGridSize(2));
		army.grid.setElement(new BasicBarrackBlueprint({}).toRecruit(new Cell({ x: 3, y: 6 })));
		const rush = new RushBarrackBlueprint({});
		const lightStars = (cell: Cell) =>
			army.grid.setSynergiesTiles(
				cell,
				rush.patternEffect.getRelativeCells(BoardOrientation.Normal),
				rush.patternCondition,
			);
		lightStars(new Cell({ x: 4, y: 6 }));
		tutorial.update(army, true);
		mode.pin(army);
		expect(tutorial.step?.id).toBe("gold-star");

		army.grid.clearSynergiesTiles();
		lightStars(new Cell({ x: 1, y: 4 }));
		tutorial.update(army, true);
		mode.pin(army);
		expect(activeStarCells(army).map((cell) => [cell.x, cell.y])).toEqual([[3, 6]]);

		tutorial.emit({ type: "next" });
		army.grid.clearSynergiesTiles();
		tutorial.update(army, true);
		mode.pin(army);
		expect(activeStarCells(army)).toEqual([]);
	});

	it("raises the famine panel once, only in its round, and waits half a second for a click", () => {
		const tutorial = run();
		tutorial.currentRound = 1;
		expect(tutorial.raise("famine")).toBe(false);
		tutorial.currentRound = 2;
		expect(tutorial.raise("famine")).toBe(true);
		expect(tutorial.interrupt?.id).toBe("famine");
		expect(tutorial.message).toBe(tutorial.interrupt?.message);
		expect(tutorial.canContinue(performance.now() + 100)).toBe(false);
		expect(tutorial.canContinue(performance.now() + 600)).toBe(true);
		tutorial.interrupt = null;
		expect(tutorial.raise("famine")).toBe(false);
	});

	it("lets the player build anywhere in round 3 and waits for both fields to be bought", () => {
		const tutorial = run();
		tutorial.currentRound = 3;
		tutorial.stepIndex = demoTutorial.steps.findIndex((step) => step.id === "buy-fields");
		expect(tutorial.allows({ type: "drop", cells: [new Cell({ x: 1, y: 5 })], path: false })).toBe(true);
		expect(tutorial.allows({ type: "move", path: false })).toBe(true);
		expect(tutorial.allows({ type: "refresh" })).toBe(false);
		const army = ArmyFactory.default(Faction.Dwarf);
		tutorial.emit({ type: "bought", slot: 0 });
		tutorial.update(army);
		expect(tutorial.step?.id).toBe("buy-fields");
		tutorial.emit({ type: "bought", slot: 1 });
		tutorial.update(army);
		expect(tutorial.step?.id).toBe("bell");
		expect(tutorial.allows({ type: "startBattle" })).toBe(false);
	});

	it("lets the player edit only the path tiles in the path step, and waits for a complete path", () => {
		const tutorial = run();
		tutorial.currentRound = 2;
		tutorial.stepIndex = demoTutorial.steps.findIndex((step) => step.id === "edit-path");
		expect(tutorial.allows({ type: "move", path: true })).toBe(true);
		expect(tutorial.allows({ type: "move", path: false })).toBe(false);
		expect(tutorial.allows({ type: "drop", cells: [new Cell({ x: 3, y: 4 })], path: false })).toBe(true);
		expect(tutorial.allows({ type: "drop", cells: [new Cell({ x: 4, y: 6 })], path: true })).toBe(true);
		expect(tutorial.allows({ type: "buy", slot: 0 })).toBe(false);

		const army = ArmyFactory.default(Faction.Dwarf);
		tutorial.update(army);
		expect(tutorial.hint).toBe("click or tap here when done");
		const shownAt = performance.now() + 600;
		expect(tutorial.canContinue(shownAt)).toBe(true);

		const tile = army.grid.getElement(new Cell({ x: 3, y: 0 }));
		if (tile && implementsTrait(tile, TRecruit)) army.removeRecruit(tile);
		tutorial.update(army);
		expect(tutorial.hint).toBe("join the door to the castle");
		expect(tutorial.canContinue(shownAt)).toBe(false);
	});

	it("keeps the path editable until the second fight, and a path tile on the barrack spot does not count as the barrack", () => {
		const tutorial = run();
		tutorial.currentRound = 2;
		for (const id of ["place-rush", "gold-star", "drop-rush", "stars-done"]) {
			tutorial.stepIndex = demoTutorial.steps.findIndex((step) => step.id === id);
			expect(tutorial.allows({ type: "move", path: true })).toBe(true);
			expect(tutorial.allows({ type: "move", path: false })).toBe(false);
			expect(tutorial.allows({ type: "drop", cells: [new Cell({ x: 3, y: 5 })], path: true })).toBe(true);
			expect(tutorial.allows({ type: "drop", cells: [new Cell({ x: 3, y: 5 })], path: false })).toBe(false);
		}

		tutorial.stepIndex = demoTutorial.steps.findIndex((step) => step.id === "drop-rush");
		const army = ArmyFactory.default(Faction.Dwarf);
		army.grid.grow(armyGridSize(2));
		army.grid.setElement(new BasicTileBlueprint({}).toRecruit(new Cell({ x: 4, y: 6 })));
		tutorial.update(army);
		expect(tutorial.step?.id).toBe("drop-rush");
		army.grid.setElement(new RushBarrackBlueprint({}).toRecruit(new Cell({ x: 4, y: 6 })));
		tutorial.update(army);
		expect(tutorial.step?.id).toBe("stars-done");
	});

	it("brings the scripted offers when the bell is pressed in round 3, and the step waits for it", () => {
		const tutorial = run();
		tutorial.currentRound = 3;
		const names = (draw: number) => tutorial.offers(3, slots, draw).map(({ recruit }) => recruit.constructor.name);
		expect(names(0)).toEqual(["CropsField", "CornField"]);
		expect(names(1)).toEqual(["Windmill", "Bakery", "BasicBarrack", "Lighthouse", "Choupisson", "PowderMagazine"]);
		expect(names(2)).toEqual(names(1));

		tutorial.stepIndex = demoTutorial.steps.findIndex((step) => step.id === "bell");
		expect(tutorial.allows({ type: "refresh" })).toBe(true);
		expect(tutorial.allows({ type: "buy", slot: 0 })).toBe(false);
		tutorial.emit({ type: "refreshed" });
		expect(tutorial.step?.id).toBe("round3-start");
		expect(tutorial.allows({ type: "buy", slot: 5 })).toBe(true);
	});

	it("reads the whole script to its end", () => {
		const tutorial = run();
		for (const event of ["next", "next", "next", "next", "startBattle", "battleEnd"] as const) {
			if (event === "next") tutorial.stepIndex++;
			else tutorial.emit({ type: event });
		}
		tutorial.stepIndex = demoTutorial.steps.length;
		expect(tutorial.isComplete).toBe(true);
		expect(tutorial.message).toBe(demoTutorial.completeMessage);
	});

	it("offers exactly the scripted pieces, the same on every draw", () => {
		const tutorial = run();
		const names = () =>
			tutorial
				.offers(1, slots)
				.map(({ recruit, price }) => [recruit.constructor.name, recruit.cell.x, recruit.cell.y, price]);
		expect(names()).toEqual(names());
		expect(names().map(([name]) => name)).toEqual(["WindmillTurret", "BasicBarrack", "GoGoat"]);
	});

	it("places the scripted rocks and trees and nothing else", () => {
		const grid = ArmyGrid.sized(armyGridSize(1));
		const created = new ScriptedEnvironment(demoTutorial).generateForRound(grid, {
			size: armyGridSize(1),
			rocks: 9,
			trees: 9,
		});
		const at = (type: typeof Rock | typeof Forest) =>
			created.filter((e) => e instanceof type).map((e) => [e.cell.x, e.cell.y]);
		expect(at(Rock)).toEqual([[2, 3]]);
		expect(at(Forest)).toEqual([
			[5, 3],
			[5, 4],
			[6, 3],
		]);
	});

	it("gives the same opponent every time", async () => {
		const matchMaker = new TutorialMatchMaker(demoTutorial);
		const a = await matchMaker.getOpponent(1);
		const b = await matchMaker.getOpponent(1);
		expect(a.randomSeed).toBe(b.randomSeed);
		expect(a.army.towers.map((t) => [t.cell.x, t.cell.y])).toEqual(b.army.towers.map((t) => [t.cell.x, t.cell.y]));
	});

	it("locks nothing once the last step is over", () => {
		const tutorial = run();
		tutorial.stepIndex = demoTutorial.steps.length;
		expect(tutorial.isComplete).toBe(true);
		expect(tutorial.allows({ type: "refresh" })).toBe(true);
		expect(tutorial.allows({ type: "startBattle" })).toBe(true);
	});
});
