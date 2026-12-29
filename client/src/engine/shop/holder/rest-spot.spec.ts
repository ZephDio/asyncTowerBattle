import { ScreenPosition } from "../../../shared/position";
import { HELD_REST_POSITION, heldPosition } from "./rest-spot";

describe("heldPosition", () => {
	it("follows the pointer when there is one", () => {
		const pointer = new ScreenPosition({ x: 20, y: 30 });
		expect(heldPosition(pointer)).toBe(pointer);
	});

	it("rests under the army grid, left of the reserve tab, when there is none", () => {
		expect(heldPosition(null)).toBe(HELD_REST_POSITION);
		expect(HELD_REST_POSITION.x).toBeLessThan(52);
		expect(HELD_REST_POSITION.y).toBeLessThan(14);
	});
});
