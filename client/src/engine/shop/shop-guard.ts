import { Cell, ScreenPosition } from "../../shared/position";
import type { MouseEventType } from "../../control/mouse-event-handler";
import { ImplementsTrait } from "@ddd-ts/traits";
import { TRecruit } from "../../shared/traits/engine/recruit";

// What the player can try in the shop, asked to a `ShopGuard` before it is done.
export type ShopAction =
	| { type: "buy"; slot: number }
	| { type: "drop"; cells: Cell[]; path: boolean }
	| { type: "move"; path: boolean }
	| { type: "reserve" }
	| { type: "refresh" }
	| { type: "startBattle" }
	| { type: "cyclePath" };

// What happened in the shop.
export type ShopEvent = { type: "bought"; slot: number } | { type: "refreshed" };

export type ShopOffer = { recruit: ImplementsTrait<typeof TRecruit>; price: number };

// The one place where a game mode can restrict and watch the shop: it is asked before each action, told about what
// happened, sees the pointer first and may fix the offers. The default lets everything through.
export interface ShopGuard {
	permit(action: ShopAction): boolean;
	notify(event: ShopEvent): void;
	// Returns true when the guard took the pointer event: the shop ignores it.
	interceptPointer(eventType: MouseEventType, position: ScreenPosition): boolean;
	// Offers to show instead of drawing them: `draw` is how many times the shop was drawn before (0 on entering).
	offers(round: number, slots: Cell[], draw: number): ShopOffer[] | undefined;
}

export const openShopGuard: ShopGuard = {
	permit: () => true,
	notify: () => {},
	interceptPointer: () => false,
	offers: () => undefined,
};
