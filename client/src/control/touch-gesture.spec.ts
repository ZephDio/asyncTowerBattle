import { LONG_PRESS_MS, TAP_SLOP_PX, TouchGesture } from "./touch-gesture";

describe("TouchGesture", () => {
	it("is a tap when the finger stays still and lifts quickly", () => {
		const gesture = new TouchGesture(100, 100, 0);
		gesture.move(100 + TAP_SLOP_PX - 1, 100);
		expect(gesture.kind(LONG_PRESS_MS - 1)).toBe("tap");
	});

	it("is a long press when the finger stays still long enough", () => {
		const gesture = new TouchGesture(100, 100, 0);
		expect(gesture.kind(LONG_PRESS_MS)).toBe("long-press");
	});

	it("is a drag once the finger leaves the slop, and stays one", () => {
		const gesture = new TouchGesture(100, 100, 0);
		expect(gesture.move(100, 100 + TAP_SLOP_PX + 1)).toBe(true);
		gesture.move(100, 100);
		expect(gesture.kind(10)).toBe("drag");
		expect(gesture.kind(LONG_PRESS_MS * 2)).toBe("drag");
	});
});
