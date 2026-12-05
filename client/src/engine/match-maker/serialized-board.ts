// An opponent board as plain JSON, the way the opponent server stores and sends it. Cells are in the board's own
// frame (y up, castle beside the top-left cell, off the grid), before any battle mirroring.
// Keep in sync with server/src/opponents/domain/serialized-board.ts.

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
	// The castle's anchor: the top left cell, where the path ends. It only tells the castle's cell, the castle itself is
	// off the grid. Boards stored before the castle left the grid lack the path tile on that cell, see deserializeBoard.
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

// A piece waiting in the reserve (the inventory) of a saved game: any piece of the army, plus the traps and the units
// that wait there apart from a path tile or a barrack. Its cell is its place in the reserve.
export type SerializedInventoryItem =
	| Exclude<SerializedElement, { kind: "castle" | "environment" }>
	| { kind: "trap"; type: SerializedTrapType; cell: SerializedCell }
	| { kind: "unit"; type: SerializedUnitType; cell: SerializedCell };

export type SerializedBoard = {
	round: number;
	// Picks the castle and the army's default unit.
	faction: SerializedFaction;
	size: { width: number; height: number };
	randomSeed: number;
	elements: SerializedElement[];
};
