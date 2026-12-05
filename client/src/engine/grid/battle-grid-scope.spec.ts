// Loaded first: the piece modules run into the engine's grid <-> render traits import cycle otherwise.
import "../match-maker/board-serializer";
import { Cell } from "../../shared/position";
import { Mortar } from "../constructs/tower/recruit/implementation/mortar";
import { ArmyGrid } from "./grid";
import { BattleGrid } from "./battle-grid";

const at = (x: number, y: number) => new Cell({ x, y });

describe("BattleGrid army scope", () => {
	// 8x6 boards: the allied board is rows 0-5 of the fused grid, the enemy board rows 6-11.
	const fused = () => BattleGrid.fuse(new ArmyGrid(8, 6), new ArmyGrid(8, 6));

	// An allied piece on (3, 5) and an enemy piece on the fused cell (3, 6), right across the seam.
	const facing = () => {
		const grid = fused();
		const allied = new Mortar(at(3, 5)).toAllied(grid, {} as never);
		const enemy = new Mortar(at(4, 5)).toEnemy(grid, {} as never);
		grid.setElement(allied);
		grid.setElement(enemy);
		return { grid, allied, enemy };
	};

	it("an allied star over the seam doesn't see the enemy's piece", () => {
		const { grid } = facing();

		expect(grid.getAlliedHooks().getRelativeNeighborsInArmy(at(3, 5), [at(0, 1)])).toEqual([undefined]);
	});

	it("an enemy star over the seam doesn't see the allied piece", () => {
		const { grid } = facing();

		expect(grid.getEnemyHooks().getRelativeNeighborsInArmy(at(3, 6), [at(0, -1)])).toEqual([undefined]);
	});

	it("each army still sees its own pieces, up to the edge of its board", () => {
		const { grid, allied, enemy } = facing();

		expect(grid.getAlliedHooks().getRelativeNeighborsInArmy(at(3, 4), [at(0, 1)])).toEqual([allied]);
		expect(grid.getEnemyHooks().getRelativeNeighborsInArmy(at(3, 7), [at(0, -1)])).toEqual([enemy]);
	});

	it("a cell off the sides of the board has nothing", () => {
		const grid = fused();

		expect(grid.getAlliedHooks().getRelativeNeighborsInArmy(at(0, 2), [at(-1, 0)])).toEqual([undefined]);
		expect(grid.getAlliedHooks().getRelativeNeighborsInArmy(at(7, 2), [at(1, 0)])).toEqual([undefined]);
	});
});
