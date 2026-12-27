import { type EntranceStep, ShopEntrance } from "./shop-entrance";

// A step that lasts `duration` ms and writes what happened to `log`.
const step = (name: string, duration: number, log: string[]): EntranceStep => {
	let startedAt = Number.POSITIVE_INFINITY;
	return {
		start: (now) => {
			startedAt = now;
			log.push(`start ${name}`);
		},
		isDone: (now) => now - startedAt >= duration,
		end: () => log.push(`end ${name}`),
	};
};

describe("ShopEntrance", () => {
	it("plays its steps one after the other, each waiting for the one before", () => {
		const log: string[] = [];
		const entrance = new ShopEntrance([step("a", 100, log), step("b", 100, log), step("c", 50, log)]);
		entrance.update(0);
		expect(log).toEqual(["start a"]);
		entrance.update(99);
		expect(log).toEqual(["start a"]);
		entrance.update(100);
		expect(log).toEqual(["start a", "end a", "start b"]);
		expect(entrance.isDone).toBe(false);
		entrance.update(200);
		entrance.update(250);
		expect(log).toEqual(["start a", "end a", "start b", "end b", "start c", "end c"]);
		expect(entrance.isDone).toBe(true);
	});

	it("starts several steps in one update when they are over at once", () => {
		const log: string[] = [];
		const entrance = new ShopEntrance([step("a", 0, log), step("b", 0, log)]);
		entrance.update(10);
		expect(log).toEqual(["start a", "end a", "start b", "end b"]);
		expect(entrance.isDone).toBe(true);
	});

	it("ends every step that is left when skipped, the running one and those not started", () => {
		const log: string[] = [];
		const entrance = new ShopEntrance([step("a", 100, log), step("b", 100, log), step("c", 100, log)]);
		entrance.update(0);
		entrance.skip();
		expect(log).toEqual(["start a", "end a", "end b", "end c"]);
		expect(entrance.isDone).toBe(true);
		entrance.update(500);
		expect(log).toHaveLength(4);
	});

	it("is done at once without steps", () => {
		expect(new ShopEntrance([]).isDone).toBe(true);
	});
});
