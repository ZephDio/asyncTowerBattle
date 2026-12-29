import { BellPhysics, at, REARM_ENERGY, STEP, type Point } from "./bell-physics";

const PIVOT: Point = { x: 84, y: 52 };

const run = (bell: BellPhysics, seconds: number, fps = 60, each?: (time: number) => void) => {
	const dt = 1 / fps;
	for (let time = 0; time < seconds; time += dt) {
		bell.advance(dt);
		each?.(time);
	}
};

describe("BellPhysics", () => {
	it("hangs still with its rope straight down", () => {
		const bell = new BellPhysics(PIVOT);
		run(bell, 2);
		expect(bell.isResting).toBe(true);
		expect(bell.angle).toBe(0);
		expect(bell.ropeEnd.x).toBeCloseTo(PIVOT.x, 6);
		expect(bell.ropeEnd.y).toBeLessThan(PIVOT.y - 5);
	});

	it("swings after an impulse, away from the side that was hit, then calms down to rest", () => {
		const left = new BellPhysics(PIVOT);
		left.impulse(PIVOT.x - 1.5);
		const right = new BellPhysics(PIVOT);
		right.impulse(PIVOT.x + 1.5);
		run(left, 0.2);
		run(right, 0.2);
		expect(left.angle).toBeGreaterThan(0);
		expect(right.angle).toBeLessThan(0);
		let peak = 0;
		run(left, 30, 60, () => {
			peak = Math.max(peak, left.energy);
		});
		expect(left.isResting).toBe(true);
		expect(left.angle).toBe(0);
	});

	it("loses energy over time", () => {
		const bell = new BellPhysics(PIVOT);
		bell.impulse(PIVOT.x);
		run(bell, 0.5);
		const early = bell.energy + 0.5 * bell.velocity ** 2;
		run(bell, 6);
		expect(bell.energy).toBeLessThan(early / 4);
	});

	it.each([30, 60, 144])("swings the same at %i fps", (fps) => {
		const reference = new BellPhysics(PIVOT);
		reference.impulse(PIVOT.x - 1);
		run(reference, 1.5, 60);
		const bell = new BellPhysics(PIVOT);
		bell.impulse(PIVOT.x - 1);
		run(bell, 1.5, fps);
		expect(bell.angle).toBeCloseTo(reference.angle, 1);
		expect(bell.ropeEnd.x).toBeCloseTo(reference.ropeEnd.x, 0);
	});

	it("rings once at a click, and takeRing hands it out once", () => {
		const bell = new BellPhysics(PIVOT);
		bell.impulse(PIVOT.x);
		expect(bell.takeRing()).toBe(true);
		expect(bell.takeRing()).toBe(false);
		run(bell, 20);
		expect(bell.rings).toBe(1);
	});

	it("rings when the rope is dragged across, and only once for the whole gesture", () => {
		const bell = new BellPhysics(PIVOT);
		const end = { ...bell.ropeEnd };
		bell.grab(end);
		let rings = 0;
		const sweep = (amplitude: number, seconds: number) =>
			run(bell, seconds, 60, (time) => {
				bell.drag({ x: end.x + amplitude * Math.sin(time * 9), y: end.y });
				if (bell.takeRing()) rings++;
			});
		sweep(4, 3);
		expect(rings).toBe(1);
		bell.release();
		run(bell, 30, 60, () => {
			if (bell.takeRing()) rings++;
		});
		expect(rings).toBe(1);
		expect(bell.isResting).toBe(true);
	});

	it("does not ring for a gentle pull of the rope", () => {
		const bell = new BellPhysics(PIVOT);
		const end = { ...bell.ropeEnd };
		bell.grab(end);
		run(bell, 2, 60, (time) => bell.drag({ x: end.x + 0.9 * Math.sin(time * 4), y: end.y }));
		bell.release();
		run(bell, 20);
		expect(bell.rings).toBe(0);
	});

	it("rings again after it settled below the re-arm energy, not before", () => {
		const bell = new BellPhysics(PIVOT);
		const end = { ...bell.ropeEnd };
		bell.grab(end);
		run(bell, 1.5, 60, (time) => bell.drag({ x: end.x + 4 * Math.sin(time * 9), y: end.y }));
		expect(bell.rings).toBe(1);
		bell.release();
		run(bell, 0.5);
		expect(bell.isArmed).toBe(false);
		let armedAt = Number.POSITIVE_INFINITY;
		run(bell, 30, 60, (time) => {
			if (bell.isArmed && armedAt === Number.POSITIVE_INFINITY) {
				armedAt = bell.energy;
				expect(time).toBeGreaterThan(0);
			}
		});
		expect(armedAt).toBeLessThan(REARM_ENERGY);
	});

	it("does not ring for a swing that hits the clapper only once", () => {
		const bell = new BellPhysics(PIVOT);
		const end = { ...bell.ropeEnd };
		bell.grab(end);
		run(bell, 1, 60, () => bell.drag({ x: end.x + 4, y: end.y }));
		bell.release();
		run(bell, 20);
		expect(bell.rings).toBe(0);
	});

	it("rings again when the rope is grabbed anew and swung hard, even while the bell is still swinging", () => {
		const bell = new BellPhysics(PIVOT);
		const swing = () => {
			const end = { ...bell.ropeEnd };
			bell.grab(end);
			run(bell, 1.5, 60, (time) => bell.drag({ x: PIVOT.x + 6 * Math.sin(time * 9), y: end.y }));
			bell.release();
		};
		swing();
		expect(bell.rings).toBe(1);
		run(bell, 0.3);
		expect(bell.energy).toBeGreaterThan(REARM_ENERGY);
		swing();
		expect(bell.rings).toBe(2);
	});

	it("keeps the rope's length and follows the pointer within its reach", () => {
		const bell = new BellPhysics(PIVOT);
		bell.grab(bell.ropeEnd);
		run(bell, 1, 60, () => bell.drag({ x: PIVOT.x + 50, y: PIVOT.y - 50 }));
		expect(Math.abs(bell.angle)).toBeLessThanOrEqual(0.86);
		for (let i = 1; i < bell.rope.length; i++) {
			const a = at(bell.rope, i - 1);
			const b = at(bell.rope, i);
			expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeCloseTo(5 / 6, 0);
		}
	});

	it("finds the bell by its body, turned with it, and the rope by its end", () => {
		const bell = new BellPhysics(PIVOT);
		expect(bell.bodyContains({ x: PIVOT.x, y: PIVOT.y - 2 })).toBe(true);
		expect(bell.bodyContains({ x: PIVOT.x + 5, y: PIVOT.y - 2 })).toBe(false);
		expect(bell.ropeContains(bell.ropeEnd)).toBe(true);
		expect(bell.ropeContains({ x: PIVOT.x + 5, y: bell.ropeEnd.y })).toBe(false);
		expect(STEP).toBeCloseTo(1 / 60);
	});
});
