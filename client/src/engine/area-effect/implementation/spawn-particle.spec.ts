// Loaded first: the engine modules run into the grid <-> render traits import cycle otherwise.
import "../../match-maker/board-serializer";
import { GridPosition } from "../../../shared/position";
import { SPARK_TRAVEL_TICKS, SpawnParticle } from "./spawn-particle";

const run = (from: GridPosition, to: GridPosition) => {
	const removed: unknown[] = [];
	const particle = new SpawnParticle(from, to, { removeAreaEffect: (effect) => removed.push(effect) });
	const path: GridPosition[] = [particle.position];
	while (removed.length === 0 && path.length < 100) {
		particle.tick();
		path.push(particle.position);
	}
	return { particle, removed, path };
};

describe("SpawnParticle", () => {
	it("starts on its source, ends on its target and removes itself", () => {
		const from = new GridPosition({ x: 10, y: 20 });
		const to = new GridPosition({ x: 40, y: 5 });

		const { particle, removed, path } = run(from, to);

		expect(path[0]).toEqual(from);
		expect(path[SPARK_TRAVEL_TICKS]).toEqual(to);
		expect(removed).toEqual([particle]);
	});

	it("goes toward a target on the left as well, for the mirrored side", () => {
		const { path } = run(new GridPosition({ x: 90, y: 10 }), new GridPosition({ x: 60, y: 30 }));

		const xs = path.map((position) => position.x);
		expect(xs.slice(0, SPARK_TRAVEL_TICKS + 1)).toEqual([...xs.slice(0, SPARK_TRAVEL_TICKS + 1)].sort((a, b) => b - a));
	});

	it("does not move its source or target", () => {
		const from = new GridPosition({ x: 1, y: 2 });
		const to = new GridPosition({ x: 3, y: 4 });

		run(from, to);

		expect(from).toEqual(new GridPosition({ x: 1, y: 2 }));
		expect(to).toEqual(new GridPosition({ x: 3, y: 4 }));
	});
});
