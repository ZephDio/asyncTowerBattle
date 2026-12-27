import { fullscreenAction } from "./fullscreen-action";

describe("fullscreenAction", () => {
	it("enters fullscreen from a window", () => {
		expect(fullscreenAction({ requested: false, filled: false })).toBe("enter");
	});

	it("exits the fullscreen the page asked for", () => {
		expect(fullscreenAction({ requested: true, filled: true })).toBe("exit");
	});

	it("offers nothing when only F11 filled the screen", () => {
		expect(fullscreenAction({ requested: false, filled: true })).toBeNull();
	});
});
