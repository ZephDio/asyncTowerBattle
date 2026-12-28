// Loaded first: the piece modules run into the engine's grid <-> render traits import cycle otherwise.
import "../../match-maker/board-serializer";
import { Faction } from "../../menu/main-menu";
import { ArmyFactory } from "../../army/army-fixtures";
import { START_PATH_LENGTH, START_PATH_SIZE, startPathCells } from "./start-path";

const asText = (seed: number) =>
	startPathCells(seed)
		?.map((c) => `${c.x},${c.y}`)
		.join(" ");

describe("start path", () => {
	it("is the same for the same seed and differs between seeds", () => {
		expect(asText(42)).toBe(asText(42));
		const variants = new Set(Array.from({ length: 50 }, (_, seed) => asText(seed)));
		expect(variants.size).toBeGreaterThan(30);
	});

	it.each([Faction.Dwarf, Faction.Elf])(
		"is a complete path of the usual length for %s, whatever the seed",
		(faction) => {
			for (let seed = 0; seed < 300; seed++) {
				const cells = startPathCells(seed);
				expect(cells).toBeDefined();
				expect(cells).toHaveLength(START_PATH_LENGTH);
				expect(new Set(cells!.map((c) => `${c.x},${c.y}`)).size).toBe(START_PATH_LENGTH);
				expect(cells![0]).toEqual({ x: START_PATH_SIZE.width - 1, y: START_PATH_SIZE.height - 1 });

				const army = ArmyFactory.default(faction, seed);
				const route = army.isPathValid();
				expect(route).not.toBeNull();
				expect(route).toHaveLength(START_PATH_LENGTH);
				expect(army.grid.getElement(army.grid.getEnemyDoorCell())).toBeDefined();
			}
		},
	);
});
