import { Faction } from "../menu/main-menu";
import { Army } from "../army/army";
import { AnyBlueprint, Constructor } from "../shop/retail/retail-filler";

// A cell of the army grid as [x, y]; y counts up from the bottom row, like `Cell`.
export type TutorialCell = readonly [x: number, y: number];

// What the player may do during a step. Everything not listed is locked: a locked action is ignored and the message
// box flashes. See `TutorialRun.permit`.
export type TutorialAllow = {
	// The offers (slot 0 to 5, left column first, top row first) that can be picked up and bought.
	buy?: readonly number[];
	// The army grid cells a held piece can be dropped on (every cell of its footprint), or "any" cell. A piece dropped
	// elsewhere goes back where it came from.
	drop?: readonly TutorialCell[] | "any";
	// Path tiles can be dropped on any cell, besides the cells of `drop` (for the steps that place a piece on fixed cells but
	// leave the path free to edit).
	dropPath?: boolean;
	// Grab the pieces already on the grid: all of them, or only the path tiles ("path").
	move?: boolean | "path";
	// Use the reserve (drop into it, take from it, open the right click reservation of an offer).
	reserve?: boolean;
	refresh?: boolean;
	startBattle?: boolean;
	// Right click on a path tile to change its shape.
	cyclePath?: boolean;
};

// What ends a step, and so starts the next one.
export type TutorialUntil =
	| { type: "next" } // the player clicks the message box
	| { type: "bought"; slot: number } // the offer in this slot is bought
	| { type: "refreshed" } // the refresh bell is pressed and the offers are redrawn
	| { type: "placed"; cell: TutorialCell } // a piece stands on this cell
	// A piece in hand lights a synergy star (the pattern of the held piece meets what it wants); also ends when the piece is
	// already placed on `placed`, if the player was quick.
	| { type: "synergyOn"; placed: TutorialCell }
	| { type: "boughtAll"; slots: readonly number[] } // every one of these offers is bought (this round, in any order)
	| { type: "pathComplete" } // the path joins the enemy door to the castle
	| { type: "startBattle" } // the battle starts
	| { type: "battleEnd" }; // the battle is over

// What a pixel arrow can point at ("path": red arrows gliding along the enemy route, "castle": an arrow over the castle, "reserveTab": an arrow over the reserve tab, "refreshBell": an arrow under the bell, pointing up). "activeStar": a gold synergy star on the army grid. "foodBar": the player's food bar in
// the battle.
export type TutorialPointer =
	| "defaultUnit"
	| "speedSlider"
	| "startButton"
	| "activeStar"
	| "foodBar"
	| "castle"
	| "path"
	| "reserveTab"
	| "refreshBell";

// A panel that interrupts the run when something happens in a battle, whatever step the player is on: the battle is
// paused and the panel waits for a click, then the battle goes on. It shows once.
export type TutorialInterrupt = {
	id: string;
	// The player's army hits its first famine.
	on: "famine";
	// Only in this round's battle.
	round: number;
	message: string;
	pointer?: TutorialPointer;
};

export type TutorialStep = {
	id: string;
	// The step only starts in this round's shop (default: whichever round the run is in).
	round?: number;
	message: string;
	// What to light up: cells of the army grid and offer slots.
	highlight?: { cells?: readonly TutorialCell[]; offers?: readonly number[] };
	// A pixel arrow pointing at a part of the screen.
	// "activeStar": a gold synergy star on the army grid.
	pointer?: TutorialPointer;
	// The synergy stars lit when the step starts stay on the grid whatever the mouse does (a faked hover), so the player
	// can read the message with the piece moving freely. Only a click ends it, not releasing the piece.
	pinStars?: boolean;
	// A click-to-continue step the player edits the board during: only a click on the message box ends it.
	clickBox?: boolean;
	// The step only ends while the path joins the door to the castle (it says so in the hint otherwise).
	requirePath?: boolean;
	// A narrower message box, so it leaves the reserve panel's tiles free (for the steps that show or use the reserve).
	narrow?: boolean;
	// The reserve stays open under the step.
	openReserve?: boolean;
	allow?: TutorialAllow;
	until: TutorialUntil;
};

export type TutorialOpponent = { army: Army; randomSeed: number };

// One round of the run: the shop, the board and the opponent.
export type TutorialRound = {
	// The six offers of the shop; null leaves the slot empty.
	offers: readonly (Constructor<AnyBlueprint> | null)[];
	// The offers each press of the refresh bell brings, in order (the last one stays once they are used up). Without it
	// the bell brings the same offers back.
	refreshes?: readonly (readonly (Constructor<AnyBlueprint> | null)[])[];
	gold: number;
	trees: readonly TutorialCell[];
	rocks: readonly TutorialCell[];
	opponent: () => TutorialOpponent;
};

export type TutorialScript = {
	name: string;
	faction: Faction;
	rounds: readonly TutorialRound[];
	steps: readonly TutorialStep[];
	interrupts?: readonly TutorialInterrupt[];
	completeMessage: string;
};
