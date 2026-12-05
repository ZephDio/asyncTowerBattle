import { ImplementsTrait, implementsTrait } from "@ddd-ts/traits";
import { Cell } from "../../shared/position";
import { BoardOrientation } from "../../shared/traits/engine/core/board-orientation";
import { TSynergy } from "../../shared/traits/engine/synergy";
import { TargetZone } from "../target-zone/target-zone";
import { BasicBattlePathTile } from "../tile/battle/implementation/basic-battle-tile";
import { BattleGrid } from "./battle-grid";

// The synergy of a battle piece: the piece itself (totems, barracks) or, for a tower, its recruit's.
const synergyOf = (element: object): ImplementsTrait<typeof TSynergy> | undefined => {
	if (implementsTrait(element, TSynergy)) return element;
	return (element as { recruitSynergy?: ImplementsTrait<typeof TSynergy> }).recruitSynergy;
};

// Shows what the battle piece under the mouse looks at: the stars of its synergy, and for a tower the cells it aims at
// (red on a path tile). Shows nothing for something else. Returns whether it showed anything.
export const showBattleHover = (grid: BattleGrid, element: object | undefined) => {
	grid.clearSynergiesTiles();
	if (!element) return false;
	const { cell, orientation } = element as { cell?: Cell; orientation?: BoardOrientation };
	if (!cell || orientation === undefined) return false;
	const enemy = orientation === BoardOrientation.Mirrored;
	const synergy = synergyOf(element);
	if (synergy) {
		const { patternEffect } = synergy;
		grid.setSynergiesTiles(
			cell,
			patternEffect.getRelativeCells(orientation),
			patternEffect.patternCondition,
			patternEffect.onEmptyCells,
			enemy,
		);
	}
	const { targetZone } = element as { targetZone?: TargetZone };
	if (targetZone instanceof TargetZone) {
		grid.addTargetTiles(
			cell,
			targetZone.getRelativeCells(orientation),
			enemy,
			(tile) => tile instanceof BasicBattlePathTile,
		);
	}
	return !!synergy || targetZone instanceof TargetZone;
};
