import { Derive, ImplementsTrait } from "@ddd-ts/traits";
import { Cell, GridPosition } from "../../shared/position";
import { TGridDrawable } from "../../shared/traits/render/grid-renderable";
import { BattleArmy } from "../army/battle/battle-army";
import { AnyBattleTower } from "../constructs/tower/battle/battle-tower";
import { ArmyGrid } from "./grid";
import { AnyBattleTile } from "../tile/battle/battle-tile";
import { STANDARD_CELL_SIZE, TGrid } from "./tgrid";
import { SynergyEffectHud, TARGET_ICONS } from "./grid-effects/synergy-effect";
import { HoverEffect } from "./grid-effects/hover-effect";
import { TRenderable } from "../../shared/traits/render/renderable";
import { PercentToReal } from "../../renderer/implementation/canvas-renderer";
import { TEnvironmentElement } from "../environment/environment";
import { AnyBattleCastle } from "../castle/battle";
import { flipCell } from "../../shared/traits/engine/core/board-orientation";
import { GridElement } from "../../shared/traits/engine/core/grid-element";

export type BattleGridElement =
	| AnyBattleTower
	| AnyBattleTile
	| AnyBattleCastle
	| ImplementsTrait<typeof TEnvironmentElement>;
export class BattleGrid extends Derive(TRenderable, TGrid, TGridDrawable) {
	tiles: Map<string, BattleGridElement> = new Map();
	// The castles stand off the board, beside the top rows, so they are not in `tiles`. See castle-geometry.ts.
	castles: AnyBattleCastle[] = [];
	hoverEffect: HoverEffect[];
	synergiesEffects: SynergyEffectHud[] = [];
	constructor(
		public gridAllied: ArmyGrid,
		public gridEnemy: ArmyGrid,
		width: number,
		height: number,
		cellSize = 5,
		screenPosition = PercentToReal({ x: 50, y: 50 }),
	) {
		super({ width, height, cellSize, position: screenPosition });
	}

	static fuse(gridAllied: ArmyGrid, gridEnemy: ArmyGrid): BattleGrid {
		if (gridAllied.width !== gridEnemy.width || gridAllied.height !== gridEnemy.height) {
			throw new Error("cannot fuse grid with different grid size");
		}
		const battleGrid = new BattleGrid(
			gridAllied,
			gridEnemy,
			gridAllied.width,
			gridAllied.height + gridEnemy.height,
			gridAllied.cellSize,
		);
		return battleGrid;
	}

	initElements(
		alliedArmy: BattleArmy,
		enemyArmy: BattleArmy,
		environmentElements: ImplementsTrait<typeof TEnvironmentElement>[],
	) {
		this.castles = [alliedArmy.castle, enemyArmy.castle];
		const gridElements = [
			...alliedArmy.towers,
			...alliedArmy.tiles,
			...alliedArmy.barracks,
			...alliedArmy.totems,
			...enemyArmy.towers,
			...enemyArmy.tiles,
			...enemyArmy.barracks,
			...environmentElements,
			...enemyArmy.totems,
		];
		for (const gridElement of gridElements) {
			this.setElement(gridElement);
		}
	}

	override getDrawables() {
		return [...super.getDrawables(), ...this.castles];
	}

	// The relative positions are already mirrored by the piece's board orientation. A synergy only looks at its own
	// army's board: a cell off it, or on the other army's board (the fused grid holds both), has nothing.
	getRelativeNeighborsInArmy(armyGridPosition: Cell, relativePositions: Cell[], enemy = false) {
		const founds: (BattleGridElement | undefined)[] = [];
		for (const relativePosition of relativePositions) {
			const targetPosition = armyGridPosition.add(relativePosition);
			if (!this.isInArmy(targetPosition, enemy)) {
				founds.push(undefined);
				continue;
			}
			const elementFound = this.tiles.get(ArmyGrid.posToString(targetPosition));
			founds.push(elementFound && founds.includes(elementFound) ? undefined : elementFound);
		}
		return founds;
	}

	// Shows the stars of a battle piece on the cells it looks at, lit when the piece's condition holds there. `cell` and
	// `relativeCellsSynergies` are the piece's own, already mirrored for the enemy's pieces (`enemy`). A star on the
	// other army's board or off the board is not shown, as the synergy never looks there (see
	// getRelativeNeighborsInArmy).
	setSynergiesTiles(
		cell: Cell,
		relativeCellsSynergies: Cell[],
		isActivated: (gridElement: ImplementsTrait<typeof GridElement> | undefined) => boolean,
		onEmptyCells: boolean,
		enemy: boolean,
	) {
		this.synergiesEffects = [];
		// A piece spanning several star cells only counts once, on the first one, as it does at the battle start.
		const counted = new Set<BattleGridElement>();
		for (const relativeCell of relativeCellsSynergies) {
			const synergyCell = cell.add(relativeCell);
			if (!this.isInArmy(synergyCell, enemy)) continue;
			const [element] = this.getRelativeNeighborsInArmy(cell, [relativeCell], enemy);
			const activated = element
				? !counted.has(element) && isActivated(element)
				: onEmptyCells && isActivated(undefined);
			if (element && activated) counted.add(element);
			this.synergiesEffects.push(new SynergyEffectHud(synergyCell, this, activated));
		}
	}

