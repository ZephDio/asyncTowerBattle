// Loaded first: the piece modules run into the engine's grid <-> render traits import cycle otherwise.
import "../match-maker/board-serializer";
import { Cell } from "../../shared/position";
import { Mortar } from "../constructs/tower/recruit/implementation/mortar";
import { Windmill } from "../constructs/totem/recruit/implementation/windmill";
import { Rock } from "../environment/rock";
import { BasicPathTile } from "../tile/recruit/implementation/basic-tile";
import { TARGET_ICONS } from "./grid-effects/synergy-effect";
import { ArmyGrid } from "./grid";
import { BattleGrid } from "./battle-grid";
import { showBattleHover } from "./battle-synergy";

const at = (x: number, y: number) => new Cell({ x, y });

describe("showBattleHover", () => {
	// 8x6 boards: the allied board is rows 0-5 of the fused grid, the enemy board rows 6-11.
	const fused = () => BattleGrid.fuse(new ArmyGrid(8, 6), new ArmyGrid(8, 6));
	const label = ({ cell, isActivated }: BattleGrid["synergiesEffects"][number]) =>
		`${cell.x},${cell.y}:${isActivated}`;
	// The stars, apart from the target cells
	const shown = (grid: BattleGrid) => grid.synergiesEffects.filter(({ icons }) => icons !== TARGET_ICONS).map(label);
	const aimed = (grid: BattleGrid) => grid.synergiesEffects.filter(({ icons }) => icons === TARGET_ICONS).map(label);

	it("shows the stars of an allied piece, lit when empty", () => {
		const grid = fused();
		const mortar = new Mortar(at(3, 3)).toAllied(grid, {} as never);
		grid.setElement(mortar);

		expect(showBattleHover(grid, mortar)).toBe(true);

		// Stars above, left and right of the Mortar's two cells (see MortarBlueprint)
		expect(shown(grid)).toEqual(["3,4:true", "4,4:true", "2,3:true", "5,3:true"]);
	});

	it("leaves a star grey when something is on it", () => {
		const grid = fused();
		const mortar = new Mortar(at(3, 3)).toAllied(grid, {} as never);
		grid.setElement(mortar);
		grid.setElement(new Rock(at(5, 3)));

		showBattleHover(grid, mortar);

		expect(shown(grid)).toEqual(["3,4:true", "4,4:true", "2,3:true", "5,3:false"]);
	});

	it("doesn't show the stars overflowing on the enemy's board", () => {
		const grid = fused();
		const mortar = new Mortar(at(3, 5)).toAllied(grid, {} as never);
		grid.setElement(mortar);

		showBattleHover(grid, mortar);

		expect(shown(grid)).toEqual(["2,5:true", "5,5:true"]);
	});

	it("shows the stars of an enemy piece mirrored on its own board only", () => {
		const grid = fused();
		// The enemy's own cell (4, 5) is the fused cell (3, 6), its stars mirrored: under it and on each side.
		const mortar = new Mortar(at(4, 5)).toEnemy(grid, {} as never);
		grid.setElement(mortar);

		showBattleHover(grid, mortar);

		// Under it, on the allied board, are out: only the two beside it stay
		expect(shown(grid)).toEqual(["4,6:true", "1,6:true"]);
	});

	it("shows the stars of a totem, which carries its own synergy", () => {
		const grid = fused();
		const windmill = new Windmill(at(3, 3)).toAllied(grid, {} as never);
		grid.setElement(windmill);

		expect(showBattleHover(grid, windmill)).toBe(true);

		expect(grid.synergiesEffects.length).toBeGreaterThan(0);
	});

	describe("target cells", () => {
		it("shows the cells a tower aims at, red on a path tile and grey otherwise", () => {
			const grid = fused();
			const mortar = new Mortar(at(3, 3)).toAllied(grid, {} as never);
			grid.setElement(mortar);
			grid.setElement(new BasicPathTile(at(4, 2)).toAllied(grid, {} as never));

			showBattleHover(grid, mortar);

			// Under each of the Mortar's two cells
			expect(aimed(grid)).toEqual(["3,2:false", "4,2:true"]);
		});

		it("doesn't show the ones on the other army's board", () => {
			const grid = fused();
			// An enemy Mortar is the point mirror: on the fused row 6, it aims up at row 7, inside its own board
			const mortar = new Mortar(at(4, 5)).toEnemy(grid, {} as never);
			grid.setElement(mortar);
			const allied = new Mortar(at(3, 0)).toAllied(grid, {} as never);
			grid.setElement(allied);

			showBattleHover(grid, allied);

			// The allied Mortar on the bottom row aims under the board
			expect(aimed(grid)).toEqual([]);
			showBattleHover(grid, mortar);
			expect(aimed(grid)).toEqual(["3,7:false", "2,7:false"]);
		});

		it("shows nothing for a piece that aims at nothing", () => {
			const grid = fused();
			const windmill = new Windmill(at(3, 3)).toAllied(grid, {} as never);
			grid.setElement(windmill);

			showBattleHover(grid, windmill);

			expect(aimed(grid)).toEqual([]);
		});
	});

	it("shows nothing for a piece without synergy, and clears the previous stars", () => {
		const grid = fused();
		const mortar = new Mortar(at(3, 3)).toAllied(grid, {} as never);
		grid.setElement(mortar);
		showBattleHover(grid, mortar);

		expect(showBattleHover(grid, undefined)).toBe(false);

		expect(shown(grid)).toEqual([]);
	});
});
