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
