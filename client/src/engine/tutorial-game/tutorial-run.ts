import { implementsTrait } from "@ddd-ts/traits";
import { Cell } from "../../shared/position";
import { PathTile } from "../tile/recruit/tile";
import { Army } from "../army/army";
import { SYNERGY_ICONS } from "../grid/grid-effects/synergy-effect";
import { RETAIL_SLOTS } from "../shop/retail/retail";
import type { ShopAction, ShopEvent } from "../shop/shop-guard";
import { TutorialCell, TutorialInterrupt, TutorialScript, TutorialStep } from "./tutorial-script";
import { validateScript } from "./validate-script";

export type TutorialAction = ShopAction;

export type TutorialEvent = ShopEvent | { type: "next" } | { type: "startBattle" } | { type: "battleEnd" };

const CONTINUE_DELAY_MS = 500;

// The cells of the army grid showing a gold synergy star (what the piece in hand, or the piece hovered, has met).
export const activeStarCells = (army: Army) =>
	army.grid.synergiesEffects
		.filter((effect) => effect.isActivated && effect.icons === SYNERGY_ICONS)
		.map((effect) => effect.cell);

const sameCell = (a: Cell, b: TutorialCell) => a.x === b[0] && a.y === b[1];

// A tutorial in progress: the current step, what it allows and what ends it.
export class TutorialRun {
	stepIndex = 0;
	// When a locked action was last tried, for the message box to flash.
	deniedAt: number | null = null;
	constructor(readonly script: TutorialScript) {
		validateScript(script);
	}

	// The offers bought so far, as "round:slot".
	private bought = new Set<string>();

	// The interrupt panel on screen, if any, and the ones already shown.
	interrupt: TutorialInterrupt | null = null;
	private interruptAt = 0;
	private raised = new Set<string>();

	// Something happened in the battle: shows the matching panel, once. Returns whether there is one to show, and so
	// whether the battle has to be paused.
	raise(on: TutorialInterrupt["on"]) {
		const found = this.script.interrupts?.find(
			(interrupt) => interrupt.on === on && interrupt.round === this.currentRound && !this.raised.has(interrupt.id),
		);
		if (!found) return false;
		this.raised.add(found.id);
		this.interrupt = found;
		this.interruptAt = performance.now();
		return true;
	}

	// Set by the click that ends a step, until its release.
	swallowUp = false;

	// Whether the synergy stars stay as they were when the step started.
	get pinsStars() {
		return this.step?.pinStars === true;
	}

	// The round the run is in, set by the game when a shop opens.
	currentRound = 1;

	// The step the player is on, once its round is the current one: before that (the summary between two rounds) there
	// is nothing to show.
	get step(): TutorialStep | null {
		const step = this.script.steps[this.stepIndex];
		const active = step && (step.round === undefined || step.round === this.currentRound) ? step : null;
		if (active !== this.shown) {
			this.shown = active;
			this.shownAt = performance.now();
		}
		return active;
	}

	private shown: TutorialStep | null = null;
	private shownAt = 0;

	// A step that waits for a click lets the player click anywhere, once it has been on screen for a moment so a click
	// meant for the step before does not skip it.
	canContinue(now = performance.now()) {
		if (this.interrupt) return now - this.interruptAt >= CONTINUE_DELAY_MS;
		if (this.step?.requirePath && !this.pathOk) return false;
		return this.step?.until.type === "next" && now - this.shownAt >= CONTINUE_DELAY_MS;
	}

	// Whether the path joins the door to the castle, read from the board each frame.
	private pathOk = true;

	// What the message box says about the click that ends the step.
	get hint() {
		const step = this.step;
		if (!step || step.until.type !== "next") return null;
		if (step.requirePath && !this.pathOk) return "join the door to the castle";
		return step.clickBox ? "click or tap here when done" : "click or tap to continue";
	}

	get isComplete() {
		return this.stepIndex >= this.script.steps.length;
	}

	get message() {
		if (this.interrupt) return this.interrupt.message;
		return this.step?.message ?? (this.isComplete ? this.script.completeMessage : "");
	}

