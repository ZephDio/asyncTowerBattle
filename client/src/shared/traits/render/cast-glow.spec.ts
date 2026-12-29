import { castGlowRatio } from "./cast-glow";

describe("castGlowRatio", () => {
	it("is how far the cast has gone, from 0 to 1", () => {
		expect(castGlowRatio({ castInProgress: { progress: 0, cost: 100 } })).toBe(0);
		expect(castGlowRatio({ castInProgress: { progress: 25, cost: 100 } })).toBe(0.25);
		expect(castGlowRatio({ castInProgress: { progress: 250, cost: 100 } })).toBe(1);
	});

	it("is null without a cast in progress or a usable cost", () => {
		expect(castGlowRatio({})).toBeNull();
		expect(castGlowRatio({ castInProgress: null })).toBeNull();
		expect(castGlowRatio({ castInProgress: { progress: 1, cost: 0 } })).toBeNull();
	});

	it("is null for a piece that opts out, as the castle does", () => {
		expect(castGlowRatio({ castInProgress: { progress: 50, cost: 100 }, showsCastGlow: false })).toBeNull();
	});
});
