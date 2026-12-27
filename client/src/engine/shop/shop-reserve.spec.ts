// Loaded first: the piece modules run into the engine's grid <-> render traits import cycle otherwise.
import "../match-maker/board-serializer";
import { ArmyFactory } from "../army/army-fixtures";
import { Faction } from "../menu/main-menu";
import { ShopPhase } from "./shop";
import { OfferReservations } from "./retail/offer-reservations";
import { ScreenPosition } from "../../shared/position";
import { ArmyGrid } from "../grid/grid";
import { GridGrowth } from "../grid/grid-growth";
import { RESERVE_POSITION } from "../grid/inventory/unit-inventory";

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

const at = (x: number, y: number) => new ScreenPosition({ x, y });

describe("the reserve panel", () => {
	it("opens over its tab, stays open over its panel and closes elsewhere", async () => {
		const shop = await openShop();
		const tab = shop.reserveTab.position;
		shop.updateReserve(at(0, 0), "move");
		expect(shop.reserveOpen).toBe(false);
		shop.updateReserve(tab, "move");
		expect(shop.reserveOpen).toBe(true);
		shop.updateReserve(RESERVE_POSITION, "move");
		expect(shop.reserveOpen).toBe(true);
		shop.updateReserve(at(0, 0), "move");
		expect(shop.reserveOpen).toBe(false);
		shop.updateReserve(RESERVE_POSITION, "move");
		expect(shop.reserveOpen).toBe(false);
	});

	it("is only a drop target while open, and takes the whole frame over the grids under it", async () => {
		const shop = await openShop();
		const { inventory } = shop.army;
		shop.updateReserve(shop.reserveTab.position, "move");
		shop.showReserve();
		expect(shop.determineGrid(RESERVE_POSITION)).toBe(inventory);
		const frameTop = RESERVE_POSITION.y + (inventory.height * inventory.cellSize) / 2 + 2;
		expect(shop.determineGrid(at(RESERVE_POSITION.x, frameTop))).toBeUndefined();
		shop.updateReserve(at(0, 0), "up");
		expect(shop.determineGrid(RESERVE_POSITION)).not.toBe(inventory);
	});

	it("tells the debug tools' forced opening from a hover, and clears it at the next release", async () => {
		const shop = await openShop();
		shop.showReserve();
		shop.updateReserve(at(0, 0), "move");
		expect(shop.reserveOpen).toBe(true);
		shop.updateReserve(at(0, 0), "up");
		shop.updateReserve(at(0, 0), "move");
		expect(shop.reserveOpen).toBe(false);
	});
});

describe("grid growth", () => {
	const grown = () => {
		const grid = new ArmyGrid(9, 7);
		return new GridGrowth({ width: 8, height: 6, cellSize: grid.cellSize * 1.17 }, grid);
	};

	it("draws the old cells while it slides, then one pass for each new column and row once started", () => {
		const growth = grown();
		const now = Math.round(performance.now());
		expect(growth.passes(now)).toHaveLength(1);
		expect(growth.isOver(now)).toBe(false);
		growth.start(now);
		// one new column and one new row, the second starting 80 ms after the first
		expect(growth.passes(now + 1)).toHaveLength(2);
		expect(growth.passes(now + 100)).toHaveLength(3);
		expect(growth.isOver(now + 80 + 339)).toBe(false);
		expect(growth.isOver(now + 80 + 340)).toBe(true);
	});

	it("gives up when the slide never starts it", () => {
		const growth = grown();
		expect(growth.isOver(performance.now() + 10_000)).toBe(true);
	});
});
