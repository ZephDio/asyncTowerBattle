// Loaded first: the piece modules run into the engine's grid <-> render traits import cycle otherwise.
import "../../match-maker/board-serializer";
import { ShopInputToIntentTranslator } from "../../../control/translators/shop-input-translator";
import { ScreenPosition } from "../../../shared/position";
import { ArmyFactory } from "../../army/army-fixtures";
import { Faction } from "../../menu/main-menu";
import { ShopPhase } from "../shop";
import { OfferReservations } from "../retail/offer-reservations";
import { REFRESH_COST } from "../refresh-cost";

const settle = () => new Promise((resolve) => setTimeout(resolve));

const openShop = async () => {
	const shop = new ShopPhase(
		ArmyFactory.default(Faction.Elf),
		async () => {},
		() => {},
		1,
		5,
		42,
		new OfferReservations(),
	);
	await settle();
	return shop;
};

const gold = (shop: ShopPhase) => shop.army.getEconomyHooks().getEconomy().amount;
const offered = (shop: ShopPhase) => shop.retail.grid.getBuyables();
const at = (point: { x: number; y: number }) => new ScreenPosition(point);

// A pointer on the rope's end, moved by `path(seconds)` for `duration` seconds of the shop's own clock, then let go.
const swingRope = (shop: ShopPhase, path: (seconds: number) => number, duration: number) => {
	const translator = new ShopInputToIntentTranslator();
	const end = { ...shop.bell.ropeEnd };
	let time = performance.now() + 1_000_000;
	shop.tickBell(time);
	translator.handle(at(end), "down", shop);
	for (let t = 0; t < duration; t += 1 / 60) {
		time += 1000 / 60;
		shop.tickBell(time);
		translator.handle(at({ x: end.x + path(t), y: end.y }), "move", shop);
	}
	translator.handle(at(end), "up", shop);
	for (let i = 0; i < 60 * 30; i++) {
		time += 1000 / 60;
		shop.tickBell(time);
	}
};

describe("the shop's bell", () => {
	it("rerolls once for a click on the bell, and charges the cost", async () => {
		const shop = await openShop();
		const before = gold(shop);
		const offers = offered(shop);
		const translator = new ShopInputToIntentTranslator();
		const body = { x: shop.bell.pivot.x, y: shop.bell.pivot.y - 2 };
		translator.handle(at(body), "down", shop);
		translator.handle(at(body), "up", shop);
		await settle();
		expect(before - gold(shop)).toBe(REFRESH_COST);
		expect(offered(shop)).not.toEqual(offers);
		expect(shop.bellPressedAt).not.toBeNull();
	});

	it("rerolls exactly once for a hard swing of the rope, however long it keeps swinging", async () => {
		const shop = await openShop();
		const before = gold(shop);
		swingRope(shop, (t) => 4 * Math.sin(t * 9), 3);
		await settle();
		expect(shop.bell.rings).toBe(1);
		expect(before - gold(shop)).toBe(REFRESH_COST);
	});

	it("does not reroll for a gentle pull of the rope", async () => {
		const shop = await openShop();
		const before = gold(shop);
		swingRope(shop, (t) => 0.8 * Math.sin(t * 4), 2);
		expect(shop.bell.rings).toBe(0);
		expect(gold(shop)).toBe(before);
		expect(shop.bellDeniedAt).toBeNull();
	});

	it("rings but does not reroll without the gold for it, and shakes the tag", async () => {
		const shop = await openShop();
		shop.economyHooks.spendGold(gold(shop) - (REFRESH_COST - 1));
		const offers = offered(shop);
		const translator = new ShopInputToIntentTranslator();
		const body = { x: shop.bell.pivot.x, y: shop.bell.pivot.y - 2 };
		translator.handle(at(body), "down", shop);
		expect(shop.bell.rings).toBe(1);
		expect(gold(shop)).toBe(REFRESH_COST - 1);
		expect(offered(shop)).toEqual(offers);
		expect(shop.bellDeniedAt).not.toBeNull();
	});

	it("rings but does not reroll while the player holds an offer", async () => {
		const shop = await openShop();
		const held = offered(shop)[0]!;
		shop.selectItemFromRetail(held, at({ x: 0, y: 0 }));
		const before = gold(shop);
		const translator = new ShopInputToIntentTranslator();
		translator.handle(at({ x: shop.bell.pivot.x, y: shop.bell.pivot.y - 2 }), "down", shop);
		expect(gold(shop)).toBe(before);
		expect(shop.bellDeniedAt).not.toBeNull();
		expect(shop.retail.held).toBe(held);
	});
});
