// An opponent board as plain JSON, the way the opponent server stores and sends it. Cells are in the board's own
// frame (y up, castle beside the top-left cell, off the grid), before any battle mirroring.
// Keep in sync with client/src/engine/match-maker/serialized-board.ts.

export type SerializedCell = { x: number; y: number };

export type SerializedFaction = "Dwarf" | "Elf";
export type SerializedTowerType =
	| "blacksmith"
	| "drill"
	| "forest-cabin"
	| "frost"
	| "lighthouse"
	| "mortar"
	| "stone-hammer"
	| "windmill-turret"
	| "witch-house"
	| "zapping";
export type SerializedTotemType =
	| "anvil"
	| "bakery"
	| "bosquet"
	| "fletchery"
	| "rat-nest"
	| "reserve-granary"
	| "brewery"
	| "cauldron"
	| "corn-field"
	| "crops-field"
	| "gobelin-portal"
	| "mine"
	| "red-obelisk"
	| "stonemason"
	| "butchery"
	| "powder-magazine"
	| "windmill";
export type SerializedBarrackType = "basic" | "rush" | "veterant" | "wave" | "hunters-academy";
export type SerializedUnitType =
	| "blowgunner"
	| "brewmaster"
	| "choupisson"
	| "dragon"
	| "ent"
	| "fox"
	| "frog"
	| "go-goat"
	| "paradise-bird"
	| "plague-doctor"
	| "white-stag";
export type SerializedTrapType = "slowing" | "stun" | "crowCage";
export type SerializedEnvironmentType = "forest" | "rock";

export type SerializedElement =
	| { kind: "castle"; cell: SerializedCell }
	| { kind: "tower"; type: SerializedTowerType; cell: SerializedCell }
	| { kind: "totem"; type: SerializedTotemType; cell: SerializedCell }
	| { kind: "barrack"; type: SerializedBarrackType; cell: SerializedCell; unit: SerializedUnitType | null }
	| {
			kind: "path";
			cell: SerializedCell;
			trap: SerializedTrapType | null;
			// The pair of directions a junction tile was set to, see PathTile.connectionChoice.
			connectionChoice: SerializedCell[] | null;
	  }
	| { kind: "environment"; type: SerializedEnvironmentType; cell: SerializedCell };

export type SerializedBoard = {
	round: number;
	// Picks the castle and the army's default unit.
	faction: SerializedFaction;
	size: { width: number; height: number };
	randomSeed: number;
	elements: SerializedElement[];
};