	// Shows the cells a battle tower aims at, red when `isTargetable` holds there (a path tile), grey otherwise. Added on
	// top of the stars, so call it after setSynergiesTiles. Like the stars, only the cells of the tower's own board show.
	addTargetTiles(
		cell: Cell,
		relativeTargetCells: Cell[],
		enemy: boolean,
		isTargetable: (gridElement: BattleGridElement | undefined) => boolean,
	) {
		for (const relativeCell of relativeTargetCells) {
			const targetCell = cell.add(relativeCell);
			if (!this.isInArmy(targetCell, enemy)) continue;
			const [element] = this.getRelativeNeighborsInArmy(cell, [relativeCell], enemy);
			this.synergiesEffects.push(new SynergyEffectHud(targetCell, this, isTargetable(element), TARGET_ICONS));
		}
	}

	clearSynergiesTiles() {
		this.synergiesEffects = [];
	}

	getRelativeNeighborsInBattle(cell: Cell, relativePositions: Cell[]) {
		const founds: BattleGridElement[] = [];
		for (const relativePosition of relativePositions) {
			const targetPosition = cell.add(relativePosition);
			const elementFound = this.tiles.get(ArmyGrid.posToString(targetPosition));
			if (elementFound && !founds.includes(elementFound)) {
				founds.push(elementFound);
			}
		}
		return founds;
	}

	getRelativeDirection(isEnemy: boolean) {
		if (!isEnemy) {
			return {
				above: new GridPosition({ x: 0, y: 1 }),
				below: new GridPosition({ x: 0, y: -1 }),
				left: new GridPosition({ x: -1, y: 0 }),
				right: new GridPosition({ x: 1, y: 0 }),
			};
		}
		return {
			above: new GridPosition({ x: 0, y: -1 }),
			below: new GridPosition({ x: 0, y: 1 }),
			left: new GridPosition({ x: 1, y: 0 }),
			right: new GridPosition({ x: -1, y: 0 }),
		};
	}

	getBoundaries() {
		return {
			minX: 0,
			minY: 0,
			maxX: this.width * STANDARD_CELL_SIZE,
			maxY: this.height * STANDARD_CELL_SIZE,
		};
	}

	getAlliedHooks(): GridHooks {
		return {
			getRealPosition: this.cellToGrid.bind(this),
			getCell: this.gridPositionToCell.bind(this),
			getRelativeNeighborsInArmy: (cell, relativePositions) =>
				this.getRelativeNeighborsInArmy(cell, relativePositions, false),
			getRelativeNeighborsInBattle: this.getRelativeNeighborsInBattle.bind(this),
			getRelativeDirection: () => this.getRelativeDirection(false),
			getBoundaries: () => this.getBoundaries(),
			isInArmy: (cell) => this.isInArmy(cell, false),
		};
	}

	getEnemyHooks(): GridHooks {
		return {
			getRealPosition: this.cellToGrid.bind(this),
			getCell: this.gridPositionToCell.bind(this),
			getRelativeNeighborsInArmy: (cell, relativePositions) =>
				this.getRelativeNeighborsInArmy(cell, relativePositions, true),
			getRelativeNeighborsInBattle: this.getRelativeNeighborsInBattle.bind(this),
			getRelativeDirection: () => this.getRelativeDirection(true),
			getBoundaries: () => this.getBoundaries(),
			isInArmy: (cell) => this.isInArmy(cell, true),
		};
	}

	// Whether a cell is on the board of an army, not out of it or on the other army's board: the allied board takes the
	// first rows of the fused grid and the enemy board the last ones.
	private isInArmy(cell: Cell, enemy: boolean) {
		const rows = enemy ? this.gridEnemy.height : this.gridAllied.height;
		const first = enemy ? this.height - rows : 0;
		return cell.x >= 0 && cell.x < this.width && cell.y >= first && cell.y < first + rows;
	}

	static flip(battleGrid: BattleGrid, cell: Cell) {
		return flipCell(cell, battleGrid.width, battleGrid.height);
	}
}

export type GridHooks = {
	getRealPosition: (cell: Cell) => GridPosition;
	getCell: (position: GridPosition) => Cell | undefined;
	getRelativeNeighborsInBattle: (cell: Cell, relativePositions: Cell[]) => (BattleGridElement | undefined)[];
	getRelativeNeighborsInArmy: (cell: Cell, relativePositions: Cell[]) => (BattleGridElement | undefined)[];
	getRelativeDirection: () => { above: GridPosition; below: GridPosition; left: GridPosition; right: GridPosition };
	getBoundaries: () => { minX: number; minY: number; maxX: number; maxY: number };
	// Whether a battle cell is on the board of the army that holds these hooks.
	isInArmy: (cell: Cell) => boolean;
};
