// Loaded first: the engine modules run into the grid <-> render traits import cycle otherwise.
import "../../match-maker/board-serializer";
import { GridPosition } from "../../../shared/position";
import { BUFF_POPUP_TICKS, BuffPopup } from "./buff-popup";

describe("BuffPopup", () => {
	it("adds up the gains of the same buff and keeps the others apart", () => {
		const popup = new BuffPopup(new GridPosition({ x: 0, y: 0 }), { removeAreaEffect: () => {} });

		popup.add("vitality", 1);
		popup.add("vitality", 2);
		popup.add("cast-speed", 1);
		popup.add("food", 0.5);
		popup.add("food", 1);

		expect(popup.gains).toEqual([
			{ kind: "vitality", amount: 3 },
			{ kind: "cast-speed", amount: 1 },
			{ kind: "food", amount: 1.5 },
		]);
	});

	it("starts over when something joins it", () => {
		const popup = new BuffPopup(new GridPosition({ x: 0, y: 0 }), { removeAreaEffect: () => {} });
		popup.add("food", 1);
		for (let tick = 0; tick < 5; tick++) popup.tick();

		popup.add("vitality", 1);

		expect(popup.clock).toBe(0);
	});

	it("removes itself after 20 ticks", () => {
		const removed: unknown[] = [];
		const popup = new BuffPopup(new GridPosition({ x: 0, y: 0 }), {
			removeAreaEffect: (effect) => removed.push(effect),
		});

		for (let tick = 0; tick < BUFF_POPUP_TICKS; tick++) popup.tick();
		expect(removed).toEqual([]);
		popup.tick();

		expect(BUFF_POPUP_TICKS).toBe(20);
		expect(removed).toEqual([popup]);
	});
});