	get roundCount() {
		return this.script.rounds.length;
	}

	private scriptedRound(round: number) {
		const scripted = this.script.rounds[Math.min(round, this.roundCount) - 1];
		if (!scripted) throw new Error("The tutorial has no round");
		return scripted;
	}

	// The gold of the shop of `round`, in place of the usual income.
	gold(round: number) {
		return this.scriptedRound(round).gold;
	}

	// The offers of `round` with their prices, one per slot cell.
	// `draw` is how many times the shop was drawn before (0 for the first draw, then one per press of the bell).
	offers(round: number, slots: Cell[], draw = 0) {
		const scripted = this.scriptedRound(round);
		const refreshes = scripted.refreshes ?? [];
		const offers =
			draw > 0 && refreshes.length > 0
				? (refreshes[Math.min(draw, refreshes.length) - 1] ?? scripted.offers)
				: scripted.offers;
		return slots.flatMap((cell) => {
			const index = RETAIL_SLOTS.findIndex((slot) => slot.x === cell.x && slot.y === cell.y);
			const blueprintClass = offers[index];
			if (!blueprintClass) return [];
			const blueprint = new blueprintClass({});
			return [{ recruit: blueprint.toRecruit(cell), price: blueprint.price }];
		});
	}

	private coveredBy(cells: Cell[], allowed: readonly TutorialCell[]) {
		return cells.every((cell) => allowed.some((other) => sameCell(cell, other)));
	}

	allows(action: TutorialAction) {
		// Once the last step is over nothing is left to lock: a script that ends on another step than a battle must not
		// leave the shop locked for good.
		if (this.isComplete) return true;
		const allow = this.step?.allow;
		if (!allow) return false;
		switch (action.type) {
			case "buy":
				return allow.buy?.includes(action.slot) ?? false;
			case "drop":
				if (allow.drop === "any" || (action.path && allow.dropPath)) return true;
				return this.coveredBy(action.cells, allow.drop ?? []);
			case "move":
				return allow.move === true || (allow.move === "path" && action.path);
			default:
				return allow[action.type] === true;
		}
	}

	// Whether the action may be done; a locked one is remembered so the message box flashes.
	permit(action: TutorialAction) {
		if (this.allows(action)) return true;
		this.deniedAt = performance.now();
		return false;
	}

	emit(event: TutorialEvent) {
		if (event.type === "bought") this.bought.add(`${this.currentRound}:${event.slot}`);
		const until = this.step?.until;
		if (!until || until.type !== event.type) return;
		if (until.type === "bought" && event.type === "bought" && until.slot !== event.slot) return;
		this.stepIndex++;
	}

	// Looks at the board for the steps that end on what stands there.
	// Whether a piece other than a path tile stands on the cell: a path tile the player edited in does not count as the
	// piece a step waits for (the piece dropped on it pushes the tile into the reserve).
	private standsOn(army: Army, [x, y]: TutorialCell) {
		const element = army.grid.getElement(new Cell({ x, y }));
		return element !== undefined && !implementsTrait(element, PathTile);
	}

	// `holding` is whether the player has a piece in hand.
	update(army: Army, holding = false) {
		this.pathOk = army.pathNetwork.complete;
		this.advance(army, holding);
	}

	private advance(army: Army, holding: boolean) {
		const until = this.step?.until;
		if (!until) return;
		if (until.type === "placed" && this.standsOn(army, until.cell)) this.stepIndex++;
		if (until.type === "boughtAll" && until.slots.every((slot) => this.bought.has(`${this.currentRound}:${slot}`)))
			this.stepIndex++;
		if (until.type === "synergyOn") {
			const [x, y] = until.placed;
			if ((holding && activeStarCells(army).length > 0) || this.standsOn(army, [x, y])) this.stepIndex++;
		}
		if (until.type === "pathComplete" && army.pathNetwork.complete) this.stepIndex++;
	}

	getState() {
		return {
			step: this.step?.id ?? null,
			index: this.stepIndex,
			complete: this.isComplete,
			message: this.message,
		};
	}
}
