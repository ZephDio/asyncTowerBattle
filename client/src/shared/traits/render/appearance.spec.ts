import { Appearance } from "./appearance";

describe("Appearance", () => {
	it("is hidden until it starts, bounces past full size, then settles at 1", () => {
		const appearance = new Appearance();
		expect(appearance.factor(1_000)).toBe(0);
		appearance.start(1_000);
		expect(appearance.factor(999)).toBe(0);
		expect(appearance.factor(1_000)).toBeCloseTo(0);
		const samples = Array.from({ length: 20 }, (_, i) => appearance.factor(1_000 + (i * Appearance.DURATION_MS) / 20));
		expect(Math.max(...samples)).toBeGreaterThan(1.05);
		expect(appearance.factor(1_000 + Appearance.DURATION_MS)).toBe(1);
		expect(appearance.isOver(1_000 + Appearance.DURATION_MS - 1)).toBe(false);
		expect(appearance.isOver(1_000 + Appearance.DURATION_MS)).toBe(true);
	});
});

describe("Appearance that never starts", () => {
	it("stays hidden while it waits, then shows once it gave up, so no piece is hidden for good", () => {
		const appearance = new Appearance();
		const now = performance.now();
		expect(appearance.factor(now + 1_000)).toBe(0);
		expect(appearance.isOver(now + 1_000)).toBe(false);
		expect(appearance.factor(now + Appearance.GIVE_UP_MS + 1)).toBe(1);
		expect(appearance.isOver(now + Appearance.GIVE_UP_MS + 1)).toBe(true);
	});
});
