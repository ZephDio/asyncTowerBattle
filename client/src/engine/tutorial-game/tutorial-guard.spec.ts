// Loaded first: the piece modules run into the engine's grid <-> render traits import cycle otherwise.
import "../match-maker/board-serializer";
import { ShopInputToIntentTranslator } from "../../control/translators/shop-input-translator";
import { RefreshBellHud } from "../../shared/hud-element/refresh-bell-hud";
import { StartBattleButton } from "../../shared/hud-element/start-battle-button";
import { ScreenPosition } from "../../shared/position";
import { ArmyFactory } from "../army/army-fixtures";
import { Faction } from "../menu/main-menu";
import { Buyable } from "../shop/retail/buyable";
import { OfferReservations } from "../shop/retail/offer-reservations";
import { ShopPhase } from "../shop/shop";
import { demoTutorial } from "./demo-tutorial";
import { TutorialGuard } from "./tutorial-guard";
import { tutorialQuitButton } from "./tutorial-hud";
import { TutorialRun } from "./tutorial-run";

const settle = () => new Promise((resolve) => setTimeout(resolve));
const at = (x: number, y: number) => new ScreenPosition({ x, y });

// A real shop of round 3 with the tutorial's guard, the run put on the step `id`.
const shopAt = async (id: string) => {
	const run = new TutorialRun(demoTutorial);
	run.currentRound = 3;
	run.stepIndex = demoTutorial.steps.findIndex((step) => step.id === id);
	const army = ArmyFactory.default(Faction.Dwarf);
	const start = army.getEconomyHooks().getEconomy().amount;
	const exits: number[] = [];
	const quits: number[] = [];
	const shop = new ShopPhase(
		army,
		async () => {
			exits.push(1);
		},
		() => {},
		3,
		5,
		1,
		new OfferReservations(),
		new TutorialGuard(run, () => {
			quits.push(1);
		}),
	);
	await settle();
	// The gold spent since the shop opened.
	const gold = () => start - army.getEconomyHooks().getEconomy().amount;
	return { run, shop, gold, exits, quits };
};

const press = (shop: ShopPhase, position: ScreenPosition) => {
	const translator = new ShopInputToIntentTranslator();
	translator.handle(position, "down", shop);
	translator.handle(position, "up", shop);
};

describe("the tutorial's hold on the shop", () => {
	it("ignores the bell and the start button while the step does not unlock them, and flashes the box", async () => {
		const { run, shop, gold, exits } = await shopAt("buy-fields");
		press(shop, new RefreshBellHud().position);
		press(shop, new StartBattleButton({}).position);
		expect(gold()).toBe(0);
		expect(exits).toEqual([]);
		expect(run.deniedAt).not.toBeNull();
		expect(run.step?.id).toBe("buy-fields");
	});

	it("lets the bell through on its step: the shop is redrawn with the scripted offers and the step moves on", async () => {
		const { run, shop, gold } = await shopAt("bell");
		press(shop, new RefreshBellHud().position);
		await settle();
		expect(gold()).toBe(5);
		expect(run.step?.id).toBe("round3-start");
		const offered = shop.retail.grid
			.getElements()
			.filter((element) => element instanceof Buyable)
			.map((element) => element.entity.constructor.name);
		expect(offered).toEqual(expect.arrayContaining(["Windmill", "Bakery", "PowderMagazine"]));
	});

	it("ends a click-to-continue step on a click anywhere, after half a second, and swallows the release", async () => {
		const { run } = await shopAt("fields-intro");
		const guard = new TutorialGuard(run, () => {});
		expect(guard.interceptPointer("down", at(90, 30))).toBe(false);
		expect(run.step?.id).toBe("fields-intro");

		await new Promise((resolve) => setTimeout(resolve, 550));
		expect(guard.interceptPointer("down", at(90, 30))).toBe(true);
		expect(run.step?.id).toBe("buy-fields");
		expect(guard.interceptPointer("up", at(90, 30))).toBe(true);
		expect(guard.interceptPointer("up", at(90, 30))).toBe(false);
	});

	it("takes a click on the box only, for a step that lets the player edit the board", async () => {
		const { run } = await shopAt("edit-path");
		run.currentRound = 2;
		const guard = new TutorialGuard(run, () => {});
		guard.interceptPointer("move", at(0, 0));
		await new Promise((resolve) => setTimeout(resolve, 550));
		expect(guard.interceptPointer("down", at(90, 30))).toBe(false);
		expect(run.step?.id).toBe("edit-path");
		expect(guard.interceptPointer("down", at(29, 7))).toBe(true);
		expect(run.step?.id).not.toBe("edit-path");
	});

	it("leaves for the menu from the Quit button, on any step, without acting on what is under it", async () => {
		const { run, shop, quits } = await shopAt("buy-fields");
		const button = tutorialQuitButton.position;
		const translator = new ShopInputToIntentTranslator();
		translator.handle(button, "down", shop);
		translator.handle(button, "up", shop);
		expect(quits).toEqual([1]);
		expect(run.step?.id).toBe("buy-fields");
	});
});
