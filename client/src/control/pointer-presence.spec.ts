import { PointerPresence } from "./pointer-presence";

describe("PointerPresence", () => {
	it("has no pointer before any event on a device that cannot hover, and one on a device that can", () => {
		expect(new PointerPresence(() => true).present).toBe(false);
		expect(new PointerPresence(() => false).present).toBe(true);
	});

	it("keeps a mouse or a pen once seen", () => {
		const presence = new PointerPresence(() => true);
		presence.seen("mouse", "move");
		expect(presence.present).toBe(true);
		presence.seen("pen", "move");
		expect(presence.present).toBe(true);
	});

	it("has a finger only while it touches the screen", () => {
		const presence = new PointerPresence(() => false);
		presence.seen("touch", "down");
		expect(presence.present).toBe(true);
		presence.seen("touch", "move");
		expect(presence.present).toBe(true);
		presence.seen("touch", "up");
		expect(presence.present).toBe(false);
	});

	it("follows the latest event on a laptop with a touch screen", () => {
		const presence = new PointerPresence(() => false);
		presence.seen("touch", "down");
		presence.seen("touch", "up");
		expect(presence.present).toBe(false);
		presence.seen("mouse", "move");
		expect(presence.present).toBe(true);
	});
});
